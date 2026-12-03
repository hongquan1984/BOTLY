-- Migration: 20261201120000_healthclues_oracle_lifetime_ai_and_edits.sql
-- Persist deep AI Lifetime Destiny Reading in DB + Enforce 2 free profile edits, 50 Xu per subsequent edit atomically.

alter table public.healthclues_oracle_profiles
  add column if not exists edit_count integer not null default 0 check (edit_count >= 0),
  add column if not exists lifetime_reading jsonb,
  add column if not exists lifetime_ai_source text,
  add column if not exists lifetime_generated_at timestamptz;

-- Lock down direct client inserts/updates on profiles so edit_count and 50 Xu edit fees cannot be bypassed via PostgREST.
revoke insert, update on public.healthclues_oracle_profiles from authenticated;

create or replace function public.healthclues_save_oracle_profile_v1(
  p_user_id uuid,
  p_full_name text,
  p_birth_date date,
  p_birth_time time,
  p_gender text,
  p_zodiac_sign text,
  p_zodiac_element text,
  p_lunar_birth_date text,
  p_can_chi_year text,
  p_can_chi_month text,
  p_can_chi_day text,
  p_can_chi_hour text,
  p_element text,
  p_element_detail text,
  p_edit_fee integer default 50,
  p_free_edit_limit integer default 2
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_existing public.healthclues_oracle_profiles%rowtype;
  v_balance bigint := 0;
  v_coins_spent integer := 0;
  v_new_edit_count integer := 0;
  v_clean_name text := trim(coalesce(p_full_name, ''));
  v_clean_gender text := coalesce(nullif(trim(p_gender), ''), 'male');
  v_existing_time text;
  v_incoming_time text;
  v_data_changed boolean := true;
begin
  if p_user_id is null or char_length(v_clean_name) = 0 or p_birth_date is null
     or v_clean_gender not in ('male', 'female', 'other')
     or p_edit_fee is null or p_edit_fee < 0 or p_edit_fee > 1000
     or p_free_edit_limit is null or p_free_edit_limit < 0 or p_free_edit_limit > 10 then
    raise exception 'Invalid oracle profile payload.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.healthclues_account_deletion_requests
    where user_id = p_user_id and status = 'requested'
  ) then
    raise exception 'Account deletion pending.' using errcode = '55000';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('healthclues-oracle:' || p_user_id::text, 0));

  select * into v_existing
    from public.healthclues_oracle_profiles
    where user_id = p_user_id
    for update;

  if not found then
    insert into public.healthclues_oracle_profiles (
      user_id, full_name, birth_date, birth_time, gender,
      zodiac_sign, zodiac_element, lunar_birth_date,
      can_chi_year, can_chi_month, can_chi_day, can_chi_hour,
      element, element_detail, edit_count
    ) values (
      p_user_id, v_clean_name, p_birth_date, p_birth_time, v_clean_gender,
      p_zodiac_sign, p_zodiac_element, p_lunar_birth_date,
      p_can_chi_year, p_can_chi_month, p_can_chi_day, p_can_chi_hour,
      p_element, p_element_detail, 0
    );

    select coalesce(coins, 0) into v_balance
      from public.healthclues_mobile_wallets
      where user_id = p_user_id;

    return jsonb_build_object(
      'ok', true,
      'isFirstUnlock', true,
      'dataChanged', true,
      'editCount', 0,
      'freeEditLimit', p_free_edit_limit,
      'freeEditsRemaining', p_free_edit_limit,
      'editFee', p_edit_fee,
      'coinsSpent', 0,
      'coins', coalesce(v_balance, 0),
      'shouldGenerateLifetime', true
    );
  end if;

  v_existing_time := coalesce(to_char(v_existing.birth_time, 'HH24:MI'), '');
  v_incoming_time := coalesce(to_char(p_birth_time, 'HH24:MI'), '');

  v_data_changed := (
    trim(v_existing.full_name) <> v_clean_name
    or v_existing.birth_date <> p_birth_date
    or v_existing_time <> v_incoming_time
    or v_existing.gender <> v_clean_gender
  );

  if not v_data_changed then
    select coalesce(coins, 0) into v_balance
      from public.healthclues_mobile_wallets
      where user_id = p_user_id;

    return jsonb_build_object(
      'ok', true,
      'isFirstUnlock', false,
      'dataChanged', false,
      'editCount', v_existing.edit_count,
      'freeEditLimit', p_free_edit_limit,
      'freeEditsRemaining', greatest(0, p_free_edit_limit - v_existing.edit_count),
      'editFee', p_edit_fee,
      'coinsSpent', 0,
      'coins', coalesce(v_balance, 0),
      'shouldGenerateLifetime', (v_existing.lifetime_reading is null)
    );
  end if;

  if v_existing.edit_count >= p_free_edit_limit and p_edit_fee > 0 then
    v_balance := public.healthclues_adjust_mobile_wallet_v1(p_user_id, -p_edit_fee);
    if v_balance is null then
      select coalesce(coins, 0) into v_balance
        from public.healthclues_mobile_wallets
        where user_id = p_user_id;
      return jsonb_build_object(
        'ok', false,
        'code', 'insufficient_coins_edit',
        'requiredCoins', p_edit_fee,
        'coins', coalesce(v_balance, 0),
        'editCount', v_existing.edit_count,
        'freeEditLimit', p_free_edit_limit,
        'freeEditsRemaining', 0,
        'editFee', p_edit_fee
      );
    end if;
    v_coins_spent := p_edit_fee;
  else
    select coalesce(coins, 0) into v_balance
      from public.healthclues_mobile_wallets
      where user_id = p_user_id;
  end if;

  v_new_edit_count := v_existing.edit_count + 1;

  update public.healthclues_oracle_profiles
     set full_name = v_clean_name,
         birth_date = p_birth_date,
         birth_time = p_birth_time,
         gender = v_clean_gender,
         zodiac_sign = p_zodiac_sign,
         zodiac_element = p_zodiac_element,
         lunar_birth_date = p_lunar_birth_date,
         can_chi_year = p_can_chi_year,
         can_chi_month = p_can_chi_month,
         can_chi_day = p_can_chi_day,
         can_chi_hour = p_can_chi_hour,
         element = p_element,
         element_detail = p_element_detail,
         edit_count = v_new_edit_count,
         lifetime_reading = null,
         lifetime_ai_source = null,
         lifetime_generated_at = null,
         updated_at = now()
   where user_id = p_user_id;

  return jsonb_build_object(
    'ok', true,
    'isFirstUnlock', false,
    'dataChanged', true,
    'editCount', v_new_edit_count,
    'freeEditLimit', p_free_edit_limit,
    'freeEditsRemaining', greatest(0, p_free_edit_limit - v_new_edit_count),
    'editFee', p_edit_fee,
    'coinsSpent', v_coins_spent,
    'coins', coalesce(v_balance, 0),
    'shouldGenerateLifetime', true
  );
end;
$$;

revoke all on function public.healthclues_save_oracle_profile_v1(
  uuid, text, date, time, text, text, text, text, text, text, text, text, text, text, integer, integer
) from public, anon, authenticated, service_role;

grant execute on function public.healthclues_save_oracle_profile_v1(
  uuid, text, date, time, text, text, text, text, text, text, text, text, text, text, integer, integer
) to service_role;
