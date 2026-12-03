import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers/promises';

const repo = 'D:/botly';
const config = JSON.parse(readFileSync(`${repo}/App/.tmp/healthclues-owner-demo/owner-demo-runtime.json`, 'utf8'));
assert.equal(config.projectId, 'healthclues-owner-demo');
assert.equal(config.apiUrl, 'http://127.0.0.1:54321');
const { Client } = createRequire(`${repo}/package.json`)('pg');
const db = new Client({host:'127.0.0.1',port:54322,user:'postgres',password:'postgres',database:'postgres'});
const api = 'http://127.0.0.1:3357/api/healthclues';
const inbox = 'http://127.0.0.1:54324/api/v1';
const email = `qa-detective-purge-${randomUUID()}@example.test`;
const publicHeaders = {apikey:config.publishableKey,'Content-Type':'application/json'};
const serverHeaders = {apikey:config.secretKey,Authorization:`Bearer ${config.secretKey}`,'Content-Type':'application/json'};
let authId;
let requestId;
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

await db.connect();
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
  const reward = await responseJson(`${api}/mobile-detective/solve`, {method:'POST',headers,body:JSON.stringify({
    caseId:first.id,stars:3,foundClues:first.clues.map(item => item.id),connections:[],
    selectedConclusionIds:first.conclusionConfig.candidates.filter(item => item.isTrueCause).map(item => item.id),
    wrongConclusionAttempts:0,puzzleStates:{},
  })}, 200);
  assert.ok(reward.success && reward.expAwarded > 0 && reward.coinsAwarded > 0);

  const counts = async () => (await db.query(`select
    (select count(*)::int from public.healthclues_detective_player_progress where user_id=$1 and status='solved') as solved,
    (select count(*)::int from public.healthclues_xp_ledger where user_id=$1) as xp,
    (select coins::text from public.healthclues_mobile_wallets where user_id=$1) as coins
    `, [authId])).rows[0];
  assert.deepEqual(await counts(), {solved:1,xp:1,coins:String(reward.coinsAwarded)});

  const request = await responseJson(`${config.apiUrl}/rest/v1/rpc/healthclues_request_data_deletion_v1`,
    {method:'POST',headers:serverHeaders,body:JSON.stringify({p_user_id:authId})}, 200);
  requestId = request.id;
  await responseJson(`${api}/mobile-detective/campaign`, {headers}, 423);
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
    const {rows:[result]} = await db.query('select public.healthclues_purge_due_data_deletions_v1(now(),1) as processed');
    assert.equal(result.processed, 1);
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  }

  assert.deepEqual(await counts(), {solved:0,xp:0,coins:null});
  const {rows:[completed]} = await db.query(`select user_id,status from public.healthclues_account_deletion_requests where id=$1`, [requestId]);
  assert.deepEqual(completed, {user_id:null,status:'purged'});
  assert.equal((await auth()).id, authId);
  const after = await responseJson(`${api}/mobile-detective/campaign`, {headers}, 200);
  assert.deepEqual(after.progress, []);
  const wallet = await responseJson(`${api}/mobile-progress`, {headers}, 200);
  assert.equal(wallet.coins, 0);
  await setTimeout(1500);
  const secondToken = await verifyEmail();
  assert.notEqual(secondToken, token);
  const secondUser = await responseJson(`${config.apiUrl}/auth/v1/user`, {headers:{...publicHeaders,Authorization:`Bearer ${secondToken}`}}, 200);
  assert.equal(secondUser.id, authId);
  console.log(JSON.stringify({actualSolve:{xp:reward.expAwarded,coins:reward.coinsAwarded},committedPurge:{progress:0,xp:0,walletRows:0},apiCampaignProgress:0,apiWalletCoins:0,authSessionRetained:true,reauthenticatedSameOwner:true}));
} finally {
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
  await db.end();
}
