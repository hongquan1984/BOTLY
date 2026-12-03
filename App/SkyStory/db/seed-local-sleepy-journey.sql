-- Local Owner Demo seed for the first Sky Stories package.
-- This is intentionally local-only. It uses files served by App/healthclues-mobile
-- and must not be copied to production/VPS without a rights review.

begin;

insert into public.healthclues_skystory_catalogs (id, slug, revision, status)
values ('10000000-0000-4000-8000-000000000001', 'local-skystory', 1, 'published')
on conflict (id) do update set slug = excluded.slug, revision = excluded.revision, status = excluded.status;

insert into public.healthclues_skystory_catalog_locales (catalog_id, locale, title, intro)
values
  ('10000000-0000-4000-8000-000000000001', 'en', 'Sky Stories', 'Quiet stories for a gentle journey above the clouds.'),
  ('10000000-0000-4000-8000-000000000001', 'vi', 'Sky Stories', 'Những câu chuyện dịu nhẹ cho hành trình trên tầng mây.')
on conflict (catalog_id, locale) do update set title = excluded.title, intro = excluded.intro;

insert into public.healthclues_skystory_stories (id, catalog_id, slug, ordinal, active_release_id)
values ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'sleepy-journey-world-above', 1, null)
on conflict (id) do update set catalog_id = excluded.catalog_id, slug = excluded.slug, ordinal = excluded.ordinal, active_release_id = excluded.active_release_id;

insert into public.healthclues_skystory_story_releases
  (id, story_id, release_number, manifest_digest, default_locale, status, reviewed_at, published_at)
values
  ('10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 1,
   '41c93318f4c47e0d1a0a9b7cc92cd925dd35c2b9087d1ca370d2a06968a40ae6', 'en', 'published', now(), now())
on conflict (id) do update set manifest_digest = excluded.manifest_digest, default_locale = excluded.default_locale,
  status = excluded.status, reviewed_at = excluded.reviewed_at, published_at = excluded.published_at;

update public.healthclues_skystory_stories
set active_release_id = '10000000-0000-4000-8000-000000000003'
where id = '10000000-0000-4000-8000-000000000002';

insert into public.healthclues_skystory_story_locales
  (release_id, locale, title, summary, narrator_credit, cover_alt)
values
  ('10000000-0000-4000-8000-000000000003', 'en', 'A Sleepy Journey to the World Above',
   'A gentle bedtime journey through clouds, lanterns and a floating island.', 'Sky Stories', 'A quiet floating island under the night sky'),
  ('10000000-0000-4000-8000-000000000003', 'vi', 'Hành trình buồn ngủ đến thế giới phía trên',
   'Một chuyến du hành nhẹ nhàng qua mây, đèn lồng và hòn đảo bay trước giờ ngủ.', 'Sky Stories', 'Đảo Mây trong đêm yên tĩnh')
on conflict (release_id, locale) do update set title = excluded.title, summary = excluded.summary,
  narrator_credit = excluded.narrator_credit, cover_alt = excluded.cover_alt;

insert into public.healthclues_skystory_chapters (id, story_id, slug)
values ('10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'chapter-01')
on conflict (id) do update set story_id = excluded.story_id, slug = excluded.slug;

insert into public.healthclues_skystory_chapter_timelines (chapter_id, timeline_revision, duration_ms)
values ('10000000-0000-4000-8000-000000000004', 1, 18000110)
on conflict (chapter_id, timeline_revision) do update set duration_ms = excluded.duration_ms;

insert into public.healthclues_skystory_chapter_releases
  (id, story_id, story_release_id, chapter_id, ordinal, timeline_revision)
values
  ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002',
   '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004', 1, 1)
on conflict (id) do update set story_id = excluded.story_id, story_release_id = excluded.story_release_id,
  chapter_id = excluded.chapter_id, ordinal = excluded.ordinal, timeline_revision = excluded.timeline_revision;

insert into public.healthclues_skystory_chapter_locales
  (chapter_release_id, locale, title, summary, poster_alt)
values
  ('10000000-0000-4000-8000-000000000005', 'en', 'The World Above',
   'The first step into a quiet journey above the clouds.', 'A traveller heading toward a floating island'),
  ('10000000-0000-4000-8000-000000000005', 'vi', 'Thế giới phía trên',
   'Bước đầu tiên vào chuyến du hành yên bình trên những tầng mây.', 'Người lữ hành tiến về hòn đảo bay')
on conflict (chapter_release_id, locale) do update set title = excluded.title, summary = excluded.summary,
  poster_alt = excluded.poster_alt;

insert into public.healthclues_skystory_media
  (id, story_release_id, chapter_release_id, kind, locale, storage_provider, storage_key, mime_type, byte_size, digest)
values
  ('10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', null, 'cover', null,
   'local-preview', 'skystory/stories/sleepy-journey-world-above/1/cover.png', 'image/png', 2131729,
   'c3a8b46ecce24f4c744f74ecc73ba9b1220b7f05fb7f3f34fc00c996657cc7bc'),
  ('10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', 'poster', null,
   'local-preview', 'skystory/stories/sleepy-journey-world-above/1/chapters/chapter-01/poster.png', 'image/png', 2131729,
   'c3a8b46ecce24f4c744f74ecc73ba9b1220b7f05fb7f3f34fc00c996657cc7bc'),
  ('10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', 'default_video', 'en',
   'local-preview', 'skystory/stories/sleepy-journey-world-above/1/chapters/chapter-01/video.mp4', 'video/mp4', 314912905,
   '41c93318f4c47e0d1a0a9b7cc92cd925dd35c2b9087d1ca370d2a06968a40ae6'),
  ('10000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', 'dubbed_video', 'vi',
   'local-preview', 'skystory/stories/sleepy-journey-world-above/1/chapters/chapter-01/renditions/vi.mp4', 'video/mp4', 421585257,
   '973b60d25dcd329be4a6e40ee769a62e87cde3c202a03efd74d37aa44a7da83d'),
  ('10000000-0000-4000-8000-000000000020', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', 'voice', 'vi',
   'local-preview', 'skystory/stories/sleepy-journey-world-above/1/chapters/chapter-01/audio/vi.m4a', 'audio/mp4', 216232378,
   '350428f498f33fd9831ad9129ebbb4d5b7fa5dc3b1f63996c388379e9988a0ca6'),
  ('10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', 'subtitle', 'vi',
   'local-preview', 'skystory/stories/sleepy-journey-world-above/1/chapters/chapter-01/subtitles/vi.vtt', 'text/vtt', 36035,
   'a75bc6f20f50d3d3dd28daf4a158843d729a192b17fd81a72f4fa2f68f8314b1')
on conflict (id) do update set story_release_id = excluded.story_release_id, chapter_release_id = excluded.chapter_release_id,
  kind = excluded.kind, locale = excluded.locale, storage_provider = excluded.storage_provider, storage_key = excluded.storage_key,
  mime_type = excluded.mime_type, byte_size = excluded.byte_size, digest = excluded.digest;

commit;
