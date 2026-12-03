import { spawn } from 'node:child_process';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testQuiz() {
  const chrome = spawn(chromePath, ['--remote-debugging-port=9348', '--headless=new', '--no-sandbox', '--window-size=390,844', 'about:blank']);
  await new Promise(r => setTimeout(r, 1200));
  const res = await fetch('http://127.0.0.1:9348/json/list');
  const list = await res.json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 1;
  const map = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && map.has(m.id)) { map.get(m.id)(m); map.delete(m.id); } };
  const send = (method, params = {}) => new Promise(res => { const mid = id++; map.set(mid, r => res(r.result)); ws.send(JSON.stringify({ id: mid, method, params })); });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.setItem('@healthclues_locale', 'en');
      localStorage.setItem('healthclues_locale', 'en');
      localStorage.removeItem('healthclues-onboarding-completed');
    `
  });
  await send('Page.navigate', { url: 'http://127.0.0.1:8081/(onboarding)/quiz' });
  await new Promise(r => setTimeout(r, 3500));

  const textRes = await send('Runtime.evaluate', {
    expression: `(() => {
      const texts = Array.from(document.querySelectorAll('*')).map(e => e.innerText?.trim()).filter(Boolean);
      return Array.from(new Set(texts));
    })()`,
    returnByValue: true
  });
  const vnRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  const allTexts = textRes.result?.value || [];
  const vnInEn = allTexts.filter(t => vnRegex.test(t));
  console.log('Quiz in EN - Vietnamese strings count:', vnInEn.length);
  console.log('Sample Vietnamese strings in EN quiz:', vnInEn.slice(0, 20));
  ws.close();
  chrome.kill();
}
testQuiz().catch(console.error);
