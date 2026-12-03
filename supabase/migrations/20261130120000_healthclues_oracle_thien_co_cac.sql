-- Migration: 20261130120000_healthclues_oracle_thien_co_cac.sql
-- HealthClues Oracle - Thiên Cơ Các (Destiny Chart, Daily Fortune Cache, Q&A Consultations, Server-Authoritative Xu Economy & Purge Integration)
-- Created at: 2026-11-30 · Hardened for Mobile Release: 2026-12-01

create table if not exists public.healthclues_oracle_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 80),
  birth_date date not null,
  birth_time time,
  gender text not null check (gender in ('male', 'female', 'other')),

  -- Computed Destiny Attributes
  zodiac_sign text not null,
  zodiac_element text not null,
  lunar_birth_date text not null,
  can_chi_year text not null,
  can_chi_month text not null,
  can_chi_day text not null,
  can_chi_hour text,
  element text not null,
  element_detail text not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.healthclues_oracle_daily_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fortune_date date not null,

  vitality_score int not null default 85 check (vitality_score between 0 and 100),
  theme_title text not null,
  element_relation text not null,

  -- Global Lifestyle Guidance
  lucky_color text not null,
  avoid_color text not null,
  fashion_advice text not null,

  nutrition_nature text not null,
  universal_dishes jsonb not null default '[]'::jsonb,
  nutrition_advice text not null,

  favorable_hours text not null,
  caution_hours text not null,

  should_do text not null,
  should_avoid text not null,
  cosmic_quote text not null,

  -- Server-authoritative daily Xu claim flag
  daily_reward_claimed boolean not null default false,
  daily_reward_coins integer not null default 0 check (daily_reward_coins >= 0),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, fortune_date)
);

create table if not exists public.healthclues_oracle_consultations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  topic text not null default 'general',
  question text not null check (char_length(question) between 1 and 500),
  answer text not null,
  tokens_spent int not null default 30 check (tokens_spent >= 0),
  ai_source text not null default 'Bát Tự Expert Engine',
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);

-- Indexes for fast query
create index if not exists idx_oracle_daily_cache_lookup
  on public.healthclues_oracle_daily_cache(user_id, fortune_date);
create index if not exists idx_oracle_consultations_user
  on public.healthclues_oracle_consultations(user_id, created_at desc);

-- Row Level Security & Strict Privilege Revocation
alter table public.healthclues_oracle_profiles enable row level security;
alter table public.healthclues_oracle_daily_cache enable row level security;
alter table public.healthclues_oracle_consultations enable row level security;

revoke all on public.healthclues_oracle_profiles from public, anon;
revoke all on public.healthclues_oracle_daily_cache from public, anon;
revoke all on public.healthclues_oracle_consultations from public, anon;

grant all on public.healthclues_oracle_profiles to service_role;
grant all on public.healthclues_oracle_daily_cache to service_role;
grant all on public.healthclues_oracle_consultations to service_role;

grant select, insert, update, delete on public.healthclues_oracle_profiles to authenticated;
grant select, insert, update, delete on public.healthclues_oracle_daily_cache to authenticated;
grant select, insert, delete on public.healthclues_oracle_consultations to authenticated;

drop policy if exists owner_access on public.healthclues_oracle_profiles;
create policy owner_access on public.healthclues_oracle_profiles
  for all to authenticated
  using (user_id = auth.uid() and public.healthclues_account_access_enabled_v1())
  with check (user_id = auth.uid() and public.healthclues_account_access_enabled_v1());

drop policy if exists owner_access on public.healthclues_oracle_daily_cache;
create policy owner_access on public.healthclues_oracle_daily_cache
  for all to authenticated
  using (user_id = auth.uid() and public.healthclues_account_access_enabled_v1())
  with check (user_id = auth.uid() and public.healthclues_account_access_enabled_v1());

drop policy if exists owner_access on public.healthclues_oracle_consultations;
create policy owner_access on public.healthclues_oracle_consultations
  for all to authenticated
  using (user_id = auth.uid() and public.healthclues_account_access_enabled_v1())
  with check (user_id = auth.uid() and public.healthclues_account_access_enabled_v1());

