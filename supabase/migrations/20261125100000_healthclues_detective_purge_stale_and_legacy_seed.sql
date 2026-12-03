-- Migration: 20261125100000_healthclues_detective_purge_stale_and_legacy_seed.sql
-- 1. Audit table for completed purges to reject stale in-flight solve requests.
-- 2. Update healthclues_purge_due_data_deletions_v1 to log purge timestamps.
-- 3. Update healthclues_solve_detective_case_v1 with p_admitted_at guard.
-- 4. Seed attributable legacy detective record with object-shaped board_connections.

create table if not exists public.healthclues_user_purge_audit (
  user_id uuid primary key,
  purged_at timestamptz not null default now()
);

alter table public.healthclues_user_purge_audit enable row level security;
revoke all on public.healthclues_user_purge_audit from public, anon, authenticated;
grant all on public.healthclues_user_purge_audit to service_role;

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

drop function if exists public.healthclues_solve_detective_case_v1(uuid, uuid, text, integer, text[], jsonb, text[], integer, jsonb);

create or replace function public.healthclues_solve_detective_case_v1(
  p_user_id uuid,
  p_world_id uuid,
  p_case_id text,
  p_stars integer,
  p_found_clues text[],
  p_connections jsonb,
  p_selected_conclusion_ids text[],
  p_wrong_conclusion_attempts integer,
  p_puzzle_states jsonb,
  p_admitted_at timestamptz default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_case public.healthclues_detective_case_files%rowtype;
  v_progress public.healthclues_detective_player_progress%rowtype;
  v_clues text[];
  v_causes text[];
  v_next_case_id text;
  v_first_clear boolean;
  v_exp_awarded integer := 0;
  v_coins_awarded integer := 0;
  v_base_coins numeric;
begin
  if p_user_id is null or p_stars is null or p_stars not between 0 and 3
    or p_found_clues is null or p_selected_conclusion_ids is null
    or p_wrong_conclusion_attempts is null or p_wrong_conclusion_attempts not between 0 and 100
    or p_stars <> greatest(0, 3 - p_wrong_conclusion_attempts)
    or jsonb_typeof(p_connections) is distinct from 'array'
    or jsonb_typeof(p_puzzle_states) is distinct from 'object' then
    raise exception 'Invalid investigation result.' using errcode = '22023';
  end if;

  -- A solve must not queue behind a purge and recreate the erased data.
  if not pg_try_advisory_xact_lock_shared(hashtextextended('healthclues-detective-purge:' || p_user_id::text, 0)) then
    raise exception 'Detective data purge is in progress.' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.healthclues_account_deletion_requests
    where user_id = p_user_id and status = 'requested'
  ) then
    raise exception 'Detective data deletion is pending.' using errcode = '55000';
  end if;

  -- Check if this request was admitted before or during a purge that already committed.
  if exists (
    select 1 from public.healthclues_user_purge_audit
    where user_id = p_user_id
      and (p_admitted_at is null or purged_at >= p_admitted_at)
  ) then
    raise exception 'Detective solve request arrived after data purge.' using errcode = '55000';
  end if;

  -- Serialize attempts for the same owner's campaign through commit.
  perform pg_advisory_xact_lock(hashtextextended('healthclues-detective:' || p_user_id::text, 0));

  select c.* into v_case
    from public.healthclues_detective_case_files c
    join public.healthclues_detective_chapters ch on ch.id = c.chapter_id
    where c.id = p_case_id and c.publication_status = 'published' and ch.is_published;
  if not found then raise exception 'Published case is unavailable.'; end if;

  if v_case.prerequisite_case_id is not null and not exists (
    select 1 from public.healthclues_detective_player_progress
    where user_id = p_user_id and case_id = v_case.prerequisite_case_id and status = 'solved'
  ) then raise exception 'The prerequisite case is unsolved.'; end if;

  if jsonb_typeof(v_case.case_payload->'clues') is distinct from 'array'
    or jsonb_typeof(v_case.case_payload#>'{conclusionConfig,candidates}') is distinct from 'array' then
    raise exception 'Case clues and conclusion are unavailable.';
  end if;
  select array_agg(clue->>'id') into v_clues from jsonb_array_elements(v_case.case_payload->'clues') clue;
  select array_agg(candidate->>'id') into v_causes
    from jsonb_array_elements(v_case.case_payload#>'{conclusionConfig,candidates}') candidate
    where candidate->'isTrueCause' = 'true'::jsonb;
  if v_clues is null or v_causes is null
    or not (p_found_clues @> v_clues and v_clues @> p_found_clues)
    or not (p_selected_conclusion_ids @> v_causes and v_causes @> p_selected_conclusion_ids) then
    raise exception 'Clues or conclusions do not match the case.' using errcode = '22023';
  end if;

  select * into v_progress from public.healthclues_detective_player_progress
    where user_id = p_user_id and case_id = p_case_id;
  v_first_clear := v_progress.status is distinct from 'solved';

  if v_first_clear then
    insert into public.healthclues_xp_ledger (user_id, source_type, source_id, idempotency_key, amount, reason_code)
    values (p_user_id, 'learning', 'detective:' || p_case_id, 'detective-clear:' || p_case_id,
      v_case.exp_reward + case p_stars when 3 then 20 when 2 then 10 else 0 end, 'detective_case_solved')
    on conflict (user_id, idempotency_key) do nothing returning amount into v_exp_awarded;

    if found then
      -- Apply the campaign's existing reward scale to the published case reward.
      v_base_coins := 150;
      if jsonb_typeof(v_case.case_payload#>'{resolution,coinReward}') = 'number' then
        v_base_coins := coalesce(nullif((v_case.case_payload#>>'{resolution,coinReward}')::numeric, 0), 150);
      end if;
      v_coins_awarded := round(v_base_coins * case p_stars when 3 then 1 when 2 then 0.7 when 1 then 0.4 else 0.2 end);
      if v_coins_awarded < 0 then raise exception 'Invalid published coin reward.'; end if;

      if v_coins_awarded > 0 then
        perform public.healthclues_adjust_mobile_wallet_v1(p_user_id, v_coins_awarded);
      end if;
    else
      v_exp_awarded := 0;
    end if;
  end if;

  insert into public.healthclues_detective_player_progress as progress (
    user_id, case_id, status, found_clues, board_connections, selected_conclusion_ids,
    wrong_conclusion_attempts, puzzle_states, stars_awarded, exp_awarded, coins_awarded, solved_at, updated_at
  ) values (
    p_user_id, p_case_id, 'solved', p_found_clues, p_connections, p_selected_conclusion_ids,
    p_wrong_conclusion_attempts, p_puzzle_states, p_stars, v_exp_awarded, v_coins_awarded, now(), now()
  ) on conflict (user_id, case_id) do update set
    status = 'solved',
    found_clues = excluded.found_clues,
    board_connections = excluded.board_connections,
    selected_conclusion_ids = excluded.selected_conclusion_ids,
    wrong_conclusion_attempts = excluded.wrong_conclusion_attempts,
    puzzle_states = excluded.puzzle_states,
    stars_awarded = greatest(progress.stars_awarded, excluded.stars_awarded),
    exp_awarded = case when v_first_clear then excluded.exp_awarded else progress.exp_awarded end,
    coins_awarded = case when v_first_clear then excluded.coins_awarded else progress.coins_awarded end,
    solved_at = coalesce(progress.solved_at, excluded.solved_at),
    replayed_count = progress.replayed_count + case when v_first_clear then 0 else 1 end,
    updated_at = excluded.updated_at;

  select c.id into v_next_case_id
    from public.healthclues_detective_case_files c
    join public.healthclues_detective_chapters ch on ch.id = c.chapter_id
    where c.prerequisite_case_id = p_case_id and c.publication_status = 'published' and ch.is_published
    order by ch.chapter_number, c.chapter_order limit 1;

  return jsonb_build_object('success', true, 'case_id', p_case_id, 'stars', p_stars,
    'first_clear', v_first_clear, 'exp_awarded', v_exp_awarded, 'coins_awarded', v_coins_awarded,
    'unlocked_next_case_id', v_next_case_id);
end;
$$;

revoke all on function public.healthclues_solve_detective_case_v1(uuid, uuid, text, integer, text[], jsonb, text[], integer, jsonb, timestamptz)
  from public, anon, authenticated;
grant execute on function public.healthclues_solve_detective_case_v1(uuid, uuid, text, integer, text[], jsonb, text[], integer, jsonb, timestamptz)
  to service_role;

-- Seed an attributable legacy detective record with object-shaped board_connections.
-- Uses the historical release-isolation account (dfc5c37c-0843-4e1b-bdb0-77ad5f79452c).
insert into public.healthclues_detective_player_progress (
  user_id, case_id, status, found_clues, board_connections,
  selected_conclusion_ids, wrong_conclusion_attempts, puzzle_states,
  stars_awarded, exp_awarded, coins_awarded, solved_at, updated_at
) values (
  'dfc5c37c-0843-4e1b-bdb0-77ad5f79452c',
  'case-sleep-001',
  'solved',
  array['clue-phone-bed', 'clue-lamp-bright', 'clue-laptop-desk', 'clue-clock-late'],
  jsonb_build_object(
    'selectedConclusionIds', jsonb_build_array('cand-sleep-phone', 'cand-sleep-schedule', 'cand-sleep-laptop', 'cand-sleep-light'),
    'wrongConclusionAttempts', 1,
    'puzzleStates', jsonb_build_object('puzzle-sleep-routine', jsonb_build_array('factor-screen-blue'))
  ),
  array[]::text[],
  0,
  '{}'::jsonb,
  2,
  50,
  105,
  '2026-11-06T10:00:00Z',
  '2026-11-06T10:00:00Z'
) on conflict (user_id, case_id) do update set
  board_connections = excluded.board_connections,
  selected_conclusion_ids = excluded.selected_conclusion_ids,
  wrong_conclusion_attempts = excluded.wrong_conclusion_attempts,
  puzzle_states = excluded.puzzle_states;
