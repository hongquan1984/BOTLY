import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const connectionString = process.env.SKYSTORY_QA_DB_URL;
const target = connectionString && new URL(connectionString);
assert(
  target && ['postgres:', 'postgresql:'].includes(target.protocol)
    && ['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname)
    && target.port === '54322' && target.pathname === '/postgres'
    && target.search === '',
  'Expected the loopback Supabase Owner Demo PostgreSQL URL',
);

const files = [
  '20261128140000_healthclues_skystory_catalog.sql',
  '20261128141000_healthclues_skystory_progress.sql',
  '20261128142000_healthclues_skystory_progress_rpc.sql',
  '20261128143000_healthclues_skystory_write_fingerprint.sql',
  '20261128144000_healthclues_skystory_preferences_rpc.sql',
];
const db = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
let stage = 'connect';

async function one(sql, args) {
  return (await db.query(sql, args)).rows[0];
}

async function service(callback) {
  await db.query('set local role service_role');
  const result = await callback();
  await db.query('reset role');
  return result;
}

async function verifyProgress() {
  stage = 'read existing isolated QA owners';
  const { rows: owners } = await db.query(`
    select u.id from auth.users u
    where u.email_confirmed_at is not null
      and (u.email like '%@example.test' or u.email like '%@example.invalid')
      and not exists (select 1 from public.healthclues_account_deletion_requests r where r.user_id = u.id)
      and not exists (select 1 from public.healthclues_user_purge_audit a where a.user_id = u.id)
    order by u.created_at desc, u.id limit 2
  `);
  assert.equal(owners.length, 2);
  const [ownerA, ownerB] = owners.map(({ id }) => id);

  stage = 'construct rollback-only catalog with existing app media';
  const coverPath = new URL('../../prototypes/wellness-home/assets/01_home_overview_empty.webp', import.meta.url);
  const videoPath = new URL('../../healthclues-mobile/assets/videos/story_intro_1_portal.mp4', import.meta.url);
  const cover = readFileSync(coverPath);
  const video = readFileSync(videoPath);
  const digest = (data) => createHash('sha256').update(data).digest('hex');
  const duration = Math.round(1000 * Number(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', fileURLToPath(videoPath),
  ], { encoding: 'utf8' }).trim()));
  assert(duration > 1000);
  const { id: catalog } = await one("insert into public.healthclues_skystory_catalogs (slug) values ('qa-db-catalog') returning id");
  await db.query("insert into public.healthclues_skystory_catalog_locales (catalog_id, locale, title) values ($1, 'en', 'QA DB catalog')", [catalog]);
  const { id: story } = await one("insert into public.healthclues_skystory_stories (catalog_id, slug, ordinal) values ($1, 'qa-db-story', 1) returning id", [catalog]);
  const { id: release } = await one("insert into public.healthclues_skystory_story_releases (story_id, release_number, manifest_digest, default_locale) values ($1, 1, $2, 'en') returning id", [story, digest(video)]);
  await db.query("insert into public.healthclues_skystory_story_locales (release_id, locale, title, narrator_credit) values ($1, 'en', 'QA DB story', 'QA')", [release]);
  const { id: chapter } = await one("insert into public.healthclues_skystory_chapters (story_id, slug) values ($1, 'qa-db-chapter') returning id", [story]);
  await db.query("insert into public.healthclues_skystory_chapter_timelines (chapter_id, timeline_revision, duration_ms) values ($1, 1, $2)", [chapter, duration]);
  const { id: chapterRelease } = await one("insert into public.healthclues_skystory_chapter_releases (story_id, story_release_id, chapter_id, ordinal, timeline_revision) values ($1, $2, $3, 1, 1) returning id", [story, release, chapter]);
  await db.query("insert into public.healthclues_skystory_chapter_locales (chapter_release_id, locale, title) values ($1, 'en', 'QA DB chapter')", [chapterRelease]);
  await db.query(`
    insert into public.healthclues_skystory_media
      (story_release_id, chapter_release_id, kind, locale, storage_provider, storage_key, mime_type, byte_size, digest)
    values
      ($1, null, 'cover', null, 'local-qa', 'skystory/stories/qa-db-story/1/cover.webp', 'image/webp', $3, $4),
      ($1, $2, 'default_video', 'en', 'local-qa', 'skystory/stories/qa-db-story/1/chapters/qa-db-chapter/video.mp4', 'video/mp4', $5, $6)
  `, [release, chapterRelease, cover.length, digest(cover), video.length, digest(video)]);
  await db.query('update public.healthclues_skystory_stories set active_release_id = $1 where id = $2', [release, story]);
  const counts = () => service(() => one(`
    select (select count(*)::int from public.healthclues_skystory_active_catalogs) as catalogs,
           (select count(*)::int from public.healthclues_skystory_published_stories) as stories,
           (select count(*)::int from public.healthclues_skystory_active_media) as assets
  `));
  assert.deepEqual(await counts(), { catalogs: 0, stories: 0, assets: 0 });
  await db.query("update public.healthclues_skystory_catalogs set status = 'published' where id = $1", [catalog]);
  assert.deepEqual(await counts(), { catalogs: 1, stories: 0, assets: 0 });
  await db.query("update public.healthclues_skystory_story_releases set status = 'published', reviewed_at = now(), published_at = now() where id = $1", [release]);
  assert.deepEqual(await counts(), { catalogs: 1, stories: 1, assets: 2 });

  const read = (owner) => service(async () => (await one(
    'select public.healthclues_skystory_read_progress_v1($1, $2) as result', [owner, chapter],
  )).result);
  const admit = (owner, releaseId = release) => service(async () => (await one(
    'select public.healthclues_skystory_playback_admission_v1($1, $2, $3, 1) as result', [owner, chapter, releaseId],
  )).result);
  const write = (owner, position, base, writeId, token, event = 'checkpoint') => service(async () => (await one(
    'select public.healthclues_skystory_write_progress_v1($1, $2, 1, $3, $4, $5, $6, $7) as result',
    [owner, chapter, position, event, base, writeId, token],
  )).result);

  stage = 'verify service-only owner RPC, CAS, retry, stale and completion';
  const zero = { timelineRevision: 1, positionMs: 0, furthestMs: 0, completedAt: null, revision: 0 };
  assert.deepEqual(await read(ownerA), { code: 'ok', data: zero });
  assert.equal((await admit(ownerA, randomUUID())).code, 'release_changed');
  const token = (await admit(ownerA)).data.purgeGeneration;
  const tokenB = (await admit(ownerB)).data.purgeGeneration;
  assert.notEqual(token, tokenB);
  assert.equal((await write(ownerB, 1000, 0, randomUUID(), token)).code, 'invalid_progress_ticket');
  const writeId = randomUUID();
  const first = await write(ownerA, 1000, 0, writeId, token);
  assert.deepEqual(first, { code: 'ok', data: { ...zero, positionMs: 1000, furthestMs: 1000, revision: 1 } });
  assert.deepEqual(await write(ownerA, 1000, 0, writeId, token), first);
  for (const changed of [
    [900, 0, 'checkpoint'],
    [1000, 1, 'checkpoint'],
    [1000, 0, 'seek'],
  ]) {
    const [position, revision, event] = changed;
    assert.deepEqual(await write(ownerA, position, revision, writeId, token, event),
      { code: 'write_id_conflict', current: first.data });
  }
  assert.deepEqual(await write(ownerA, 900, 0, randomUUID(), token), { code: 'revision_conflict', current: first.data });
  assert.deepEqual(await read(ownerA), first);
  assert.deepEqual(await read(ownerB), { code: 'ok', data: zero });
  assert.equal((await write(ownerA, 1000, 1, randomUUID(), token, 'ended')).code, 'invalid_request');
  const complete = await write(ownerA, duration, 1, randomUUID(), token, 'ended');
  assert.equal(complete.data.positionMs, duration);
  assert.equal(complete.data.revision, 2);
  assert(typeof complete.data.completedAt === 'string');
  const rewind = await write(ownerA, 500, 2, randomUUID(), token, 'seek');
  assert.deepEqual(rewind.data, { ...complete.data, positionMs: 500, revision: 3 });
  const separate = await write(ownerB, 750, 0, randomUUID(), tokenB);
  assert.equal(separate.data.positionMs, 750);
  assert.deepEqual(await read(ownerA), rewind);

  stage = 'verify writer holds purge advisory lock in another DB session';
  const observer = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  await observer.connect();
  try {
    const { rows: [{ acquired }] } = await observer.query(
      "select pg_try_advisory_xact_lock(hashtextextended('healthclues-detective-purge:' || $1::text, 0)) as acquired",
      [ownerA],
    );
    assert.equal(acquired, false);
  } finally {
    await observer.end();
  }

  stage = 'verify pending deletion, actual purge worker and stale generation';
  const purgeAt = '2000-01-02T00:00:00Z';
  await db.query('lock table public.healthclues_account_deletion_requests in share row exclusive mode');
  const due = await one("select count(*)::int as count from public.healthclues_account_deletion_requests where status = 'requested' and purge_after <= $1", [purgeAt]);
  assert.equal(due.count, 0);
  const preferencesRpc = (owner, receivedAt, revision = null, seen = null) => service(async () => (await one(
    'select public.healthclues_skystory_preferences_v1($1, $2, $3, $4) as result', [owner, receivedAt, revision, seen],
  )).result);
  const { received: beforePurge } = await one('select clock_timestamp()::text as received');
  const defaults = { welcomeVersion: 1, welcomeVersionSeen: 0, revision: 0, autoplayNext: false };
  assert.deepEqual(await preferencesRpc(ownerA, beforePurge), { code: 'ok', data: defaults });
  assert.equal((await preferencesRpc(ownerA, beforePurge, 0, 2)).code, 'invalid_request');
  const marked = await preferencesRpc(ownerA, beforePurge, 0, 1);
  assert.deepEqual(marked, { code: 'ok', data: { ...defaults, welcomeVersionSeen: 1, revision: 1 } });
  assert.deepEqual(await preferencesRpc(ownerA, beforePurge, 0, 1), { code: 'revision_conflict', current: marked.data });
  assert.deepEqual(await preferencesRpc(ownerA, beforePurge, 1, 1), marked);
  assert.deepEqual(await preferencesRpc(ownerB, beforePurge), { code: 'ok', data: defaults });
  await db.query(`
    insert into public.healthclues_account_deletion_requests
      (user_id, status, requested_at, recovery_until, purge_after)
    values ($1, 'requested', '1999-01-01', '2000-01-01', $2)
  `, [ownerA, purgeAt]);
  assert.equal((await read(ownerA)).code, 'deletion_pending');
  assert.equal((await admit(ownerA)).code, 'deletion_pending');
  assert.equal((await preferencesRpc(ownerA, beforePurge)).code, 'deletion_pending');
  assert.equal((await preferencesRpc(ownerA, beforePurge, 1, 1)).code, 'deletion_pending');
  assert.equal((await write(ownerA, 1000, 3, randomUUID(), token)).code, 'deletion_pending');
  const purged = await service(() => one('select public.healthclues_purge_due_data_deletions_v1($1, 1) as count', [purgeAt]));
  assert.equal(purged.count, 1);
  assert.deepEqual(await read(ownerA), { code: 'ok', data: zero });
  assert.deepEqual(await read(ownerB), separate);
  const preferences = await one('select count(*)::int as count from public.healthclues_skystory_preferences where user_id = $1', [ownerA]);
  assert.equal(preferences.count, 0);
  assert.equal((await preferencesRpc(ownerA, beforePurge, 0, 1)).code, 'preferences_purged');
  const { received: afterPurge } = await one('select clock_timestamp()::text as received');
  assert.deepEqual(await preferencesRpc(ownerA, afterPurge), { code: 'ok', data: defaults });
  assert.deepEqual(await preferencesRpc(ownerA, afterPurge, 0, 1), marked);
  assert.equal((await write(ownerA, 1000, 0, randomUUID(), token)).code, 'invalid_progress_ticket');
  assert.deepEqual(await read(ownerA), { code: 'ok', data: zero });
  const fresh = (await admit(ownerA)).data.purgeGeneration;
  assert.notEqual(token, fresh);
  assert.equal((await write(ownerA, 1200, 0, randomUUID(), fresh)).data.revision, 1);
  console.log('PASS: published projection, owner A/B readback, retry/CAS, completion, purge lock, real purge RPC and old-ticket rejection');
}

