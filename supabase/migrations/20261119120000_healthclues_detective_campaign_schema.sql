-- Canonical migration prerequisite for detective case assets and solve state.
-- Use the existing standalone campaign schema without its legacy write RPC or demo seed.

-- 1. Detective Chapters Table
create table if not exists public.healthclues_detective_chapters (
  id text primary key,
  chapter_number integer not null unique,
  title text not null,
  subtitle text not null,
  description text not null,
  region text not null,
  icon text not null default '🌙',
  color text not null default '#6366f1',
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Detective Case Files Table
create table if not exists public.healthclues_detective_case_files (
  id text primary key,
  chapter_id text not null references public.healthclues_detective_chapters(id) on delete cascade,
  chapter_order integer not null,
  prerequisite_case_id text references public.healthclues_detective_case_files(id) on delete set null,
  title text not null,
  subtitle text not null,
  topic text not null,
  region text not null,
  difficulty integer not null default 1 check (difficulty between 1 and 5),
  content_version integer not null default 1,
  publication_status text not null default 'published' check (publication_status in ('draft', 'review', 'approved', 'published')),
  exp_reward integer not null default 50,
  case_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_detective_chapter_order unique(chapter_id, chapter_order)
);

-- 3. Player Case Progress Table
create table if not exists public.healthclues_detective_player_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  case_id text not null references public.healthclues_detective_case_files(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('available', 'in_progress', 'solved')),
  found_clues text[] not null default array[]::text[],
  inspected_hotspots text[] not null default array[]::text[],
  board_connections jsonb not null default '[]'::jsonb,
  revealed_contradictions text[] not null default array[]::text[],
  stars_awarded integer not null default 0 check (stars_awarded between 0 and 3),
  exp_awarded integer not null default 0,
  replayed_count integer not null default 0,
  started_at timestamptz not null default now(),
  solved_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint uq_detective_user_case unique(user_id, case_id)
);

create index if not exists idx_detective_user_progress on public.healthclues_detective_player_progress(user_id, status);

-- 4. Enable Row Level Security (RLS)
alter table public.healthclues_detective_chapters enable row level security;
alter table public.healthclues_detective_case_files enable row level security;
alter table public.healthclues_detective_player_progress enable row level security;

-- Chapters & Published Cases are readable by all authenticated users
drop policy if exists "Chapters are viewable by authenticated users" on public.healthclues_detective_chapters;
create policy "Chapters are viewable by authenticated users"
  on public.healthclues_detective_chapters for select
  to authenticated using (is_published = true);

drop policy if exists "Published cases are viewable by authenticated users" on public.healthclues_detective_case_files;
create policy "Published cases are viewable by authenticated users"
  on public.healthclues_detective_case_files for select
  to authenticated using (publication_status = 'published');

-- Player Progress is isolated to the authenticated owner
drop policy if exists "Players can view their own detective progress" on public.healthclues_detective_player_progress;
create policy "Players can view their own detective progress"
  on public.healthclues_detective_player_progress for select
  to authenticated using (auth.uid() = user_id);
