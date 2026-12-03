import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { ALL_CHAPTERS, ALL_DETECTIVE_CASES } from 'file:///D:/botly/App/gametrinhtham/src/data/cases.ts';

const root = 'D:/botly';
const require = createRequire(`${root}/package.json`);
const { Client } = require('pg');
const ownerDemo = `${root}/App/.tmp/healthclues-owner-demo`;
const config = JSON.parse(readFileSync(`${ownerDemo}/owner-demo-runtime.json`, 'utf8'));
assert.equal(config.apiUrl, 'http://127.0.0.1:54321');
assert.equal(config.projectId, 'healthclues-owner-demo');
const pg = new Client({host:'127.0.0.1',port:54322,user:'postgres',password:'postgres',database:'postgres'});
await pg.connect();
try {
  await pg.query('begin');
  for (const c of ALL_CHAPTERS) {
    await pg.query(`insert into public.healthclues_detective_chapters
      (id,chapter_number,title,subtitle,description,region,icon,color,is_published)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do nothing`,
    [c.id,c.chapterNumber,c.title,c.subtitle,c.description,c.region,c.icon,c.color,c.isPublished]);
  }
  for (const c of ALL_DETECTIVE_CASES) {
    await pg.query(`insert into public.healthclues_detective_case_files as existing
      (id,chapter_id,chapter_order,prerequisite_case_id,title,subtitle,topic,region,difficulty,content_version,publication_status,exp_reward,case_payload)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      on conflict(id) do update set exp_reward=excluded.exp_reward, case_payload=excluded.case_payload
      where existing.case_payload = '{}'::jsonb`,
    [c.id,c.chapterId,c.chapterOrder,c.prerequisiteCaseId,c.title,c.subtitle,c.topic,c.region,c.difficulty,c.contentVersion,c.publicationStatus,c.resolution.expReward,c]);
  }
  const acl = (await pg.query(`select
    to_regprocedure('public.healthclues_solve_detective_case_v1(uuid,uuid,text,integer,text[],jsonb)') is null as legacy_rpc_absent,
    has_function_privilege('anon',s,'EXECUTE') as anon_exec,
    has_function_privilege('authenticated',s,'EXECUTE') as authenticated_exec,
    has_function_privilege('service_role',s,'EXECUTE') as service_exec,
    has_table_privilege('authenticated','public.healthclues_detective_player_progress','UPDATE') as client_update,
    has_table_privilege('authenticated','public.healthclues_detective_player_progress','INSERT') as client_insert,
    has_table_privilege('authenticated','public.healthclues_detective_player_progress','SELECT') as owner_select
    from (values ('public.healthclues_solve_detective_case_v1(uuid,uuid,text,integer,text[],jsonb,text[],integer,jsonb)')) f(s)`)).rows[0];
  assert.deepEqual(acl, {legacy_rpc_absent:true,anon_exec:false,authenticated_exec:false,service_exec:true,client_update:false,client_insert:false,owner_select:true});
  console.log('Final database grants:', JSON.stringify(acl));
  await pg.query('commit');
  await pg.query("notify pgrst, 'reload schema'");
  const qa = JSON.parse(readFileSync(`${ownerDemo}/mobile-qa-session.json`,'utf8'));
  const qaState = (await pg.query(`select exists(select 1 from public.healthclues_profiles where user_id=$1) as profile,
    (select count(*)::int from public.healthclues_detective_player_progress where user_id=$1) as rows,
    (select count(*)::int from public.healthclues_detective_player_progress where jsonb_typeof(board_connections)='object') as legacy_rows`, [qa.userId])).rows[0];
  console.log('Existing QA account and catalog:', JSON.stringify({...qaState,cases:ALL_DETECTIVE_CASES.length}));
} finally {
  await pg.end();
}

const folder = process.argv[2];
assert.ok(folder);
for (const path of [
  'src/features/healthclues/server.ts',
  'src/lib/healthclues-detective-db.ts',
  'src/lib/supabase-server.ts',
  'src/app/api/healthclues/mobile-detective/campaign/route.ts',
  'src/app/api/healthclues/mobile-detective/solve/route.ts',
  'src/app/api/healthclues/mobile-progress/route.ts',
]) {
  const dest = join(folder, path);
  mkdirSync(join(dest, '..'), { recursive: true });
  copyFileSync(join(root, path), dest);
}
writeFileSync(join(folder,'package.json'),JSON.stringify({name:'healthclues-detective-runtime',private:true}));
writeFileSync(join(folder,'tsconfig.json'),JSON.stringify({compilerOptions:{baseUrl:'.',paths:{'@/*':['./src/*']}}}));
if (!existsSync(join(folder,'node_modules'))) symlinkSync(join(root,'node_modules'),join(folder,'node_modules'),'junction');
