import { spawn } from 'node:child_process';

const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--remote-debugging-port=9339', '--headless=new', '--no-sandbox', '--window-size=390,844', 'http://localhost:5174/'
]);

async function main() {
  let pageWsUrl = null;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch('http://127.0.0.1:9339/json/list');
      const list = await res.json();
      const p = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (p) { pageWsUrl = p.webSocketDebuggerUrl; break; }
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  const ws = new WebSocket(pageWsUrl);
  await new Promise(r => ws.onopen = r);
  let id = 1;
  const map = new Map();
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && map.has(m.id)) { map.get(m.id)(m); map.delete(m.id); }
  };
  const send = (method, params = {}) => new Promise(res => {
    const mid = id++;
    map.set(mid, r => res(r.result));
    ws.send(JSON.stringify({ id: mid, method, params }));
  });

  await new Promise(r => setTimeout(r, 3500));

  const testRes = await send('Runtime.evaluate', {
    expression: `(() => {
      const pins = Array.from(document.querySelectorAll('.speech-bubble-pin'));
      return pins.map(p => {
        p.click();
        const modalBefore = document.body.innerText.includes('Đóng') || document.body.innerText.includes('×');
        const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText === '×' || b.innerText.includes('Đóng'));
        if (closeBtn) closeBtn.click();
        return {
          label: p.innerText.replace(/\\n/g, ' '),
          modalOpened: modalBefore
        };
      });
    })()`,
    returnByValue: true
  });

  console.log('POI CLICK TEST RESULT:', JSON.stringify(testRes.result.value, null, 2));
  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
