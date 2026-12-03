-- Storage only. Keep all client and service mutations closed until the
-- service-only CAS RPC and coordinated HealthClues purge are approved.
create table public.healthclues_skystory_progress (
  user_id uuid not null references auth.users on delete cascade,
  chapter_id uuid not null,
  timeline_revision integer not null,
  duration_ms integer not null,
  position_ms integer not null check (position_ms between 0 and duration_ms),
  furthest_ms integer not null check (furthest_ms between position_ms and duration_ms),
  completed_at timestamptz,
  revision bigint not null check (revision > 0),
  last_write_id uuid not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id, timeline_revision),
  foreign key (chapter_id, timeline_revision, duration_ms)
    references public.healthclues_skystory_chapter_timelines (chapter_id, timeline_revision, duration_ms)
);

create index healthclues_skystory_progress_recent
  on public.healthclues_skystory_progress (user_id, updated_at desc);

create table public.healthclues_skystory_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  autoplay_next boolean not null default false,
  welcome_version_seen integer not null default 0 check (welcome_version_seen >= 0),
  revision bigint not null check (revision > 0),
  updated_at timestamptz not null default now()
);

alter table public.healthclues_skystory_progress enable row level security;
alter table public.healthclues_skystory_preferences enable row level security;

revoke all on public.healthclues_skystory_progress, public.healthclues_skystory_preferences
  from public, anon, authenticated, service_role;

create policy skystory_owner_read on public.healthclues_skystory_progress
  for select to authenticated using (
    user_id = (select auth.uid()) and (select public.healthclues_account_access_enabled_v1())
  );

create policy skystory_owner_read on public.healthclues_skystory_preferences
  for select to authenticated using (
    user_id = (select auth.uid()) and (select public.healthclues_account_access_enabled_v1())
  );
