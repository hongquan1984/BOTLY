import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const repo = 'D:/botly';
const config = JSON.parse(readFileSync(`${repo}/App/.tmp/healthclues-owner-demo/owner-demo-runtime.json`, 'utf8'));
assert.equal(config.projectId,'healthclues-owner-demo');
assert.equal(config.apiUrl,'http://127.0.0.1:54321');
const { Client } = createRequire(`${repo}/package.json`)('pg');
const db = new Client({host:'127.0.0.1',port:54322,user:'postgres',password:'postgres',database:'postgres'});
const file = '20261124170000_healthclues_detective_purge_race.sql';
const migration = readFileSync(`${repo}/supabase/migrations/${file}`);
const installed = new Map();
const normalize = value => value.replaceAll('\r\n','\n').trim();
for (const match of normalize(migration.toString('utf8')).matchAll(/create or replace function public\.(\w+)\([\s\S]*?\bas \$\$([\s\S]*?)\$\$;/gi)) {
  installed.set(match[1],normalize(match[2]));
}
assert.equal(installed.size,2);
await db.connect();
try {
  const {rows:[history]} = await db.query(`select count(*)::int as applied from supabase_migrations.schema_migrations where version='20261124170000'`);
  assert.equal(history.applied,1);
  const {rows} = await db.query(`select p.proname,p.prosrc,
    has_function_privilege('service_role',p.oid,'execute') as service,
    has_function_privilege('authenticated',p.oid,'execute') as authenticated,
    has_function_privilege('anon',p.oid,'execute') as anon
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1::text[])`, [[...installed.keys()]]);
  assert.equal(rows.length,2);
  for (const row of rows) {
    assert.equal(normalize(row.prosrc),installed.get(row.proname));
    assert.equal(row.service,true);
    assert.equal(row.authenticated,false);
    assert.equal(row.anon,false);
  }
  const {rows:[shape]} = await db.query(`select count(*) filter(where jsonb_typeof(board_connections)='object')::int as legacy,
    count(*) filter(where jsonb_typeof(board_connections)='array')::int as current_rows from public.healthclues_detective_player_progress`);
  console.log(JSON.stringify({migration:file,sha256:createHash('sha256').update(migration).digest('hex'),installedBodyMatches:rows.length,serviceRoleOnly:rows.length,...shape}));
} finally {
  await db.end();
}
