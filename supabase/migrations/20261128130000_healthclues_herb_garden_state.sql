-- Server-authoritative player state for the Nongtrai garden.
-- The client never owns readiness, inventory, Xu or EXP.
create table if not exists public.healthclues_herb_gardens (
  user_id uuid primary key,
  revision bigint not null default 1 check (revision > 0),
  slots jsonb not null,
  seeds jsonb not null default '{}'::jsonb,
  leaves jsonb not null default '{}'::jsonb,
  tea_packages jsonb not null default '{}'::jsonb,
  catalog_version text not null default 'healthclues-herb-catalog-v1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(slots)='array' and jsonb_array_length(slots)=6),
  check (jsonb_typeof(seeds)='object' and jsonb_typeof(leaves)='object' and jsonb_typeof(tea_packages)='object')
);

create table if not exists public.healthclues_herb_garden_command_receipts (
  user_id uuid not null,
  command_id text not null check (command_id ~ '^[A-Za-z0-9_-]{8,160}$'),
  response jsonb not null check (jsonb_typeof(response)='object'),
  created_at timestamptz not null default now(),
  primary key (user_id, command_id)
);

alter table public.healthclues_herb_gardens enable row level security;
alter table public.healthclues_herb_garden_command_receipts enable row level security;
revoke all on public.healthclues_herb_gardens from public, anon, authenticated, service_role;
revoke all on public.healthclues_herb_garden_command_receipts from public, anon, authenticated, service_role;
grant all on public.healthclues_herb_gardens to service_role;
grant all on public.healthclues_herb_garden_command_receipts to service_role;

create or replace function public.healthclues_herb_empty_slots_v1()
returns jsonb language sql immutable set search_path=''
as $$
  select jsonb_agg(jsonb_build_object(
    'slotId', 'slot-' || n,
    'herbId', null,
    'seedId', null,
    'status', 'empty',
    'plantedAtServer', null,
    'readyAtServer', null,
    'leafCount', 0
  ) order by n)
  from generate_series(1,6) as series(n)
$$;

