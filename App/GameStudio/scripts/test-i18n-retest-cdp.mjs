import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = 'http://127.0.0.1:8081';
const port = 9355;

const VN_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

function findVnWords(text) {
  if (!text) return [];
  return text.split(/\s+/).filter(w => VN_REGEX.test(w)).slice(0, 20);
}

async function runSession(locale, mode) {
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
        if (page) {
          pageWsUrl = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }

  if (!pageWsUrl) {
    chrome.kill();
    throw new Error('Failed to connect to Chrome');
  }

  const ws = new WebSocket(pageWsUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });

  let id = 1;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++;
      pending.set(msgId, (res) => {
        if (res.error) reject(new Error(JSON.stringify(res.error)));
        else resolve(res.result);
      });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  async function evaluate(expression) {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true });
    return res.result ? res.result.value : null;
  }

  try {
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });

    if (mode === 'login') {
      await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
          localStorage.clear();
          localStorage.setItem('@healthclues_locale', '${locale}');
        `
      });
      await send('Page.navigate', { url: `${baseUrl}/login` });
      await new Promise(r => setTimeout(r, 4500));

      const info = await evaluate(`({
        url: window.location.href,
        bodyText: document.body.innerText
      })`);

      const snap = await send('Page.captureScreenshot', { format: 'png' });
      const outPath = path.resolve(`D:/botly/App/GameStudio/reports/HEALTHCLUES-MOBILE-2026-11-26-i18n-retest-login-${locale}.png`);
      fs.writeFileSync(outPath, Buffer.from(snap.data, 'base64'));

      return {
        locale,
        mode,
        url: info.url,
        vnLeaks: locale === 'en' ? findVnWords(info.bodyText) : [],
        sampleText: info.bodyText.replace(/\s+/g, ' ').slice(0, 350),
        screenshot: outPath,
        bytes: fs.statSync(outPath).size
      };
    }

    if (mode === 'world') {
      await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
          localStorage.clear();
          localStorage.setItem('@healthclues_locale', '${locale}');
          localStorage.setItem('healthclues-onboarding-completed', 'true');
          localStorage.setItem('healthclues-mobile-session', JSON.stringify({
            access_token: 'test-qa-token',
            user: { id: 'qa-user-1', email: 'qa@healthclues.local' }
          }));
        `
      });
      await send('Page.navigate', { url: `${baseUrl}/` });
      await new Promise(r => setTimeout(r, 6500));

      const worldInfo = await evaluate(`({
        url: window.location.href,
        bodyText: document.body.innerText,
        hasCanvas: !!document.querySelector('canvas'),
        speechPins: Array.from(document.querySelectorAll('.speech-bubble-pin')).map(p => p.innerText.replace(/\\n/g, ' '))
      })`);

      const snapWorld = await send('Page.captureScreenshot', { format: 'png' });
      const outWorld = path.resolve(`D:/botly/App/GameStudio/reports/HEALTHCLUES-MOBILE-2026-11-26-i18n-retest-world-${locale}.png`);
      fs.writeFileSync(outWorld, Buffer.from(snapWorld.data, 'base64'));

      // Try clicking Herbal Garden / Thảo mộc anchor or pin
      const clickedModal = await evaluate(`(() => {
        const candidates = Array.from(document.querySelectorAll('button, [role="button"], div'));
        const target = candidates.find(el => {
          const t = (el.innerText || '').trim();
          return (t === 'Herbal' || t === 'Thảo mộc' || t.includes('Nhà Thảo Mộc') || t.includes('Herbal Garden')) && el.getBoundingClientRect().width > 0;
        });
        if (target) {
          target.click();
          return target.innerText;
        }
        return null;
      })()`);

      await new Promise(r => setTimeout(r, 2000));

      const modalInfo = await evaluate(`({
        bodyText: document.body.innerText
      })`);

      const snapModal = await send('Page.captureScreenshot', { format: 'png' });
      const outModal = path.resolve(`D:/botly/App/GameStudio/reports/HEALTHCLUES-MOBILE-2026-11-26-i18n-retest-modal-${locale}.png`);
      fs.writeFileSync(outModal, Buffer.from(snapModal.data, 'base64'));

      // Also check landscape 844x390 on world
      await send('Emulation.setDeviceMetricsOverride', {
        width: 844,
        height: 390,
        deviceScaleFactor: 2,
        mobile: true
      });
      await new Promise(r => setTimeout(r, 800));
      const landscapeOk = await evaluate(`({
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth
      })`);

      return {
        locale,
        mode,
        url: worldInfo.url,
        hasCanvas: worldInfo.hasCanvas,
        speechPins: worldInfo.speechPins,
        worldVnLeaks: locale === 'en' ? findVnWords(worldInfo.bodyText) : [],
        worldSample: worldInfo.bodyText.replace(/\s+/g, ' ').slice(0, 400),
        worldScreenshot: outWorld,
        worldBytes: fs.statSync(outWorld).size,
        clickedModal,
        modalVnLeaks: locale === 'en' ? findVnWords(modalInfo.bodyText) : [],
        modalSample: modalInfo.bodyText.replace(/\s+/g, ' ').slice(0, 400),
        modalScreenshot: outModal,
        modalBytes: fs.statSync(outModal).size,
        landscapeOk
      };
    }
  } finally {
    ws.close();
    chrome.kill();
    await new Promise(r => setTimeout(r, 500));
  }
}

async function main() {
  const results = [];
  for (const locale of ['en', 'vi']) {
    results.push(await runSession(locale, 'login'));
    results.push(await runSession(locale, 'world'));
  }
  console.log(JSON.stringify(results, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
