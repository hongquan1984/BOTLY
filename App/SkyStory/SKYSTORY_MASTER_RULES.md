# SkyStory — Nguyên tắc nội dung, media và DB

> Đây là quy tắc vận hành trung tâm cho mọi truyện SkyStory. Agent phải đọc file này trước khi thêm truyện, chapter, audio, video, cover, poster hoặc locale.

## 1. Nguồn sự thật và ranh giới

- `D:/botly/App/SkyStory/content/stories/` là kho source nội dung có cấu trúc.
- `story.json` là manifest duy nhất của một release. Không suy ra metadata từ tên file.
- DB là nguồn dữ liệu runtime của app: catalog, bản dịch đã publish, chapter, media inventory và trạng thái release.
- File media không lưu binary trong DB. DB chỉ lưu `storage_key`, loại media, locale, MIME, byte size và SHA-256 digest.
- DB không lưu signed URL, token hoặc URL có hạn. API tạo signed URL khi client được phép phát.
- `SkyStory/SkyStory.tsx` chỉ là renderer/player. Thêm truyện mới không được yêu cầu sửa component.
- Local preview có thể map `storage_key` tới filesystem qua `serve_dist_8081.mjs`; đây không phải cơ chế production.

## 2. Cấu trúc thư mục bắt buộc

Mỗi truyện là một thư mục độc lập, dùng slug ASCII chữ thường, không dấu, gạch nối:

```text
SkyStory/content/stories/<story-slug>/
  story.json
  cover.webp|png
  chapters/
    <chapter-slug>/
      video.mp4
      poster.webp|png                 # tùy chọn; thiếu thì dùng cover
      audio/
        original.m4a                  # audio nguồn, nếu được phép lưu
        vi.m4a                         # voice riêng, nếu có
        en.m4a
      renditions/
        vi.mp4                         # video đã mux voice/subtitle nếu cần
        en.mp4
      subtitles/
        vi.vtt
        en.vtt
```

Quy tắc:

- Không đặt media production rời rạc ở gốc `SkyStory/`.
- Các file audio người dùng gửi vào trước hết là **source chưa publish**; phải đưa vào đúng chapter, ghi nguồn/quyền sử dụng và đăng ký trong manifest trước khi ingest.
- Không tự ghi đè asset của release đã publish. Sửa nội dung phải tạo `releaseNumber` mới.
- Tên file có thể khác, nhưng đường dẫn trong `story.json` phải là relative path và không được chứa URL, drive letter, `..`, symlink hoặc path tuyệt đối.
- Cover/poster cho mobile ưu tiên ảnh ngang 16:9, tối thiểu đủ độ phân giải cho màn hình mục tiêu. Không nhúng chữ quan trọng sát mép ảnh vì nhiều viewport có thể crop.

## 3. Khi nhận từng loại media

### Chỉ có audio (`.m4a`, `.mp3`, `.wav`)

1. Lưu audio nguồn trong `chapters/<chapter>/audio/original.m4a` sau khi kiểm tra quyền sử dụng.
2. Chọn poster/cover đã duyệt.
3. Tạo `video.mp4` nền tĩnh từ poster + audio, H.264/AAC, đúng duration và timeline.
4. Manifest đặt `defaultMedia.path` tới `video.mp4`, `audioLocale` theo giọng đọc.
5. Không để player production phải phát file audio rời nếu chưa có adapter đã QA seek/pause/sync.

### Đã có video

- Giữ video gốc nếu đạt MIME, codec, duration, audio track, seek và quyền sử dụng.
- Đặt video tại `chapters/<chapter>/video.mp4` hoặc rendition có locale rõ ràng.
- Dùng poster riêng nếu có; nếu không thì tạo frame đại diện ngang từ video hoặc dùng cover.
- Không dùng thumbnail dọc làm cover ngang rồi để UI tự crop.

### Có video và voice theo nhiều ngôn ngữ

