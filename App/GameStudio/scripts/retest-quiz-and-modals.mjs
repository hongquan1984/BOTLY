import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9352;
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

async function getAllInnerTexts(send) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => (document.body?.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean))()`,
    returnByValue: true,
  });
  return res.result?.value || [];
}

async function clickRoleButton(send, textSubstring) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const btns = Array.from(document.querySelectorAll('[role="button"], button, a'));
      const target = btns.find(e => e.innerText && e.innerText.trim().includes(${JSON.stringify(textSubstring)}));
      if (target) { target.click(); return true; }
      return false;
    })()`,
    returnByValue: true,
  });
  return res.result?.value || false;
}

function filterVn(texts) {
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

  const out = {};
  try {
    // Test Quiz steps
    const { ws, send } = await createPage('en', false);
    await send('Page.navigate', { url: `${BASE_URL}/(onboarding)/quiz` });
    await new Promise(r => setTimeout(r, 3000));

    const step0 = await getAllInnerTexts(send);
    out.quiz_initial_with_en_storage = {
      vnCount: filterVn(step0).length,
      samples: filterVn(step0).slice(0, 5),
    };

    const clickedEnglishBtn = await clickRoleButton(send, 'English');
    await new Promise(r => setTimeout(r, 800));
    const afterEnBtn = await getAllInnerTexts(send);
    out.quiz_after_click_english = {
      clickedEnglishBtn,
      vnCount: filterVn(afterEnBtn).length,
      vnSamples: filterVn(afterEnBtn),
      enSamples: afterEnBtn.slice(0, 8),
    };

    // Click Start Journey (+50 EXP)
    const clickedStart = await clickRoleButton(send, 'Start Journey');
    await new Promise(r => setTimeout(r, 1200));
    const storyStep = await getAllInnerTexts(send);
    out.quiz_story_intro = {
      clickedStart,
      vnCount: filterVn(storyStep).length,
      vnSamples: filterVn(storyStep),
      samples: storyStep.slice(0, 8),
    };

    // Click continue/explore on story intro if present
    const clickedStoryNext = await clickRoleButton(send, 'Explore');
    if (!clickedStoryNext) await clickRoleButton(send, 'Continue');
    await new Promise(r => setTimeout(r, 1200));
    const mapOrDiscovery = await getAllInnerTexts(send);
    out.quiz_next_step = {
      vnCount: filterVn(mapOrDiscovery).length,
      vnSamples: filterVn(mapOrDiscovery),
      samples: mapOrDiscovery.slice(0, 8),
    };

    ws.close();

    // Test Inventory Tabs (Sounds, Breathing) in EN
    const inv = await createPage('en', true);
    await inv.send('Page.navigate', { url: `${BASE_URL}/(game)/inventory` });
    await new Promise(r => setTimeout(r, 3000));
    await clickRoleButton(inv.send, 'Sounds (');
    await new Promise(r => setTimeout(r, 800));
    const soundsTexts = await getAllInnerTexts(inv.send);
    await clickRoleButton(inv.send, 'Breathing (');
    await new Promise(r => setTimeout(r, 800));
    const breathTexts = await getAllInnerTexts(inv.send);
    out.inventory_tabs_en = {
      soundsVnCount: filterVn(soundsTexts).length,
      soundsVnSamples: filterVn(soundsTexts),
      breathVnCount: filterVn(breathTexts).length,
      breathVnSamples: filterVn(breathTexts),
    };
    inv.ws.close();

    console.log(JSON.stringify(out, null, 2));
  } finally {
    chrome.kill();
    process.exit(0);
  }
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
