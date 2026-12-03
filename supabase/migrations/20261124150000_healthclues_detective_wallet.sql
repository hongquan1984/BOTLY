-- Mobile game currency follows the authenticated account independently of health-profile consent.
create table if not exists public.healthclues_mobile_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins bigint not null default 0 check (coins between 0 and 9007199254740991)
);

alter table public.healthclues_mobile_wallets enable row level security;
revoke all on public.healthclues_mobile_wallets from public, anon, authenticated, service_role;
grant select on public.healthclues_mobile_wallets to service_role;

-- HealthClues data purge keeps the Auth user and anonymizes the completed request.
create or replace function public.healthclues_purge_mobile_wallet_v1()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.healthclues_mobile_wallets where user_id = old.user_id;
  return new;
end;
$$;

revoke all on function public.healthclues_purge_mobile_wallet_v1()
  from public, anon, authenticated, service_role;

drop trigger if exists healthclues_purge_mobile_wallet
  on public.healthclues_account_deletion_requests;
create trigger healthclues_purge_mobile_wallet
after update of status on public.healthclues_account_deletion_requests
for each row
when (old.status = 'requested' and new.status = 'purged' and old.user_id is not null and new.user_id is null)
execute function public.healthclues_purge_mobile_wallet_v1();

-- Carry over the legacy game balance once. No health-profile data is written or altered.
insert into public.healthclues_mobile_wallets (user_id, coins)
select p.user_id, greatest(0, floor((p.profile->>'mobileCoins')::numeric))::bigint
from public.healthclues_profiles p
where jsonb_typeof(p.profile->'mobileCoins') = 'number'
on conflict (user_id) do nothing;

-- Credits create a missing wallet. Debits never create one, and insufficient debits return NULL.
create or replace function public.healthclues_adjust_mobile_wallet_v1(
  p_user_id uuid,
  p_delta integer
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance bigint;
begin
  if p_user_id is null or p_delta is null or p_delta = 0 then
    raise exception 'Invalid wallet adjustment.' using errcode = '22023';
  end if;

  if p_delta > 0 then
    insert into public.healthclues_mobile_wallets as wallet (user_id, coins)
    values (p_user_id, p_delta)
    on conflict (user_id) do update set coins = wallet.coins + excluded.coins
    returning coins into v_balance;
  else
    update public.healthclues_mobile_wallets as wallet
    set coins = wallet.coins + p_delta
    where wallet.user_id = p_user_id and wallet.coins >= -p_delta::bigint
    returning wallet.coins into v_balance;
  end if;

  return v_balance;
end;
$$;

revoke all on function public.healthclues_adjust_mobile_wallet_v1(uuid, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.healthclues_adjust_mobile_wallet_v1(uuid, integer)
  to service_role;

-- Preserve the existing solve contract and completion transaction, using the dedicated wallet.
create or replace function public.healthclues_solve_detective_case_v1(
  p_user_id uuid,
  p_world_id uuid,
  p_case_id text,
  p_stars integer,
  p_found_clues text[],
  p_connections jsonb,
  p_selected_conclusion_ids text[],
  p_wrong_conclusion_attempts integer,
  p_puzzle_states jsonb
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

revoke all on function public.healthclues_solve_detective_case_v1(uuid, uuid, text, integer, text[], jsonb, text[], integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.healthclues_solve_detective_case_v1(uuid, uuid, text, integer, text[], jsonb, text[], integer, jsonb)
  to service_role;
