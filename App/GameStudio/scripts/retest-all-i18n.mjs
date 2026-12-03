import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9351;
const BASE_URL = 'http://127.0.0.1:8081';
const VN_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

async function waitForCdp(port, retries = 15) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise(r => setTimeout(r, 400));
  }
  throw new Error('CDP did not start in time');
}

async function createPage(locale = 'en', authenticated = false) {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  const list = await res.json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 1;
  const map = new Map();
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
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
      ${
        authenticated
          ? `
        localStorage.setItem('healthclues-mobile-session', JSON.stringify({
          access_token: 'qa-test-token',
          user: { id: 'qa-user-1', email: 'qa@healthclues.local' }
        }));
        localStorage.setItem('healthclues-onboarding-completed', 'true');
      `
          : `
        localStorage.removeItem('healthclues-mobile-session');
        localStorage.removeItem('healthclues-onboarding-completed');
      `
      }
    `,
  });
  return { ws, send };
}

async function getVisibleTexts(send) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const texts = Array.from(document.querySelectorAll('*'))
        .filter(e => e.children.length === 0 && e.innerText && e.innerText.trim().length > 0)
        .map(e => e.innerText.trim());
      return Array.from(new Set(texts));
    })()`,
    returnByValue: true,
  });
  return res.result?.value || [];
}

async function getAllInnerTexts(send) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      return (document.body?.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean);
    })()`,
    returnByValue: true,
  });
  return res.result?.value || [];
}

async function clickByText(send, textSubstring) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const els = Array.from(document.querySelectorAll('div, button, span, a, [role="button"]'));
      const target = els.find(e => e.innerText && e.innerText.trim().includes(${JSON.stringify(textSubstring)}) && e.children.length <= 2);
      if (target) { target.click(); return true; }
      return false;
    })()`,
    returnByValue: true,
  });
  return res.result?.value || false;
}

function filterVn(texts) {
  // Exclude intentional language selector label "Tiếng Việt"
  return texts.filter(t => VN_REGEX.test(t) && t !== 'Tiếng Việt');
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

  const results = {};

  try {
    // 1. Auth: /login in EN & VI
    {
      const { ws, send } = await createPage('en', false);
      await send('Page.navigate', { url: `${BASE_URL}/login` });
      await new Promise(r => setTimeout(r, 3000));
      const texts = await getAllInnerTexts(send);
      // Also test empty submit validation in EN
      await clickByText(send, 'Sign In');
      await new Promise(r => setTimeout(r, 800));
      const textsAfterSubmit = await getAllInnerTexts(send);
      const vn = filterVn([...texts, ...textsAfterSubmit]);
      results.login_en = { totalLines: texts.length, vnCount: vn.length, vnSamples: vn.slice(0, 10) };
      ws.close();
    }

    // 2. Auth: /register in EN
    {
      const { ws, send } = await createPage('en', false);
      await send('Page.navigate', { url: `${BASE_URL}/register` });
      await new Promise(r => setTimeout(r, 3000));
      const texts = await getAllInnerTexts(send);
      const vn = filterVn(texts);
      results.register_en = { totalLines: texts.length, vnCount: vn.length, vnSamples: vn.slice(0, 10) };
      ws.close();
    }

    // 3. Onboarding: /quiz in EN (initial load + clicking English button)
    {
      const { ws, send } = await createPage('en', false);
      await send('Page.navigate', { url: `${BASE_URL}/(onboarding)/quiz` });
      await new Promise(r => setTimeout(r, 3000));
      const initialTexts = await getAllInnerTexts(send);
      const initialVn = filterVn(initialTexts);

      // Click "English" button on welcome screen
      const clickedEn = await clickByText(send, 'English');
      await new Promise(r => setTimeout(r, 1000));
      const afterClickEnTexts = await getAllInnerTexts(send);
      const afterClickEnVn = filterVn(afterClickEnTexts);

      results.quiz_en = {
        initialVnCount: initialVn.length,
        initialVnSamples: initialVn.slice(0, 8),
        clickedEn,
        afterClickEnVnCount: afterClickEnVn.length,
        afterClickEnVnSamples: afterClickEnVn.slice(0, 8),
      };
      ws.close();
    }

    // 4. Game Screens in EN
    const gameRoutes = [
      { key: 'world_en', path: '/(game)/world' },
      { key: 'home_en', path: '/(game)/home' },
      { key: 'journey_en', path: '/(game)/journey' },
      { key: 'daily_care_en', path: '/(game)/daily-care' },
      { key: 'inventory_en', path: '/(game)/inventory' },
      { key: 'profile_en', path: '/(game)/profile' },
    ];

    for (const route of gameRoutes) {
      const { ws, send } = await createPage('en', true);
      await send('Page.navigate', { url: `${BASE_URL}${route.path}` });
      await new Promise(r => setTimeout(r, 3500));
      const texts = await getAllInnerTexts(send);
      const vn = filterVn(texts);
      results[route.key] = {
        totalLines: texts.length,
        vnCount: vn.length,
        vnSamples: vn.slice(0, 12),
        sampleEn: texts.slice(0, 10),
      };
      ws.close();
    }

    // 5. Game Screens in VI (spot check world & profile & login)
    {
      const { ws, send } = await createPage('vi', false);
      await send('Page.navigate', { url: `${BASE_URL}/login` });
      await new Promise(r => setTimeout(r, 2500));
      const texts = await getAllInnerTexts(send);
      results.login_vi = { totalLines: texts.length, hasVn: texts.some(t => VN_REGEX.test(t)), sample: texts.slice(0, 8) };
      ws.close();
    }

    {
      const { ws, send } = await createPage('vi', true);
      await send('Page.navigate', { url: `${BASE_URL}/(game)/profile` });
      await new Promise(r => setTimeout(r, 3000));
      const texts = await getAllInnerTexts(send);
      results.profile_vi = { totalLines: texts.length, hasVn: texts.some(t => VN_REGEX.test(t)), sample: texts.slice(0, 8) };
      ws.close();
    }

    console.log(JSON.stringify(results, null, 2));
  } finally {
    chrome.kill();
  }
}

run().catch(console.error);
