import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers/promises';

const root = 'D:/botly';
const require = createRequire(`${root}/package.json`);
const { Client } = require('pg');
const ownerDemo = `${root}/App/.tmp/healthclues-owner-demo`;
const config = JSON.parse(readFileSync(`${ownerDemo}/owner-demo-runtime.json`, 'utf8'));
const qa = JSON.parse(readFileSync(`${ownerDemo}/mobile-qa-session.json`, 'utf8'));
assert.equal(config.apiUrl, 'http://127.0.0.1:54321');
assert.equal(config.projectId, 'healthclues-owner-demo');
const api = 'http://127.0.0.1:3354/api/healthclues';
const inbox = 'http://127.0.0.1:54324/api/v1';
const publicHeaders = { apikey: config.publishableKey, 'Content-Type': 'application/json' };
const pg = new Client({host:'127.0.0.1',port:54322,user:'postgres',password:'postgres',database:'postgres'});

async function listMessages() {
  const response = await fetch(`${inbox}/messages?limit=30`);
  assert.equal(response.status, 200, 'Mailpit list');
  return (await response.json()).messages;
}

async function login(email) {
  const before = new Set((await listMessages()).map((message) => message.ID));
  const otp = await fetch(`${config.apiUrl}/auth/v1/otp`, {
    method:'POST', headers:publicHeaders, body:JSON.stringify({email,create_user:false}),
  });
  assert.equal(otp.status, 200, 'Supabase OTP request');
  for (let attempt = 0; attempt < 25; attempt++) {
    for (const summary of await listMessages()) {
      if (before.has(summary.ID) || !summary.To?.some(recipient => recipient.Address.toLowerCase() === email.toLowerCase())) continue;
      const message = await (await fetch(`${inbox}/message/${encodeURIComponent(summary.ID)}`)).json();
      const raw = `${message.HTML || ''}\n${message.Text || ''}`.replaceAll('&amp;', '&');
      const link = raw.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/i);
      let session;
      if (link) {
        const verificationUrl = new URL(link[0]);
        assert.equal(verificationUrl.origin, config.apiUrl);
        const verified = await fetch(verificationUrl, {redirect:'manual'});
        assert.equal(verified.status, 303, 'real Auth link verification');
        const location = new URL(verified.headers.get('location'));
        session = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
      } else {
        const code = raw.match(/\b\d{6}\b/)?.[0];
        assert.ok(code, 'Mailpit verification code');
        const verified = await fetch(`${config.apiUrl}/auth/v1/verify`, {
          method:'POST',headers:publicHeaders,body:JSON.stringify({email,token:code,type:'email'}),
        });
        assert.equal(verified.status, 200, 'real Auth OTP verification');
        session = await verified.json();
      }
      assert.ok(session.access_token, 'Supabase access token');
      const user = await fetch(`${config.apiUrl}/auth/v1/user`, {headers:{...publicHeaders,Authorization:`Bearer ${session.access_token}`}});
      assert.equal(user.status, 200, 'verified Supabase user');
      const identity = await user.json();
      assert.ok(identity.email_confirmed_at, 'provider-confirmed email');
      return { token:session.access_token, id:identity.id };
    }
    await setTimeout(600);
  }
  throw new Error('No new Supabase verification message reached local Mailpit.');
}

async function call(session, endpoint, body, expected = 200) {
  const response = await fetch(`${api}/${endpoint}`, {
    headers: {...(session ? { Authorization:`Bearer ${session.token}` } : {}), 'Content-Type':'application/json'},
    ...(body === undefined ? {} : {method:'POST',body:JSON.stringify(body)}),
  });
  assert.equal(response.status, expected, endpoint);
  assert.match(response.headers.get('content-type'), /application\/json/);
  return response.json();
}

