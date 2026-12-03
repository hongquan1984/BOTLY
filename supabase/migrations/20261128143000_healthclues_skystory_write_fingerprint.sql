-- Keep PostgREST signature and service-only grants stable. Compute the payload identity inside the RPC.
alter table public.healthclues_skystory_progress
  add column last_write_fingerprint bytea
    check (pg_catalog.octet_length(last_write_fingerprint) = 32);

create or replace function public.healthclues_skystory_write_progress_v1(
  p_user_id uuid, p_chapter_id uuid, p_timeline_revision integer, p_position_ms integer,
  p_event text, p_base_revision bigint, p_write_id uuid, p_purge_generation text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_context record;
  v_previous public.healthclues_skystory_progress%rowtype;
  v_position integer;
  v_fingerprint bytea;
begin
  if p_timeline_revision is null or p_timeline_revision < 1
    or p_position_ms is null or p_position_ms < 0
    or p_event is null or p_event not in ('checkpoint', 'seek', 'pause', 'exit', 'background', 'ended')
    or p_base_revision is null or p_base_revision not between 0 and 9007199254740991
    or p_write_id is null then
    return jsonb_build_object('code', 'invalid_request');
  end if;

  select * into strict v_context from public.healthclues_skystory_progress_context_v1(p_user_id, p_chapter_id);
  if v_context.code <> 'ok' then return jsonb_build_object('code', v_context.code); end if;
  if p_timeline_revision <> v_context.timeline_revision then return jsonb_build_object('code', 'timeline_changed'); end if;
  if p_purge_generation is distinct from v_context.generation then
    return jsonb_build_object('code', 'invalid_progress_ticket');
  end if;
  if p_position_ms > v_context.duration_ms or (
    p_event = 'ended' and p_position_ms < v_context.duration_ms - least(2000, v_context.duration_ms / 20)
  ) then
    return jsonb_build_object('code', 'invalid_request');
  end if;

  select * into v_previous from public.healthclues_skystory_progress p
    where p.user_id = p_user_id and p.chapter_id = p_chapter_id and p.timeline_revision = p_timeline_revision;
  v_fingerprint := pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_array(p_base_revision, p_event, p_position_ms)::text, 'UTF8'));
  if v_previous.last_write_id = p_write_id then
    -- Legacy rows have no verifiable payload. A new write ID can advance them.
    if v_previous.last_write_fingerprint is distinct from v_fingerprint then
      return jsonb_build_object('code', 'write_id_conflict', 'current',
        public.healthclues_skystory_progress_snapshot_v1(p_user_id, p_chapter_id, p_timeline_revision));
    end if;
    return jsonb_build_object('code', 'ok', 'data',
      public.healthclues_skystory_progress_snapshot_v1(p_user_id, p_chapter_id, p_timeline_revision));
  end if;
  if p_base_revision <> coalesce(v_previous.revision, 0) then
    return jsonb_build_object('code', 'revision_conflict', 'current',
      public.healthclues_skystory_progress_snapshot_v1(p_user_id, p_chapter_id, p_timeline_revision));
  end if;
  -- Keep revisions within the integer range consumed by the API.
  if p_base_revision = 9007199254740991 then return jsonb_build_object('code', 'invalid_request'); end if;

  v_position := case when p_event = 'ended' then v_context.duration_ms else p_position_ms end;
  insert into public.healthclues_skystory_progress as p
    (user_id, chapter_id, timeline_revision, duration_ms, position_ms, furthest_ms, completed_at, revision, last_write_id, last_write_fingerprint, updated_at)
  values
    (p_user_id, p_chapter_id, p_timeline_revision, v_context.duration_ms, v_position, v_position,
      case when p_event = 'ended' then pg_catalog.clock_timestamp() end, 1, p_write_id, v_fingerprint, pg_catalog.clock_timestamp())
  on conflict (user_id, chapter_id, timeline_revision) do update set
    position_ms = excluded.position_ms,
    furthest_ms = greatest(p.furthest_ms, excluded.furthest_ms),
    completed_at = coalesce(p.completed_at, excluded.completed_at),
    revision = p.revision + 1,
    last_write_id = excluded.last_write_id,
    last_write_fingerprint = excluded.last_write_fingerprint,
    updated_at = excluded.updated_at;

  return jsonb_build_object('code', 'ok', 'data',
    public.healthclues_skystory_progress_snapshot_v1(p_user_id, p_chapter_id, p_timeline_revision));
end;
$$;