create or replace function public.healthclues_read_herb_garden_v1(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_garden public.healthclues_herb_gardens%rowtype;
  v_coins bigint;
  v_xp bigint;
  v_herbs jsonb;
  v_teas jsonb;
begin
  if p_user_id is null then raise exception 'Invalid garden owner.' using errcode='22023'; end if;

  insert into public.healthclues_herb_gardens(user_id, slots, seeds)
  values (
    p_user_id,
    public.healthclues_herb_empty_slots_v1(),
    jsonb_build_object('tia_to_seed',6,'diep_ca_seed',4,'que_seed',1,'bac_ha_seed',2)
  ) on conflict (user_id) do nothing;

  select * into v_garden from public.healthclues_herb_gardens where user_id=p_user_id;
  select coalesce((select coins from public.healthclues_mobile_wallets where user_id=p_user_id),0)
    into v_coins;
  select coalesce(sum(amount),0)::bigint into v_xp from public.healthclues_xp_ledger where user_id=p_user_id;
  select coalesce(jsonb_agg(herb_id order by sort_order), '[]'::jsonb) into v_herbs
    from public.healthclues_herb_catalog where published and review_state='approved';
  select coalesce(jsonb_agg('tea_' || herb_id order by sort_order), '[]'::jsonb) into v_teas
    from public.healthclues_herb_catalog where published and review_state='approved';

  return jsonb_build_object(
    'gardenId', 'herb-garden:' || p_user_id::text,
    'ownerUserId', p_user_id,
    'revision', v_garden.revision,
    'serverNow', now(),
    'updatedAtServer', v_garden.updated_at,
    'catalogVersion', v_garden.catalog_version,
    'slots', v_garden.slots,
    'inventory', jsonb_build_object('seeds',v_garden.seeds,'leaves',v_garden.leaves,'teaPackages',v_garden.tea_packages),
    'collection', jsonb_build_object('unlockedHerbIds',v_herbs,'unlockedRecipeIds',v_teas,'unlockedContentIds','[]'::jsonb),
    'economy', jsonb_build_object('coins',v_coins,'xpTotal',v_xp,'ledgerRevision',v_xp)
  );
end;
$$;

create or replace function public.healthclues_execute_herb_garden_command_v1(
  p_user_id uuid,
  p_command_id text,
  p_expected_revision bigint,
  p_type text,
  p_payload jsonb
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_garden public.healthclues_herb_gardens%rowtype;
  v_existing jsonb;
  v_herb public.healthclues_herb_catalog%rowtype;
  v_tea public.healthclues_herb_catalog%rowtype;
  v_slot jsonb;
  v_slots jsonb;
  v_seeds jsonb;
  v_leaves jsonb;
  v_teas jsonb;
  v_slot_id text := p_payload->>'slotId';
  v_seed_id text := p_payload->>'seedId';
  v_herb_id text := p_payload->>'herbId';
  v_tea_id text := p_payload->>'teaId';
  v_quantity integer := greatest(1, coalesce((p_payload->>'quantity')::integer, 1));
  v_index integer := -1;
  v_now timestamptz := now();
  v_ready timestamptz;
  v_balance bigint;
  v_state jsonb;
  v_result jsonb;
  v_effects jsonb := '[]'::jsonb;
  v_i integer;
begin
  if p_user_id is null or p_command_id is null or p_command_id !~ '^[A-Za-z0-9_-]{8,160}$' then
    raise exception 'Invalid garden command.' using errcode='22023';
  end if;

  select response into v_existing from public.healthclues_herb_garden_command_receipts
    where user_id=p_user_id and command_id=p_command_id;
  if v_existing is not null then return jsonb_set(v_existing,'{replayed}','true'::jsonb,true); end if;

  perform public.healthclues_read_herb_garden_v1(p_user_id);
  select * into v_garden from public.healthclues_herb_gardens where user_id=p_user_id for update;
  if p_expected_revision is null or p_expected_revision <> v_garden.revision then
    raise exception 'Garden state is stale.' using errcode='40001';
  end if;

  v_slots := v_garden.slots; v_seeds := v_garden.seeds; v_leaves := v_garden.leaves; v_teas := v_garden.tea_packages;

  if p_type='buy_seed' then
    select * into v_herb from public.healthclues_herb_catalog where seed_id=v_seed_id and published and review_state='approved';
    if not found or v_herb.coin_price <= 0 then raise exception 'Seed is not purchasable.' using errcode='22023'; end if;
    v_balance := public.healthclues_adjust_mobile_wallet_v1(p_user_id, -(v_herb.coin_price*v_quantity));
    if v_balance is null then raise exception 'Not enough coins.' using errcode='22003'; end if;
    v_seeds := jsonb_set(v_seeds, array[v_seed_id], to_jsonb(coalesce((v_seeds->>v_seed_id)::integer,0)+v_quantity), true);
    v_effects := jsonb_build_array(jsonb_build_object('type','seed_delta','resourceId',v_seed_id,'quantity',v_quantity),jsonb_build_object('type','coin_ledger','quantity',-(v_herb.coin_price*v_quantity)));
  elsif p_type='plant_seed' then
    select * into v_herb from public.healthclues_herb_catalog where seed_id=v_seed_id and published and review_state='approved';
    if not found then raise exception 'Seed is invalid.' using errcode='22023'; end if;
    for v_i in 0..5 loop
      if v_slots->v_i->>'slotId'=v_slot_id then v_index:=v_i; exit; end if;
    end loop;
    if v_index<0 or (v_slots->v_index->>'status')<>'empty' then raise exception 'Garden slot is busy.' using errcode='55000'; end if;
    if coalesce((v_seeds->>v_seed_id)::integer,0)<1 then raise exception 'Not enough seeds.' using errcode='22003'; end if;
    v_ready := v_now + (v_herb.growth_seconds * interval '1 second');
    v_slot := jsonb_build_object('slotId',v_slot_id,'herbId',v_herb.herb_id,'seedId',v_seed_id,'status','growing','plantedAtServer',v_now,'readyAtServer',v_ready,'leafCount',0);
    v_slots := jsonb_set(v_slots,array[v_index::text],v_slot,false);
    v_seeds := jsonb_set(v_seeds,array[v_seed_id],to_jsonb((v_seeds->>v_seed_id)::integer-1),true);
    v_effects := jsonb_build_array(jsonb_build_object('type','seed_delta','resourceId',v_seed_id,'quantity',-1));
  elsif p_type='harvest' then
    for v_i in 0..5 loop
      if v_slots->v_i->>'slotId'=v_slot_id then v_index:=v_i; exit; end if;
    end loop;
    if v_index<0 then raise exception 'Garden slot not found.' using errcode='22023'; end if;
    v_slot := v_slots->v_index;
    if (v_slot->>'status')<>'growing' or (v_slot->>'readyAtServer')::timestamptz > v_now then raise exception 'Crop is not ready.' using errcode='42501'; end if;
    v_herb_id := v_slot->>'herbId';
    select * into v_herb from public.healthclues_herb_catalog where herb_id=v_herb_id and published and review_state='approved';
    v_slots := jsonb_set(v_slots,array[v_index::text],jsonb_build_object('slotId',v_slot_id,'herbId',null,'seedId',null,'status','empty','plantedAtServer',null,'readyAtServer',null,'leafCount',0),false);
    v_leaves := jsonb_set(v_leaves,array[v_herb_id],to_jsonb(coalesce((v_leaves->>v_herb_id)::integer,0)+v_herb.leaves_per_harvest),true);
    insert into public.healthclues_xp_ledger(user_id,source_type,source_id,idempotency_key,amount,reason_code)
      values(p_user_id,'learning','garden:'||p_command_id,'garden-harvest:'||p_command_id,5,'herb_garden_harvest') on conflict(user_id,idempotency_key) do nothing;
    v_effects := jsonb_build_array(jsonb_build_object('type','leaf_delta','resourceId',v_herb_id,'quantity',v_herb.leaves_per_harvest),jsonb_build_object('type','xp_ledger','quantity',5));
  elsif p_type='craft_tea' then
    select * into v_herb from public.healthclues_herb_catalog where herb_id=v_herb_id and published and review_state='approved';
    if not found or coalesce((v_leaves->>v_herb_id)::integer,0) < v_herb.leaves_per_tea*v_quantity then raise exception 'Not enough leaves.' using errcode='22003'; end if;
    v_leaves := jsonb_set(v_leaves,array[v_herb_id],to_jsonb((v_leaves->>v_herb_id)::integer-v_herb.leaves_per_tea*v_quantity),true);
    v_teas := jsonb_set(v_teas,array['tea_'||v_herb_id],to_jsonb(coalesce((v_teas->>('tea_'||v_herb_id))::integer,0)+v_quantity),true);
    insert into public.healthclues_xp_ledger(user_id,source_type,source_id,idempotency_key,amount,reason_code)
      values(p_user_id,'learning','garden:'||p_command_id,'garden-craft:'||p_command_id,10*v_quantity,'herb_garden_craft') on conflict(user_id,idempotency_key) do nothing;
    v_effects := jsonb_build_array(jsonb_build_object('type','tea_delta','resourceId','tea_'||v_herb_id,'quantity',v_quantity),jsonb_build_object('type','xp_ledger','quantity',10*v_quantity));
  elsif p_type='sell_tea' then
    v_herb_id := regexp_replace(coalesce(v_tea_id,''),'^tea_','','');
    select * into v_tea from public.healthclues_herb_catalog where herb_id=v_herb_id and published and review_state='approved';
    if not found or coalesce((v_teas->>v_tea_id)::integer,0) < v_quantity then raise exception 'Not enough tea.' using errcode='22003'; end if;
    v_teas := jsonb_set(v_teas,array[v_tea_id],to_jsonb((v_teas->>v_tea_id)::integer-v_quantity),true);
    v_balance := public.healthclues_adjust_mobile_wallet_v1(p_user_id, v_tea.tea_sell_price_coins*v_quantity);
    v_effects := jsonb_build_array(jsonb_build_object('type','tea_delta','resourceId',v_tea_id,'quantity',-v_quantity),jsonb_build_object('type','coin_ledger','quantity',v_tea.tea_sell_price_coins*v_quantity));
  else
    raise exception 'Unsupported garden command.' using errcode='0A000';
  end if;

  update public.healthclues_herb_gardens set slots=v_slots,seeds=v_seeds,leaves=v_leaves,tea_packages=v_teas,revision=revision+1,updated_at=now() where user_id=p_user_id;
  v_state := public.healthclues_read_herb_garden_v1(p_user_id);
  v_result := jsonb_build_object('accepted',true,'commandId',p_command_id,'replayed',false,'revision',(v_state->>'revision')::bigint,'state',v_state,'economy',v_state->'economy','effects',v_effects,'receipt',jsonb_build_object('commandId',p_command_id,'type',p_type,'status','accepted','firstProcessedAtServer',now(),'responseHash','server','replayCount',0));
  insert into public.healthclues_herb_garden_command_receipts(user_id,command_id,response) values(p_user_id,p_command_id,v_result);
  return v_result;
end;
$$;

revoke all on function public.healthclues_herb_empty_slots_v1() from public, anon, authenticated, service_role;
revoke all on function public.healthclues_read_herb_garden_v1(uuid) from public, anon, authenticated, service_role;
revoke all on function public.healthclues_execute_herb_garden_command_v1(uuid,text,bigint,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.healthclues_herb_empty_slots_v1() to service_role;
grant execute on function public.healthclues_read_herb_garden_v1(uuid) to service_role;
grant execute on function public.healthclues_execute_herb_garden_command_v1(uuid,text,bigint,text,jsonb) to service_role;
