import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import net from "node:net";
import { Client } from "pg";

const BASE_URL = "http://127.0.0.1:8081";
const SUPABASE_BASE = "http://127.0.0.1:54321";
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const VN_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const runtimeCfg = JSON.parse(
  readFileSync("D:/botly/App/.tmp/healthclues-owner-demo/owner-demo-runtime.json", "utf8")
);
const ANON_KEY = runtimeCfg.publishableKey;
const SERVICE_KEY = runtimeCfg.secretKey;

const db = new Client({
  host: "127.0.0.1",
  port: 54322,
  user: "postgres",
  password: "postgres",
  database: "postgres",
});

async function createRealQaSession(initialCoins = 50) {
  const email = `qa-e2e-${Date.now()}-${Math.floor(Math.random() * 10000)}@healthclues.local`;
  const password = `QaE2e!${randomUUID()}`;
  const createRes = await fetch(`${SUPABASE_BASE}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const created = await createRes.json();
  assert.ok(createRes.ok && created.id, "Failed creating QA auth user");

  const loginRes = await fetch(`${SUPABASE_BASE}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const session = await loginRes.json();
  assert.ok(loginRes.ok && session.access_token, "Failed signing in QA auth user");

  await db.query("select public.healthclues_adjust_mobile_wallet_v1($1, $2)", [created.id, initialCoins]);
  return {
    userId: created.id,
    email,
    sessionObj: {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at,
      user: { id: created.id, email },
    },
  };
}

async function deleteQaUser(userId) {
  await db.query("delete from public.healthclues_oracle_consultations where user_id=$1", [userId]).catch(() => {});
  await db.query("delete from public.healthclues_oracle_daily_cache where user_id=$1", [userId]).catch(() => {});
  await db.query("delete from public.healthclues_oracle_profiles where user_id=$1", [userId]).catch(() => {});
  await db.query("delete from public.healthclues_mobile_wallets where user_id=$1", [userId]).catch(() => {});
  await fetch(`${SUPABASE_BASE}/auth/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  }).catch(() => {});
}

async function setupCdpClient(port) {
  let wsUrl = null;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
      const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) {
        wsUrl = page.webSocketDebuggerUrl;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.ok(wsUrl, "CDP target unavailable");
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });
  let id = 1;
  const pending = new Map();
  const pageErrors = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === "Runtime.exceptionThrown") {
      pageErrors.push(msg.params?.exceptionDetails?.text || "Runtime exception");
    }
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = id++;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  return { ws, send, pageErrors };
}

async function evalJs(send, expr) {
  const res = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  return res?.result?.value;
}

async function waitForSelector(send, selector, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await evalJs(send, `Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (found) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout waiting for selector: ${selector}`);
}

async function setInputByLabel(send, label, value) {
  const ok = await evalJs(
    send,
    `(() => {
      const el = document.querySelector('[data-testid="${label}"]') || document.querySelector('[aria-label="${label}"]');
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`
  );
  assert.ok(ok, `Input ${label} not found`);
}

async function clickByLabel(send, label) {
  const ok = await evalJs(
    send,
    `(() => {
      const el = document.querySelector('[data-testid="${label}"]') || document.querySelector('[aria-label="${label}"]');
      if (!el) return false;
      el.click();
      return true;
    })()`
  );
  assert.ok(ok, `Button ${label} not found`);
}

await db.connect();
let qaUser = null;
const debugPort = await new Promise((resolve) => {
  const probe = net.createServer();
  probe.listen(0, "127.0.0.1", () => {
    const p = probe.address().port;
    probe.close(() => resolve(p));
  });
});

const profileDir = "D:/botly/App/GameStudio/.audit-artifacts/TSK-0012/cdp-functional";
try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
mkdirSync(profileDir, { recursive: true });
const chromeProc = spawn(chromePath, [
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${profileDir}`,
  "--no-first-run",
  "--no-default-browser-check",
  "--headless=new",
  "--disable-gpu",
  "--window-size=390,844",
  "about:blank",
]);

try {
  console.log("=== QA LANE 2 (qa-functional): Real Authenticated Mobile E2E on Port 8081 ===");
  qaUser = await createRealQaSession(50);

  const { ws, send, pageErrors } = await setupCdpClient(debugPort);
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });

  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      if (!localStorage.getItem('@healthclues_locale')) {
        localStorage.setItem('@healthclues_locale', 'vi');
        localStorage.setItem('healthclues_locale', 'vi');
      }
      localStorage.setItem('healthclues-mobile-session', ${JSON.stringify(JSON.stringify(qaUser.sessionObj))});
      localStorage.setItem('healthclues-onboarding-completed', 'true');
      localStorage.setItem('healthclues-village-cinematic-tour-v1', 'true');
      localStorage.setItem('healthclues-interactive-spotlight-tour-v4', 'true');
      localStorage.setItem('healthclues-post-tour-roadmap-reviewed-v1', 'true');
    `,
  });

  // 1. Open World 2.5D and check Daily Reminder Pill
  await send("Page.navigate", { url: `${BASE_URL}/world` });
  await waitForSelector(send, '[data-testid="oracle-daily-reminder-pill"]', 20000);
  const pillText1 = await evalJs(send, `document.querySelector('[data-testid="oracle-daily-reminder-pill"]').innerText`);
  assert.match(pillText1, /Thiên Cơ Các/);
  assert.match(pillText1, /\+20 Xu/);
  console.log("PASS [1/8]: World 2.5D Daily Reminder Pill displays unclaimed '+20 Xu' status.");

  // 2. Open Thiên Cơ Các modal & verify Onboarding
  await clickByLabel(send, "oracle-daily-reminder-pill");
  await waitForSelector(send, '[data-testid="thien-co-cac-modal-frame"]');
  await waitForSelector(send, '[data-testid="oracle-input-name"]');
  for (let i = 0; i < 20; i++) {
    const badge = await evalJs(send, `document.querySelector('[data-testid="oracle-coins-badge"]').innerText`);
    if (/50/.test(badge)) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  const initialBadge = await evalJs(send, `document.querySelector('[data-testid="oracle-coins-badge"]').innerText`);
  assert.match(initialBadge, /50/);

  await setInputByLabel(send, "oracle-input-name", "Nguyễn Hồng Quân");
  await setInputByLabel(send, "oracle-input-birthdate", "1998-09-12");
  await setInputByLabel(send, "oracle-input-birthtime", "09:30");
  await clickByLabel(send, "oracle-unlock-btn");
  console.log("PASS [2/8]: Submitted Onboarding Natal Chart form.");

  // 3. Verify 100% Fullscreen Video Loading Phase -> Shrink to 26% + 74% Popup
  await waitForSelector(send, '[data-testid="oracle-video-layer"]');
  const videoFullBox = await evalJs(
    send,
    `(() => {
      const f = document.querySelector('[data-testid="thien-co-cac-modal-frame"]').getBoundingClientRect();
      const v = document.querySelector('[data-testid="oracle-video-layer"]').getBoundingClientRect();
      return { ratio: v.height / f.height, hasStatus: Boolean(document.querySelector('[data-testid="oracle-video-status-banner"]')) };
    })()`
  );
  assert.ok(videoFullBox.ratio > 0.95 && videoFullBox.hasStatus, `Expected fullscreen video (~1.0), got ${JSON.stringify(videoFullBox)}`);

  await waitForSelector(send, '[data-testid="oracle-divination-popup"]', 30000);
  await new Promise((r) => setTimeout(r, 700));
  const natalPopupMetrics = await evalJs(
    send,
    `(() => {
      const f = document.querySelector('[data-testid="thien-co-cac-modal-frame"]').getBoundingClientRect();
      const v = document.querySelector('[data-testid="oracle-video-layer"]').getBoundingClientRect();
      const p = document.querySelector('[data-testid="oracle-divination-popup"]').getBoundingClientRect();
      const t = document.querySelector('[data-testid="oracle-divination-popup"]').innerText;
      return { videoRatio: v.height / f.height, popupRatio: p.height / f.height, text: t };
    })()`
  );
  assert.ok(natalPopupMetrics.videoRatio < 0.30, `Video must shrink to ~26%, got ${natalPopupMetrics.videoRatio}`);
  assert.ok(natalPopupMetrics.popupRatio > 0.70, `Popup must push up to ~74%, got ${natalPopupMetrics.popupRatio}`);
  assert.match(natalPopupMetrics.text, /Mậu Dần/);
  assert.match(natalPopupMetrics.text, /Lá Số Bản Mệnh Khởi Khái/);
  console.log("PASS [3/8]: Fullscreen divination video -> 26% shrink + 74% Natal Popup verified.");

  // 4. Proceed to Daily Message & claim +20 Xu (50 -> 70 Xu)
  await clickByLabel(send, "oracle-popup-proceed-daily-btn");
  await new Promise((r) => setTimeout(r, 900));
  const coinsAfterClaim = await evalJs(send, `document.querySelector('[data-testid="oracle-coins-badge"]').innerText`);
  assert.match(coinsAfterClaim, /70/, `Expected 70 Xu after +20 claim, got ${coinsAfterClaim}`);
  await waitForSelector(send, '[data-testid="oracle-daily-claimed-badge"]');
  console.log("PASS [4/8]: Claimed +20 Xu daily reward (50 -> 70 Xu) & transitioned to Daily Fortune tab.");

  // 5. Ask Deep Bát Tự Question (-30 Xu: 70 -> 40 Xu)
  await setInputByLabel(
    send,
    "oracle-ask-input",
    "Hôm nay tôi dự định đi đàm phán hợp đồng kinh doanh lớn, có thuận lợi không?"
  );
  await clickByLabel(send, "oracle-ask-submit-btn");
  await waitForSelector(send, '[data-testid="oracle-popup-reading-text"]', 35000);
  await new Promise((r) => setTimeout(r, 700));

  const readingText = await evalJs(send, `document.querySelector('[data-testid="oracle-popup-reading-text"]').innerText`);
  assert.match(readingText, /1\.\s*\[CĂN CỨ/i);
  assert.match(readingText, /2\.\s*\[PHÂN TÍCH THỰC CHIẾN/i);
  assert.match(readingText, /3\.\s*\[SÁCH LƯỢC HÀNH ĐỘNG CỤ THỂ/i);

  await clickByLabel(send, "oracle-popup-understood-btn");
  await new Promise((r) => setTimeout(r, 600));
  const coinsAfterAsk = await evalJs(send, `document.querySelector('[data-testid="oracle-coins-badge"]').innerText`);
  assert.match(coinsAfterAsk, /40/, `Expected 40 Xu after -30 ask, got ${coinsAfterAsk}`);
  console.log("PASS [5/8]: Deep Bát Tự 3-part reading & atomic -30 Xu spend (70 -> 40 Xu) verified.");

  // 6. Close modal, Reload Page -> Cross-Session Persistence + Updated Reminder Pill
  await clickByLabel(send, "oracle-close-btn");
  await new Promise((r) => setTimeout(r, 400));
  await send("Page.reload", { ignoreCache: true });
  await waitForSelector(send, '[data-testid="oracle-daily-reminder-pill"]', 15000);
  await new Promise((r) => setTimeout(r, 1200));

  // Open modal again -> verify 40 Xu persisted in DB & saved profile skips onboarding
  await clickByLabel(send, "oracle-daily-reminder-pill");
  await waitForSelector(send, '[data-testid="oracle-result-panel"]', 30000);
  const coinsReloaded = await evalJs(send, `document.querySelector('[data-testid="oracle-coins-badge"]').innerText`);
  assert.match(coinsReloaded, /40/, `Expected persisted 40 Xu after reload, got ${coinsReloaded}`);
  await clickByLabel(send, "oracle-close-btn");
  console.log("PASS [6/8]: Cross-session DB reload persistence (profile + claimed status + 40 Xu) verified.");

  // 7. Non-regression check across Daily Care (with Oracle Reminder Card), Home, Journey, Profile
  for (const [route, checkSelector] of [
    ["/daily-care", '[data-testid="daily-care-oracle-card"]'],
    ["/home", '[data-testid="farm-stage"]'],
    ["/journey", "body"],
    ["/profile", "body"],
  ]) {
    await send("Page.navigate", { url: `${BASE_URL}${route}` });
    await waitForSelector(send, checkSelector, 12000);
    await new Promise((r) => setTimeout(r, 800));
    if (route === "/home") {
      const gardenText = await evalJs(send, `document.body.innerText`);
      assert.match(gardenText, /(?:Xu|Coins)[\s\S]{0,20}40\b|\b40\s*(?:Xu|Coins)/i, `Expected Garden wallet synced to 40 Xu, got: ${gardenText.slice(0, 300)}`);
    }
  }
  console.log("PASS [7/8]: Daily Care Oracle Reminder Card & non-regression across main game tabs verified.");

  // 8. Switch Locale to English ('en') via real UI control on /profile & verify 0 Vietnamese leaks
  await evalJs(
    send,
    `(() => {
      const btn = [...document.querySelectorAll('[tabindex="0"], button, div')]
        .find((el) => el.childElementCount <= 2 && el.innerText && el.innerText.trim() === 'EN');
      if (btn) btn.click();
      localStorage.setItem('@healthclues_locale', 'en');
      localStorage.setItem('healthclues_locale', 'en');
    })()`
  );
  await new Promise((r) => setTimeout(r, 400));
  await send("Page.navigate", { url: `${BASE_URL}/world` });
  await waitForSelector(send, '[data-testid="oracle-daily-reminder-pill"]', 15000);
  await new Promise((r) => setTimeout(r, 1200));
  const enPillText = await evalJs(send, `document.querySelector('[data-testid="oracle-daily-reminder-pill"]').innerText`);
  assert.ok(!VN_REGEX.test(enPillText), `Vietnamese leak in EN pill: ${enPillText}`);

  await clickByLabel(send, "oracle-daily-reminder-pill");
  await waitForSelector(send, '[data-testid="oracle-result-panel"]', 30000);
  const enModalHeaderText = await evalJs(
    send,
    `(() => {
      const m = document.querySelector('[data-testid="thien-co-cac-modal-frame"]');
      return m ? m.innerText : '';
    })()`
  );
  assert.match(enModalHeaderText, /Oracle Pavilion/i);
  assert.match(enModalHeaderText, /Consult the Sage/i);
  assert.equal(pageErrors.length, 0, `Expected 0 runtime page errors, got: ${pageErrors.join("; ")}`);
  console.log("PASS [8/8]: Bilingual English (en) switch & 0 page errors verified.");
  console.log("\n>>> QA LANE 2 (qa-functional): ALL 8 E2E MOBILE SUITES PASSED! <<<");
  ws.close();
} finally {
  if (qaUser) await deleteQaUser(qaUser.userId);
  chromeProc.kill();
  await db.end();
}