try {
  await db.connect();
  stage = 'identify isolated migration baseline';
  const { rows: [baseline] } = await db.query(`
    select current_database() as database,
      current_setting('server_version') as version,
      to_regprocedure('public.healthclues_account_access_enabled_v1()') is not null as has_owner_boundary,
      to_regclass('public.healthclues_lumi_chats') is not null as has_lumi_baseline,
      to_regclass('public.healthclues_skystory_catalogs') is null as clean
  `);
  assert(baseline.database === 'postgres' && baseline.has_owner_boundary && baseline.has_lumi_baseline && baseline.clean);

  stage = 'apply all migrations inside rollback-only transaction';
  await db.query("begin; set local lock_timeout = '3s'; set local statement_timeout = '10s'");
  for (const file of files) {
    const migration = new URL(`../../../supabase/migrations/${file}`, import.meta.url);
    await db.query(readFileSync(migration, 'utf8'));
  }

  stage = 'verify catalog readback, RLS and grants';
  const { rows: [boundary] } = await db.query(`
    select
      (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname like 'healthclues_skystory_%'
         and c.relkind = 'r' and c.relrowsecurity) as rls_tables,
      (select count(*)::int from pg_policies where schemaname = 'public'
       and tablename in ('healthclues_skystory_progress', 'healthclues_skystory_preferences')
       and cmd = 'SELECT' and roles = array['authenticated']::name[]
       and qual like '%auth.uid()%') as owner_policies,
      (select count(*)::int from public.healthclues_skystory_published_stories) as published,
      has_table_privilege('service_role', 'public.healthclues_skystory_published_stories', 'SELECT') as catalog_server_read,
      has_table_privilege('service_role', 'public.healthclues_skystory_story_releases', 'SELECT') as catalog_raw_read,
      has_table_privilege('service_role', 'public.healthclues_skystory_progress', 'INSERT, UPDATE, DELETE') as service_mutation,
      has_table_privilege('authenticated', 'public.healthclues_skystory_progress', 'SELECT, INSERT, UPDATE, DELETE') as direct_owner_access,
      has_table_privilege('anon', 'public.healthclues_skystory_active_media', 'SELECT') as anon_media_read
  `);
  assert.deepEqual(boundary, {
    rls_tables: 12,
    owner_policies: 2,
    published: 0,
    catalog_server_read: true,
    catalog_raw_read: false,
    service_mutation: false,
    direct_owner_access: false,
    anon_media_read: false,
  });
  await db.query('set local role service_role');
  const { rowCount } = await db.query('select id from public.healthclues_skystory_published_stories');
  assert.equal(rowCount, 0);
  await db.query('reset role');
  console.log(`PostgreSQL ${baseline.version}; 12 RLS tables, two owner policies, service-only empty publication readback`);
  const privileges = await one(`
    select count(*)::int as count from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('healthclues_skystory_playback_admission_v1', 'healthclues_skystory_read_progress_v1', 'healthclues_skystory_write_progress_v1', 'healthclues_skystory_preferences_v1')
      and p.prosecdef
      and has_function_privilege('service_role', p.oid, 'execute')
      and not has_function_privilege('anon', p.oid, 'execute')
      and not has_function_privilege('authenticated', p.oid, 'execute')
      and not exists (select 1 from aclexplode(p.proacl) where grantee = 0)
  `);
  assert.equal(privileges.count, 4);

  stage = 'verify seed refuses an unspecified staging target';
  await db.query('savepoint seed_gate');
  await assert.rejects(
    db.query(readFileSync(new URL('seed-staging-skystory.sql', import.meta.url), 'utf8')),
    { message: 'SkyStory QA seed requires isolated staging and the authorized media manifest' },
  );
  await db.query('rollback to savepoint seed_gate');

  await verifyProgress();

  stage = 'verify transactional rollback';
  await db.query('rollback');
  const { rows: [rollback] } = await db.query(`
    select count(*)::int as remaining from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname like 'healthclues_skystory_%'
  `);
  assert.equal(rollback.remaining, 0);
  const cleanup = await one(`
    select to_regprocedure('public.healthclues_skystory_read_progress_v1(uuid,uuid)') is null as no_rpc,
      not exists (select 1 from information_schema.columns where table_schema = 'public'
        and table_name = 'healthclues_user_purge_audit' and column_name = 'skystory_generation') as no_generation
  `);
  assert.deepEqual(cleanup, { no_rpc: true, no_generation: true });
  console.log('PASS: additive SQL, empty readback, staging seed guard and rollback (0 remaining relations)');
} catch (error) {
  console.error(`BLOCK: ${stage} (SQLSTATE ${error.code ?? 'unavailable'})`);
  process.exitCode = 1;
} finally {
  await db.end();
}
