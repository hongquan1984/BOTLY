import { spawn } from 'node:child_process';
import fs from 'node:fs';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const targetBase = 'http://127.0.0.1:8081';
const port = 9346;

async function run() {
  const chrome = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=390,844',
    '--hide-scrollbars',
    'about:blank'
  ], { stdio: 'ignore' });

  let pageWsUrl = null;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) { pageWsUrl = page.webSocketDebuggerUrl; break; }
      }
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }

  if (!pageWsUrl) {
    console.error('Failed to connect to Chrome CDP');
    chrome.kill();
    process.exit(1);
  }

  const ws = new WebSocket(pageWsUrl);
  await new Promise(r => ws.onopen = r);
  let id = 1;
  const map = new Map();
  ws.onmessage = e => {
    try {
      const m = JSON.parse(e.data);
      if (m.id && map.has(m.id)) {
        map.get(m.id)(m);
        map.delete(m.id);
      }
    } catch {}
  };
  const send = (method, params = {}) => new Promise(res => {
    const mid = id++;
    map.set(mid, r => res(r.result));
    ws.send(JSON.stringify({ id: mid, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  const vnRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

  async function inspectPageText(url, lang) {
    // Set localStorage locale
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        localStorage.setItem('@healthclues_locale', '${lang}');
        localStorage.setItem('healthclues_locale', '${lang}');
        localStorage.setItem('healthclues-onboarding-completed', 'true');
        localStorage.setItem('healthclues-mobile-session', JSON.stringify({
          access_token: 'test-qa-token',
          user: { id: 'qa-user-1', email: 'qa@healthclues.local' }
        }));
      `
    });

    await send('Page.navigate', { url });
    await new Promise(r => setTimeout(r, 3000));

    const evalRes = await send('Runtime.evaluate', {
      expression: `(() => {
        // Collect visible text snippets
        const elements = Array.from(document.querySelectorAll('*'));
        const directTexts = [];
        elements.forEach(el => {
          if (el.children.length === 0 && el.innerText && el.innerText.trim().length > 0) {
            directTexts.push(el.innerText.trim());
          }
          if (el.placeholder) directTexts.push(el.placeholder.trim());
          if (el.getAttribute('aria-label')) directTexts.push(el.getAttribute('aria-label').trim());
        });
        const fullText = document.body.innerText || '';
        return {
          directTexts: Array.from(new Set(directTexts)),
          fullTextSnippet: fullText.slice(0, 800)
        };
      })()`,
      returnByValue: true
    });

    const val = evalRes.result?.value || {};
    const texts = val.directTexts || [];
    const vnTextsInEn = lang === 'en' ? texts.filter(t => vnRegex.test(t)) : [];

    return {
      url,
      lang,
      sampleTexts: texts.slice(0, 10),
      vnCountWhenEn: vnTextsInEn.length,
      vnTextsWhenEn: vnTextsInEn,
      fullTextSnippet: val.fullTextSnippet
    };
  }

  console.log('--- TESTING /login in English (en) ---');
  const loginEn = await inspectPageText(`${targetBase}/login`, 'en');
  console.log('Login in EN:', {
    vnCountWhenEn: loginEn.vnCountWhenEn,
    vnTextsWhenEn: loginEn.vnTextsWhenEn.slice(0, 10)
  });

  console.log('\n--- TESTING /register in English (en) ---');
  const regEn = await inspectPageText(`${targetBase}/register`, 'en');
  console.log('Register in EN:', {
    vnCountWhenEn: regEn.vnCountWhenEn,
    vnTextsWhenEn: regEn.vnTextsWhenEn.slice(0, 10)
  });

  console.log('\n--- TESTING /profile in English (en) ---');
  const profileEn = await inspectPageText(`${targetBase}/profile`, 'en');
  console.log('Profile in EN:', {
    vnCountWhenEn: profileEn.vnCountWhenEn,
    vnTextsWhenEn: profileEn.vnTextsWhenEn.slice(0, 10)
  });

  ws.close();
  chrome.kill();
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
