# SkyStory · Hợp đồng Backend/API v1

TSK-0011 · 28/11/2026. Route và adapter đã được viết. Các RPC và gateway dưới đây là ranh giới tích hợp cần DB/Data, Auth và Media Ops xác minh trên staging.

## HTTP

Base path là `/api/healthclues/skystory/v1`. Bật server bằng `SKYSTORY_ENABLED=1`. Mọi operation cần Supabase bearer. Catalog chọn slug cấu hình bằng `SKYSTORY_CATALOG_SLUG`, mặc định `skystory`. Media và progress chỉ được dùng sau khi backend xác thực tài khoản và kiểm tra yêu cầu xóa đang chờ.

| Method và path | Dữ liệu |
| --- | --- |
| GET `/catalog?locale=vi&limit=20&cursor=…` | Trả `requestedLocale`, `catalog`, `items` và `nextCursor`. Limit 1–50. Empty là 200 với `items: []`. Cursor theo revision, locale chuẩn hóa và story cuối cùng. Khi revision đổi, tải lại trang đầu. |
| GET `/stories/{slug}?locale=vi` | Trả `requestedLocale`, `story` và `chapters` có thứ tự. Chapter thiếu poster dùng cover truyện. |
| POST `/chapters/{chapterId}/playback` | Nhận `{releaseId,locale,preferredAudioLocale?}`. Trả video, danh sách audio locale, WebVTT, locale phụ đề mặc định, poster tùy chọn, duration, timeline và ticket. |
| GET `/chapters/{chapterId}/progress` | Trả `{timelineRevision,positionMs,furthestMs,completedAt,revision}`. Row mới bắt đầu ở revision 0. |
| PUT `/chapters/{chapterId}/progress` | Nhận `{timelineRevision,positionMs,event,baseRevision,writeId,progressTicket}`. Retry gần nhất phải giữ nguyên write ID và payload. Sau 409, dùng snapshot hiện hành nếu có, rồi lấy playback mới nếu timeline hoặc ticket đổi. |
| GET/PATCH `/me/preferences` | GET trả `{welcomeVersion,welcomeVersionSeen,revision,autoplayNext}` cho owner đã xác thực. PATCH chỉ nhận `{baseRevision,welcomeVersionSeen}` và xác nhận welcome version hiện hành. Revision cũ trả `409 revision_conflict` kèm snapshot. Request ghi đến trước purge trả `409 preferences_purged`. |

Locale mặc định cho GET là `vi`. Metadata và subtitle chọn theo exact → base → en → vi. Audio chọn exact → base → video gốc. Trả locale thực của từng phần. Signed URLs và progress dùng `Cache-Control: private, no-store`. Cursor phân biệt locale chuẩn hóa và revision. Bất kỳ cache metadata riêng nào được thêm sau này phải phân biệt catalog, revision và locale. API dùng `X-SkyStory-API-Version: 1` và response lỗi `{error:{code,current?}}`.

| Status | Code |
| --- | --- |
| 400 | `invalid_request` |
| 401 | `unauthenticated` |
| 404 | `not_found` |
| 405 | `method_not_allowed` |
| 409 | `catalog_changed`, `release_changed`, `timeline_changed`, `revision_conflict`, `write_id_conflict`, `invalid_progress_ticket` |
| 423 | `deletion_pending` |
| 503 | `unavailable` |

## DB handoff

Catalog, chapter, translations và assets đọc qua các view service-only do migration catalog tạo. Owner RPC dưới đây được gọi bằng API server role sau khi lấy owner từ Auth, với response scalar JSON `{code:"ok",data}` hoặc `{code,current?}`. Adapter hiện trả 503 khi RPC hoặc dependency không khả dụng.

| RPC | Tham số API server | Kết quả thành công |
| --- | --- | --- |
| `healthclues_skystory_playback_admission_v1` | `p_user_id`, `p_chapter_id`, `p_release_id`, `p_timeline_revision` | `{purgeGeneration:string}` sau khi xác minh release/timeline active và khóa purge. |
| `healthclues_skystory_read_progress_v1` | `p_user_id`, `p_chapter_id` | Snapshot progress của owner và timeline active, hoặc snapshot mặc định. |
| `healthclues_skystory_write_progress_v1` | `p_user_id`, `p_chapter_id`, `p_timeline_revision`, `p_position_ms`, `p_event`, `p_base_revision`, `p_write_id`, `p_purge_generation` | Snapshot mới hoặc snapshot của retry ngay trước. |