-- 1. Atomic Idempotent Daily Claim RPC (+20 Xu once per user & local_date)
create or replace function public.healthclues_claim_oracle_daily_v1(
  p_user_id uuid,
  p_fortune_date date,
  p_reward_coins integer default 20
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_cache public.healthclues_oracle_daily_cache%rowtype;
  v_balance bigint := 0;
  v_claimed_now boolean := false;
begin
  if p_user_id is null or p_fortune_date is null or p_reward_coins is null or p_reward_coins <= 0 or p_reward_coins > 100 then
    raise exception 'Invalid daily oracle claim.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.healthclues_account_deletion_requests
    where user_id = p_user_id and status = 'requested'
  ) then
    raise exception 'Account deletion pending.' using errcode = '55000';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('healthclues-oracle:' || p_user_id::text, 0));

  select * into v_cache
    from public.healthclues_oracle_daily_cache
    where user_id = p_user_id and fortune_date = p_fortune_date
    for update;

  if not found then
    raise exception 'Oracle daily fortune must be unlocked before claiming reward.' using errcode = '22023';
  end if;

  if v_cache.daily_reward_claimed then
    select coalesce(coins, 0) into v_balance
      from public.healthclues_mobile_wallets
      where user_id = p_user_id;
    return jsonb_build_object(
      'claimedNow', false,
      'coinsAwarded', 0,
      'coins', coalesce(v_balance, 0)
    );
  end if;

  update public.healthclues_oracle_daily_cache
    set daily_reward_claimed = true,
        daily_reward_coins = p_reward_coins,
        updated_at = now()
    where id = v_cache.id;

  v_balance := public.healthclues_adjust_mobile_wallet_v1(p_user_id, p_reward_coins);
  v_claimed_now := true;

  return jsonb_build_object(
    'claimedNow', v_claimed_now,
    'coinsAwarded', p_reward_coins,
    'coins', coalesce(v_balance, p_reward_coins)
  );
end;
$$;

revoke all on function public.healthclues_claim_oracle_daily_v1(uuid, date, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.healthclues_claim_oracle_daily_v1(uuid, date, integer)
  to service_role;

-- 2. Atomic Idempotent Consultation Spend RPC (-30 Xu per unique request_id)
create or replace function public.healthclues_spend_oracle_ask_v1(
  p_user_id uuid,
  p_request_id uuid,
  p_topic text,
  p_question text,
  p_answer text,
  p_cost integer default 30,
  p_ai_source text default 'Bát Tự Expert Engine'
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_existing public.healthclues_oracle_consultations%rowtype;
  v_new_id uuid;
  v_balance bigint;
begin
  if p_user_id is null or p_request_id is null or p_question is null or char_length(trim(p_question)) = 0
     or p_answer is null or p_cost is null or p_cost < 0 or p_cost > 1000 then
    raise exception 'Invalid oracle consultation payload.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.healthclues_account_deletion_requests
    where user_id = p_user_id and status = 'requested'
  ) then
    raise exception 'Account deletion pending.' using errcode = '55000';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('healthclues-oracle:' || p_user_id::text, 0));

  -- Replay protection (Idempotency on (user_id, request_id))
  select * into v_existing
    from public.healthclues_oracle_consultations
    where user_id = p_user_id and request_id = p_request_id;

  if found then
    select coalesce(coins, 0) into v_balance
      from public.healthclues_mobile_wallets
      where user_id = p_user_id;
    return jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'consultationId', v_existing.id,
      'answer', v_existing.answer,
      'aiSource', v_existing.ai_source,
      'coins', coalesce(v_balance, 0)
    );
  end if;

  if p_cost > 0 then
    v_balance := public.healthclues_adjust_mobile_wallet_v1(p_user_id, -p_cost);
    if v_balance is null then
      select coalesce(coins, 0) into v_balance
        from public.healthclues_mobile_wallets
        where user_id = p_user_id;
      return jsonb_build_object(
        'ok', false,
        'code', 'insufficient_coins',
        'coins', coalesce(v_balance, 0)
      );
    end if;
  else
    select coalesce(coins, 0) into v_balance
      from public.healthclues_mobile_wallets
      where user_id = p_user_id;
  end if;

  insert into public.healthclues_oracle_consultations (
    user_id, request_id, topic, question, answer, tokens_spent, ai_source
  ) values (
    p_user_id, p_request_id, coalesce(nullif(trim(p_topic), ''), 'general'), trim(p_question), p_answer, p_cost, coalesce(nullif(trim(p_ai_source), ''), 'Bát Tự Expert Engine')
  )
  returning id into v_new_id;

  return jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'consultationId', v_new_id,
    'answer', p_answer,
    'aiSource', coalesce(nullif(trim(p_ai_source), ''), 'Bát Tự Expert Engine'),
    'coins', coalesce(v_balance, 0)
  );
end;
$$;

revoke all on function public.healthclues_spend_oracle_ask_v1(uuid, uuid, text, text, text, integer, text)
  from public, anon, authenticated, service_role;
grant execute on function public.healthclues_spend_oracle_ask_v1(uuid, uuid, text, text, text, integer, text)
  to service_role;

-- 3. Integrate Oracle tables into Account Deletion Purge RPC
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
    -- Exclude new solves and oracle mutations before waiting for existing ones to finish.
    perform pg_advisory_xact_lock(hashtextextended('healthclues-detective-purge:' || v_user::text, 0));
    perform pg_advisory_xact_lock(hashtextextended('healthclues-detective:' || v_user::text, 0));
    perform pg_advisory_xact_lock(hashtextextended('healthclues-oracle:' || v_user::text, 0));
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
    -- Oracle (Thiên Cơ Các) profile, daily cache & consultation history erasure
    delete from public.healthclues_oracle_consultations where user_id=v_user;
    delete from public.healthclues_oracle_daily_cache where user_id=v_user;
    delete from public.healthclues_oracle_profiles where user_id=v_user;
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
