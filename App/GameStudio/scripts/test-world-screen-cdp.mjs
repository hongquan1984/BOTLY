import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const targetUrl = 'http://127.0.0.1:8081/';
const port = 9341;

async function run() {
  console.log('Launching headless Chrome for world screen testing...');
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

  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });

  console.log('Setting auth & onboarding state in localStorage...');
  await evaluate(`(() => {
    localStorage.setItem('healthclues-onboarding-completed', 'true');
    localStorage.setItem('healthclues-mobile-session', JSON.stringify({
      access_token: 'test-qa-token',
      user: { id: 'qa-user-1', email: 'qa@healthclues.local' }
    }));
  })()`);

  console.log('Navigating to /(game)/world...');
  await send('Page.navigate', { url: 'http://127.0.0.1:8081/(game)/world' });

  console.log('Waiting 6s for World screen and 3D Diorama to initialize...');
  await new Promise(r => setTimeout(r, 6000));

  console.log('Checking World DOM elements...');
  const worldDom = await evaluate(`({
    url: window.location.href,
    title: document.title,
    bodyText: document.body.innerText.slice(0, 400),
    hasCanvas: !!document.querySelector('canvas'),
    canvasCount: document.querySelectorAll('canvas').length,
    speechPinsCount: document.querySelectorAll('.speech-bubble-pin').length,
    speechPins: Array.from(document.querySelectorAll('.speech-bubble-pin')).map(p => p.innerText.replace(/\\n/g, ' ')),
    buttons: Array.from(document.querySelectorAll('button')).map(b => b.innerText.replace(/\\n/g, ' ')).filter(Boolean)
  })`);
  console.log('World DOM:', JSON.stringify(worldDom, null, 2));

  console.log('Capturing real World screen on mobile portrait (390x844)...');
  const snapPortrait = await send('Page.captureScreenshot', { format: 'png' });
  const pathPortrait = path.resolve('D:/botly/App/GameStudio/reports/healthclues-mobile-world3d-real-390x844.png');
  fs.writeFileSync(pathPortrait, Buffer.from(snapPortrait.data, 'base64'));
  console.log(`Saved portrait to ${pathPortrait} (${fs.statSync(pathPortrait).size} bytes)`);

  // Test clicking speech bubble pins on real world screen
  console.log('--- TEST: Click speech bubble pins on World screen ---');
  const clickTest = await evaluate(`(() => {
    const pins = Array.from(document.querySelectorAll('.speech-bubble-pin'));
    return pins.map(p => {
      const text = p.innerText.replace(/\\n/g, ' ');
      p.click();
      return { text, clicked: true };
    });
  })()`);
  console.log('Pins Clicked:', clickTest);

  await new Promise(r => setTimeout(r, 1500));
  const afterModalText = await evaluate(`document.body.innerText.slice(0, 400)`);
  console.log('DOM text after clicking pin:', afterModalText);

  // Landscape test
  console.log('Switching to landscape (844x390)...');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 844,
    height: 390,
    deviceScaleFactor: 2,
    mobile: true
  });
  await new Promise(r => setTimeout(r, 2000));

  const snapLandscape = await send('Page.captureScreenshot', { format: 'png' });
  const pathLandscape = path.resolve('D:/botly/App/GameStudio/reports/healthclues-mobile-world3d-real-844x390.png');
  fs.writeFileSync(pathLandscape, Buffer.from(snapLandscape.data, 'base64'));
  console.log(`Saved landscape to ${pathLandscape} (${fs.statSync(pathLandscape).size} bytes)`);

  ws.close();
  chrome.kill();
  console.log('World screen QA testing completed.');
  process.exit(0);
}

run().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});
