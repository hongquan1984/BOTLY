-- Local Owner Demo seed for the second Sky Stories package.
-- This is intentionally local-only. It uses files served by App/healthclues-mobile
-- and must not be copied to production/VPS without a rights review.

begin;

insert into public.healthclues_skystory_catalogs (id, slug, revision, status)
values ('10000000-0000-4000-8000-000000000001', 'local-skystory', 2, 'published')
on conflict (id) do update set revision = excluded.revision, status = excluded.status;

insert into public.healthclues_skystory_stories (id, catalog_id, slug, ordinal, active_release_id)
values ('10000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000001', 'a-dream-inside-a-dream', 2, null)
on conflict (id) do update set catalog_id = excluded.catalog_id, slug = excluded.slug, ordinal = excluded.ordinal, active_release_id = excluded.active_release_id;

insert into public.healthclues_skystory_story_releases
  (id, story_id, release_number, manifest_digest, default_locale, status, reviewed_at, published_at)
values
  ('10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000010', 1,
   '7ba3b87b77b60c522f8ab4f4adfe642864ae48b447c64ddc8cd510bc9ae5223e', 'en', 'published', now(), now())
on conflict (id) do update set manifest_digest = excluded.manifest_digest, default_locale = excluded.default_locale,
  status = excluded.status, reviewed_at = excluded.reviewed_at, published_at = excluded.published_at;

update public.healthclues_skystory_stories
set active_release_id = '10000000-0000-4000-8000-000000000011'
where id = '10000000-0000-4000-8000-000000000010';

insert into public.healthclues_skystory_story_locales
  (release_id, locale, title, summary, narrator_credit, cover_alt)
values
  ('10000000-0000-4000-8000-000000000011', 'en', 'A Dream Inside a Dream',
   'A cozy Japanese tale for grown-ups, carried through a quiet night of dreams.', 'Sky Stories', 'A cozy Japanese room at night with an open storybook and lantern light'),
  ('10000000-0000-4000-8000-000000000011', 'vi', 'Giấc mơ trong một giấc mơ',
   'Một câu chuyện Nhật Bản êm dịu dành cho người trưởng thành, trôi qua trong đêm của những giấc mơ.', 'Sky Stories', 'Cuốn sách mở bên ánh đèn trong căn phòng Nhật Bản yên tĩnh')
on conflict (release_id, locale) do update set title = excluded.title, summary = excluded.summary,
  narrator_credit = excluded.narrator_credit, cover_alt = excluded.cover_alt;

insert into public.healthclues_skystory_chapters (id, story_id, slug)
values ('10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000010', 'chapter-01')
on conflict (id) do update set story_id = excluded.story_id, slug = excluded.slug;

insert into public.healthclues_skystory_chapter_timelines (chapter_id, timeline_revision, duration_ms)
values ('10000000-0000-4000-8000-000000000012', 1, 5650000)
on conflict (chapter_id, timeline_revision) do update set duration_ms = excluded.duration_ms;

insert into public.healthclues_skystory_chapter_releases
  (id, story_id, story_release_id, chapter_id, ordinal, timeline_revision)
values
  ('10000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000010',
   '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000012', 1, 1)
on conflict (id) do update set story_id = excluded.story_id, story_release_id = excluded.story_release_id,
  chapter_id = excluded.chapter_id, ordinal = excluded.ordinal, timeline_revision = excluded.timeline_revision;

insert into public.healthclues_skystory_chapter_locales
  (chapter_release_id, locale, title, summary, poster_alt)
values
  ('10000000-0000-4000-8000-000000000013', 'en', 'A Dream Inside a Dream',
   'A quiet first chapter for a gentle nighttime journey.', 'An open storybook glowing beside a lantern in a quiet Japanese room'),
  ('10000000-0000-4000-8000-000000000013', 'vi', 'Giấc mơ trong một giấc mơ',
   'Chương đầu tiên êm dịu cho một chuyến du hành trong đêm.', 'Cuốn sách mở bên ánh đèn trong căn phòng Nhật Bản yên tĩnh')
on conflict (chapter_release_id, locale) do update set title = excluded.title, summary = excluded.summary,
  poster_alt = excluded.poster_alt;

insert into public.healthclues_skystory_media
  (id, story_release_id, chapter_release_id, kind, locale, storage_provider, storage_key, mime_type, byte_size, digest)
values
  ('10000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000011', null, 'cover', null,
   'local-preview', 'skystory/stories/a-dream-inside-a-dream/1/cover-landscape.png', 'image/png', 2607435,
   '62a093af2a8bf5dab7cfc19f4d69244d13d848fcb6c7a5ca4f6a8e0d61b33c2d'),
  ('10000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000013', 'poster', null,
   'local-preview', 'skystory/stories/a-dream-inside-a-dream/1/chapters/chapter-01/poster-landscape.png', 'image/png', 2607435,
   '62a093af2a8bf5dab7cfc19f4d69244d13d848fcb6c7a5ca4f6a8e0d61b33c2d'),
  ('10000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000013', 'default_video', 'en',
   'local-preview', 'skystory/stories/a-dream-inside-a-dream/1/chapters/chapter-01/video.mp4', 'video/mp4', 92718731,
   '7ba3b87b77b60c522f8ab4f4adfe642864ae48b447c64ddc8cd510bc9ae5223e'),
  ('10000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000013', 'dubbed_video', 'vi',
   'local-preview', 'skystory/stories/a-dream-inside-a-dream/1/chapters/chapter-01/renditions/vi.mp4', 'video/mp4', 70065854,
   '0f6e7278438e913cfb6c8b06051c99a3493f3b3318dbfaf20eee78e13ed71ac3'),
  ('10000000-0000-4000-8000-000000000018', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000013', 'voice', 'vi',
   'local-preview', 'skystory/stories/a-dream-inside-a-dream/1/chapters/chapter-01/audio/vi.m4a', 'audio/mp4', 68683792,
   '2cb54d8a4c60301b0a1b2b739e340424cb711a4ba019e7b81d9d29499b3aaeef'),
  ('10000000-0000-4000-8000-000000000019', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000013', 'subtitle', 'vi',
   'local-preview', 'skystory/stories/a-dream-inside-a-dream/1/chapters/chapter-01/subtitles/vi.vtt', 'text/vtt', 31478,
   '07fc20b5ba2ac092330bd0a8afc0c88a5cc48cbdfb61752688ed5b7cf247b18c')
on conflict (id) do update set story_release_id = excluded.story_release_id, chapter_release_id = excluded.chapter_release_id,
  kind = excluded.kind, locale = excluded.locale, storage_provider = excluded.storage_provider, storage_key = excluded.storage_key,
  mime_type = excluded.mime_type, byte_size = excluded.byte_size, digest = excluded.digest;

commit;
