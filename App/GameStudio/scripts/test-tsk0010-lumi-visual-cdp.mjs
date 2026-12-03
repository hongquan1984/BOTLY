import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = 'http://127.0.0.1:8081';
const port = 9362;

const VN_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

function findVnWords(text) {
  if (!text) return [];
  return text.split(/\s+/).filter(w => VN_REGEX.test(w)).slice(0, 20);
}

async function runLocaleTest(locale) {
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

  async function setInputValue(ariaLabel, value) {
    return await evaluate(`(() => {
      const el = document.querySelector('[aria-label="${ariaLabel}"]');
      if (!el) return false;
      el.focus();
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
  }

  async function clickAria(ariaLabel) {
    return await evaluate(`(() => {
      const el = document.querySelector('[aria-label="${ariaLabel}"]');
      if (!el) return false;
      el.click();
      return true;
    })()`);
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
        localStorage.setItem('healthclues_locale', '${locale}');
        localStorage.setItem('healthclues-onboarding-completed', 'true');
        localStorage.setItem('healthclues-village-cinematic-tour-v1', 'true');
        localStorage.setItem('healthclues-interactive-spotlight-tour-v4', 'true');
        localStorage.setItem('healthclues-post-tour-roadmap-reviewed-v1', 'true');
        localStorage.setItem('healthclues-mobile-session', JSON.stringify({
          access_token: 'test-qa-token',
          user: { id: 'qa-user-1', email: 'qa@healthclues.local' }
        }));
      `
    });

    await send('Page.navigate', { url: `${baseUrl}/` });
    await new Promise(r => setTimeout(r, 5500));

    // 1. Dismiss tour modal if present
    await evaluate(`(() => {
      const els = Array.from(document.querySelectorAll('div, button, [role="button"]'));
      const skip = els.find(e => {
        const t = (e.innerText || '').trim();
        return t === 'Skip' || t === 'Bỏ qua' || t.startsWith('Skip') || t.startsWith('Bỏ qua');
      });
      if (skip) skip.click();
    })()`);
    await new Promise(r => setTimeout(r, 800));

    // Close PostTourRoadmapModal if open by clicking Save to Daily Journey
    await evaluate(`(() => {
      const els = Array.from(document.querySelectorAll('div, button, [role="button"]'));
      const saveBtn = els.find(e => {
        const t = (e.innerText || '').trim();
        return t.includes('Save to Daily Journey') || t.includes('Lưu Vào Hành Trình');
      });
      if (saveBtn) saveBtn.click();
    })()`);
    await new Promise(r => setTimeout(r, 1500));

    // Check Lumi floating button & sprite
    const lumiBtnLabel = locale === 'en' ? 'Lumi Companion' : 'Trợ lý Lumi hướng dẫn';
    const lumiBtnInfo = await evaluate(`(() => {
      const btn = document.querySelector('[aria-label="${lumiBtnLabel}"]');
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      const img = btn.querySelector('img');
      return {
        rect: { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
        imgLoaded: img ? (img.complete && img.naturalWidth > 0) : null,
        imgNaturalWidth: img ? img.naturalWidth : null
      };
    })()`);

    // Click Lumi button to open State 1 (Nickname)
    await clickAria(lumiBtnLabel);
    await new Promise(r => setTimeout(r, 1200));

    const state1Info = await evaluate(`(() => {
      const input = document.querySelector('[aria-label="lumi-nickname-input"]');
      const btn = document.querySelector('[aria-label="lumi-save-nickname-btn"]');
      const modalImgs = Array.from(document.querySelectorAll('img')).filter(i => i.getBoundingClientRect().width > 0);
      return {
        hasNicknameInput: !!input,
        hasSaveBtn: !!btn,
        visibleImgsLoaded: modalImgs.every(i => i.complete && i.naturalWidth > 0),
        bodyText: document.body.innerText
      };
    })()`);

    const snap1Path = path.resolve(`D:/botly/App/GameStudio/reports/TSK-0010-lumi-state1-nickname-${locale}.png`);
    const snap1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(snap1Path, Buffer.from(snap1.data, 'base64'));

    // Enter nickname "Minh" and save -> State 2 (STATE_QUESTION_INPUT)
    await setInputValue('lumi-nickname-input', 'Minh');
    await new Promise(r => setTimeout(r, 300));
    await clickAria('lumi-save-nickname-btn');
    await new Promise(r => setTimeout(r, 1200));

    const state2Info = await evaluate(`(() => {
      const replyInput = document.querySelector('[aria-label="lumi-reply-input"]');
      const suggestionCard = document.querySelector('[aria-label="lumi-suggestion-card"]');
      return {
        hasReplyInput: !!replyInput,
        suggestionCardHidden: !suggestionCard,
        hasNicknameInText: document.body.innerText.includes('Minh'),
        bodyText: document.body.innerText
      };
    })()`);

    const snap2Path = path.resolve(`D:/botly/App/GameStudio/reports/TSK-0010-lumi-state2-question-${locale}.png`);
    const snap2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(snap2Path, Buffer.from(snap2.data, 'base64'));

    // Check Landscape 844x390 in State 2
    await send('Emulation.setDeviceMetricsOverride', {
      width: 844, height: 390, deviceScaleFactor: 2, mobile: true
    });
    await new Promise(r => setTimeout(r, 500));
    const state2Landscape = await evaluate(`({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth
    })`);
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390, height: 844, deviceScaleFactor: 2, mobile: true
    });
    await new Promise(r => setTimeout(r, 400));

    // Type Gout query and send -> State 3 (STATE_FEEDBACK_NUDGE)
    const goutMsg = locale === 'en' ? 'My big toe joint hurts, maybe gout' : 'Hôm qua ăn nhiều đạm, nay đau ngón chân cái nghi gout';
    await setInputValue('lumi-reply-input', goutMsg);
    await new Promise(r => setTimeout(r, 300));
    const sendLabel = locale === 'en' ? 'Send' : 'Gửi';
    await clickAria(sendLabel);
    await new Promise(r => setTimeout(r, 1500));

    const state3Info = await evaluate(`(() => {
      const replyInput = document.querySelector('[aria-label="lumi-reply-input"]');
      const suggestionCard = document.querySelector('[aria-label="lumi-suggestion-card"]');
      const addBtn = document.querySelector('[aria-label="lumi-add-to-journey-btn"]');
      const doneBtn = document.querySelector('[aria-label="lumi-done-play-btn"]');
      return {
        replyInputHidden: !replyInput,
        hasSuggestionCard: !!suggestionCard,
        hasAddBtn: !!addBtn,
        hasDoneBtn: !!doneBtn,
        bodyText: document.body.innerText
      };
    })()`);

    const snap3Path = path.resolve(`D:/botly/App/GameStudio/reports/TSK-0010-lumi-state3-feedback-${locale}.png`);
    const snap3 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(snap3Path, Buffer.from(snap3.data, 'base64'));

    // Close Lumi modal and navigate to /profile
    await clickAria('lumi-done-play-btn');
    await new Promise(r => setTimeout(r, 500));
    await send('Page.navigate', { url: `${baseUrl}/profile` });
    await new Promise(r => setTimeout(r, 4000));

    // Scroll to Lumi section in profile
    await evaluate(`(() => {
      const el = document.querySelector('[aria-label="profile-lumi-nickname-input"]');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await new Promise(r => setTimeout(r, 500));

    const profileInfo = await evaluate(`(() => {
      const nickInput = document.querySelector('[aria-label="profile-lumi-nickname-input"]');
      const saveBtn = document.querySelector('[aria-label="profile-lumi-save-nickname-btn"]');
      const resetBtn = document.querySelector('[aria-label="profile-reset-lumi-memory-btn"]');
      return {
        hasNickInput: !!nickInput,
        hasSaveBtn: !!saveBtn,
        hasResetBtn: !!resetBtn,
        scrollWidth: document.documentElement.scrollWidth,
        bodyText: document.body.innerText
      };
    })()`);

    const snapProfilePath = path.resolve(`D:/botly/App/GameStudio/reports/TSK-0010-lumi-profile-${locale}.png`);
    const snapProfile = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(snapProfilePath, Buffer.from(snapProfile.data, 'base64'));

    return {
      locale,
      lumiBtnInfo,
      state1: {
        hasNicknameInput: state1Info.hasNicknameInput,
        hasSaveBtn: state1Info.hasSaveBtn,
        visibleImgsLoaded: state1Info.visibleImgsLoaded,
        vnLeaks: locale === 'en' ? findVnWords(state1Info.bodyText) : [],
        screenshot: snap1Path,
        bytes: fs.statSync(snap1Path).size
      },
      state2: {
        hasReplyInput: state2Info.hasReplyInput,
        suggestionCardHidden: state2Info.suggestionCardHidden,
        hasNicknameInText: state2Info.hasNicknameInText,
        vnLeaks: locale === 'en' ? findVnWords(state2Info.bodyText) : [],
        landscape: state2Landscape,
        screenshot: snap2Path,
        bytes: fs.statSync(snap2Path).size
      },
      state3: {
        replyInputHidden: state3Info.replyInputHidden,
        hasSuggestionCard: state3Info.hasSuggestionCard,
        hasAddBtn: state3Info.hasAddBtn,
        hasDoneBtn: state3Info.hasDoneBtn,
        vnLeaks: locale === 'en' ? findVnWords(state3Info.bodyText) : [],
        screenshot: snap3Path,
        bytes: fs.statSync(snap3Path).size
      },
      profile: {
        hasNickInput: profileInfo.hasNickInput,
        hasSaveBtn: profileInfo.hasSaveBtn,
        hasResetBtn: profileInfo.hasResetBtn,
        scrollWidth: profileInfo.scrollWidth,
        vnLeaks: locale === 'en' ? findVnWords(profileInfo.bodyText) : [],
        screenshot: snapProfilePath,
        bytes: fs.statSync(snapProfilePath).size
      }
    };
  } finally {
    ws.close();
    chrome.kill();
    await new Promise(r => setTimeout(r, 500));
  }
}

async function main() {
  const results = [];
  for (const locale of ['vi', 'en']) {
    results.push(await runLocaleTest(locale));
  }
  console.log(JSON.stringify(results, null, 2));
}

main().catch(err => { console.error(err); process.exit(1); });
