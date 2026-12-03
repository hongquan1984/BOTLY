import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const targetUrl = 'http://127.0.0.1:8081/login';
const port = 9345;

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

  const consoleLogs = [];
  const networkRequests = [];
  const networkResponses = [];

  ws.onmessage = e => {
    try {
      const m = JSON.parse(e.data);
      if (m.id && map.has(m.id)) {
        map.get(m.id)(m);
        map.delete(m.id);
      }
      if (m.method === 'Runtime.consoleAPICalled') {
        const text = m.params.args?.map(a => a.value || a.description).join(' ') || '';
        consoleLogs.push({ type: m.params.type, text });
      }
      if (m.method === 'Runtime.exceptionThrown') {
        consoleLogs.push({ type: 'exception', text: m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || 'Exception' });
      }
      if (m.method === 'Network.requestWillBeSent') {
        networkRequests.push({
          requestId: m.params.requestId,
          url: m.params.request.url,
          method: m.params.request.method,
          postData: m.params.request.postData
        });
      }
      if (m.method === 'Network.responseReceived') {
        networkResponses.push({
          requestId: m.params.requestId,
          url: m.params.response.url,
          status: m.params.response.status,
          statusText: m.params.response.statusText
        });
      }
    } catch {}
  };

  const send = (method, params = {}) => new Promise(res => {
    const mid = id++;
    map.set(mid, r => res(r.result));
    ws.send(JSON.stringify({ id: mid, method, params }));
  });

  // Listen to network & console
  await send('Page.enable');
  await send('Network.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // Clear any existing session in localStorage
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.removeItem('healthclues-mobile-session');
      localStorage.removeItem('healthclues-onboarding-completed');
    `
  });

  console.log(`Navigating to ${targetUrl}...`);
  await send('Page.navigate', { url: targetUrl });
  await new Promise(r => setTimeout(r, 3500));

  // Step 1: Check presence of "Quên mật khẩu?" button and form elements
  const checkInitial = await send('Runtime.evaluate', {
    expression: `(() => {
      const textNodes = Array.from(document.querySelectorAll('*')).map(el => el.innerText || '').filter(Boolean);
      const forgotBtn = Array.from(document.querySelectorAll('*')).find(el => (el.innerText || '').trim() === 'Quên mật khẩu?');
      const emailInput = document.querySelector('input[type="email"], input[placeholder*="email"], input[placeholder*="Email"]');
      const passInput = document.querySelector('input[type="password"]');
      return {
        foundForgotBtn: !!forgotBtn,
        forgotBtnTag: forgotBtn?.tagName,
        hasEmailInput: !!emailInput,
        hasPassInput: !!passInput,
        bodyTextSnippet: document.body.innerText.slice(0, 300)
      };
    })()`,
    returnByValue: true
  });
  console.log('Initial page state:', checkInitial.result?.value);

  // Step 2: Click "Quên mật khẩu?" with EMPTY email
  console.log('Testing Click "Quên mật khẩu?" with empty email...');
  const clickEmptyResult = await send('Runtime.evaluate', {
    expression: `(() => {
      const forgotBtn = Array.from(document.querySelectorAll('*')).find(el => (el.innerText || '').trim() === 'Quên mật khẩu?');
      if (forgotBtn) {
        forgotBtn.click();
        return true;
      }
      return false;
    })()`,
    returnByValue: true
  });
  await new Promise(r => setTimeout(r, 600));

  const checkErrorState = await send('Runtime.evaluate', {
    expression: `(() => {
      const bodyText = document.body.innerText;
      const hasError = bodyText.includes('Vui lòng nhập email để đặt lại mật khẩu.');
      return { hasError, bodyText: bodyText.slice(0, 400) };
    })()`,
    returnByValue: true
  });
  console.log('Error state check (empty email):', checkErrorState.result?.value);

  // Capture screenshot of error state
  const errScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('reports/healthclues-mobile-forgot-password-empty-error-390x844.png', Buffer.from(errScreenshot.data, 'base64'));

  // Step 3: Input valid email and click "Quên mật khẩu?"
  console.log('Testing Click "Quên mật khẩu?" with valid email...');
  const inputEmailResult = await send('Runtime.evaluate', {
    expression: `(() => {
      // Find input for email in React Native Web
      const inputs = Array.from(document.querySelectorAll('input'));
      // Email input is usually type email or text (first input on login form)
      const emailInput = inputs.find(i => i.type === 'email' || (i.placeholder && i.placeholder.toLowerCase().includes('email'))) || inputs[0];
      if (emailInput) {
        emailInput.focus();
        // React Native Web input handler requires nativeInputValueSetter or value assignment with InputEvent
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
        if (nativeInputValueSetter) {
          nativeInputValueSetter.call(emailInput, 'test.detective@healthclues.vn');
        } else {
          emailInput.value = 'test.detective@healthclues.vn';
        }
        emailInput.dispatchEvent(new Event('input', { bubbles: true }));
        emailInput.dispatchEvent(new Event('change', { bubbles: true }));
        return { foundInput: true, value: emailInput.value };
      }
      return { foundInput: false };
    })()`,
    returnByValue: true
  });
  console.log('Email input set result:', inputEmailResult.result?.value);
  await new Promise(r => setTimeout(r, 500));

  await send('Runtime.evaluate', {
    expression: `(() => {
      const forgotBtn = Array.from(document.querySelectorAll('*')).find(el => (el.innerText || '').trim() === 'Quên mật khẩu?');
      if (forgotBtn) {
        forgotBtn.click();
        return true;
      }
      return false;
    })()`,
    returnByValue: true
  });
  await new Promise(r => setTimeout(r, 4000));

  const checkSuccessState = await send('Runtime.evaluate', {
    expression: `(() => {
      const bodyText = document.body.innerText;
      const hasSuccess = bodyText.includes('Đã gửi liên kết đặt lại mật khẩu tới test.detective@healthclues.vn');
      return { hasSuccess, bodyText: bodyText.slice(0, 500) };
    })()`,
    returnByValue: true
  });
  console.log('Success state check (with email):', checkSuccessState.result?.value);

  // Filter recover requests and responses
  const recoverRequests = networkRequests.filter(r => r.url.includes('/auth/v1/recover'));
  const recoverResponses = networkResponses.filter(r => r.url.includes('/auth/v1/recover'));
  console.log('Recover Network Requests:', recoverRequests);
  console.log('Recover Network Responses:', recoverResponses);

  // Capture screenshot of success state
  const successScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('reports/healthclues-mobile-forgot-password-success-390x844.png', Buffer.from(successScreenshot.data, 'base64'));

  console.log('Console logs / errors during test:', consoleLogs);

  ws.close();
  chrome.kill();

  const passed = checkInitial.result?.value?.foundForgotBtn &&
                 checkErrorState.result?.value?.hasError &&
                 checkSuccessState.result?.value?.hasSuccess &&
                 recoverRequests.length > 0;

  console.log(`\n=== FINAL QA VERDICT: ${passed ? 'PASS' : 'FAIL'} ===`);
  if (!passed) {
    process.exit(1);
  }
}

run().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
