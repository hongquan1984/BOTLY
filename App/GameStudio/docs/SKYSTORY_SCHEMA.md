# SkyStory · Schema logic và hợp đồng thiết kế

TSK-0011 có ba migration trong source, đã dry-run cùng rollback trên PostgreSQL Owner Demo. Tiến độ đã qua DB RPC với hai owner QA có sẵn. API Auth, media staging đã publish và readback qua phiên sạch còn chờ tích hợp. [Bằng chứng DB/Data](../reports/TSK-0011-2026-11-28-db-data.md)

| Quan hệ | Thuộc tính và ràng buộc |
| --- | --- |
| Catalog, Story, Chapter | ID canonical ổn định. Story có FK catalog; Chapter có FK story, thứ tự duy nhất trong story, publication state và tham chiếu video mặc định + timeline/version. |
| CatalogTranslation, StoryTranslation, ChapterTranslation | PK theo cặp ID canonical + locale BCP 47 chuẩn hóa. Title bắt buộc khi publish; synopsis/description và tham chiếu cover/poster theo locale khi có. Cover/poster mặc định có thể dùng chung. Mỗi entity publish phải có bản dịch dùng được ở en hoặc vi. |
| MediaAsset | Asset ID/key, loại video/cover/poster/audio/subtitle, HTTPS VPS/CDN URL hoặc đường dẫn ghép với origin đã duyệt, MIME/format, version và trạng thái publish. Không lưu byte video hoặc credential trong catalog. |
| ChapterMediaTrack | FK chapter và media, kind audio/subtitle, locale, label do locale/i18n cung cấp, nguồn `embeddedTrackId` hoặc `assetId` cho audio/voice; subtitle dùng asset có format `vtt`/`srt`. Track thuộc đúng timeline/version và có khóa duy nhất theo chapter/version/kind/locale/track key. Kiểm tra track mặc định và tham chiếu video mặc định khi publish. |
| StoryProgress | Khóa (owner, chapter) và FK chapter, position theo timeline, trạng thái hoàn thành, revision/time server, thông tin version khi cần. Owner đến từ phiên đã verify. RLS và quyền mutation chặn đọc/ghi chéo. Quy tắc checkpoint, replay và concurrent writes được Game Logic/API chốt trước migration. |

## Hợp đồng API đề xuất

- Catalog/list và story/chapter detail nhận locale app. API lọc nội dung publish, trả ID canonical, `requestedLocale`, `resolvedLocale` theo bản ghi, metadata, asset refs, audio/subtitle descriptors. Empty và lỗi có status riêng và mã lỗi để i18n ở client. API không nhận owner tùy ý từ client.
- Progress read/write xác thực phiên thật, trả revision hoặc conflict rõ ràng. Cache catalog phân biệt locale; progress là dữ liệu riêng của owner. Contracts gồm request/response mẫu, status lỗi, replay, ownership, version/resume và fallback. Media riêng tư dùng URL có thời hạn phát phù hợp nếu chính sách yêu cầu.
- Migration additive và có quyền tối thiểu, rollout theo thứ tự schema → API → app. Tập dữ liệu QA phải được nhận diện là nội dung staging thật, có chương vi/en, chapter chung video, bản thiếu voice nhưng có subtitle và bản thiếu dịch để xác minh fallback. Fixture không thay thế thử nghiệm runtime. Không ghi secret vào tài liệu hoặc bằng chứng.

## Hợp đồng DB đã có trong source

- `20261128140000` lưu canonical story/chapter UUID và slug, release đang active, chapter order trong release, timeline và metadata bản địa hóa. Bản dịch dùng locale lower-case để so sánh. Ingestion chuẩn hóa và xác thực BCP 47 đầy đủ. API chọn bản dịch theo app locale → ngôn ngữ cơ sở → en → vi và trả lại locale thực.
- API đọc các view service-only `healthclues_skystory_active_catalogs`, `active_catalog_locales`, `published_stories`, `active_chapters`, `active_story_locales`, `active_chapter_locales` và `active_media` cùng prefix. View yêu cầu catalog có en hoặc vi, story/release active đã review và có cover, mọi chapter có bản dịch mặc định, có en hoặc vi và có video mặc định. Media liên kết với chapter release để thuộc một timeline. Storage key, MIME, hash và size phục vụ bước resolve trước khi ký URL.
- `20261128141000` thêm progress theo (owner, chapter, timeline) và preferences theo owner. FK tới Auth và timeline giới hạn mốc xem theo thời lượng đã lưu. Owner policy dùng `auth.uid()` và guard HealthClues. Client và service đều không truy cập trực tiếp các bảng riêng.
- `20261128142000` cấp service role ba RPC `playback_admission_v1`, `read_progress_v1`, `write_progress_v1` cùng prefix đã nêu. Adapter dùng `active_catalogs` và `active_catalog_locales`. RPC dùng cùng khóa owner với purge, kiểm tra yêu cầu xóa đang chờ và chỉ dùng timeline active. Vé ghi chứa generation gắn với owner và release. Purge xóa progress/preferences cùng giao dịch và xoay generation. CAS trả snapshot theo owner, hỗ trợ retry write ID gần nhất và giữ mốc hoàn thành đầu tiên. Preferences vẫn chỉ có schema và purge.
- **OPEN** · Chốt writer ingest/publish cùng transaction, bump catalog revision, ràng buộc namespace với release thực trong ingestion, danh sách storage origin, ký playback và SRT → VTT. Fixture staging cần asset có quyền, digest đã đo và review đúng phiên bản trước khi publish.
