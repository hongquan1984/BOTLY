import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';

const root = 'D:/botly/App';
const reports = `${root}/GameStudio/reports`;
const manifestFlag = process.argv.indexOf('--manifest');
const manifestPath = manifestFlag === -1
  ? `${reports}/TSK-0006-2026-11-24-final-integrated-qa-manifest.json`
  : process.argv[manifestFlag + 1];
const hashFlag = process.argv.indexOf('--manifest-sha256');
const expectedManifestHash = hashFlag === -1
  ? 'e8817a23ab4b60f31e5958177840a7edfe23bc20b9bd23dcfffdce49db176bfb'
  : process.argv[hashFlag + 1];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestBytes = await readFile(manifestPath);
assert.equal(sha(manifestBytes),expectedManifestHash);
const manifest = JSON.parse(manifestBytes);
const frontendBytesOfManifest = await readFile(resolve(reports,manifest.web.upstreamManifest));
assert.equal(sha(frontendBytesOfManifest),manifest.web.upstreamManifestSha256);
const frontend = JSON.parse(frontendBytesOfManifest);
const useExternalProxy = process.argv.includes('--external-proxy');
const serveVerifiedStaticInBrowser = process.argv.includes('--browser-static');
const puzzleOnly = process.argv.includes('--puzzle-after-skip');
const viewport = process.argv.includes('--landscape') ? {width:844,height:390} : {width:390,height:844};
const caseId = process.argv.includes('--case-002') ? 'case-gout-002' : 'case-sleep-001';
const config = JSON.parse(await readFile(`${root}/.tmp/healthclues-owner-demo/owner-demo-runtime.json`, 'utf8'));
assert.equal(config.projectId, 'healthclues-owner-demo');
assert.equal(config.apiUrl, 'http://127.0.0.1:54321');
const web = resolve(manifest.web.directory);
const frontendBytes = await readFile(resolve(web, frontend.entry.path));
assert.equal(sha(frontendBytes), frontend.entry.sha256);
assert.equal(manifest.web.entry.sha256, frontend.entry.sha256);
assert.equal(manifest.web.exportTreeSha256, frontend.treeSha256);
assert.match(manifest.backend.origin,/^http:\/\/127\.0\.0\.1:\d+$/);
const upstreamBackendManifest = await readFile(resolve(reports,manifest.backend.upstreamManifest));
assert.equal(sha(upstreamBackendManifest),manifest.backend.upstreamManifestSha256);
const api = manifest.backend.origin;
const origin = 'http://127.0.0.1:3317';
assert.equal(manifest.web.endpoints.apiProxy,origin);
assert.equal(manifest.web.endpoints.auth,config.apiUrl);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json':'application/json', '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
const server = createServer(async (req,res) => {
  try {
    const url = new URL(req.url,origin);
    if (url.pathname.startsWith('/api/')) {
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : req;
      const headers = {};
      for (const name of ['authorization','content-type','accept']) if (req.headers[name]) headers[name] = req.headers[name];
      const upstream = await fetch(`${api}${url.pathname}${url.search}`, { method:req.method, headers, body, duplex:'half', redirect:'manual' });
      res.writeHead(upstream.status, { 'content-type':upstream.headers.get('content-type') ?? 'application/octet-stream', 'cache-control':'no-store' });
      res.end(Buffer.from(await upstream.arrayBuffer()));
      return;
    }
    const base = url.pathname.startsWith('/gametrinhtham/') ? resolve(root,'../public') : web;
    let file = resolve(base, `.${decodeURIComponent(url.pathname)}`);
    if (file !== base && !file.startsWith(base + sep)) { res.writeHead(400).end(); return; }
    if (!(await stat(file).catch(() => null))?.isFile()) file = resolve(web,'index.html');
    res.writeHead(200, { 'content-type':mime[extname(file)] ?? 'application/octet-stream', 'cache-control':'no-store' });
    res.end(await readFile(file));
  } catch { res.writeHead(502).end(); }
});
const requireBrowser = createRequire(`${root}/3DHOME/package.json`);
const { chromium } = requireBrowser('playwright-core');
const password = `${randomUUID()}Aa7!`;
const email = `qa-final-browser-${randomUUID()}@example.test`;
const admin = { apikey:config.secretKey, Authorization:`Bearer ${config.secretKey}`, 'Content-Type':'application/json' };
let id;
let browser;
let stage = 'proxy and login';
let closePromise;
function cleanup() {
  closePromise ??= (async () => {
    try {
      if (id) {
        const account = await fetch(`${config.apiUrl}/auth/v1/admin/users/${id}`, {
          method:'DELETE', headers:admin, signal:AbortSignal.timeout(5000),
        });
        assert.ok(account.ok);
      }
    } finally {
      if (!useExternalProxy) server.close();
      await browser?.close();
    }
  })();
  return closePromise;
}
const budget = setTimeout(async () => {
  console.error(JSON.stringify({stage,type:'BrowserRunBudgetExceeded'}));
  const hardStop = setTimeout(() => process.exit(1),8000);
  try { await cleanup(); } finally { clearTimeout(hardStop); process.exit(1); }
}, 65000);
try {
  if (!useExternalProxy) await new Promise((ready, fail) => { server.once('error',fail); server.listen(3317,'127.0.0.1',ready); });
  if (!serveVerifiedStaticInBrowser) assert.equal(sha(Buffer.from(await (await fetch(`${origin}/${frontend.entry.path}`)).arrayBuffer())), frontend.entry.sha256);
  const anonymous = await fetch(`${origin}/api/healthclues/mobile-detective/campaign`);
  assert.equal(anonymous.status,401);
  console.log(`${serveVerifiedStaticInBrowser ? 'BROWSER verified Expo static files from disk, API uses live QA proxy' : 'PROXY exact Expo entry hash'}; campaign anonymous 401`);
  stage = 'isolated Owner Demo Auth health';
  assert.equal((await fetch(`${config.apiUrl}/auth/v1/health`, {signal:AbortSignal.timeout(5000)})).status, 200);
  stage = 'create isolated QA account';
  const account = await fetch(`${config.apiUrl}/auth/v1/admin/users`, {method:'POST',headers:admin,body:JSON.stringify({email,password,email_confirm:true})});
  assert.equal(account.status,200);
  id = (await account.json()).id;
  assert.ok(id);
  stage = 'launch Chromium and register candidate routing';
  browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
  const context = await browser.newContext({viewport,isMobile:true,hasTouch:true});
  const allowed = new Set([origin,config.apiUrl]);
  if (!puzzleOnly) for (const service of [manifest.web.endpoints.world3d,manifest.web.endpoints.island3d]) allowed.add(new URL(service).origin);
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (!allowed.has(url.origin)) return route.abort();
    if (!serveVerifiedStaticInBrowser || url.origin !== origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/gametrinhtham/')) return route.continue();
    const requested = resolve(web, `.${decodeURIComponent(url.pathname)}`);
    assert.ok(requested === web || requested.startsWith(web + sep));
    if ((await stat(requested).catch(() => null))?.isFile()) return route.fulfill({path:requested});
    if (extname(requested)) return route.fulfill({status:404});
    return route.fulfill({path:resolve(web,'index.html')});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const observed = [];
  let pageErrors = 0;
  let addCoins = 0;
  page.on('pageerror', () => pageErrors++);
  page.on('request', req => { if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/healthclues/mobile-progress' && req.postDataJSON()?.action === 'add_coins') addCoins++; });
  page.on('response', response => { const url = new URL(response.url()); if (url.pathname.startsWith('/api/') || url.pathname === '/auth/v1/token') observed.push([url.pathname,response.status()]); });
  page.on('requestfailed', request => {
    const url = new URL(request.url());
    if (url.pathname === '/auth/v1/token' || url.pathname.startsWith('/api/')) console.log(JSON.stringify({stage,path:url.pathname,error:request.failure()?.errorText}));
  });
  const tapControl = async (control, check) => {
    try {
      await control.tap({timeout:5000});
    } catch (error) {
      const hit = await control.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return {
          target: element.getAttribute('aria-label'),
          rect: {x:rect.x,y:rect.y,width:rect.width,height:rect.height},
          targetReceivesHit: element.contains(top),
          hitTag: top?.tagName ?? null,
          hitLabel: top?.closest('[aria-label]')?.getAttribute('aria-label') ?? null,
          hitInsideDialog: Boolean(top?.closest('[role="dialog"], [aria-modal="true"]')),
        };
      }, null, {timeout:800}).catch(() => null);
      console.log(JSON.stringify({check,hit,pageErrors,observed}));
      throw error;
    }
  };
  stage = 'load verified Expo login';
  await page.goto(`${origin}/login`);
  stage = 'fill password login';
  await page.locator('input').nth(0).fill(email);
  await page.locator('input[type=password]').fill(password);
  const response = page.waitForResponse(r => new URL(r.url()).pathname === '/auth/v1/token');
  stage = 'real browser Auth password exchange';
  await page.getByText(/^(Đăng nhập|Sign in|Log in)$/i).last().click();
  assert.equal((await response).status(),200);
  console.log(`BROWSER ${viewport.width}x${viewport.height} authenticated Supabase password exchange 200`);
  const label = value => page.locator(`[aria-label="${value}"]`).first();
  await label('welcome-start-btn').click();
  await page.getByText(/Bỏ qua|Skip/i).first().click();
  await page.locator('[aria-label^="quick-focus-"]').first().click();
  await label('discovery-step1-next').click();
  await label('mascot-enter-healthclues-realm-btn').click();
  await page.waitForURL('**/world');
  console.log('BROWSER completed normal onboarding; World route loaded');
  const authHeaders = async () => {
    const bearer = await page.evaluate(() => JSON.parse(localStorage.getItem('healthclues-mobile-session')).access_token);
    return {Authorization:`Bearer ${bearer}`};
  };
  const wallet = async () => {
    const headers = await authHeaders();
    const result = await fetch(`${origin}/api/healthclues/mobile-progress`, {headers});
    if (result.status !== 200) {
      const direct = await fetch(`${api}/api/healthclues/mobile-progress`, {headers});
      console.log(JSON.stringify({check:'authenticated wallet',proxied:result.status,direct:direct.status,type:direct.headers.get('content-type'),observed,pageErrors}));
    }
    assert.equal(result.status,200);
    return (await result.json()).coins;
  };
  const skip = page.getByLabel(/Skip tour|Bỏ qua hướng dẫn/).first();
  const replay = page.getByLabel(/Replay Village Tour|Xem Lại Tour Làng/).first();
  const dismissRoadmap = async () => {
    const close = page.getByLabel('Đóng gợi ý thói quen');
    if (await close.waitFor({state:'visible',timeout:1800}).then(() => true, () => false)) await close.click();
  };
  stage = 'pre-tour authenticated wallet read';
  const before = await wallet();
  assert.equal(before,0);
  console.log(`BROWSER pre-tour wallet GET 200, coins=${before}`);
  stage = 'initial tour skip control';
  await skip.click();
  stage = 'post-skip authenticated wallet read';
  assert.equal(await wallet(),before);
  await dismissRoadmap();
  console.log('BROWSER skips tour; wallet unchanged');
  if (!puzzleOnly) {
  stage = 'tour replay control';
  await replay.click();
  await skip.waitFor({state:'visible'});
  assert.equal(await wallet(),before);
  console.log('BROWSER opens replay; wallet unchanged');
  stage = 'finish replayed village tour';
  const finish = page.getByLabel(/^(Start Exploring|Bắt đầu khám phá)$/i).first();
  const next = page.getByLabel(/^(Continue|Tiếp tục)$/i).first();
  const stepCounter = page.getByText(/^\d+ \/ \d+$/).first();
  let completionPassed = false;
  try {
    for (let n=0; n<20 && !(await finish.isVisible()); n++) {
      const current = (await stepCounter.innerText({timeout:3500})).match(/^(\d+) \/ (\d+)$/);
      assert.ok(current);
      const [, index, total] = current;
      stage = `Continue ${index}/${total}`;
      await tapControl(next, stage);
      stage = `wait for ${Number(index) + 1}/${total} after one tap`;
      await page.getByText(`${Number(index) + 1} / ${total}`, {exact:true}).first().waitFor({state:'visible',timeout:3500});
      console.log(`BROWSER tour Continue advanced ${index}/${total} → ${Number(index) + 1}/${total}`);
    }
    stage = 'complete tour at last stop';
    await tapControl(finish, stage);
    await finish.waitFor({state:'hidden',timeout:3500});
    completionPassed = true;
  } catch (error) {
    console.log(JSON.stringify({stage,type:error.name,skip:await skip.isVisible(),next:await next.isVisible(),finish:await finish.isVisible()}));
    if (await skip.isVisible()) await skip.click();
    process.exitCode = 1;
  }
  await dismissRoadmap();
  stage = 'post-completion authenticated wallet read';
  assert.equal(await wallet(),before);
  assert.equal(addCoins,0);
  console.log(`BROWSER replay exit: completion=${completionPassed}, wallet unchanged, zero add_coins`);
  if (completionPassed && process.argv.includes('--require-replay-after-completion')) {
    stage = 'reopen tour after completed replay';
    await tapControl(replay,stage);
    await page.getByText('1 / 8',{exact:true}).first().waitFor({state:'visible'});
    assert.equal(await wallet(),before);
    stage = 'exit completed tour reopened at 1/8';
    await tapControl(skip,stage);
    await dismissRoadmap();
    assert.equal(await wallet(),before);
    assert.equal(addCoins,0);
    console.log('BROWSER reopens completed tour at 1/8; skips; wallet unchanged, zero add_coins');
  }
  }
  stage = 'detective campaign API preflight';
  const campaign = await (await fetch(`${origin}/api/healthclues/mobile-detective/campaign`, {headers:await authHeaders()})).json();
  const item = campaign.cases.find(candidate => candidate.id === caseId);
  assert.ok(item);
  if (item.prerequisiteCaseId) {
    const prerequisite = campaign.cases.find(candidate => candidate.id === item.prerequisiteCaseId);
    const opened = await fetch(`${origin}/api/healthclues/mobile-detective/solve`, {
      method:'POST',headers:{...await authHeaders(),'content-type':'application/json'},body:JSON.stringify({
        caseId:prerequisite.id,stars:3,foundClues:prerequisite.clues.map(clue => clue.id),connections:[],
        selectedConclusionIds:prerequisite.conclusionConfig.candidates.filter(option => option.isTrueCause).map(option => option.id),
        wrongConclusionAttempts:0,puzzleStates:{},
      }),
    });
    assert.equal(opened.status,200);
    console.log(`QA prerequisite ${prerequisite.id} solved via real API`);
  }
  const walletBeforeSolve = await wallet();
  stage = 'World Detective shortcut tap';
  await tapControl(page.getByRole('button', {name:/^(Investigate Health Clues|Giải Mã Hồ Sơ Sức Khỏe)$/i}), stage);
  stage = 'Detective case library visible';
  await page.getByText(/^(DETECTIVE CASE FILES|HỒ SƠ VỤ ÁN THÁM TỬ)$/i).waitFor();
  stage = 'Detective Case 001 library card';
  await page.getByText(item.title,{exact:true}).first().click();
  await page.getByText(/^(DETECTIVE CASE FILES|HỒ SƠ VỤ ÁN THÁM TỬ)$/i).waitFor({state:'hidden'});
  console.log(`BROWSER Detective ${caseId} library hit`);
  stage = 'Detective Case 001 briefing action tap';
  const brief = page.getByText(/^(START INVESTIGATION|BẮT ĐẦU ĐIỀU TRA)$/i).last();
  await brief.click();
  console.log(`BROWSER Detective ${caseId} briefing action tapped`);
  stage = 'Detective Case 001 scene hotspot visible';
  const hotspots = page.locator('[aria-label^="Soi " i], [aria-label^="Inspect " i]');
  try { await hotspots.first().waitFor(); }
  catch(error) {
    const labels = await page.locator('[aria-label]').evaluateAll(items => items.map(item => item.getAttribute('aria-label')).filter(label => /clue|soi|inspect|scene|journal|sổ|manh mối/i.test(label)).slice(0,25));
    const visible = await page.locator('body').innerText();
    console.log(JSON.stringify({stage,labels,pageErrors,observed,briefStillVisible:await brief.isVisible(),sceneText:/\b0\s*\/\s*6\b|Sổ Tay|Medical Guide/.test(visible),library:/DETECTIVE CASE FILES|HỒ SƠ VỤ ÁN THÁM TỬ/.test(visible),campaignScenes:item.scenes?.length,firstSceneHotspots:item.scenes?.[0]?.hotspots?.length}));
    throw error;
  }
  assert.equal(await hotspots.count(),item.clues.length);
  for (const [index, hotspot] of (await hotspots.all()).entries()) {
    stage = `collect ${caseId} hotspot ${index + 1}`;
    await tapControl(hotspot,stage);
    stage = `save ${caseId} clue ${index + 1}`;
    await page.getByText(/Save to Clue Journal|Lưu vào Sổ Manh Mối/i).first().click();
  }
  console.log(`BROWSER collected all ${item.clues.length} clues for ${caseId}`);
  stage = 'open puzzle and verify journal round trips';
  await page.getByText(/^(Suy luận|Deduce)$/i).first().click();
  const puzzleOptions = page.locator('[data-testid^="puzzle-"]');
  await puzzleOptions.first().click();
  const chosen = await puzzleOptions.first().getAttribute('data-testid');
  const checkSelection = async () => assert.match(await page.getByTestId(chosen).innerText(),/✓/);
  for (const tab of [/^(Sổ Manh Mối|Clue Journal)$/i,/^(Sổ Tay Y Khoa|Medical Guide)$/i]) {
    await page.getByText(tab).first().click();
    await page.getByText(/^(Suy luận|Deduce)$/i).first().click();
    await checkSelection();
  }
  console.log(`BROWSER ${caseId} selected puzzle answer survives both notebook round trips`);
  stage = 'finish Case 001 puzzles and solve';
  const selectAnswer = async (puzzleId, answerId) => {
    const option = page.getByTestId(`puzzle-${puzzleId}-option-${answerId}`);
    if (!(await option.innerText()).startsWith('✓ ')) await option.click();
  };
  for (const puzzle of item.puzzles) {
    if (puzzle.type === 'contradiction_buster') {
      await selectAnswer(puzzle.id,puzzle.requiredClueId);
      await selectAnswer(puzzle.id,puzzle.contradictionReasonOptions.find(option => option.isCorrect).id);
    } else if (puzzle.type === 'timeline_reconstruction') {
      for (const [index, slot] of puzzle.slots.entries()) {
        const option = page.getByTestId(`puzzle-${puzzle.id}-option-${slot.expectedClueId}`);
        await option.click();
        assert.match(await option.innerText(),new RegExp(`^${index + 1}\\. `));
      }
      for (const tab of [/^(Sổ Manh Mối|Clue Journal)$/i,/^(Sổ Tay Y Khoa|Medical Guide)$/i]) {
        await page.getByText(tab).first().click();
        await page.getByText(/^(Suy luận|Deduce)$/i).first().click();
        for (const [index, slot] of puzzle.slots.entries()) {
          const option = page.getByTestId(`puzzle-${puzzle.id}-option-${slot.expectedClueId}`);
          assert.match(await option.innerText(),new RegExp(`^${index + 1}\\. `));
        }
      }
      console.log(`BROWSER ${caseId} timeline order survives both notebook round trips`);
    } else {
      const choices = puzzle.factors.filter(option => option.isCorrectContributingFactor).slice(0,puzzle.minRequiredFactors);
      for (const option of choices) await selectAnswer(puzzle.id,option.id);
    }
  }
  await page.getByText(/ĐẾN KẾT LUẬN VỤ ÁN|PROCEED TO CONCLUSION/i).first().click();
  for (const candidate of item.conclusionConfig.candidates.filter(option => option.isTrueCause)) {
    await page.getByLabel(`Chọn ${candidate.label ?? candidate.title ?? candidate.statement}`,{exact:true}).click();
  }
  await page.getByText(/ĐỐI CHIẾU KẾT LUẬN|CHECK CONCLUSION/i).first().click();
  for (const check of item.conclusionConfig.actionChecklist ?? []) await page.getByText(check.text,{exact:false}).first().click();
  const solveResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/healthclues/mobile-detective/solve');
  await page.getByText(/XÁC NHẬN CHECKLIST & NHẬN THƯỞNG|CONFIRM CHECKLIST & CLAIM REWARD/i).first().click();
  const solve = await solveResponse;
  assert.equal(solve.status(),200);
  const reward = await solve.json();
  assert.ok(reward.coinsAwarded > 0 && reward.expAwarded > 0);
  assert.equal(await wallet(),walletBeforeSolve + reward.coinsAwarded);
  stage = 'verify fresh Auth session reads UI solve';
  const independentlyAuthenticated = await fetch(`${config.apiUrl}/auth/v1/token?grant_type=password`, {method:'POST',headers:{apikey:config.publishableKey,'content-type':'application/json'},body:JSON.stringify({email,password})});
  assert.equal(independentlyAuthenticated.status,200);
  const second = await independentlyAuthenticated.json();
  const readback = await fetch(`${origin}/api/healthclues/mobile-detective/campaign`, {headers:{Authorization:`Bearer ${second.access_token}`}});
  assert.equal(readback.status,200);
  const progress = (await readback.json()).progress.find(record => record.caseId === item.id);
  assert.equal(progress.status,'solved');
  const submitted = solve.request().postDataJSON();
  assert.deepEqual(progress.puzzleStates,submitted.puzzleStates);
  assert.deepEqual(progress.selectedConclusionIds,submitted.selectedConclusionIds);
  console.log(JSON.stringify({check:'UI first solve and second session readback',caseId,xp:reward.expAwarded,coins:reward.coinsAwarded,puzzles:Object.keys(progress.puzzleStates).length}));
  const worldRequest = await fetch(`${api}/api/healthclues/world`);
  console.log(`BACKEND /api/healthclues/world status=${worldRequest.status}`);
  console.log(JSON.stringify({path:new URL(page.url()).pathname,observed,pageErrors,addCoins}));
} catch (error) {
  console.error(JSON.stringify({stage,type:error.name,code:error.code ?? error.cause?.code ?? null,expected:error.expected ?? null,actual:error.actual ?? null}));
  process.exitCode = 1;
} finally {
  await cleanup();
  clearTimeout(budget);
}
