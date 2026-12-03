import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const targetUrl = 'http://localhost:5174/';
const port = 9337;

async function run() {
  console.log('Launching headless Chrome...');
  const chrome = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=390,844',
    '--hide-scrollbars',
    targetUrl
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
    throw new Error('Failed to connect to page');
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

  // 1. Mobile Portrait 390x844
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  console.log('Waiting 5s for 3D assets to load (390x844)...');
  await new Promise(r => setTimeout(r, 5000));

  console.log('Capturing 390x844 screenshot...');
  const snapPortrait = await send('Page.captureScreenshot', { format: 'png' });
  const pathPortrait = path.resolve('D:/botly/App/GameStudio/reports/3dhome-overhaul-390x844.png');
  fs.writeFileSync(pathPortrait, Buffer.from(snapPortrait.data, 'base64'));
  console.log(`Saved portrait to ${pathPortrait} (${fs.statSync(pathPortrait).size} bytes)`);

  // Test interactions on Portrait
  console.log('--- TEST: Nút âm thanh TopHud ---');
  const soundTest = await evaluate(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('🔊') || b.innerText.includes('🔇'));
    if (!btn) return { found: false };
    const before = btn.innerText;
    btn.click();
    const after = btn.innerText;
    btn.click(); // revert
    return { found: true, before, after };
  })()`);
  console.log('Sound Button:', soundTest);

  console.log('--- TEST: Click 3 POI pins và kiểm tra Modal ---');
  const poiResults = [];
  for (const id of ['herbal', 'detective', 'well']) {
    const res = await evaluate(`(() => {
      const pins = Array.from(document.querySelectorAll('.floating-poi-pin'));
      const pin = pins.find(p => p.getAttribute('aria-label')?.includes('${id}') || p.innerText.toLowerCase().includes('${id}') || ('${id}' === 'herbal' && p.innerText.includes('Thảo Mộc')) || ('${id}' === 'detective' && p.innerText.includes('Phá Án')) || ('${id}' === 'well' && p.innerText.includes('Suối Nguồn')));
      if (!pin) return { id: '${id}', found: false };
      pin.click();
      const modalOpen = !!document.querySelector('.poi-modal') || document.body.innerText.includes('Đóng') || document.body.innerText.includes('×');
      // close modal
      const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText === '×' || b.innerText.includes('Đóng'));
      if (closeBtn) closeBtn.click();
      return { id: '${id}', found: true, label: pin.innerText.replace(/\\n/g, ' '), modalOpen };
    })()`);
    poiResults.push(res);
    await new Promise(r => setTimeout(r, 400));
  }
  console.log('POI Pins Test:', poiResults);

  console.log('--- TEST: 4 Tab Bottom Dock ---');
  const dockTabs = ['Thế Giới', 'Hành Trình', 'Túi Đồ', 'Cá Nhân'];
  const tabResults = [];
  for (const t of dockTabs) {
    const res = await evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('${t}'));
      if (!btn) return { tab: '${t}', found: false };
      btn.click();
      return { tab: '${t}', found: true, text: btn.innerText.replace(/\\n/g, ' ') };
    })()`);
    tabResults.push(res);
    await new Promise(r => setTimeout(r, 300));
  }
  console.log('Dock Tabs Test:', tabResults);

  // Return to Thế Giới
  await evaluate(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Thế Giới'));
    if (btn) btn.click();
  })()`);

  // 2. Tablet / Desktop Landscape 1024x768
  console.log('Switching to 1024x768 viewport...');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1024,
    height: 768,
    deviceScaleFactor: 2,
    mobile: false
  });
  await new Promise(r => setTimeout(r, 2000));

  console.log('Capturing 1024x768 screenshot...');
  const snapTablet = await send('Page.captureScreenshot', { format: 'png' });
  const pathTablet = path.resolve('D:/botly/App/GameStudio/reports/3dhome-overhaul-1024x768.png');
  fs.writeFileSync(pathTablet, Buffer.from(snapTablet.data, 'base64'));
  console.log(`Saved tablet to ${pathTablet} (${fs.statSync(pathTablet).size} bytes)`);

  ws.close();
  chrome.kill();
  console.log('All tests and captures completed successfully.');
  process.exit(0);
}

run().catch(err => {
  console.error('Test run failed:', err);
  process.exit(1);
});
