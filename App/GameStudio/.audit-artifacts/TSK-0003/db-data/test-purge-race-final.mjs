import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers/promises';

const repo = 'D:/botly';
const local = `${repo}/App/.tmp/healthclues-owner-demo`;
const config = JSON.parse(readFileSync(`${local}/owner-demo-runtime.json`, 'utf8'));
const {userId:controlOwner} = JSON.parse(readFileSync(`${local}/mobile-qa-session.json`, 'utf8'));
const baseline = process.argv[2] === 'baseline';
const solveFirst = process.argv[2] === 'solve-first';
assert.equal(config.projectId, 'healthclues-owner-demo');
assert.equal(config.apiUrl, 'http://127.0.0.1:54321');
const { Client } = createRequire(`${repo}/package.json`)('pg');
const dbConfig = {host:'127.0.0.1',port:54322,user:'postgres',password:'postgres',database:'postgres'};
const db = new Client(dbConfig);
const stale = new Client(dbConfig);
const observer = new Client(dbConfig);
const api = 'http://127.0.0.1:3429/api/healthclues';
const inbox = 'http://127.0.0.1:54324/api/v1';
const email = `qa-detective-purge-race-${randomUUID()}@example.test`;
const publicHeaders = {apikey:config.publishableKey,'Content-Type':'application/json'};
const serverHeaders = {apikey:config.secretKey,Authorization:`Bearer ${config.secretKey}`,'Content-Type':'application/json'};
let authId;
let requestId;
let solveTransactionOpen = false;
const messageIds = new Set();

async function responseJson(url, options, status) {
  const response = await fetch(url, {...options,signal:AbortSignal.timeout(7500)});
  assert.equal(response.status, status, `${options?.method ?? 'GET'} ${new URL(url).pathname}`);
  return response.json();
}

async function verifyEmail() {
  const start = await fetch(`${config.apiUrl}/auth/v1/otp`, {method:'POST',headers:publicHeaders,body:JSON.stringify({email,create_user:true})});
  assert.equal(start.status, 200);
  for (let i = 0; i < 20; i++) {
    const {messages} = await responseJson(`${inbox}/messages?limit=30`, {}, 200);
    const item = messages.find(msg => !messageIds.has(msg.ID) && msg.To?.some(recipient => recipient.Address === email));
    if (item) {
      messageIds.add(item.ID);
      const data = await responseJson(`${inbox}/message/${encodeURIComponent(item.ID)}`, {}, 200);
      const text = `${data.HTML || ''}\n${data.Text || ''}`.replaceAll('&amp;', '&');
      const raw = text.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/i)?.[0];
      if (raw) {
        const url = new URL(raw);
        assert.equal(url.origin, config.apiUrl);
        const response = await fetch(url, {redirect:'manual'});
        assert.equal(response.status, 303);
        return new URLSearchParams(new URL(response.headers.get('location')).hash.slice(1)).get('access_token');
      }
      const code = text.match(/\b\d{6}\b/)?.[0];
      assert.ok(code);
      const result = await responseJson(`${config.apiUrl}/auth/v1/verify`, {method:'POST',headers:publicHeaders,body:JSON.stringify({email,token:code,type:'email'})}, 200);
      return result.access_token;
    }
    await setTimeout(500);
  }
  throw new Error('Local Mailpit did not receive the confirmation message.');
}

function solution(item) {
  return {
    caseId:item.id,stars:3,foundClues:item.clues.map(clue => clue.id),connections:[],
    selectedConclusionIds:item.conclusionConfig.candidates.filter(candidate => candidate.isTrueCause).map(candidate => candidate.id),
    wrongConclusionAttempts:0,puzzleStates:{},
  };
}

async function assertAdvisoryWait(pid) {
  for (let i = 0; i < 40; i++) {
    const {rows:[lock]} = await observer.query(`select exists (select 1 from pg_locks
      where pid=$1 and locktype='advisory' and not granted) as waited`, [pid]);
    if (lock.waited) return;
    await setTimeout(50);
  }
  assert.fail('Expected to observe an advisory lock wait');
}

