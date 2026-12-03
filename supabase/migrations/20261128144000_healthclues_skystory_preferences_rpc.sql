alter table public.healthclues_user_purge_audit
  add column skystory_purged_at timestamptz;

create or replace function public.healthclues_skystory_on_purge_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'healthclues-detective-purge:' || new.user_id::text, 0));
  new.skystory_generation := pg_catalog.gen_random_uuid();
  new.skystory_purged_at := pg_catalog.clock_timestamp();
  delete from public.healthclues_skystory_progress where user_id = new.user_id;
  delete from public.healthclues_skystory_preferences where user_id = new.user_id;
  return new;
end;
$$;

create function public.healthclues_skystory_preferences_v1(
  p_user_id uuid, p_received_at timestamptz,
  p_base_revision bigint default null, p_welcome_version_seen integer default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_welcome_version constant integer := 1;
  v_saved public.healthclues_skystory_preferences%rowtype;
  v_snapshot jsonb;
begin
  if p_user_id is null or p_received_at is null
    or (p_base_revision is null) <> (p_welcome_version_seen is null)
    or (p_base_revision is not null and (p_base_revision not between 0 and 9007199254740991
      or p_welcome_version_seen <> v_welcome_version)) then
    return jsonb_build_object('code', 'invalid_request');
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'healthclues-detective-purge:' || p_user_id::text, 0));
  if exists (select 1 from public.healthclues_account_deletion_requests r
    where r.user_id = p_user_id and r.status = 'requested') then
    return jsonb_build_object('code', 'deletion_pending');
  end if;
  if p_base_revision is not null and exists (select 1 from public.healthclues_user_purge_audit a
    where a.user_id = p_user_id and coalesce(a.skystory_purged_at, a.purged_at) >= p_received_at) then
    return jsonb_build_object('code', 'preferences_purged');
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    return jsonb_build_object('code', 'not_found');
  end if;

  select * into v_saved from public.healthclues_skystory_preferences where user_id = p_user_id;
  v_snapshot := jsonb_build_object('welcomeVersion', v_welcome_version,
    'welcomeVersionSeen', coalesce(v_saved.welcome_version_seen, 0),
    'revision', coalesce(v_saved.revision, 0), 'autoplayNext', coalesce(v_saved.autoplay_next, false));
  if p_base_revision is null then
    return jsonb_build_object('code', 'ok', 'data', v_snapshot);
  end if;
  if p_base_revision <> coalesce(v_saved.revision, 0) then
    return jsonb_build_object('code', 'revision_conflict', 'current', v_snapshot);
  end if;
  if coalesce(v_saved.welcome_version_seen, 0) >= p_welcome_version_seen then
    return jsonb_build_object('code', 'ok', 'data', v_snapshot);
  end if;
  if p_base_revision = 9007199254740991 then
    return jsonb_build_object('code', 'invalid_request');
  end if;

  insert into public.healthclues_skystory_preferences as p
    (user_id, welcome_version_seen, revision)
  values (p_user_id, p_welcome_version_seen, 1)
  on conflict (user_id) do update set
    welcome_version_seen = excluded.welcome_version_seen,
    revision = p.revision + 1,
    updated_at = pg_catalog.clock_timestamp()
  returning * into v_saved;
  return jsonb_build_object('code', 'ok', 'data', jsonb_build_object(
    'welcomeVersion', v_welcome_version, 'welcomeVersionSeen', v_saved.welcome_version_seen,
    'revision', v_saved.revision, 'autoplayNext', v_saved.autoplay_next));
end;
$$;

revoke all on function public.healthclues_skystory_preferences_v1(uuid, timestamptz, bigint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.healthclues_skystory_preferences_v1(uuid, timestamptz, bigint, integer)
  to service_role;
