import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9355;
const BASE_URL = 'http://127.0.0.1:8081';
const VN_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

async function waitForCdp(port, retries = 20) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise(r => setTimeout(r, 400));
  }
  throw new Error('CDP did not start in time');
}

async function connectPage(locale = 'vi', extraInit = '') {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  const list = await res.json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 1;
  const map = new Map();
  const pageErrors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') {
      pageErrors.push(m.params?.exceptionDetails?.text || 'Runtime exception');
    }
    if (m.id && map.has(m.id)) {
      map.get(m.id)(m);
      map.delete(m.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise(resolve => {
      const mid = id++;
      map.set(mid, r => resolve(r.result));
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.setItem('@healthclues_locale', '${locale}');
      localStorage.setItem('healthclues_locale', '${locale}');
      localStorage.setItem('healthclues-mobile-session', JSON.stringify({
        access_token: 'qa-test-token',
        user: { id: 'qa-user-lumi-1', email: 'qa@healthclues.local' }
      }));
      localStorage.setItem('healthclues-onboarding-completed', 'true');
      localStorage.setItem('healthclues-village-cinematic-tour-v1', 'true');
      localStorage.setItem('healthclues-interactive-spotlight-tour-v4', 'true');
      ${extraInit}
    `,
  });
  return { ws, send, pageErrors };
}

async function evalJs(send, expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true });
  return res?.result?.value;
}

async function setReactInput(send, ariaLabel, value) {
  return evalJs(
    send,
    `(() => {
      const el = document.querySelector('[aria-label="${ariaLabel}"]') || document.querySelector('input[aria-label="${ariaLabel}"]');
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`
  );
}

async function clickAria(send, ariaLabel) {
  return evalJs(
    send,
    `(() => {
      const el = document.querySelector('[aria-label="${ariaLabel}"]');
      if (!el) return false;
      el.click();
      return true;
    })()`
  );
}

async function clickButtonText(send, text) {
  return evalJs(
    send,
    `(() => {
      const btns = Array.from(document.querySelectorAll('[role="button"], button'));
      const t = btns.find(b => b.innerText && b.innerText.trim().includes(${JSON.stringify(text)}));
      if (!t) return false;
      t.click();
      return true;
    })()`
  );
}

async function run() {
  const userDataDir = path.join(os.tmpdir(), `chrome-qa-${PORT}`);
  const chrome = spawn(chromePath, [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--headless=new',
    '--no-sandbox',
    '--window-size=390,844',
    'about:blank',
  ]);
  await waitForCdp(PORT);
  const report = {};

  try {
    // 1. VI Flow on /world -> Nickname -> Step 1 -> Gout Reply -> Step 2 -> Add to Journey -> Verify Journey
    {
      const { ws, send, pageErrors } = await connectPage('vi', `
        Object.keys(localStorage).forEach(k => {
          if (k.includes('lumi') || k.includes('goals')) localStorage.removeItem(k);
        });
      `);
      await send('Page.navigate', { url: `${BASE_URL}/(game)/world` });
      await new Promise(r => setTimeout(r, 3500));

      // Click Lumi trigger if modal isn't open yet
      const hasNickInputInitial = await evalJs(send, `!!document.querySelector('[aria-label="lumi-nickname-input"]')`);
      if (!hasNickInputInitial) {
        await clickAria(send, 'Trợ lý Lumi hướng dẫn');
        await new Promise(r => setTimeout(r, 800));
      }

      const stateNick = await evalJs(send, `({
        hasNickInput: !!document.querySelector('[aria-label="lumi-nickname-input"]'),
        hasSuggestionCard: !!document.querySelector('[aria-label="lumi-suggestion-card"]'),
        bodyText: document.body.innerText.includes('Làng Mây')
      })`);

      await setReactInput(send, 'lumi-nickname-input', 'Minh Anh');
      await new Promise(r => setTimeout(r, 300));
      await clickAria(send, 'lumi-save-nickname-btn');
      await new Promise(r => setTimeout(r, 1200));

      const stateStep1 = await evalJs(send, `({
        hasNickInput: !!document.querySelector('[aria-label="lumi-nickname-input"]'),
        hasReplyInput: !!document.querySelector('[aria-label="lumi-reply-input"]'),
        maxLength: document.querySelector('[aria-label="lumi-reply-input"]')?.getAttribute('maxlength'),
        hasSuggestionCard: !!document.querySelector('[aria-label="lumi-suggestion-card"]'),
        greetsNickname: document.body.innerText.includes('Minh Anh'),
        hasLaterBtn: document.body.innerText.includes('Để sau'),
        hasTourBtn: document.body.innerText.includes('Bật hướng dẫn từng bước'),
        hasChip: !!document.querySelector('[aria-label^="lumi-chip-"]')
      })`);

      // Reply with gout symptom
      await setReactInput(send, 'lumi-reply-input', 'Mình hơi đau khớp ngón chân, sợ bị gout');
      await new Promise(r => setTimeout(r, 300));
      await clickAria(send, 'Gửi');
      await new Promise(r => setTimeout(r, 1200));

      const stateStep2 = await evalJs(send, `({
        hasReplyInput: !!document.querySelector('[aria-label="lumi-reply-input"]'),
        hasSuggestionCard: !!document.querySelector('[aria-label="lumi-suggestion-card"]'),
        hasAddBtn: !!document.querySelector('[aria-label="lumi-add-to-journey-btn"]'),
        hasDoneBtn: !!document.querySelector('[aria-label="lumi-done-play-btn"]'),
        mentionsName: document.body.innerText.includes('Minh Anh')
      })`);

      await clickAria(send, 'lumi-add-to-journey-btn');
      await new Promise(r => setTimeout(r, 1000));
      const addedText = await evalJs(send, `document.querySelector('[aria-label="lumi-add-to-journey-btn"]')?.innerText || ''`);

      await clickAria(send, 'lumi-done-play-btn');
      await new Promise(r => setTimeout(r, 600));
      const modalClosed = await evalJs(send, `!document.querySelector('[aria-label="lumi-done-play-btn"]')`);

      // Test Urgent Red-Flag Guard (AC-LUMI-SAF-01)
      await clickAria(send, 'Trợ lý Lumi hướng dẫn');
      await new Promise(r => setTimeout(r, 800));
      const skippedNicknameOnReopen = await evalJs(send, `!document.querySelector('[aria-label="lumi-nickname-input"]') && !!document.querySelector('[aria-label="lumi-reply-input"]')`);
      await setReactInput(send, 'lumi-reply-input', 'đau ngực dữ dội và khó thở');
      await new Promise(r => setTimeout(r, 300));
      await clickAria(send, 'Gửi');
      await new Promise(r => setTimeout(r, 1000));
      const redFlagResult = await evalJs(send, `({
        hasUrgentNotice: document.body.innerText.toLowerCase().includes('lưu ý an toàn y tế') || document.body.innerText.includes('115') || document.body.innerText.includes('⚠️'),
        hasAddBtn: !!document.querySelector('[aria-label="lumi-add-to-journey-btn"]')
      })`);
      await clickAria(send, 'lumi-done-play-btn');
      await new Promise(r => setTimeout(r, 500));

      // Navigate to Journey to verify persisted habit
      await send('Page.navigate', { url: `${BASE_URL}/(game)/journey` });
      await new Promise(r => setTimeout(r, 2500));
      const journeyHasGoutHabit = await evalJs(send, `document.body.innerText.includes('nước') || document.body.innerText.includes('acid uric') || document.body.innerText.includes('Lumi')`);

      // Navigate to Profile to verify Nickname + Reset Memory
      await send('Page.navigate', { url: `${BASE_URL}/(game)/profile` });
      await new Promise(r => setTimeout(r, 2500));
      const profileLumiVi = await evalJs(send, `({
        hasSection: document.body.innerText.toLowerCase().includes('đồng hành cùng lumi'),
        hasNicknameLabel: document.body.innerText.includes('Tên thân mật'),
        hasResetBtn: document.body.innerText.includes('Làm mới trí nhớ Lumi'),
        levelText: document.body.innerText.match(/Cấp \\d+ · \\d+ EXP/)?.[0] || null
      })`);

      report.vi_lumi_e2e = {
        stateNick,
        stateStep1,
        stateStep2,
        addedText,
        modalClosed,
        skippedNicknameOnReopen,
        redFlagResult,
        journeyHasGoutHabit,
        profileLumiVi,
        pageErrors,
      };
      ws.close();
    }

    // 2. EN Flow on /world & /profile (AC-LUMI-I18N-01)
    {
      const { ws, send, pageErrors } = await connectPage('en', `
        Object.keys(localStorage).forEach(k => {
          if (k.includes('lumi')) localStorage.removeItem(k);
        });
      `);
      await send('Page.navigate', { url: `${BASE_URL}/(game)/world` });
      await new Promise(r => setTimeout(r, 3000));
      const hasNick = await evalJs(send, `!!document.querySelector('[aria-label="lumi-nickname-input"]')`);
      if (!hasNick) {
        await clickAria(send, 'Lumi Companion');
        await new Promise(r => setTimeout(r, 800));
      }
      const nickTextsEn = await evalJs(send, `(document.body.innerText || '').split('\\n').map(s=>s.trim()).filter(Boolean)`);
      await setReactInput(send, 'lumi-nickname-input', 'Alex');
      await new Promise(r => setTimeout(r, 200));
      await clickAria(send, 'lumi-save-nickname-btn');
      await new Promise(r => setTimeout(r, 1000));
      const step1TextsEn = await evalJs(send, `(document.body.innerText || '').split('\\n').map(s=>s.trim()).filter(Boolean)`);

      await setReactInput(send, 'lumi-reply-input', 'My toe joint hurts, worried about gout');
      await new Promise(r => setTimeout(r, 200));
      await clickAria(send, 'Send');
      await new Promise(r => setTimeout(r, 1000));
      const step2TextsEn = await evalJs(send, `(document.body.innerText || '').split('\\n').map(s=>s.trim()).filter(Boolean)`);

      const vnInEnLumi = [...nickTextsEn, ...step1TextsEn, ...step2TextsEn].filter(t => VN_REGEX.test(t) && t !== 'Tiếng Việt');

      await send('Page.navigate', { url: `${BASE_URL}/(game)/profile` });
      await new Promise(r => setTimeout(r, 2500));
      const profileTextsEn = await evalJs(send, `(document.body.innerText || '').split('\\n').map(s=>s.trim()).filter(Boolean)`);
      const vnInEnProfile = profileTextsEn.filter(t => VN_REGEX.test(t) && t !== 'Tiếng Việt');

      report.en_lumi_i18n = {
        vnCountLumi: vnInEnLumi.length,
        vnSamplesLumi: vnInEnLumi.slice(0, 10),
        hasEnCard: step2TextsEn.some(t => t.toLowerCase().includes("lumi's suggestion today")),
        hasEnAddBtn: !!await evalJs(send, `document.querySelector('[aria-label="lumi-add-to-journey-btn"]')?.innerText?.includes('Add to Journey')`),
        vnCountProfile: vnInEnProfile.length,
        hasEnProfileLumi: profileTextsEn.some(t => t.toLowerCase().includes('lumi companion')) && profileTextsEn.some(t => t.includes('Reset Lumi Memory')),
        pageErrors,
      };
      ws.close();
    }

    // 3. Non-regression smoke on /login, /home, /daily-care, /inventory
    {
      const nonReg = {};
      for (const r of ['/login', '/(game)/home', '/(game)/daily-care', '/(game)/inventory']) {
        const { ws, send, pageErrors } = await connectPage('en');
        await send('Page.navigate', { url: `${BASE_URL}${r}` });
        await new Promise(res => setTimeout(res, 2200));
        const len = await evalJs(send, `(document.body.innerText || '').trim().length`);
        nonReg[r] = { renderedChars: len, pageErrors };
        ws.close();
      }
      report.non_regression = nonReg;
    }

    console.log(JSON.stringify(report, null, 2));
  } finally {
    chrome.kill();
    process.exit(0);
  }
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
