-- Migration: 20261127100000_healthclues_lumi_daily_memory.sql
-- Lumi Daily Check-in & Player Knowledge Memory (DEC-LUMI-MEMORY-001)
-- 1. Table public.healthclues_lumi_chats: Tracks check-in cadence, prompt, reply, and idempotency.
-- 2. Table public.healthclues_player_knowledge: 4-category player knowledge store with TTL.
-- 3. Row Level Security policies scoping to auth.uid() and account deletion lock.
-- 4. Integration into healthclues_purge_due_data_deletions_v1 for complete data erasure on account deletion.

create table if not exists public.healthclues_lumi_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  cadence_slot text not null check (cadence_slot in ('morning', 'evening', 'snooze')),
  local_date date not null,
  locale text not null check (locale in ('vi', 'en')),
  prompt_text text not null,
  user_reply_text text check (user_reply_text is null or char_length(user_reply_text) <= 140),
  reply_source text not null check (reply_source in ('chip', 'free_text', 'hybrid', 'snooze')),
  lumi_response_text text,
  safety_flag text not null default 'none' check (safety_flag in ('none', 'allergy_filtered', 'urgent_red_flag')),
  suggested_goal jsonb,
  extracted_fact_keys text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);

create index if not exists idx_lumi_chats_user_date
  on public.healthclues_lumi_chats (user_id, local_date, created_at desc);

create table if not exists public.healthclues_player_knowledge (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in (
    'baseline_safety',
    'active_conditions',
    'lifestyle_patterns',
    'recent_signals'
  )),
  fact_key text not null,
  fact_value jsonb not null,
  source text not null check (source in ('onboarding', 'lumi_chat', 'safety_guard')),
  confidence numeric(3,2) not null default 0.80 check (confidence >= 0 and confidence <= 1),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category, fact_key)
);

create index if not exists idx_player_knowledge_active
  on public.healthclues_player_knowledge (user_id, category, expires_at);

-- Row Level Security
alter table public.healthclues_lumi_chats enable row level security;
alter table public.healthclues_player_knowledge enable row level security;

revoke all on public.healthclues_lumi_chats from public, anon;
revoke all on public.healthclues_player_knowledge from public, anon;

grant all on public.healthclues_lumi_chats to service_role;
grant all on public.healthclues_player_knowledge to service_role;

grant select, insert, update, delete on public.healthclues_lumi_chats to authenticated;
grant select, insert, update, delete on public.healthclues_player_knowledge to authenticated;

drop policy if exists owner_access on public.healthclues_lumi_chats;
create policy owner_access on public.healthclues_lumi_chats
  for all to authenticated
  using (user_id = auth.uid() and public.healthclues_account_access_enabled_v1())
  with check (user_id = auth.uid() and public.healthclues_account_access_enabled_v1());

drop policy if exists owner_access on public.healthclues_player_knowledge;
create policy owner_access on public.healthclues_player_knowledge
  for all to authenticated
  using (user_id = auth.uid() and public.healthclues_account_access_enabled_v1())
  with check (user_id = auth.uid() and public.healthclues_account_access_enabled_v1());

-- Update purge RPC to erase Lumi daily chat and player knowledge records
create or replace function public.healthclues_purge_due_data_deletions_v1(p_run_at timestamptz, p_limit integer default 10)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_request record; v_user uuid; v_limit integer; v_processed integer:=0;
begin
  if p_run_at is null then raise exception 'invalid_run_time' using errcode='22023'; end if;
  v_limit:=greatest(1,least(coalesce(p_limit,10),100));
  for v_request in
    select id,user_id from public.healthclues_account_deletion_requests
    where status='requested' and user_id is not null and purge_after<=p_run_at
    order by requested_at for update skip locked limit v_limit
  loop
    v_user:=v_request.user_id;
    -- Exclude new solves before waiting for existing ones to finish.
    perform pg_advisory_xact_lock(hashtextextended('healthclues-detective-purge:' || v_user::text, 0));
    -- Wait for an in-flight solve before removing its progress and rewards.
    perform pg_advisory_xact_lock(hashtextextended('healthclues-detective:' || v_user::text, 0));
    delete from public.healthclues_community_reports r where r.reporter_user_id=v_user or r.public_journey_id in (select p.id from public.healthclues_public_journeys p where p.user_id=v_user);
    delete from public.healthclues_journey_follows f where f.follower_user_id=v_user or f.public_journey_id in (select p.id from public.healthclues_public_journeys p where p.user_id=v_user);
    delete from public.healthclues_public_journeys where user_id=v_user;
    delete from public.healthclues_notification_deliveries where user_id=v_user;
    delete from public.healthclues_email_preferences where user_id=v_user;
    delete from public.healthclues_toolkit_entry_events where user_id=v_user;
    delete from public.healthclues_toolkit_entry_requests where user_id=v_user;
    delete from public.healthclues_journal_entries where user_id=v_user;
    delete from public.healthclues_usage_occurrences where user_id=v_user;
    delete from public.healthclues_daily_usage_records where user_id=v_user;
    delete from public.healthclues_daily_checkins where user_id=v_user;
    delete from public.healthclues_toolkit_entries where user_id=v_user;
    delete from public.healthclues_toolkit_collection where user_id=v_user;
    delete from public.healthclues_catalog_proposals where user_id=v_user;
    delete from public.healthclues_personal_tools where user_id=v_user;
    delete from public.healthclues_knowledge_attempts where user_id=v_user;
    delete from public.healthclues_knowledge_discoveries where user_id=v_user;
    delete from public.healthclues_boss_attempts where user_id=v_user;
    delete from public.healthclues_boss_clears where user_id=v_user;
    delete from public.healthclues_world_unlocks where user_id=v_user;
    delete from public.healthclues_knowledge_currency_ledger where user_id=v_user;
    delete from public.healthclues_user_milestones where user_id=v_user;
    delete from public.healthclues_user_rewards where user_id=v_user;
    delete from public.healthclues_detective_player_progress where user_id=v_user;
    delete from public.healthclues_xp_ledger where user_id=v_user;
    delete from public.healthclues_discovery_activity where user_id=v_user;
    delete from public.healthclues_wellness_worlds where user_id=v_user;
    -- Lumi daily chat & player knowledge memory erasure
    delete from public.healthclues_lumi_chats where user_id=v_user;
    delete from public.healthclues_player_knowledge where user_id=v_user;
    delete from public.healthclues_profiles where user_id=v_user;
    -- Record purge timestamp audit before nullifying user_id on the deletion request.
    insert into public.healthclues_user_purge_audit (user_id, purged_at)
      values (v_user, p_run_at)
      on conflict (user_id) do update set purged_at = excluded.purged_at;
    -- Marking the request purged also deletes the wallet via the existing trigger.
    update public.healthclues_account_deletion_requests set user_id=null,status='purged',purged_at=p_run_at
      where id=v_request.id;
    v_processed:=v_processed+1;
  end loop;
  return v_processed;
end;
$$;

revoke all on function public.healthclues_purge_due_data_deletions_v1(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.healthclues_purge_due_data_deletions_v1(timestamptz, integer)
  to service_role;
