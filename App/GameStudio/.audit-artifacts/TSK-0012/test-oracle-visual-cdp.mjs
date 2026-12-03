import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import net from "node:net";
import { Client } from "pg";

const BASE_URL = "http://127.0.0.1:8081";
const SUPABASE_BASE = "http://127.0.0.1:54321";
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const SHOTS_DIR = "D:/botly/App/GameStudio/.audit-artifacts/TSK-0012/screenshots";
mkdirSync(SHOTS_DIR, { recursive: true });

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

async function createRealQaSession(initialCoins = 1250) {
  const email = `qa-vis-${Date.now()}-${Math.floor(Math.random() * 10000)}@healthclues.local`;
  const password = `QaVis!${randomUUID()}`;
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
  assert.ok(createRes.ok && created.id);
  const loginRes = await fetch(`${SUPABASE_BASE}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const session = await loginRes.json();
  await db.query("select public.healthclues_adjust_mobile_wallet_v1($1, $2)", [created.id, initialCoins]);
  return {
    userId: created.id,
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
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });
  let id = 1;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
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
  return { ws, send };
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
  throw new Error(`Timeout waiting for ${selector}`);
}

async function setInput(send, label, value) {
  await evalJs(
    send,
    `(() => {
      const el = document.querySelector('[data-testid="${label}"]') || document.querySelector('[aria-label="${label}"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    })()`
  );
}

async function click(send, label) {
  await evalJs(
    send,
    `(() => {
      const el = document.querySelector('[data-testid="${label}"]') || document.querySelector('[aria-label="${label}"]');
      el.click();
    })()`
  );
}

async function snap(send, fileName) {
  const res = await send("Page.captureScreenshot", { format: "png", quality: 92 });
  writeFileSync(`${SHOTS_DIR}/${fileName}`, Buffer.from(res.data, "base64"));
  console.log(`Captured ${fileName}`);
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

const profileDir = "D:/botly/App/GameStudio/.audit-artifacts/TSK-0012/cdp-visual";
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
  console.log("=== QA LANE 3 (qa-visual-device): Portrait 390x844 & Landscape 844x390 Visual Audit ===");
  qaUser = await createRealQaSession(1250);
  const { ws, send } = await setupCdpClient(debugPort);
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
      localStorage.setItem('@healthclues_locale', 'vi');
      localStorage.setItem('healthclues_locale', 'vi');
      localStorage.setItem('healthclues-mobile-session', ${JSON.stringify(JSON.stringify(qaUser.sessionObj))});
      localStorage.setItem('healthclues-onboarding-completed', 'true');
      localStorage.setItem('healthclues-village-cinematic-tour-v1', 'true');
      localStorage.setItem('healthclues-interactive-spotlight-tour-v4', 'true');
      localStorage.setItem('healthclues-post-tour-roadmap-reviewed-v1', 'true');
    `,
  });

  // 1. Portrait World 2.5D + Reminder Pill + Layout Check
  await send("Page.navigate", { url: `${BASE_URL}/world` });
  await waitForSelector(send, '[data-testid="oracle-daily-reminder-pill"]', 20000);
  await new Promise((r) => setTimeout(r, 1200));

  const pillPos = await evalJs(
    send,
    `(() => {
      const el = document.querySelector('[data-testid="oracle-daily-reminder-pill"]');
      const p = el.getBoundingClientRect();
      const topHit = document.elementFromPoint(p.left + p.width / 2, p.top + p.height / 2);
      const visible = Boolean(topHit && (el === topHit || el.contains(topHit)));
      return { top: p.top, bottom: p.bottom, left: p.left, right: p.right, width: p.width, height: p.height, visible };
    })()`
  );
  assert.ok(pillPos.top >= 40 && pillPos.right <= 390 && pillPos.visible, `Reminder pill obscured or invalid bounds: ${JSON.stringify(pillPos)}`);
  await snap(send, "qa_visual_01_world_reminder_portrait.png");

  // 2. Portrait Onboarding Modal
  await click(send, "oracle-daily-reminder-pill");
  await waitForSelector(send, '[data-testid="oracle-input-name"]');
  await new Promise((r) => setTimeout(r, 700));
  await snap(send, "qa_visual_02_onboarding_portrait.png");

  // 3. Submit -> Fullscreen Video Loading
  await setInput(send, "oracle-input-name", "Nguyễn Hồng Quân");
  await setInput(send, "oracle-input-birthdate", "1998-09-12");
  await setInput(send, "oracle-input-birthtime", "09:30");
  await click(send, "oracle-unlock-btn");
  await waitForSelector(send, '[data-testid="oracle-video-layer"]');
  await new Promise((r) => setTimeout(r, 500));
  await snap(send, "qa_visual_03_video_fullscreen_portrait.png");

  // 4. Natal 74% Slide-Up Popup
  await waitForSelector(send, '[data-testid="oracle-popup-proceed-daily-btn"]', 10000);
  await new Promise((r) => setTimeout(r, 900));
  await snap(send, "qa_visual_04_natal_popup_portrait.png");

  // 5. Daily Fortune Tab (+20 Xu Claimed)
  await click(send, "oracle-popup-proceed-daily-btn");
  await new Promise((r) => setTimeout(r, 900));
  await snap(send, "qa_visual_05_daily_tab_portrait.png");

  // 6. Ask Deep Bát Tự -> Q&A 74% Popup
  await setInput(
    send,
    "oracle-ask-input",
    "Công việc tháng sau của tôi thế nào?"
  );
  await click(send, "oracle-ask-submit-btn");
  await waitForSelector(send, '[data-testid="oracle-popup-reading-text"]', 35000);
  await new Promise((r) => setTimeout(r, 900));
  await snap(send, "qa_visual_06_ask_popup_portrait.png");

  // 7. Landscape 844x390 Audit (Rotate during open modal!)
  await send("Emulation.setDeviceMetricsOverride", {
    width: 844,
    height: 390,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await new Promise((r) => setTimeout(r, 600));
  const landscapeCheck = await evalJs(
    send,
    `(() => {
      const f = document.querySelector('[data-testid="thien-co-cac-modal-frame"]').getBoundingClientRect();
      const btn = document.querySelector('[data-testid="oracle-popup-understood-btn"]').getBoundingClientRect();
      return { frameH: f.height, btnBottom: btn.bottom, fits: btn.bottom <= 390 };
    })()`
  );
  assert.ok(landscapeCheck.fits, `Landscape CTA button clipped: ${JSON.stringify(landscapeCheck)}`);
  await snap(send, "qa_visual_07_popup_landscape.png");

  // Close & check Landscape World 2.5D
  await click(send, "oracle-popup-understood-btn");
  await new Promise((r) => setTimeout(r, 400));
  await click(send, "oracle-close-btn");
  await new Promise((r) => setTimeout(r, 500));
  await snap(send, "qa_visual_08_world_landscape.png");

  // 8. Return Portrait + Daily Care Reminder Card
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await send("Page.navigate", { url: `${BASE_URL}/daily-care` });
  await waitForSelector(send, '[data-testid="daily-care-oracle-card"]', 15000);
  await new Promise((r) => setTimeout(r, 800));
  await snap(send, "qa_visual_09_daily_care_portrait.png");

  console.log(">>> QA LANE 3 (qa-visual-device): ALL PORTRAIT & LANDSCAPE SCREENSHOTS & GEOMETRY CHECKS PASSED! <<<");
  ws.close();
} finally {
  if (qaUser) await deleteQaUser(qaUser.userId);
  chromeProc.kill();
  await db.end();
}
