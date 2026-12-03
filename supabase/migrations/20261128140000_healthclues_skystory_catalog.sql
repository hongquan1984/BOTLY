-- SkyStory v1 additive catalog storage. API reads the service-only published views.
create domain public.healthclues_skystory_slug as text
  check (length(value) <= 80 and value ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Lowercase storage key for well-formed tags. Ingestion canonicalizes and
-- validates registered subtags before writing; DTOs can restore display casing.
create domain public.healthclues_skystory_locale as text
  check (length(value) <= 100 and value ~ '^[a-z]{2,8}(-[a-z0-9]{1,8})*$');

create table public.healthclues_skystory_catalogs (
  id uuid primary key default gen_random_uuid(),
  slug public.healthclues_skystory_slug not null unique,
  revision bigint not null default 1 check (revision > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'withdrawn'))
);

create table public.healthclues_skystory_catalog_locales (
  catalog_id uuid not null references public.healthclues_skystory_catalogs,
  locale public.healthclues_skystory_locale not null,
  title text not null check (btrim(title) <> ''),
  intro text,
  primary key (catalog_id, locale)
);

create table public.healthclues_skystory_stories (
  id uuid primary key default gen_random_uuid(),
  catalog_id uuid not null references public.healthclues_skystory_catalogs,
  slug public.healthclues_skystory_slug not null unique,
  ordinal integer not null check (ordinal > 0),
  active_release_id uuid,
  unique (catalog_id, ordinal)
);

create table public.healthclues_skystory_story_releases (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.healthclues_skystory_stories,
  release_number integer not null check (release_number > 0),
  manifest_digest text not null check (manifest_digest ~ '^[a-f0-9]{64}$'),
  default_locale public.healthclues_skystory_locale not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'withdrawn')),
  reviewed_at timestamptz,
  published_at timestamptz,
  check (status <> 'published' or
    (reviewed_at is not null and published_at is not null and reviewed_at <= published_at)),
  unique (story_id, release_number),
  unique (story_id, id)
);

alter table public.healthclues_skystory_stories
  add foreign key (id, active_release_id)
  references public.healthclues_skystory_story_releases (story_id, id);

create table public.healthclues_skystory_story_locales (
  release_id uuid not null references public.healthclues_skystory_story_releases,
  locale public.healthclues_skystory_locale not null,
  title text not null check (btrim(title) <> ''),
  summary text,
  narrator_credit text not null check (btrim(narrator_credit) <> ''),
  cover_alt text,
  primary key (release_id, locale)
);

create table public.healthclues_skystory_chapters (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.healthclues_skystory_stories,
  slug public.healthclues_skystory_slug not null,
  unique (story_id, slug),
  unique (story_id, id)
);

create table public.healthclues_skystory_chapter_timelines (
  chapter_id uuid not null references public.healthclues_skystory_chapters,
  timeline_revision integer not null check (timeline_revision > 0),
  duration_ms integer not null check (duration_ms > 0),
  primary key (chapter_id, timeline_revision),
  unique (chapter_id, timeline_revision, duration_ms)
);

create table public.healthclues_skystory_chapter_releases (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null,
  story_release_id uuid not null,
  chapter_id uuid not null,
  ordinal integer not null check (ordinal > 0),
  timeline_revision integer not null,
  foreign key (story_id, story_release_id)
    references public.healthclues_skystory_story_releases (story_id, id),
  foreign key (story_id, chapter_id)
    references public.healthclues_skystory_chapters (story_id, id),
  foreign key (chapter_id, timeline_revision)
    references public.healthclues_skystory_chapter_timelines,
  unique (story_release_id, chapter_id),
  unique (story_release_id, ordinal),
  unique (story_release_id, id)
);

create table public.healthclues_skystory_chapter_locales (
  chapter_release_id uuid not null references public.healthclues_skystory_chapter_releases,
  locale public.healthclues_skystory_locale not null,
  title text not null check (btrim(title) <> ''),
  summary text,
  poster_alt text,
  primary key (chapter_release_id, locale)
);

create table public.healthclues_skystory_media (
  id uuid primary key default gen_random_uuid(),
  story_release_id uuid not null references public.healthclues_skystory_story_releases,
  chapter_release_id uuid,
  kind text not null,
  locale public.healthclues_skystory_locale,
  storage_provider public.healthclues_skystory_slug not null,
  storage_key text not null check (
    length(storage_key) <= 512
    and storage_key ~ '^skystory/stories/[a-z0-9-]+/[1-9][0-9]*/([a-zA-Z0-9_-][a-zA-Z0-9_.-]*/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$'
  ),
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  foreign key (story_release_id, chapter_release_id)
    references public.healthclues_skystory_chapter_releases (story_release_id, id),
  unique (storage_provider, storage_key),
  check (
    (kind = 'cover' and chapter_release_id is null and locale is null and mime_type in ('image/webp', 'image/jpeg', 'image/png'))
    or (kind = 'poster' and chapter_release_id is not null and locale is null and mime_type in ('image/webp', 'image/jpeg', 'image/png'))
    or (kind in ('default_video', 'dubbed_video') and chapter_release_id is not null and locale is not null and mime_type = 'video/mp4')
    or (kind = 'voice' and chapter_release_id is not null and locale is not null and mime_type in ('audio/mp4', 'audio/mpeg'))
    or (kind = 'subtitle' and chapter_release_id is not null and locale is not null and mime_type in ('text/vtt', 'application/x-subrip'))
  )
);

