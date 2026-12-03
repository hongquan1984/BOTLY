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
const puzzleOnly = process.argv.includes('--puzzle-after-skip');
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
  assert.equal(sha(Buffer.from(await (await fetch(`${origin}/${frontend.entry.path}`)).arrayBuffer())), frontend.entry.sha256);
  const anonymous = await fetch(`${origin}/api/healthclues/mobile-detective/campaign`);
  assert.equal(anonymous.status,401);
  console.log('PROXY exact Expo entry hash; campaign anonymous 401');
  const account = await fetch(`${config.apiUrl}/auth/v1/admin/users`, {method:'POST',headers:admin,body:JSON.stringify({email,password,email_confirm:true})});
  assert.equal(account.status,200);
  id = (await account.json()).id;
  assert.ok(id);
  browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const allowed = new Set([origin,config.apiUrl]);
  if (!puzzleOnly) for (const service of [manifest.web.endpoints.world3d,manifest.web.endpoints.island3d]) allowed.add(new URL(service).origin);
  await context.route('**/*', route => allowed.has(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const observed = [];
  let pageErrors = 0;
  let addCoins = 0;
  page.on('pageerror', () => pageErrors++);
  page.on('request', req => { if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/healthclues/mobile-progress' && req.postDataJSON()?.action === 'add_coins') addCoins++; });
  page.on('response', response => { const url = new URL(response.url()); if (url.pathname.startsWith('/api/') || url.pathname === '/auth/v1/token') observed.push([url.pathname,response.status()]); });
  await page.goto(`${origin}/login`);
  await page.locator('input').nth(0).fill(email);
  await page.locator('input[type=password]').fill(password);
  const response = page.waitForResponse(r => new URL(r.url()).pathname === '/auth/v1/token');
  await page.getByText(/^(Đăng nhập|Sign in|Log in)$/i).last().click();
  assert.equal((await response).status(),200);
  console.log('BROWSER 390x844 authenticated Supabase password exchange 200');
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
      await next.click({timeout:3500});
      await page.getByText(`${Number(index) + 1} / ${total}`, {exact:true}).first().waitFor({state:'visible',timeout:3500});
      console.log(`BROWSER tour Continue advanced ${index}/${total} → ${Number(index) + 1}/${total}`);
    }
    stage = 'complete tour at last stop';
    await finish.click({timeout:3500});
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
  }
  stage = 'detective entry';
  const campaign = await (await fetch(`${origin}/api/healthclues/mobile-detective/campaign`, {headers:await authHeaders()})).json();
  const item = campaign.cases.find(candidate => candidate.id === 'case-sleep-001');
  assert.ok(item);
  await page.getByLabel(/Investigate Health Clues|Giải Mã Hồ Sơ Sức Khỏe/).first().click();
  await page.getByText(/START INVESTIGATION|BẮT ĐẦU ĐIỀU TRA/i).first().click();
  const brief = page.getByText(/^(START INVESTIGATION|BẮT ĐẦU ĐIỀU TRA)$/i).first();
  await brief.click();
  const hotspots = page.locator('[aria-label^="Soi "], [aria-label^="Inspect "]');
  await hotspots.first().waitFor();
  stage = 'collect Case 001 scene clues';
  assert.equal(await hotspots.count(),item.clues.length);
  for (const hotspot of await hotspots.all()) {
    await hotspot.click();
    await page.getByText(/Save to Clue Journal|Lưu vào Sổ Manh Mối/i).first().click();
  }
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
  console.log('BROWSER Case 001 selected puzzle answer survives both notebook round trips');
  stage = 'finish Case 001 puzzles and solve';
  const selectAnswer = async (puzzleId, answerId) => {
    const option = page.getByTestId(`puzzle-${puzzleId}-option-${answerId}`);
    if (!(await option.innerText()).startsWith('✓ ')) await option.click();
  };
  for (const puzzle of item.puzzles) {
    if (puzzle.type === 'contradiction_buster') {
      await selectAnswer(puzzle.id,puzzle.requiredClueId);
      await selectAnswer(puzzle.id,puzzle.contradictionReasonOptions.find(option => option.isCorrect).id);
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
  assert.equal(await wallet(),reward.coinsAwarded);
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
  console.log(JSON.stringify({check:'UI first solve and second session readback',xp:reward.expAwarded,coins:reward.coinsAwarded,puzzles:Object.keys(progress.puzzleStates).length}));
  const worldRequest = await fetch(`${api}/api/healthclues/world`);
  console.log(`BACKEND /api/healthclues/world status=${worldRequest.status}`);
  console.log(JSON.stringify({path:new URL(page.url()).pathname,observed,pageErrors,addCoins}));
} catch (error) {
  console.error(JSON.stringify({stage,type:error.name,code:error.code ?? null,expected:error.expected ?? null,actual:error.actual ?? null}));
  process.exitCode = 1;
} finally {
  await cleanup();
  clearTimeout(budget);
}
