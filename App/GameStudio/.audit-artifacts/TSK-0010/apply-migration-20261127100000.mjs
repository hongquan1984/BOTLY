import { Client } from 'pg';
import { readFileSync } from 'node:fs';

const db = new Client({ host: '127.0.0.1', port: 54322, user: 'postgres', password: 'postgres', database: 'postgres' });
await db.connect();
try {
  const sql = readFileSync('D:/botly/supabase/migrations/20261127100000_healthclues_lumi_daily_memory.sql', 'utf8');
  await db.query('begin');
  await db.query(sql);
  await db.query("insert into supabase_migrations.schema_migrations (version) values ('20261127100000') on conflict do nothing");
  await db.query('commit');
  console.log('Migration 20261127100000 applied successfully.');

  // Verify tables
  const { rows: tables } = await db.query(
    "select table_name from information_schema.tables where table_schema='public' and table_name in ('healthclues_lumi_chats', 'healthclues_player_knowledge')"
  );
  console.log('Tables created:', tables.map(t => t.table_name));

  // Verify RLS
  const { rows: rls } = await db.query(
    "select relname, relrowsecurity from pg_class where relname in ('healthclues_lumi_chats', 'healthclues_player_knowledge')"
  );
  console.log('RLS status:', rls);

} catch (err) {
  await db.query('rollback');
  console.error('Migration failed:', err);
  process.exit(1);
} finally {
  await db.end();
}
