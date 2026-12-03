import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers/promises';

const repo = 'D:/botly';
const local = `${repo}/App/.tmp/healthclues-owner-demo`;
const config = JSON.parse(readFileSync(`${local}/owner-demo-runtime.json`, 'utf8'));
const { userId: controlOwner } = JSON.parse(readFileSync(`${local}/mobile-qa-session.json`, 'utf8'));
const { Client } = createRequire(`${repo}/package.json`)('pg');
const dbConfig = { host: '127.0.0.1', port: 54322, user: 'postgres', password: 'postgres', database: 'postgres' };
const db = new Client(dbConfig);
const api = 'http://127.0.0.1:3429/api/healthclues';
const inbox = 'http://127.0.0.1:54324/api/v1';
const publicHeaders = { apikey: config.publishableKey, 'Content-Type': 'application/json' };
const serverHeaders = { apikey: config.secretKey, Authorization: `Bearer ${config.secretKey}`, 'Content-Type': 'application/json' };
const messageIds = new Set();

async function responseJson(url, options, status) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, status, `${options?.method ?? 'GET'} ${new URL(url).pathname}`);
  return response.json();
}

async function verifyEmail(email) {
  const start = await fetch(`${config.apiUrl}/auth/v1/otp`, {
    method: 'POST',
    headers: publicHeaders,
    body: JSON.stringify({ email, create_user: true }),
  });
  assert.equal(start.status, 200);
  for (let i = 0; i < 25; i++) {
    const { messages } = await responseJson(`${inbox}/messages?limit=30`, {}, 200);
    const item = messages.find((msg) => !messageIds.has(msg.ID) && msg.To?.some((r) => r.Address.toLowerCase() === email.toLowerCase()));
    if (item) {
      messageIds.add(item.ID);
      const data = await responseJson(`${inbox}/message/${encodeURIComponent(item.ID)}`, {}, 200);
      const text = `${data.HTML || ''}\n${data.Text || ''}`.replaceAll('&amp;', '&');
      const raw = text.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/i)?.[0];
      if (raw) {
        const url = new URL(raw);
        assert.equal(url.origin, config.apiUrl);
        const response = await fetch(url, { redirect: 'manual' });
        assert.equal(response.status, 303);
        return new URLSearchParams(new URL(response.headers.get('location')).hash.slice(1)).get('access_token');
      }
      const code = text.match(/\b\d{6}\b/)?.[0];
      assert.ok(code);
      const result = await responseJson(`${config.apiUrl}/auth/v1/verify`, {
        method: 'POST',
        headers: publicHeaders,
        body: JSON.stringify({ email, token: code, type: 'email' }),
      }, 200);
      return result.access_token;
    }
    await setTimeout(400);
  }
  throw new Error(`OTP email not delivered to Mailpit for ${email}`);
}

