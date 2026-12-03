import assert from 'node:assert/strict';
import { Client } from 'pg';
import { randomUUID } from 'node:crypto';

const db = new Client({ host: '127.0.0.1', port: 54322, user: 'postgres', password: 'postgres', database: 'postgres' });
await db.connect();

try {
  console.log('=== Checking table columns and constraints ===');
  const { rows: chatCols } = await db.query(
    "select column_name, data_type, is_nullable from information_schema.columns where table_schema='public' and table_name='healthclues_lumi_chats' order by ordinal_position"
  );
  const chatColNames = chatCols.map(c => c.column_name);
  assert.ok(chatColNames.includes('user_id'));
  assert.ok(chatColNames.includes('request_id'));
  assert.ok(chatColNames.includes('cadence_slot'));
  assert.ok(chatColNames.includes('prompt_text'));
  assert.ok(chatColNames.includes('user_reply_text'));
  assert.ok(chatColNames.includes('lumi_response_text'));
  assert.ok(chatColNames.includes('safety_flag'));
  assert.ok(chatColNames.includes('suggested_goal'));
  assert.ok(chatColNames.includes('extracted_fact_keys'));

  const { rows: knowCols } = await db.query(
    "select column_name, data_type, is_nullable from information_schema.columns where table_schema='public' and table_name='healthclues_player_knowledge' order by ordinal_position"
  );
  const knowColNames = knowCols.map(c => c.column_name);
  assert.ok(knowColNames.includes('user_id'));
  assert.ok(knowColNames.includes('category'));
  assert.ok(knowColNames.includes('fact_key'));
  assert.ok(knowColNames.includes('fact_value'));
  assert.ok(knowColNames.includes('source'));
  assert.ok(knowColNames.includes('confidence'));
  assert.ok(knowColNames.includes('expires_at'));

  console.log('=== Checking unique constraints ===');
  const { rows: uniqueConstraints } = await db.query(`
    select tc.table_name, tc.constraint_name
    from information_schema.table_constraints tc
    where tc.table_schema = 'public'
      and tc.table_name in ('healthclues_lumi_chats', 'healthclues_player_knowledge')
      and tc.constraint_type = 'UNIQUE'
  `);
  console.log('Unique constraints:', uniqueConstraints);
  assert.ok(uniqueConstraints.some(c => c.table_name === 'healthclues_lumi_chats'));
  assert.ok(uniqueConstraints.some(c => c.table_name === 'healthclues_player_knowledge'));

  console.log('=== Testing RLS Policies ===');
  const { rows: policies } = await db.query(`
    select tablename, policyname, roles, cmd, qual, with_check
    from pg_policies
    where schemaname = 'public' and tablename in ('healthclues_lumi_chats', 'healthclues_player_knowledge')
  `);
  console.log('Policies found:', policies.map(p => `${p.tablename}: ${p.policyname} (${p.cmd})`));
  assert.ok(policies.some(p => p.tablename === 'healthclues_lumi_chats' && p.policyname === 'owner_access'));
  assert.ok(policies.some(p => p.tablename === 'healthclues_player_knowledge' && p.policyname === 'owner_access'));

  console.log('=== Testing Functional Insert & Purge in Transaction ===');
  await db.query('begin');
  const { rows: [testUser] } = await db.query("select id from auth.users limit 1");
  assert.ok(testUser, 'Need at least one user in auth.users for test');
  const userId = testUser.id;
  const requestId = randomUUID();

  // Test insert chat
  await db.query(`
    insert into public.healthclues_lumi_chats (
      user_id, request_id, cadence_slot, local_date, locale,
      prompt_text, user_reply_text, reply_source, lumi_response_text
    ) values (
      $1, $2, 'morning', current_date, 'vi',
      'Chào bạn! Sáng nay thế nào?', 'Hôm nay hơi mỏi khớp ngón chân', 'chip', 'Lumi nhớ uống nhiều nước ấm nhé!'
    )
  `, [userId, requestId]);

  // Test idempotency using savepoint
  await db.query('savepoint sp_idem');
  try {
    await db.query(`
      insert into public.healthclues_lumi_chats (
        user_id, request_id, cadence_slot, local_date, locale,
        prompt_text, user_reply_text, reply_source
      ) values (
        $1, $2, 'morning', current_date, 'vi',
        'Duplicate prompt', 'Duplicate reply', 'chip'
      )
    `, [userId, requestId]);
    assert.fail('Expected unique constraint violation on (user_id, request_id)');
  } catch (e) {
    assert.match(e.message, /unique/i);
    await db.query('rollback to savepoint sp_idem');
  }

  // Test insert knowledge
  await db.query(`
    insert into public.healthclues_player_knowledge (
      user_id, category, fact_key, fact_value, source, confidence, expires_at
    ) values (
      $1, 'recent_signals', 'acute_joint_pain', '{"location": "toe", "severity": 2}'::jsonb,
      'lumi_chat', 0.90, now() + interval '72 hours'
    )
  `, [userId]);

  // Test unique category + fact_key upsert
  await db.query(`
    insert into public.healthclues_player_knowledge (
      user_id, category, fact_key, fact_value, source, confidence, expires_at
    ) values (
      $1, 'recent_signals', 'acute_joint_pain', '{"location": "toe", "severity": 3}'::jsonb,
      'lumi_chat', 0.95, now() + interval '72 hours'
    )
    on conflict (user_id, category, fact_key) do update set
      fact_value = excluded.fact_value,
      confidence = excluded.confidence,
      updated_at = now()
  `, [userId]);

  // Verify counts
  const { rows: [chatCount] } = await db.query("select count(*)::int as c from public.healthclues_lumi_chats where user_id=$1 and request_id=$2", [userId, requestId]);
  assert.equal(chatCount.c, 1);
  const { rows: [knowCount] } = await db.query("select count(*)::int as c from public.healthclues_player_knowledge where user_id=$1 and fact_key='acute_joint_pain'", [userId]);
  assert.equal(knowCount.c, 1);

  // Test purge query simulation
  await db.query("delete from public.healthclues_lumi_chats where user_id=$1", [userId]);
  await db.query("delete from public.healthclues_player_knowledge where user_id=$1", [userId]);

  const { rows: [chatAfter] } = await db.query("select count(*)::int as c from public.healthclues_lumi_chats where user_id=$1 and request_id=$2", [userId, requestId]);
  assert.equal(chatAfter.c, 0);
  const { rows: [knowAfter] } = await db.query("select count(*)::int as c from public.healthclues_player_knowledge where user_id=$1 and fact_key='acute_joint_pain'", [userId]);
  assert.equal(knowAfter.c, 0);

  await db.query('rollback'); // Roll back test changes

  console.log('=== ALL MIGRATION VERIFICATION CHECKS PASSED ===');
} catch (err) {
  console.error('Verification failed:', err);
  process.exit(1);
} finally {
  await db.end();
}
