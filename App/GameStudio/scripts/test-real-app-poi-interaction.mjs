import { spawn } from 'node:child_process';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const targetUrl = 'http://127.0.0.1:8081/';
const port = 9343;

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

  const ws = new WebSocket(pageWsUrl);
  await new Promise(r => ws.onopen = r);
  let id = 1;
  const map = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && map.has(m.id)) { map.get(m.id)(m); map.delete(m.id); } };
  const send = (method, params = {}) => new Promise(res => { const mid = id++; map.set(mid, r => res(r.result)); ws.send(JSON.stringify({ id: mid, method, params })); });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.setItem('healthclues-onboarding-completed', 'true');
      localStorage.setItem('healthclues-mobile-session', JSON.stringify({
        access_token: 'test-qa-token',
        user: { id: 'qa-user-1', email: 'qa@healthclues.local' }
      }));
    `
  });

  await send('Page.navigate', { url: targetUrl });
  await new Promise(r => setTimeout(r, 6000));

  // Dismiss tutorial dialog first: click "Bỏ qua"
  console.log('Dismissing onboarding tour card...');
  const dismissed = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('button, [role="button"]')).find(b => b.innerText.includes('Bỏ qua'));
      if (btn) { btn.click(); return true; }
      return false;
    })()`,
    returnByValue: true
  });
  console.log('Tour dismissed:', dismissed.result?.value);
  await new Promise(r => setTimeout(r, 1000));

  // Click herbal garden pin
  console.log('Clicking Nhà Thảo Mộc pin...');
  const herbalClick = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('button, [role="button"]')).find(b => b.innerText.includes('Nhà Thảo Mộc'));
      if (btn) { btn.click(); return { text: btn.innerText.replace(/\\n/g, ' '), clicked: true }; }
      return { clicked: false };
    })()`,
    returnByValue: true
  });
  console.log('Herbal Pin Clicked:', herbalClick.result?.value);
  await new Promise(r => setTimeout(r, 1500));

  const afterHerbalDom = await send('Runtime.evaluate', {
    expression: `({
      hasModal: document.body.innerText.includes('VƯỜN THẢO DƯỢC') || document.body.innerText.includes('Thảo Mộc') || document.body.innerText.includes('Đóng') || document.body.innerText.includes('×'),
      sampleText: document.body.innerText.slice(0, 400)
    })`,
    returnByValue: true
  });
  console.log('After Herbal Click DOM:', afterHerbalDom.result?.value);

  ws.close();
  chrome.kill();
  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
