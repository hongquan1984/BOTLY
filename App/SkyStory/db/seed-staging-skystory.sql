-- Staging only. Run inside a transaction as the migration owner after supplying
-- skystory.qa_environment and skystory.qa_media_manifest with SET LOCAL.
-- Supply measured metadata for authorized staging files, never sample URLs or credentials.
do $$
declare
  v_manifest jsonb := nullif(current_setting('skystory.qa_media_manifest', true), '')::jsonb;
  v_catalog uuid;
  v_story uuid;
  v_release uuid;
  v_chapter uuid;
  v_chapter_release uuid;
  v_release_ids uuid[] := '{}';
  v_duration integer;
  v_ordinal integer;
  v_digest text;
begin
  if current_setting('skystory.qa_environment', true) is distinct from 'isolated-staging'
      or current_schema() is distinct from 'public'
      or v_manifest is null then
    raise exception 'SkyStory QA seed requires isolated staging and the authorized media manifest';
  end if;

  v_digest := v_manifest ->> 'manifestDigest';
  if v_digest is null or v_digest !~ '^[0-9a-f]{64}$'
      or coalesce(jsonb_array_length(v_manifest -> 'assets'), 0) <> 5 then
    raise exception 'SkyStory QA manifest requires its measured digest and exactly five assets';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('skystory:isolated-staging:qa-cloud-notebook', 0));
  select id into v_story from public.healthclues_skystory_stories where slug = 'qa-cloud-notebook';
  if found then
    if exists (select 1 from public.healthclues_skystory_story_releases
      where story_id = v_story and release_number = 1 and manifest_digest = v_digest) then
      return;
    end if;
    raise exception 'SkyStory QA seed slug is already in use by a different manifest';
  end if;

  insert into public.healthclues_skystory_catalogs (slug)
    values ('qa-skystory') returning id into v_catalog;
  insert into public.healthclues_skystory_catalog_locales (catalog_id, locale, title) values
    (v_catalog, 'en', 'Sky Stories QA library'),
    (v_catalog, 'vi', 'Thư viện Sky Stories kiểm thử');
  insert into public.healthclues_skystory_stories (catalog_id, slug, ordinal)
    values (v_catalog, 'qa-cloud-notebook', 1) returning id into v_story;
  insert into public.healthclues_skystory_story_releases
    (story_id, release_number, manifest_digest, default_locale)
    values (v_story, 1, v_digest, 'en') returning id into v_release;
  insert into public.healthclues_skystory_story_locales
    (release_id, locale, title, narrator_credit) values
    (v_release, 'en', 'Cloud Notebook', 'SkyStory QA'),
    (v_release, 'vi', 'Sổ tay mây', 'SkyStory QA');

  for v_ordinal in 1..2 loop
    v_duration := (v_manifest -> 'durationsMs' ->> (v_ordinal - 1))::integer;
    insert into public.healthclues_skystory_chapters (story_id, slug)
      values (v_story, case v_ordinal when 1 then 'clouds' else 'rain' end)
      returning id into v_chapter;
    insert into public.healthclues_skystory_chapter_timelines (chapter_id, timeline_revision, duration_ms)
      values (v_chapter, 1, v_duration);
    insert into public.healthclues_skystory_chapter_releases
      (story_id, story_release_id, chapter_id, ordinal, timeline_revision)
      values (v_story, v_release, v_chapter, v_ordinal, 1) returning id into v_chapter_release;
    v_release_ids := array_append(v_release_ids, v_chapter_release);
    insert into public.healthclues_skystory_chapter_locales (chapter_release_id, locale, title)
      values (v_chapter_release, 'en', case v_ordinal when 1 then 'Clouds' else 'Rain' end);
  end loop;
  insert into public.healthclues_skystory_chapter_locales (chapter_release_id, locale, title)
    values (v_release_ids[1], 'vi', 'Những đám mây');

  insert into public.healthclues_skystory_media
    (story_release_id, chapter_release_id, kind, locale, storage_provider, storage_key, mime_type, byte_size, digest)
  select v_release, v_release_ids[a.ordinal], a.kind, a.locale, a.provider,
    a.storage_key, a.mime_type, a.byte_size, a.digest
  from (values
    (0, 'cover', null::text, 'cover.webp', 'image/webp'),
    (1, 'default_video', 'en', 'chapters/clouds/video.mp4', 'video/mp4'),
    (1, 'subtitle', 'vi', 'chapters/clouds/subtitles/vi.vtt', 'text/vtt'),
    (1, 'subtitle', 'en', 'chapters/clouds/subtitles/en.vtt', 'text/vtt'),
    (2, 'default_video', 'en', 'chapters/rain/video.mp4', 'video/mp4')
  ) as expected(ordinal, kind, locale, path, mime_type)
  join jsonb_to_recordset(v_manifest -> 'assets') as a(
    ordinal integer, kind text, locale text, provider text, storage_key text,
    mime_type text, byte_size bigint, digest text
  ) on a.ordinal = expected.ordinal and a.kind = expected.kind
    and a.locale is not distinct from expected.locale
    and a.storage_key = 'skystory/stories/qa-cloud-notebook/1/' || expected.path
    and a.mime_type = expected.mime_type;
  if (select count(*) from public.healthclues_skystory_media where story_release_id = v_release) <> 5 then
    raise exception 'SkyStory QA manifest assets do not match the required media inventory';
  end if;

  -- Review of the exact digest and publication are separate operations.
end $$;
