import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = 'http://127.0.0.1:8081';
const port = 9357;

const VN_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

function findVnWords(text) {
  if (!text) return [];
  return text.split(/\s+/).filter(w => VN_REGEX.test(w)).slice(0, 20);
}

async function testModal(locale) {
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

  const ws = new WebSocket(pageWsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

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
      width: 390, height: 844, deviceScaleFactor: 2, mobile: true
    });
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
    await new Promise(r => setTimeout(r, 5500));

    // Dismiss tour modal by clicking Skip / Bỏ qua
    const skipped = await evaluate(`(() => {
      const els = Array.from(document.querySelectorAll('div, button, [role="button"]'));
      const skip = els.find(e => {
        const t = (e.innerText || '').trim();
        return t === 'Skip' || t === 'Bỏ qua' || t.startsWith('Skip') || t.startsWith('Bỏ qua');
      });
      if (skip) { skip.click(); return skip.innerText; }
      return null;
    })()`);
    await new Promise(r => setTimeout(r, 1000));

    // Click Sound anchor then "Walk here" / "Đi tới đây" or Library/Herbs
    const clickedAnchor = await evaluate(`(() => {
      const els = Array.from(document.querySelectorAll('[role="button"], button, div'));
      const target = els.find(e => {
        const t = (e.innerText || '').trim();
        return (t === 'Herbs' || t === 'Thảo mộc') && e.getBoundingClientRect().height > 10 && e.getBoundingClientRect().height < 80;
      });
      if (target) { target.click(); return target.innerText; }
      return null;
    })()`);
    await new Promise(r => setTimeout(r, 600));

    // Click "Walk here" / "Đi tới đây" or "Explore" / "Vào khám phá"
    const clickedWalk = await evaluate(`(() => {
      const els = Array.from(document.querySelectorAll('[role="button"], button, div'));
      const target = els.find(e => {
        const t = (e.innerText || '').trim();
        return t.includes('Walk here') || t.includes('Đi tới đây');
      });
      if (target) { target.click(); return target.innerText; }
      return null;
    })()`);
    await new Promise(r => setTimeout(r, 4000));

    const modalText = await evaluate(`document.body.innerText`);
    const snap = await send('Page.captureScreenshot', { format: 'png' });
    const outPath = path.resolve(`D:/botly/App/GameStudio/reports/HEALTHCLUES-MOBILE-2026-11-26-i18n-retest-modal-${locale}.png`);
    fs.writeFileSync(outPath, Buffer.from(snap.data, 'base64'));

    return {
      locale,
      skipped,
      clickedAnchor,
      clickedWalk,
      vnLeaks: locale === 'en' ? findVnWords(modalText) : [],
      sampleText: modalText.replace(/\s+/g, ' ').slice(0, 500),
      screenshot: outPath,
      bytes: fs.statSync(outPath).size
    };
  } finally {
    ws.close();
    chrome.kill();
    await new Promise(r => setTimeout(r, 500));
  }
}

async function main() {
  const out = [];
  for (const l of ['en', 'vi']) out.push(await testModal(l));
  console.log(JSON.stringify(out, null, 2));
}

main().catch(e => { console.error(e); process.exit(1); });