Trong transaction ghi, DB khóa cùng cơ chế với purge, xác minh owner, generation, chapter/timeline/duration và revision, giữ furthest/completion monotonic, và từ chối UUID được replay với payload khác. Preferences dùng RPC service-only `healthclues_skystory_preferences_v1` với timestamp tiếp nhận do API tạo trước khi xác thực, so sánh với mốc thực thi purge do DB ghi. `/me/resume` vẫn nằm ngoài checkpoint này.

Migration `20261128143000` tính SHA-256 trong RPC từ revision gốc, event và vị trí gửi lên, theo row owner/chapter/timeline. Retry cùng payload trả snapshot hiện hành. Nếu payload đổi hoặc lần ghi cũ chưa có fingerprint, API trả `409 write_id_conflict` kèm snapshot. Route chấp nhận `baseRevision` trong miền số nguyên an toàn của JavaScript, đồng nhất với RPC.

Progress ticket hết hạn sau 30 phút và chỉ dùng với bearer đã xác thực lúc cấp vé. Sau khi Auth refresh token hoặc ticket hết hạn, client gọi lại playback để lấy ticket mới trước khi ghi. Ticket sai owner, session, chapter, timeline hoặc purge generation trả `409 invalid_progress_ticket`. DB kiểm tra generation trong transaction. Xác minh trạng thái xóa dùng `503 unavailable` khi kết quả lookup sai schema và `423 deletion_pending` khi có yêu cầu hợp lệ.

## Scanner, publish và gateway

- Upload vào `.incoming/<storySlug>/<releaseNumber>/`; sau khi hoàn tất, atomic rename sang `stories/<storySlug>/<releaseNumber>/` hoặc đặt marker `READY` cuối cùng. Manifest `story.json` và schema field theo phần 2 của [kiến trúc SkyStory](ARCHITECTURE.md#2-kho-nội-dung-vps-và-manifest-v1).
- Scanner kiểm tra namespace, locale chuẩn hóa, symlink và containment, thứ tự chapter, file bắt buộc, MIME, size, SHA-256, duration và timeline. Path đầu vào phải tương đối, không chứa URL, traversal hoặc ký tự escape. SRT đầu vào cần chuyển thành WebVTT UTF-8. Chỉ rendition đã kiểm tra cùng timeline được công bố là dub.
- Scanner bàn giao draft và digest ổn định cho reviewer. Cùng slug/release và digest là no-op, digest đổi cùng release bị từ chối. Publication writer chỉ đổi active release và tăng catalog revision **trong cùng transaction** sau khi approve đúng digest và kiểm tra asset HTTPS có thể phát. Unpublish hoặc thay đổi editorial cũng tăng revision. Deploy scanner là lane Media Ops. Catalog dùng view active trên mỗi HTTP request nên refresh nhận publish mới trên cùng app build.
- Media Ops cấu hình origin HTTPS ở root và provider khớp DB, mặc định `vps`. Signer kiểm tra key dưới `skystory/stories/<storySlug>/<releaseNumber>/` đúng story/release. URL gồm key và query `exp`, `sig`; gateway kiểm HMAC-SHA256 base64url theo chuỗi `skystory-media-v1\\n<key>\\n<exp>` với ký tự xuống dòng thật, so sánh constant-time, TTL 30 phút, chặn redirect sang host lạ và kiểm expiry. Gateway phải bảo vệ private origin, hỗ trợ Range 206 và CORS đúng origin, và có quy trình revoke khẩn cấp. Không đưa signature, secret hoặc path mount vào log/bundle.
- Cấu hình server cần `SKYSTORY_MEDIA_ORIGIN`, `SKYSTORY_MEDIA_PROVIDER` nếu khác mặc định, `SKYSTORY_MEDIA_SECRET` và `SKYSTORY_TOKEN_SECRET` độc lập, mỗi secret tối thiểu 32 byte. Việc chọn giao thức HMAC gateway là quyết định của lane API, đang chờ Media Ops xác nhận triển khai.