await db.connect();
await stale.connect();
await observer.connect();
try {
  const token = await verifyEmail();
  assert.ok(token);
  const headers = {...publicHeaders,Authorization:`Bearer ${token}`};
  const auth = async () => responseJson(`${config.apiUrl}/auth/v1/user`, {headers}, 200);
  const identity = await auth();
  assert.equal(identity.email, email);
  assert.ok(identity.email_confirmed_at);
  authId = identity.id;

  const before = await responseJson(`${api}/mobile-detective/campaign`, {headers}, 200);
  const first = before.cases.find(item => item.id === 'case-sleep-001');
  assert.ok(first);
  assert.deepEqual(before.progress, []);
  const input = solution(first);
  const puzzle = first.puzzles.find(item => (item.options ?? item.factors ?? item.reasons ?? []).length);
  assert.ok(puzzle, 'Case 001 provides a published puzzle');
  const option = (puzzle.options ?? puzzle.factors ?? puzzle.reasons)[0];
  input.puzzleStates = {[puzzle.id]:[String(option.id ?? option.clueId ?? 0)]};
  input.wrongConclusionAttempts = 1;
  input.stars = 2;
  const submit = () => responseJson(`${api}/mobile-detective/solve`, {method:'POST',headers,body:JSON.stringify(input)}, 200);
  const submissions = baseline ? [await submit()] : await Promise.all([submit(),submit()]);
  const reward = submissions.find(item => item.coinsAwarded > 0);
  if (!baseline) {
    const retry = submissions.find(item => item.coinsAwarded === 0);
    assert.equal(retry.expAwarded, 0);
    assert.equal(retry.success, true);
  }
  assert.ok(reward.success && reward.expAwarded > 0 && reward.coinsAwarded > 0);

  const counts = async (id = authId) => (await observer.query(`select
    (select count(*)::int from public.healthclues_detective_player_progress where user_id=$1 and status='solved') as solved,
    (select count(*)::int from public.healthclues_xp_ledger where user_id=$1) as xp,
    (select coins::text from public.healthclues_mobile_wallets where user_id=$1) as coins
    `, [id])).rows[0];
  assert.deepEqual(await counts(), {solved:1,xp:1,coins:String(reward.coinsAwarded)});
  await setTimeout(1500);
  const readbackToken = await verifyEmail();
  assert.notEqual(readbackToken, token);
  const readbackHeaders = {...publicHeaders,Authorization:`Bearer ${readbackToken}`};
  const readbackIdentity = await responseJson(`${config.apiUrl}/auth/v1/user`,{headers:readbackHeaders},200);
  assert.equal(readbackIdentity.id,authId);
  const readback = await responseJson(`${api}/mobile-detective/campaign`,{headers:readbackHeaders},200);
  const progress = readback.progress.find(item => item.caseId === first.id);
  assert.equal(progress.status,'solved');
  assert.equal(progress.starsAwarded,input.stars);
  assert.deepEqual(progress.foundClueIds,input.foundClues);
  assert.deepEqual(progress.selectedConclusionIds,input.selectedConclusionIds);
  assert.deepEqual(progress.puzzleStates,input.puzzleStates);
  assert.equal(progress.wrongConclusionAttempts,input.wrongConclusionAttempts);
  assert.equal(progress.expAwarded,reward.expAwarded);
  assert.equal(progress.coinsAwarded,reward.coinsAwarded);
  const ownerWallet = await responseJson(`${api}/mobile-progress`,{headers:readbackHeaders},200);
  assert.equal(ownerWallet.coins,reward.coinsAwarded);
  assert.notEqual(authId, controlOwner);
  const controlBefore = await counts(controlOwner);
  assert.ok(controlBefore.solved > 0 && controlBefore.xp > 0 && Number(controlBefore.coins) > 0);
  const foreignRows = await responseJson(`${config.apiUrl}/rest/v1/healthclues_detective_player_progress?user_id=eq.${controlOwner}&select=case_id`,{headers:readbackHeaders},200);
  assert.deepEqual(foreignRows,[]);

  await stale.query(`set statement_timeout='8s'`);
  const {rows:[{pid}]} = await stale.query('select pg_backend_pid() as pid');
  await stale.query('set role service_role');
  const callSolve = (data = input) => stale.query(`select public.healthclues_solve_detective_case_v1(
    $1,null,$2,$3,$4,'[]'::jsonb,$5,$6,$7::jsonb) as solved`,
  [authId,data.caseId,data.stars,data.foundClues,data.selectedConclusionIds,data.wrongConclusionAttempts,JSON.stringify(data.puzzleStates)]);
  let inFlightReward;
  if (solveFirst) {
    const next = before.cases.find(item => item.id === reward.unlockedNextCaseId);
    assert.ok(next);
    await stale.query('begin');
    solveTransactionOpen = true;
    const {rows:[{solved}]} = await callSolve(solution(next));
    assert.equal(solved.first_clear,true);
    assert.ok(solved.exp_awarded > 0 && solved.coins_awarded > 0);
    inFlightReward = {caseId:next.id,xp:solved.exp_awarded,coins:solved.coins_awarded};
    assert.deepEqual(await counts(), {solved:1,xp:1,coins:String(reward.coinsAwarded)}, 'second solve is still uncommitted');
  }
  const request = await responseJson(`${config.apiUrl}/rest/v1/rpc/healthclues_request_data_deletion_v1`,
    {method:'POST',headers:serverHeaders,body:JSON.stringify({p_user_id:authId})}, 200);
  requestId = request.id;
  await responseJson(`${api}/mobile-detective/campaign`, {headers}, 423);
  if (!baseline && !solveFirst) {
    await assert.rejects(callSolve(), {code:'55000',message:'Detective data deletion is pending.'});
  }
  let waitingSolve;
  await db.query('begin');
  try {
    await db.query(`set local statement_timeout='8s'`);
    await db.query(`lock table public.healthclues_account_deletion_requests in share row exclusive mode`);
    const {rows:[guard]} = await db.query(`select count(*)::int as other_due from public.healthclues_account_deletion_requests
      where id<>$1 and status='requested' and purge_after<=now()`, [requestId]);
    assert.equal(guard.other_due, 0);
    const due = await db.query(`update public.healthclues_account_deletion_requests
      set recovery_until=now(),purge_after=now() where id=$1 and user_id=$2 and status='requested'`, [requestId,authId]);
    assert.equal(due.rowCount, 1);
    await db.query('set local role service_role');
    const {rows:[{pid:purgePid}]} = await db.query('select pg_backend_pid() as pid');
    const runningPurge = db.query('select public.healthclues_purge_due_data_deletions_v1(now(),1) as processed');
    runningPurge.catch(() => {});
    if (solveFirst) {
      try { await assertAdvisoryWait(purgePid); } finally {
        await stale.query('commit');
        solveTransactionOpen = false;
      }
    }
    const {rows:[result]} = await runningPurge;
    assert.equal(result.processed, 1);
    // Start a solve already admitted at the application boundary after the worker took its lock.
    if (baseline) {
      waitingSolve = callSolve();
      waitingSolve.catch(() => {});
      await assertAdvisoryWait(pid);
    } else if (!solveFirst) {
      await assert.rejects(callSolve(), {code:'55000',message:'Detective data purge is in progress.'});
    }
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  }

  const {rows:[completed]} = await db.query(`select user_id,status from public.healthclues_account_deletion_requests where id=$1`, [requestId]);
  assert.deepEqual(completed, {user_id:null,status:'purged'});
  assert.equal((await auth()).id, authId);
  assert.deepEqual(await counts(controlOwner), controlBefore);
  if (baseline) {
    const {rows:[{solved}]} = await waitingSolve;
    assert.equal(solved.exp_awarded, reward.expAwarded);
    assert.equal(solved.coins_awarded, reward.coinsAwarded);
    assert.deepEqual(await counts(), {solved:1,xp:1,coins:String(reward.coinsAwarded)});
    console.log(JSON.stringify({baseline:true,recreated:{progress:1,xp:1,coins:reward.coinsAwarded},outsideOwnerUnchanged:true}));
  } else {
    assert.deepEqual(await counts(), {solved:0,xp:0,coins:null});
    const after = await responseJson(`${api}/mobile-detective/campaign`, {headers}, 200);
    assert.deepEqual(after.progress, []);
    const wallet = await responseJson(`${api}/mobile-progress`, {headers}, 200);
    assert.equal(wallet.coins, 0);
    await setTimeout(1500);
    const secondToken = await verifyEmail();
    assert.notEqual(secondToken, token);
    const secondUser = await responseJson(`${config.apiUrl}/auth/v1/user`, {headers:{...publicHeaders,Authorization:`Bearer ${secondToken}`}}, 200);
    assert.equal(secondUser.id, authId);
    console.log(JSON.stringify({order:solveFirst?'solve-first':'purge-first',
      ...(solveFirst ? {inFlightSolveCommitted:inFlightReward,purgeWaited:true} : {solveRejected:'55000'}),
      secondAuthenticatedSession:{clues:progress.foundClueIds.length,conclusions:progress.selectedConclusionIds.length,wrongAttempts:progress.wrongConclusionAttempts,puzzles:Object.keys(progress.puzzleStates).length,foreignRows:foreignRows.length},
      noPurgeConcurrentSolve:{xp:reward.expAwarded,coins:reward.coinsAwarded,replayXp:0,replayCoins:0},committedPurge:{progress:0,xp:0,walletRows:0},apiCampaignProgress:0,apiWalletCoins:0,authSessionRetained:true,reauthenticatedSameOwner:true,outsideOwnerUnchanged:true}));
  }
} finally {
  if (solveTransactionOpen) await stale.query('rollback');
  if (!authId) {
    const {rows:[testUser]} = await db.query(`select id from auth.users where email=$1`, [email]);
    authId = testUser?.id;
  }
  if (authId) {
    const cleanup = await fetch(`${config.apiUrl}/auth/v1/admin/users/${authId}`, {method:'DELETE',headers:serverHeaders});
    assert.ok(cleanup.ok, 'remove only the dedicated disposable QA Auth account after verification');
  }
  if (requestId) await db.query(`delete from public.healthclues_account_deletion_requests where id=$1 and user_id is null and status='purged'`, [requestId]);
  for (const id of messageIds) await fetch(`${inbox}/message/${encodeURIComponent(id)}`, {method:'DELETE'}).catch(() => {});
  await stale.end();
  await observer.end();
  await db.end();
}
