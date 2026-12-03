import { spawn } from 'node:child_process';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const targetUrl = 'http://localhost:5174/';
const port = 9336;

async function main() {
  const chrome = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=390,844',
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

  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });

  await new Promise(r => setTimeout(r, 3000));

  async function evaluate(expression) {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true });
    return res.result ? res.result.value : null;
  }

  console.log('--- TEST 1: Kiểm tra các phần tử UI hiện diện ---');
  const uiCheck = await evaluate(`({
    hasTopHud: !!document.querySelector('.top-hud') || document.body.innerText.includes('Streak') || document.body.innerText.includes('350'),
    hasBottomDock: document.body.innerText.includes('Thế Giới') && document.body.innerText.includes('Hành Trình'),
    hasLumiBubble: document.body.innerText.includes('LUMI'),
    pinsCount: document.querySelectorAll('.floating-poi-pin').length
  })`);
  console.log('UI Check:', uiCheck);

  console.log('--- TEST 2: Thao tác Tab Bottom Dock ---');
  const tabSwitch = await evaluate(`(() => {
    const buttons = Array.from(document.querySelectorAll('button')).filter(b => b.innerText.includes('Hành Trình'));
    if (buttons.length > 0) {
      buttons[0].click();
      return { clicked: true, text: buttons[0].innerText };
    }
    return { clicked: false };
  })()`);
  console.log('Tab Switch to Hành Trình:', tabSwitch);

  console.log('--- TEST 3: Click thử POI pin và đóng Modal ---');
  const poiModalTest = await evaluate(`(() => {
    const pin = document.querySelector('.floating-poi-pin');
    if (!pin) return { error: 'No pin found' };
    pin.click();
    const modalBefore = document.body.innerText.includes('Đóng') || document.body.innerText.includes('×');
    return { pinText: pin.innerText, modalOpened: modalBefore };
  })()`);
  console.log('POI Modal Open:', poiModalTest);

  console.log('--- TEST 4: Thao tác xoay vuốt (Drag) trên Canvas ---');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 195, y: 400, button: 'left' });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 280, y: 390, button: 'left' });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 280, y: 390, button: 'left' });
  await new Promise(r => setTimeout(r, 500));
  console.log('Drag interaction dispatched successfully.');

  console.log('--- TEST 5: Thao tác cuộn / Zoom wheel ---');
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 400, deltaX: 0, deltaY: 100 });
  await new Promise(r => setTimeout(r, 500));
  console.log('Zoom interaction dispatched successfully.');

  ws.close();
  chrome.kill();
  console.log('All interaction tests executed successfully.');
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
