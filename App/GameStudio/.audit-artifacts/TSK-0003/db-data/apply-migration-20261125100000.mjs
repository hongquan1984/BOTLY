import { Client } from 'pg';
import { readFileSync } from 'node:fs';

const db = new Client({ host: '127.0.0.1', port: 54322, user: 'postgres', password: 'postgres', database: 'postgres' });
await db.connect();
try {
  const sql = readFileSync('D:/botly/supabase/migrations/20261125100000_healthclues_detective_purge_stale_and_legacy_seed.sql', 'utf8');
  await db.query('begin');
  await db.query(sql);
  await db.query("insert into supabase_migrations.schema_migrations (version) values ('20261125100000') on conflict do nothing");
  await db.query('commit');
  console.log('Migration 20261125100000 applied successfully.');
} catch (err) {
  await db.query('rollback');
  console.error('Migration failed:', err);
  process.exit(1);
} finally {
  await db.end();
}