create unique index healthclues_skystory_media_cover
  on public.healthclues_skystory_media (story_release_id) where kind = 'cover';
create unique index healthclues_skystory_media_chapter_default
  on public.healthclues_skystory_media (chapter_release_id, kind)
  where kind in ('poster', 'default_video');
create unique index healthclues_skystory_media_chapter_track
  on public.healthclues_skystory_media (chapter_release_id, kind, locale)
  where kind in ('dubbed_video', 'voice', 'subtitle');

-- A chapter release scopes its media to a single chapter timeline. Only a
-- complete active release appears in the player projection.
create view public.healthclues_skystory_active_catalogs
with (security_barrier = true) as
select c.id, c.slug, c.revision
from public.healthclues_skystory_catalogs c
where c.status = 'published'
  and exists (select 1 from public.healthclues_skystory_catalog_locales l
    where l.catalog_id = c.id and l.locale in ('en', 'vi'));

create view public.healthclues_skystory_active_catalog_locales
with (security_barrier = true) as
select l.* from public.healthclues_skystory_catalog_locales l
join public.healthclues_skystory_active_catalogs c on c.id = l.catalog_id;

create view public.healthclues_skystory_published_chapters
with (security_barrier = true) as
select cr.*, ch.slug, tl.duration_ms
from public.healthclues_skystory_chapter_releases cr
join public.healthclues_skystory_chapters ch on ch.id = cr.chapter_id
join public.healthclues_skystory_chapter_timelines tl
  on tl.chapter_id = cr.chapter_id and tl.timeline_revision = cr.timeline_revision
join public.healthclues_skystory_story_releases r on r.id = cr.story_release_id
join public.healthclues_skystory_stories s on s.active_release_id = r.id
where r.status = 'published'
  and exists (select 1 from public.healthclues_skystory_chapter_locales l
    where l.chapter_release_id = cr.id and l.locale = r.default_locale)
  and exists (select 1 from public.healthclues_skystory_chapter_locales l
    where l.chapter_release_id = cr.id and l.locale in ('en', 'vi'))
  and exists (select 1 from public.healthclues_skystory_media m
    where m.chapter_release_id = cr.id and m.kind = 'default_video');

create view public.healthclues_skystory_published_stories
with (security_barrier = true) as
select s.id, s.catalog_id, s.slug, s.ordinal, r.id as release_id,
  r.release_number, r.default_locale
from public.healthclues_skystory_stories s
join public.healthclues_skystory_story_releases r on r.id = s.active_release_id
join public.healthclues_skystory_active_catalogs catalog on catalog.id = s.catalog_id
where r.status = 'published'
  and exists (select 1 from public.healthclues_skystory_story_locales l
    where l.release_id = r.id and l.locale = r.default_locale)
  and exists (select 1 from public.healthclues_skystory_story_locales l
    where l.release_id = r.id and l.locale in ('en', 'vi'))
  and exists (select 1 from public.healthclues_skystory_media m
    where m.story_release_id = r.id and m.kind = 'cover')
  and exists (select 1 from public.healthclues_skystory_published_chapters c
    where c.story_release_id = r.id)
  and not exists (
    select 1 from public.healthclues_skystory_chapter_releases cr
    where cr.story_release_id = r.id
      and not exists (select 1 from public.healthclues_skystory_published_chapters c where c.id = cr.id)
  );

create view public.healthclues_skystory_active_chapters
with (security_barrier = true) as
select c.* from public.healthclues_skystory_published_chapters c
join public.healthclues_skystory_published_stories s on s.release_id = c.story_release_id;

create view public.healthclues_skystory_active_story_locales
with (security_barrier = true) as
select l.* from public.healthclues_skystory_story_locales l
join public.healthclues_skystory_published_stories s on s.release_id = l.release_id;

create view public.healthclues_skystory_active_chapter_locales
with (security_barrier = true) as
select l.* from public.healthclues_skystory_chapter_locales l
join public.healthclues_skystory_active_chapters c on c.id = l.chapter_release_id;

create view public.healthclues_skystory_active_media
with (security_barrier = true) as
select m.* from public.healthclues_skystory_media m
join public.healthclues_skystory_published_stories s on s.release_id = m.story_release_id;

do $$
declare
  relation text;
begin
  foreach relation in array array[
    'catalogs', 'catalog_locales', 'stories', 'story_releases', 'story_locales',
    'chapters', 'chapter_timelines', 'chapter_releases', 'chapter_locales', 'media'
  ] loop
    execute format('alter table public.%I enable row level security', 'healthclues_skystory_' || relation);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', 'healthclues_skystory_' || relation);
  end loop;
  foreach relation in array array[
    'active_catalogs', 'active_catalog_locales',
    'published_chapters', 'published_stories', 'active_chapters', 'active_story_locales',
    'active_chapter_locales', 'active_media'
  ] loop
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', 'healthclues_skystory_' || relation);
  end loop;
end $$;

grant select on public.healthclues_skystory_active_catalogs, public.healthclues_skystory_active_catalog_locales,
  public.healthclues_skystory_published_stories, public.healthclues_skystory_active_chapters,
  public.healthclues_skystory_active_story_locales, public.healthclues_skystory_active_chapter_locales,
  public.healthclues_skystory_active_media to service_role;
