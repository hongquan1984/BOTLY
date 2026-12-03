import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers/promises';

const repo = 'D:/botly';
const local = `${repo}/App/.tmp/healthclues-owner-demo`;
const config = JSON.parse(readFileSync(`${local}/owner-demo-runtime.json`, 'utf8'));
assert.equal(config.projectId, 'healthclues-owner-demo');
assert.equal(config.apiUrl, 'http://127.0.0.1:54321');
const { userId } = JSON.parse(readFileSync(`${local}/mobile-qa-session.json`, 'utf8'));
const { Client } = createRequire(`${repo}/package.json`)('pg');
const connect = async () => {
  const connection = new Client({host:'127.0.0.1',port:54322,user:'postgres',password:'postgres',database:'postgres'});
  await connection.connect();
  await connection.query(`set statement_timeout='12s'`);
  return connection;
};
const one = async (connection, sql, params) => (await connection.query(sql, params)).rows[0];
const worker = await connect();
const purgeSignature = 'public.healthclues_purge_due_data_deletions_v1(timestamptz,integer)';
const definition = async () => (await one(worker, 'select pg_get_functiondef($1::regprocedure) as sql', [purgeSignature])).sql;

function counts(connection) {
  return one(connection, `select
    (select count(*)::int from public.healthclues_detective_player_progress where user_id=$1) as progress,
    (select count(*)::int from public.healthclues_xp_ledger where user_id=$1) as xp,
    (select coins::text from public.healthclues_mobile_wallets where user_id=$1) as coins,
    (select count(*)::int from auth.users where id=$1 and email_confirmed_at is not null) as auth`, [userId]);
}

async function requestDuePurge() {
  const guard = await one(worker, `select
    count(*) filter (where purge_after <= now())::int as due,
    count(*) filter (where user_id=$1)::int as existing
    from public.healthclues_account_deletion_requests where status='requested'`, [userId]);
  assert.deepEqual(guard, {due:0,existing:0}, 'regression check requires no due requests or pending request for the test owner');
  await worker.query('set local role service_role');
  const {request} = await one(worker, `select public.healthclues_request_data_deletion_v1($1) as request`, [userId]);
  await worker.query('reset role');
  const due = await worker.query(`update public.healthclues_account_deletion_requests
    set recovery_until=now(), purge_after=now() where id=$1 and user_id=$2`, [request.id,userId]);
  assert.equal(due.rowCount, 1);
  return request.id;
}

async function purge() {
  await worker.query('set local role service_role');
  const {processed} = await one(worker, `select public.healthclues_purge_due_data_deletions_v1(now(),1) as processed`);
  await worker.query('reset role');
  return processed;
}

async function assertPurged(requestId, expectedCounts) {
  assert.deepEqual(await counts(worker), expectedCounts);
  assert.deepEqual(await one(worker, `select user_id,status from public.healthclues_account_deletion_requests where id=$1`, [requestId]),
    {user_id:null,status:'purged'});
  assert.equal(await purge(), 0, 'purge is idempotent');
}