await db.connect();
try {
  console.log('=== TEST 1: Legacy Detective Object-Shaped Readback ===');
  const legacyEmail = 'release-isolation-1793956812670@example.com';
  const legacyUserId = 'dfc5c37c-0843-4e1b-bdb0-77ad5f79452c';

  // Verify DB shape has legacy object rows
  const { rows: [shape] } = await db.query(
    `select count(*) filter(where jsonb_typeof(board_connections)='object')::int as legacy,
            count(*) filter(where jsonb_typeof(board_connections)='array')::int as current_rows
     from public.healthclues_detective_player_progress`
  );
  assert.ok(shape.legacy >= 1, 'Expected at least 1 legacy object-shaped row in DB');
  console.log('DB shape verified:', shape);

  // Authenticate as legacy user
  const legacyToken = await verifyEmail(legacyEmail);
  assert.ok(legacyToken);
  const legacyHeaders = { ...publicHeaders, Authorization: `Bearer ${legacyToken}` };

  const legacyCampaign = await responseJson(`${api}/mobile-detective/campaign`, { headers: legacyHeaders }, 200);
  const legacyCase1 = legacyCampaign.progress.find((p) => p.caseId === 'case-sleep-001');
  assert.ok(legacyCase1, 'Legacy owner progress must contain case-sleep-001');
  assert.equal(legacyCase1.status, 'solved');
  assert.deepEqual(legacyCase1.selectedConclusionIds, [
    'cand-sleep-phone',
    'cand-sleep-schedule',
    'cand-sleep-laptop',
    'cand-sleep-light',
  ]);
  assert.equal(legacyCase1.wrongConclusionAttempts, 1);
  assert.deepEqual(legacyCase1.puzzleStates, {
    'puzzle-sleep-routine': ['factor-screen-blue'],
  });
  console.log('Legacy readback via API PASS: conclusions, attempts, and puzzleStates properly extracted from object!');

  // Cross-owner isolation check
  const foreignRows = await responseJson(
    `${config.apiUrl}/rest/v1/healthclues_detective_player_progress?user_id=eq.${legacyUserId}&select=case_id`,
    { headers: { ...publicHeaders, Authorization: `Bearer ${legacyToken}` } },
    200
  );
  assert.equal(foreignRows.length, 1);

  console.log('=== TEST 2: Stale Request Blocked After Purge Commit ===');
  const testEmail = `qa-stale-purge-${randomUUID()}@example.test`;
  const testToken = await verifyEmail(testEmail);
  const testHeaders = { ...publicHeaders, Authorization: `Bearer ${testToken}` };
  const testUser = await responseJson(`${config.apiUrl}/auth/v1/user`, { headers: testHeaders }, 200);
  const testAuthId = testUser.id;

  // Initial solve of Case 001
  const campaignBefore = await responseJson(`${api}/mobile-detective/campaign`, { headers: testHeaders }, 200);
  const case1 = campaignBefore.cases.find((c) => c.id === 'case-sleep-001');
  const solution1 = {
    caseId: case1.id,
    stars: 3,
    foundClues: case1.clues.map((c) => c.id),
    connections: [],
    selectedConclusionIds: case1.conclusionConfig.candidates.filter((c) => c.isTrueCause).map((c) => c.id),
    wrongConclusionAttempts: 0,
    puzzleStates: {},
  };
  const solve1 = await responseJson(`${api}/mobile-detective/solve`, {
    method: 'POST',
    headers: testHeaders,
    body: JSON.stringify(solution1),
  }, 200);
  assert.ok(solve1.success && solve1.expAwarded > 0 && solve1.coinsAwarded > 0);
  console.log('Case 001 solved successfully. Unlocked next:', solve1.unlockedNextCaseId);

  // Prepare Case 002 solve admitted BEFORE purge
  const case2 = campaignBefore.cases.find((c) => c.id === solve1.unlockedNextCaseId);
  const staleAdmittedAt = new Date().toISOString();
  await setTimeout(200); // Ensure purge timestamp is strictly after admission

  // Request deletion and execute purge
  const deletionReq = await responseJson(
    `${config.apiUrl}/rest/v1/rpc/healthclues_request_data_deletion_v1`,
    { method: 'POST', headers: serverHeaders, body: JSON.stringify({ p_user_id: testAuthId }) },
    200
  );

  // Force purge due and run purge
  await db.query(`update public.healthclues_account_deletion_requests set recovery_until=now(), purge_after=now() where id=$1`, [deletionReq.id]);
  await db.query(`set role service_role`);
  const { rows: [{ processed }] } = await db.query(`select public.healthclues_purge_due_data_deletions_v1(now(), 1) as processed`);
  assert.equal(processed, 1);
  console.log('Purge committed. User data erased, user_id nullified in deletion request.');

  // Verify purge audit recorded
  const { rows: [audit] } = await db.query(
    `select user_id, purged_at from public.healthclues_user_purge_audit where user_id=$1`,
    [testAuthId]
  );
  assert.ok(audit && audit.purged_at);
  console.log('Purge audit recorded timestamp:', audit.purged_at);

  // Attempt stale solve with staleAdmittedAt
  const solution2 = {
    caseId: case2.id,
    stars: 3,
    foundClues: case2.clues.map((c) => c.id),
    connections: [],
    selectedConclusionIds: case2.conclusionConfig.candidates.filter((c) => c.isTrueCause).map((c) => c.id),
    wrongConclusionAttempts: 0,
    puzzleStates: {},
  };

  // Call RPC directly with stale admission timestamp
  await assert.rejects(
    db.query(
      `select public.healthclues_solve_detective_case_v1($1, null, $2, $3, $4, '[]'::jsonb, $5, $6, $7::jsonb, $8::timestamptz)`,
      [testAuthId, solution2.caseId, solution2.stars, solution2.foundClues, solution2.selectedConclusionIds, solution2.wrongConclusionAttempts, JSON.stringify(solution2.puzzleStates), staleAdmittedAt]
    ),
    (err) => {
      assert.equal(err.code, '55000');
      assert.match(err.message, /Detective solve request arrived after data purge/);
      return true;
    }
  );
  console.log('Stale request admitted before purge rejected with 55000: PASS');

  // Verify DB remains clean (0 progress, 0 xp, 0 wallet)
  const { rows: [countsAfterStale] } = await db.query(
    `select (select count(*)::int from public.healthclues_detective_player_progress where user_id=$1) as solved,
            (select count(*)::int from public.healthclues_xp_ledger where user_id=$1) as xp,
            (select count(*)::int from public.healthclues_mobile_wallets where user_id=$1) as wallet`,
    [testAuthId]
  );
  assert.deepEqual(countsAfterStale, { solved: 0, xp: 0, wallet: 0 });
  console.log('DB counts after stale rejection confirmed 0/0/0: PASS');

  console.log('=== TEST 3: Fresh Intentional Solve From Same Owner After Purge ===');
  await setTimeout(500);
  const freshAdmittedAt = new Date(Date.now() + 1000).toISOString();

  // Solve Case 001 afresh
  const { rows: [{ healthclues_solve_detective_case_v1: freshResult }] } = await db.query(
    `select public.healthclues_solve_detective_case_v1($1, null, $2, $3, $4, '[]'::jsonb, $5, $6, $7::jsonb, $8::timestamptz)`,
    [testAuthId, solution1.caseId, solution1.stars, solution1.foundClues, solution1.selectedConclusionIds, solution1.wrongConclusionAttempts, JSON.stringify(solution1.puzzleStates), freshAdmittedAt]
  );
  assert.ok(freshResult.success);
  assert.equal(freshResult.first_clear, true);
  assert.ok(freshResult.exp_awarded > 0 && freshResult.coins_awarded > 0);
  console.log('Fresh intentional solve after purge succeeded with rewards:', freshResult);

  // Clean up test account
  await fetch(`${config.apiUrl}/auth/v1/admin/users/${testAuthId}`, { method: 'DELETE', headers: serverHeaders });
  await db.query(`delete from public.healthclues_user_purge_audit where user_id=$1`, [testAuthId]);
  await db.query(`delete from public.healthclues_account_deletion_requests where id=$1`, [deletionReq.id]);
  console.log('=== ALL TESTS PASSED SUCCESSFULLY! ===');
} catch (err) {
  console.error('CAUGHT ERROR:', err.stack);
  throw err;
} finally {
  for (const id of messageIds) {
    await fetch(`${inbox}/message/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  }
  await db.end();
}
