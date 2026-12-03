import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { Client } = createRequire('D:/botly/package.json')('pg');
const pg = new Client({host:'127.0.0.1',port:54322,user:'postgres',password:'postgres',database:'postgres'});
await pg.connect();
try {
  const {rows:[owner]} = await pg.query(`select u.id from auth.users u where u.email_confirmed_at is not null
    and u.email ~* '@(example|test)[.](test|local|com|invalid)$'
    and not exists (select 1 from public.healthclues_profiles p where p.user_id=u.id)
    and not exists (select 1 from public.healthclues_detective_player_progress p where p.user_id=u.id)
    and not exists (select 1 from public.healthclues_xp_ledger l where l.user_id=u.id and l.idempotency_key='detective-clear:case-sleep-001')
    order by u.created_at desc limit 1`);
  if (!owner) {
    console.log('BLOCK: no existing verified test account without a wallet profile.');
    process.exitCode = 2;
  } else {
    const {rows:[row]} = await pg.query(`select case_payload from public.healthclues_detective_case_files where id='case-sleep-001'`);
    const data = row.case_payload;
    await pg.query('begin');
    await pg.query('set local role service_role');
    try {
      await assert.rejects(pg.query(`select public.healthclues_solve_detective_case_v1(
        $1::uuid, null::uuid, $2::text, 3, $3::text[], '[]'::jsonb, $4::text[], 0, '{}'::jsonb)`,
      [owner.id,data.id,data.clues.map(clue => clue.id),data.conclusionConfig.candidates.filter(item => item.isTrueCause).map(item => item.id)]),
      /owner wallet is unavailable/);
    } finally {
      await pg.query('rollback');
    }
    const {rows:[counts]} = await pg.query(`select
      (select count(*)::int from public.healthclues_xp_ledger where user_id=$1 and idempotency_key='detective-clear:case-sleep-001') as xp,
      (select count(*)::int from public.healthclues_detective_player_progress where user_id=$1 and case_id='case-sleep-001') as progress`,[owner.id]);
    assert.deepEqual(counts,{xp:0,progress:0});
    console.log('PASS: missing wallet aborts the real solve RPC and leaves zero solve or XP records.');
  }
} finally {
  await pg.end();
}
