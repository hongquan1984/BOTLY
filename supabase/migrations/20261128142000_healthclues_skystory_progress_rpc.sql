-- An unguessable generation changes on every purge, even if the worker
-- repeats the same p_run_at timestamp. Existing audits have no SkyStory data.
alter table public.healthclues_user_purge_audit
  add column skystory_generation uuid;

create function public.healthclues_skystory_on_purge_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- The existing purge worker already holds this lock before updating the
  -- audit. Acquire it here as well to protect any other audit writer.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'healthclues-detective-purge:' || new.user_id::text, 0));
  new.skystory_generation := pg_catalog.gen_random_uuid();
  delete from public.healthclues_skystory_progress where user_id = new.user_id;
  delete from public.healthclues_skystory_preferences where user_id = new.user_id;
  return new;
end;
$$;

create trigger healthclues_skystory_on_purge
  before insert or update of purged_at on public.healthclues_user_purge_audit
  for each row execute function public.healthclues_skystory_on_purge_v1();

-- Shared boundary for reading, issuing tickets, and writing. Resolve only an
-- active chapter after acquiring the same owner lock as the purge worker.
create function public.healthclues_skystory_progress_context_v1(p_user_id uuid, p_chapter_id uuid)
returns table(code text, release_id uuid, timeline_revision integer, duration_ms integer, generation text)
language plpgsql set search_path = '' as $$
begin
  if p_user_id is null or p_chapter_id is null then
    return query select 'invalid_request'::text, null::uuid, null::integer, null::integer, null::text;
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'healthclues-detective-purge:' || p_user_id::text, 0));
  if exists (select 1 from public.healthclues_account_deletion_requests r
    where r.user_id = p_user_id and r.status = 'requested') then
    return query select 'deletion_pending'::text, null::uuid, null::integer, null::integer, null::text;
    return;
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    return query select 'not_found'::text, null::uuid, null::integer, null::integer, null::text;
    return;
  end if;

  -- Hold the canonical story row against an active-pointer change while this
  -- transaction uses its chapter timeline.
  perform 1 from public.healthclues_skystory_chapters c
    join public.healthclues_skystory_stories s on s.id = c.story_id
    where c.id = p_chapter_id for share of s;

  return query
    select 'ok'::text, c.story_release_id, c.timeline_revision, c.duration_ms,
      coalesce(a.skystory_generation::text, 'initial') || ':' || p_user_id::text || ':' || c.story_release_id::text
    from public.healthclues_skystory_active_chapters c
    left join public.healthclues_user_purge_audit a on a.user_id = p_user_id
    where c.chapter_id = p_chapter_id;
  if not found then
    return query select 'not_found'::text, null::uuid, null::integer, null::integer, null::text;
  end if;
end;
$$;

create function public.healthclues_skystory_progress_snapshot_v1(
  p_user_id uuid, p_chapter_id uuid, p_timeline_revision integer
)
returns jsonb language sql stable set search_path = '' as $$
  select pg_catalog.jsonb_build_object(
    'timelineRevision', p_timeline_revision,
    'positionMs', coalesce(p.position_ms, 0),
    'furthestMs', coalesce(p.furthest_ms, 0),
    'completedAt', (select min(h.completed_at) from public.healthclues_skystory_progress h
      where h.user_id = p_user_id and h.chapter_id = p_chapter_id),
    'revision', coalesce(p.revision, 0)
  )
  from (values (1)) as snapshot(row)
  left join public.healthclues_skystory_progress p
    on p.user_id = p_user_id and p.chapter_id = p_chapter_id
    and p.timeline_revision = p_timeline_revision;
$$;

create function public.healthclues_skystory_playback_admission_v1(
  p_user_id uuid, p_chapter_id uuid, p_release_id uuid, p_timeline_revision integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_context record;
begin
  if p_release_id is null or p_timeline_revision is null or p_timeline_revision < 1 then
    return jsonb_build_object('code', 'invalid_request');
  end if;
  select * into strict v_context from public.healthclues_skystory_progress_context_v1(p_user_id, p_chapter_id);
  if v_context.code <> 'ok' then return jsonb_build_object('code', v_context.code); end if;
  if p_release_id <> v_context.release_id then return jsonb_build_object('code', 'release_changed'); end if;
  if p_timeline_revision <> v_context.timeline_revision then return jsonb_build_object('code', 'timeline_changed'); end if;
  return jsonb_build_object('code', 'ok', 'data', jsonb_build_object('purgeGeneration', v_context.generation));
end;
$$;

create function public.healthclues_skystory_read_progress_v1(p_user_id uuid, p_chapter_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_context record;
begin
  select * into strict v_context from public.healthclues_skystory_progress_context_v1(p_user_id, p_chapter_id);
  if v_context.code <> 'ok' then return jsonb_build_object('code', v_context.code); end if;
  return jsonb_build_object('code', 'ok', 'data',
    public.healthclues_skystory_progress_snapshot_v1(p_user_id, p_chapter_id, v_context.timeline_revision));
end;
$$;

create function public.healthclues_skystory_write_progress_v1(
  p_user_id uuid, p_chapter_id uuid, p_timeline_revision integer, p_position_ms integer,
  p_event text, p_base_revision bigint, p_write_id uuid, p_purge_generation text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_context record;
  v_previous public.healthclues_skystory_progress%rowtype;
  v_position integer;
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
  if v_previous.last_write_id = p_write_id then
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
    (user_id, chapter_id, timeline_revision, duration_ms, position_ms, furthest_ms, completed_at, revision, last_write_id, updated_at)
  values
    (p_user_id, p_chapter_id, p_timeline_revision, v_context.duration_ms, v_position, v_position,
      case when p_event = 'ended' then pg_catalog.clock_timestamp() end, 1, p_write_id, pg_catalog.clock_timestamp())
  on conflict (user_id, chapter_id, timeline_revision) do update set
    position_ms = excluded.position_ms,
    furthest_ms = greatest(p.furthest_ms, excluded.furthest_ms),
    completed_at = coalesce(p.completed_at, excluded.completed_at),
    revision = p.revision + 1,
    last_write_id = excluded.last_write_id,
    updated_at = excluded.updated_at;

  return jsonb_build_object('code', 'ok', 'data',
    public.healthclues_skystory_progress_snapshot_v1(p_user_id, p_chapter_id, p_timeline_revision));
end;
$$;

revoke all on function
  public.healthclues_skystory_on_purge_v1(),
  public.healthclues_skystory_progress_context_v1(uuid, uuid),
  public.healthclues_skystory_progress_snapshot_v1(uuid, uuid, integer),
  public.healthclues_skystory_playback_admission_v1(uuid, uuid, uuid, integer),
  public.healthclues_skystory_read_progress_v1(uuid, uuid),
  public.healthclues_skystory_write_progress_v1(uuid, uuid, integer, integer, text, bigint, uuid, text)
from public, anon, authenticated, service_role;

grant execute on function
  public.healthclues_skystory_playback_admission_v1(uuid, uuid, uuid, integer),
  public.healthclues_skystory_read_progress_v1(uuid, uuid),
  public.healthclues_skystory_write_progress_v1(uuid, uuid, integer, integer, text, bigint, uuid, text)
to service_role;