try {
  const baseline = await counts(worker);
  assert.ok(baseline.progress > 0 && baseline.xp > 0 && Number(baseline.coins) > 0 && baseline.auth === 1);
  const {legacy} = await one(worker, `select count(*)::int as legacy from public.healthclues_detective_player_progress
    where jsonb_typeof(board_connections)='object'`);
  const fullyPurged = {progress:0,xp:0,coins:null,auth:1};
  console.log(JSON.stringify({source:'existing OTP-confirmed QA owner with actual solved cases', baseline, legacyObjectRows:legacy}));

  const mode = process.argv[2];
  if (mode === 'cutover') {
    const original = await definition();
    assert.doesNotMatch(original, /delete from public\.healthclues_detective_player_progress/i);
    const {overflow} = await one(worker, `select count(*)::int as overflow from public.healthclues_profiles
      where case when jsonb_typeof(profile->'mobileCoins')='number'
        then (profile->>'mobileCoins')::numeric>9007199254740991 else false end`);
    assert.equal(overflow, 0);

    await worker.query('begin');
    try {
      const requestId = await requestDuePurge();
      assert.equal(await purge(), 1);
      await assertPurged(requestId, {...fullyPurged,progress:baseline.progress});
      console.log('Confirmed old purge kept the solved detective rows.');
    } finally {
      await worker.query('rollback');
    }
    assert.deepEqual(await counts(worker), baseline);

    await worker.query('begin');
    try {
      const sql = readFileSync(process.argv[3], 'utf8');
      await worker.query(sql);
      assert.deepEqual(await counts(worker), baseline, 'DDL cutover itself must not modify owner data');
      const requestId = await requestDuePurge();
      assert.equal(await purge(), 1);
      await assertPurged(requestId, fullyPurged);
    } finally {
      await worker.query('rollback');
    }
    assert.equal(await definition(), original, 'DDL rollback restores the previous function');
    assert.deepEqual(await counts(worker), baseline, 'rollback restores every owner row and coin balance');
    console.log('PASS: dry-run cutover and rollback preserve the original RPC and owner state; no legacy wallet source exceeds the safe balance bound.');
  } else {
    assert.equal(mode, 'applied');
    assert.match(await definition(), /delete from public\.healthclues_detective_player_progress/i);
    const writer = await connect();
    const observer = await connect();
    try {
      const {pid} = await one(worker, 'select pg_backend_pid() pid');
      const data = await one(writer, `select case_id, found_clues, selected_conclusion_ids,
        board_connections, wrong_conclusion_attempts, puzzle_states
        from public.healthclues_detective_player_progress
        where user_id=$1 and status='solved' and jsonb_typeof(board_connections)='array'
        order by updated_at desc limit 1`, [userId]);
      assert.ok(data?.selected_conclusion_ids.length);
      await writer.query('begin');
      await writer.query('set local role service_role');
      const {replay} = await one(writer, `select public.healthclues_solve_detective_case_v1($1,null,$2,$3,$4,$5::jsonb,$6,$7,$8::jsonb) replay`,
        [userId,data.case_id,Math.max(0,3-data.wrong_conclusion_attempts),data.found_clues,JSON.stringify(data.board_connections),
          data.selected_conclusion_ids,data.wrong_conclusion_attempts,JSON.stringify(data.puzzle_states)]);
      assert.equal(replay.exp_awarded, 0);
      assert.equal(replay.coins_awarded, 0);

      await worker.query('begin');
      const requestId = await requestDuePurge();
      const running = purge();
      // Attach a rejection handler immediately while measuring the real lock wait.
      running.catch(() => {});
      let observedWait = false;
      try {
        for (let attempt = 0; attempt < 40; attempt++) {
          const {waiting} = await one(observer, `select exists(select 1 from pg_locks
            where pid=$1 and locktype='advisory' and not granted) waiting`, [pid]);
          if (waiting) { observedWait = true; break; }
          await setTimeout(75);
        }
      } finally {
        await writer.query('rollback');
      }
      assert.equal(await running, 1);
      assert.ok(observedWait, 'purge waited for the actual in-flight solve advisory lock');
      await assertPurged(requestId, fullyPurged);
    } finally {
      await writer.end();
      await observer.end();
      await worker.query('rollback');
    }
    assert.deepEqual(await counts(worker), baseline);
    const acls = await one(worker, `select has_function_privilege('service_role',$1,'execute') as server,
      has_function_privilege('authenticated',$1,'execute') as authenticated,
      has_function_privilege('anon',$1,'execute') as anon`, [purgeSignature]);
    assert.deepEqual(acls, {server:true,authenticated:false,anon:false});
    console.log('PASS: installed purge waited for in-flight solve, removed detective progress, XP and wallet, retained verified Auth, and restored baseline on rollback.');
  }
} finally {
  await worker.end();
}