- V1 ưu tiên các rendition đã mux hoàn chỉnh: `renditions/vi.mp4`, `renditions/en.mp4`.
- Nếu có audio rời, lưu trong `audio/<locale>.m4a` và chỉ publish khi player đã kiểm tra đồng bộ play/pause/seek.
- `defaultMedia` luôn phải tồn tại. Thiếu dub của locale người dùng thì phát video mặc định và trả `audioLocale` thực tế.

### Quy trình tạo voice locale sạch (bắt buộc cho nội dung mới)

- Không dùng cách giảm âm lượng, triệt kênh giữa hoặc giữ lại audio gốc có voice khác ngôn ngữ làm quy trình production. Các cách này chỉ được dùng để thử nghiệm nội bộ và phải ghi rõ là bản tạm, chưa đạt nghiệm thu âm thanh.
- Với mỗi locale mới, tạo một audio mix riêng gồm **voice TTS/voice thu sạch của locale đó + nhạc nền/ambient sạch không có lời thoại**. Nếu video nguồn chỉ có một track đã trộn voice và nhạc, phải tắt/bỏ track audio nguồn khi dựng rendition locale mới; không cố cứu nền bằng cách lọc kênh.
- Dựng `audio/<locale>.m4a` từ mix sạch, sau đó mux vào `renditions/<locale>.mp4` với đúng timeline. Mỗi rendition chỉ có một voice locale; player chọn một rendition theo locale, không phát chồng voice mặc định và voice riêng.
- Giữ `video.mp4` và `audio/original.m4a` làm nguồn bất biến. Không ghi đè chúng; không rerender các rendition cũ chỉ vì cập nhật quy trình này. Bản cũ phải được đánh dấu chất lượng/ghi chú nếu nền còn tạp âm.
- Trước publish phải nghe kiểm tra đầu đoạn có lời, đoạn chuyển, đoạn nhạc không lời và cuối chapter; kiểm tra waveform/spectrum cơ bản, duration, sync, loudness và Range `206`. Chỉ publish khi không còn voice khác ngôn ngữ lẫn trong track locale.

### Phụ đề

- Nhận `.srt` hoặc `.vtt`, nhưng trước publish phải chuẩn hóa thành UTF-8 WebVTT.
- Lưu theo locale trong `subtitles/<locale>.vtt`.
- Phụ đề có timeline riêng phải cùng `timelineRevision` với video. Sai timestamp, sai locale hoặc sai timeline thì reject release.

## 4. Manifest `story.json`

Manifest tối thiểu phải có:

```json
{
  "schemaVersion": 1,
  "storySlug": "a-story",
  "releaseNumber": 1,
  "status": "draft",
  "rightsStatus": "pending_review",
  "defaultLocale": "en",
  "cover": {"path": "cover.png", "alt": "..."},
  "translations": {
    "en": {"title": "...", "summary": "...", "narratorCredit": "..."},
    "vi": {"title": "...", "summary": "...", "narratorCredit": "..."}
  },
  "chapters": [{
    "chapterSlug": "chapter-01",
    "ordinal": 1,
    "timelineRevision": 1,
    "durationMs": 60000,
    "translations": {"en": {"title": "..."}, "vi": {"title": "..."}},
    "defaultMedia": {"path": "chapters/chapter-01/video.mp4", "audioLocale": "en"},
    "posterPath": "chapters/chapter-01/poster.png",
    "audioVariants": [],
    "subtitles": []
  }]
}
```

`storySlug`, `chapterSlug`, `ordinal`, `timelineRevision` và `releaseNumber` là định danh/hợp đồng, không đổi giữa các bản dịch. Bản dịch phải là block hoàn chỉnh cùng locale; không trộn title tiếng Việt với summary tiếng Anh khi có block tiếng Việt.

## 5. Ingest vào DB và lưu media

Quy trình chuẩn:

```text
Tạo folder + manifest
  → kiểm tra codec/duration/hash/quyền
  → ingest vào DB ở trạng thái draft
  → reviewer kiểm tra metadata, media, locale và digest
  → publish release
  → API catalog đọc release active
  → app refresh và tự thấy truyện mới
```

Mapping DB:

- catalog → `healthclues_skystory_catalogs` và `catalog_locales`;
- story release → `healthclues_skystory_stories`, `story_releases`, `story_locales`;
- chapter/timeline → `healthclues_skystory_chapters`, `chapter_timelines`, `chapter_releases`, `chapter_locales`;
- media → `healthclues_skystory_media` với `kind` là `cover`, `poster`, `default_video`, `dubbed_video`, `voice` hoặc `subtitle`.

Một media row bắt buộc có owner release/chapter, `storage_key`, `locale` nếu applicable, MIME, size và digest. DB không nhận row media thiếu file, thiếu hash hoặc trỏ ra ngoài namespace:

```text
skystory/stories/<story-slug>/<release-number>/...
```

Local Owner Demo dùng PostgreSQL cô lập và `serve_dist_8081.mjs` đọc active DB views rồi map key tới `SkyStory/content/stories`. Production dùng scanner/ingestion trên VPS và storage private; API cấp URL HTTPS có hạn, hỗ trợ Range `206`, seek, CORS đúng origin và MIME phụ đề.

## 6. Ngôn ngữ

- UI strings nằm trong `SkyStory/locales/vi.ts`, `en.ts`; thêm ngôn ngữ mới bằng dictionary và đăng ký resolver.
- Nội dung truyện không hardcode trong UI. Title, summary, narrator, poster alt lấy từ `story_locales`/`chapter_locales`.
- Locale resolve theo thứ tự: locale chính xác → base locale → `en` → `vi`.
- Audio/subtitle resolve độc lập theo locale. Thiếu dub không làm mất bản dịch chữ; player dùng video mặc định và hiển thị `audioLocale` thực tế.
- Bản publish v1 phải có tối thiểu `en` hoặc `vi`; release mục tiêu nên có cả hai.

## 7. Trạng thái, quyền và publish

- `draft`: đã ingest nhưng chưa được app hiển thị.
- `reviewed`: metadata, digest, quyền nội dung và media đã được kiểm tra.
- `published`: release active, API mới trả vào catalog.
- `unpublished`: không cấp playback URL mới; release cũ chỉ bị thay khi release mới publish thành công.
- `rightsStatus` phải được review trước production. Audio/video người dùng cung cấp không mặc nhiên được phép phát hành.
- Không xóa thư mục để rollback. Dùng unpublish có audit và giữ release trước đó.

## 8. Điều kiện nghiệm thu cho mỗi truyện mới

Agent phải trả bằng chứng cho đủ các mục sau:

1. Manifest hợp lệ, slug/release/timeline không trùng.
2. Cover và poster mở được, đúng tỷ lệ và có fallback.
3. Video/audio có codec, duration, MIME và hash đúng; request Range trả `206`.
4. DB có catalog/story/chapter/media rows đúng namespace và locale.
5. API catalog/detail/playback trả đúng metadata, media URL và `audioLocale`.
6. Browser/mobile test được mở truyện, phát, pause, seek, resume, fallback poster và lỗi media.
7. Không có secret, signed URL hoặc production credential trong repo/bundle.
8. Rights review và trạng thái publish được ghi rõ; nếu thiếu thì chỉ được báo local preview, không báo production ready.

## 9. Nguyên tắc thêm truyện không sửa code

Nếu nội dung tuân thủ manifest, namespace, DB mapping và acceptance ở trên, việc thêm truyện/chapter/cover/video/audio/subtitle chỉ cần thêm folder, ingest và publish. Chỉ sửa code khi thay đổi schema, player contract, UI flow, codec baseline hoặc chính sách locale; mọi thay đổi như vậy phải cập nhật `ARCHITECTURE.md`, test và `CURRENT_STATE.md`.