await pg.connect();
try {
  await call(null, 'mobile-detective/campaign', undefined, 401);
  await call(null, 'mobile-detective/solve', {}, 401);
  const owner = await login(qa.email);
  assert.equal(owner.id, qa.userId);
  const {rows:[otherAccount]} = await pg.query(`select id,email from auth.users
    where id<>$1 and email_confirmed_at is not null and email ~* '@(example|test)[.](test|local|com|invalid)$'
    order by created_at desc limit 1`,[owner.id]);
  assert.ok(otherAccount, 'Existing second confirmed local QA account');
  const outsider = await login(otherAccount.email);
  assert.equal(outsider.id, otherAccount.id);
  await setTimeout(1500);
  const deviceTwo = await login(qa.email);
  assert.equal(deviceTwo.id, owner.id);
  assert.notEqual(deviceTwo.token, owner.token, 'independent authenticated client session');
  const campaign = await call(owner, 'mobile-detective/campaign');
  const outsiderBefore = await call(outsider, 'mobile-detective/campaign');
  const solved = new Set(campaign.progress.filter(row => row.status === 'solved').map(row => row.caseId));
  const first = campaign.cases.find(item => !solved.has(item.id) && (!item.prerequisiteCaseId || solved.has(item.prerequisiteCaseId)));
  assert.ok(first?.clues?.length && first.conclusionConfig?.candidates?.length);
  const before = await call(owner, 'mobile-progress');
  const puzzle = first.puzzles?.find(item => (item.options ?? item.factors ?? item.reasons ?? []).length);
  const option = puzzle && (puzzle.options ?? puzzle.factors ?? puzzle.reasons)[0];
  const data = {
    caseId:first.id, stars:2, wrongConclusionAttempts:1,
    foundClues:first.clues.map(clue => clue.id),
    selectedConclusionIds:first.conclusionConfig.candidates.filter(candidate => candidate.isTrueCause).map(candidate => candidate.id),
    puzzleStates:puzzle ? {[puzzle.id]:[String(option.id ?? option.clueId ?? 0)]} : {},
    connections:[],
  };
  const next = campaign.cases.find(item => item.prerequisiteCaseId === first.id);
  assert.ok(next);
  await call(owner, 'mobile-detective/solve', {...data,caseId:next.id}, 409);
  const submissions = await Promise.all([call(owner, 'mobile-detective/solve', data),call(owner, 'mobile-detective/solve', data)]);
  const reward = submissions.find(result => result.coinsAwarded > 0);
  const retry = submissions.find(result => result.coinsAwarded === 0);
  assert.ok(reward?.success && retry?.success, 'simultaneous solves return one grant and one replay');
  assert.equal(reward.coinsAwarded, Math.round(first.resolution.coinReward * 0.7));
  assert.equal(reward.expAwarded, first.resolution.expReward + 10);
  assert.equal(retry.expAwarded, 0);
  assert.equal(reward.unlockedNextCaseId, next.id);

  const [reload,crossClient,wallet,outsiderAfter] = await Promise.all([
    call(owner,'mobile-detective/campaign'),call(deviceTwo,'mobile-detective/campaign'),call(deviceTwo,'mobile-progress'),call(outsider,'mobile-detective/campaign'),
  ]);
  assert.deepEqual(crossClient.progress, reload.progress);
  assert.deepEqual(outsiderAfter.progress, outsiderBefore.progress);
  const progress = crossClient.progress.find(item => item.caseId === first.id);
  assert.equal(progress.status, 'solved');
  assert.deepEqual(progress.foundClueIds,data.foundClues);
  assert.deepEqual(progress.selectedConclusionIds,data.selectedConclusionIds);
  assert.equal(progress.wrongConclusionAttempts,data.wrongConclusionAttempts);
  assert.deepEqual(progress.puzzleStates,data.puzzleStates);
  const priorPuzzle = puzzle ? progress : campaign.progress.find(row => row.status === 'solved' && Object.keys(row.puzzleStates).length);
  assert.ok(priorPuzzle, 'puzzle persisted by a legitimate solve');
  assert.deepEqual(crossClient.progress.find(item => item.caseId === priorPuzzle.caseId).puzzleStates, priorPuzzle.puzzleStates);
  assert.equal(progress.expAwarded,reward.expAwarded);
  assert.equal(progress.coinsAwarded,reward.coinsAwarded);
  assert.equal(wallet.coins-before.coins,reward.coinsAwarded);
  const ledger = await pg.query(`select amount from public.healthclues_xp_ledger where user_id=$1 and idempotency_key=$2`,[owner.id,`detective-clear:${first.id}`]);
  assert.deepEqual(ledger.rows,[{amount:reward.expAwarded}]);
  const rls = await fetch(`${config.apiUrl}/rest/v1/healthclues_detective_player_progress?user_id=eq.${owner.id}&select=case_id`,{headers:{...publicHeaders,Authorization:`Bearer ${outsider.token}`}});
  assert.equal(rls.status, 200);
  assert.deepEqual(await rls.json(), []);
  const legacyRows = (await pg.query(`select count(*)::int as count from public.healthclues_detective_player_progress where jsonb_typeof(board_connections)='object'`)).rows[0].count;
  console.log(JSON.stringify({firstCase:first.id,unlocked:next.id,firstClear:{xp:reward.expAwarded,coins:reward.coinsAwarded},replay:{xp:retry.expAwarded,coins:retry.coinsAwarded},clues:progress.foundClueIds.length,conclusions:progress.selectedConclusionIds.length,puzzleReadback:{caseId:priorPuzzle.caseId,fields:Object.keys(priorPuzzle.puzzleStates).length},wrongAttempts:progress.wrongConclusionAttempts,walletDelta:wallet.coins-before.coins,ledgerEntries:ledger.rowCount,secondSessionReadback:true,secondOwnerVisibility:0,legacyRows}));
} finally {
  await pg.end();
}
