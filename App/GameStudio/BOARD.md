# GameStudio Board

This is the human-readable view of the control plane. The task JSON files under `tasks/` are the machine-readable source of truth.

## Current queues

| State | Meaning | Owner of transition |
|---|---|---|
| Backlog | Captured but not planned | PM Mobile |
| Planned | Acceptance, owner, dependencies, and test plan exist | PM Mobile |
| In Progress | Owner is actively working | Task owner |
| Review | Implementation is ready for technical review | Tech Lead |
| QA | Review passed; independent verification is running | QA Manager |
| Rework | A gate failed and a fix is required | PM Mobile |
| Ready Release | All required gates passed | Release Engineer |
| Done | Control Tower accepted the evidence | Control Tower |
| Blocked | External dependency prevents honest progress | PM Mobile + Control Tower |

## Active tasks

| Task | State | Owner | QA verdict | Evidence |
| --- | --- | --- | --- | --- |
| TSK-0001 · Audit Game Phá Án Mobile | Rework | PM Mobile | BLOCK | [Kiểm toán tích hợp](reports/TSK-0001-TSK-0006-2026-11-25-integrated-qa-audit.md) · PASS Web/API/DB · BLOCK cổng native |
| [TSK-0002](tasks/TSK-0002.md) · Điều tra và Sổ | Ready Release | Game Logic | PASS rework Case 001/002 Web | [QA tích hợp v2](reports/TSK-0006-2026-11-25-qa-integrated-rework-v2.md) · 390×844 và 844×390 |
| [TSK-0003](tasks/TSK-0003.md) · API, tiến trình và thưởng | Ready Release | Backend/API + DB/Data | PASS web/API/DB/purge | [Release Audit](reports/TSK-0003-2026-11-25-release-audit.md) · [QA Verdict](reports/TSK-0003-2026-11-25-qa-manager-verdict.md) · [Tech Lead](reports/TSK-0003-2026-11-25-tech-lead-review.md) |
| [TSK-0004](tasks/TSK-0004.md) · Gỡ đăng nhập demo | Ready Release | Auth/Security | PASS Expo Web | [Verdict QA độc lập](reports/TSK-0002-0004-0007-2026-11-24-qa-review.md) |
| [TSK-0005](tasks/TSK-0005.md) · Orientation | Blocked | UI/UX | BLOCK | [Kiểm toán tích hợp](reports/TSK-0001-TSK-0006-2026-11-25-integrated-qa-audit.md) · Thiếu adb, emulator, xcrun (exit 1) |
| [TSK-0006](tasks/TSK-0006.md) · QA và release | Blocked | QA Manager | BLOCK | [Kiểm toán tích hợp](reports/TSK-0001-TSK-0006-2026-11-25-integrated-qa-audit.md) · PASS Web scope · Chờ native gate |
| [TSK-0007](tasks/TSK-0007.md) · Lượt giải đầu tiên khi chưa có ví | Ready Release | Backend/API | PASS web/API/DB trên ứng viên đã test | [Verdict QA độc lập](reports/TSK-0007-2026-11-24-qa.md) · [Release Audit](reports/TSK-0003-2026-11-25-release-audit.md) |
| [TSK-0008](tasks/TSK-0008.md) · World 2.5D đi theo waypoint | Planned | Mobile Frontend | Chờ ứng viên | Prototype `word25d`, bỏ lớp che, giữ nền fantasy và nghiệm thu ảnh runtime |
| [TSK-0009](tasks/TSK-0009.md) · GLB Sam và phối cảnh | Blocked | Mobile Frontend | Chưa chạy | Chờ TSK-0008 PASS toàn bộ trước dispatch. [Verdict hiện hành](reports/TSK-0008/2026-11-25-qa-manager-verdict.md) |
| [TSK-0010](tasks/TSK-0010.md) · Lumi Daily Check-in & Memory | Ready Release | Mobile Frontend | PASS (21/21 AC-LUMI-*) | [Release Manifest](reports/TSK-0010-2026-11-27-release-manifest.md) · [QA Verdict](reports/TSK-0010-2026-11-27-qa-manager-verdict.md) · [DB/Data](reports/TSK-0010-2026-11-27-db-data-lumi-memory-migration.md) · [QA Functional](reports/TSK-0010-2026-11-27-qa-functional-lumi-memory.md) |
| [TSK-0011](tasks/TSK-0011.md) · SkyStory | Planned | PM Mobile | Chưa chạy | [Spec](docs/SKYSTORY_DESIGN.md) · [Schema](docs/SKYSTORY_SCHEMA.md) · Chờ Control Tower dispatch Product |
| [TSK-0012](tasks/TSK-0012.md) · Thiên Cơ Các (Mobile + DB + QA) | Ready Release | Mobile Frontend | PASS Web/API/DB (3/3 lanes) · Native BLOCK | [Release Audit](reports/TSK-0012-release-audit.md) · [QA Verdict](reports/TSK-0012-qa-manager-verdict.md) · [API/DB](reports/TSK-0012-qa-api-data.md) · [E2E](reports/TSK-0012-qa-functional.md) · [Visual](reports/TSK-0012-qa-visual-device.md) |

## Operating note

TSK-0012 — Thiên Cơ Các (Oracle Pavilion) Mobile Game Integration, DB & 3-Lane QA đã qua kiểm toán độc lập toàn diện và chuyển sang **Ready Release** (Web / Expo Web / API / DB Scope, 01/12/2026):
1. DB/Data (`db-data`): Migrations `20261130120000_healthclues_oracle_thien_co_cac.sql` & `20261201120000_healthclues_oracle_lifetime_ai_and_edits.sql` tạo 3 bảng (`healthclues_oracle_profiles` bổ sung `edit_count`, `lifetime_reading jsonb`, `lifetime_ai_source`, `lifetime_generated_at`; `healthclues_oracle_daily_cache`; `healthclues_oracle_consultations`), bật RLS `owner_access` (`auth.uid() = user_id` + `healthclues_account_access_enabled_v1()`), khóa `INSERT`/`UPDATE` trực tiếp trên `healthclues_oracle_profiles` từ `authenticated`, tách RPC `service_role` nguyên tử (`healthclues_save_oracle_profile_v1` cho đổi miễn phí 2 lần đầu & `-50 Xu` từ lần thứ 3; `+20 Xu` daily claim một lần/ngày; `-30 Xu` consultation idempotent theo `request_id` + guard `409`), và tích hợp xóa sạch vào `healthclues_purge_due_data_deletions_v1`.
2. Backend/API (`backend-api`): `bazi-expert-engine.ts`, `oracle-engine.ts`, `lifetime-destiny-engine.ts` (luận giải AI trọn đời 1 lần sâu sắc từng chặng Đại Vận + Công danh–Tài lộc–Tình duyên–Sức khỏe–Vận hạn lưu cứng DB), `/api/healthclues/oracle` và `/api/healthclues/oracle/ask` đạt `requireUser()` + Zod + `423` deletion lock + chuỗi dự phòng structured JSON Gemini (`gemini-3.1-flash-lite-preview` → `gemini-3-flash-preview` → `gemini-flash-latest`) grounded theo `computeBaziContext` (Nhật Chủ, Thân Vượng/Nhược, Dụng Thần/Kỵ Thần, Lưu Nhật hôm nay & ngày mai, Lưu Nguyệt tháng sau, tách riêng `"sports"`, `"career"`, `"business"`, `"love"`, `"travel"`, fallback chuẩn 3 phần sát câu hỏi). Build cô lập port `3329` sạch.
3. Mobile Frontend (`mobile-frontend`): `ThienCoCacModal.tsx`, `LifetimeChartOverlay.tsx` & `lifetimeChartEngine.ts` (hiển thị banner giới hạn `2/2` lượt đổi thông tin miễn phí & phí `50 Xu` từ lần 3 + nút Huỷ, nút `"📜 Chi tiết trọn đời →"` / `"📜 XEM CHI TIẾT LÁ SỐ BẢN MỆNH TRỌN ĐỜI →"` mở bảng Mệnh Bàn Trọn Đời 7 phần đọc trực tiếp bản AI lưu cứng từ DB kèm Lazy Dual-Language DB Cache `{ vi, en }` chống gọi trùng `inflightLifetimeGen`; áp dụng chuẩn `cultural-localization` dual-lens cho người dùng quốc tế EN với archetype tích cực, `Sun Sign + Chinese Zodiac Animal + Five Elements`, `10-Year Life Chapters`, tách giãn dòng Balancing Attire & nâng khoảng trống `activeCard` trên `/world`), `oracleService.ts`, `baziMobileEngine.ts`, cổng ánh sáng bầu dục `Cổng Thiên Cơ Các` + reminder pill trên `World25DCanvas.tsx`/`worldMapConfig.ts`, card nhắc nhở trên `daily-care.tsx`, đồng bộ ví DB real (`serve_dist_8081.mjs` proxy `/api/healthclues/mobile-progress`, `/api/healthclues/herb-garden`, `/api/healthclues/oracle`), song ngữ `vi`/`en` qua `useLocale()`, Expo Web `dist-web-oracle` (`entry-db65221305fea8c9fcdcd02d6d9813bf.js`).
4. 3 QA Lanes + QA Manager + Release Audit: Lane 1 (`qa-api-data`) PASS 10/10; Lifetime DB + Lazy Dual-Language DB Cache + 2-Free-Edits/50-Xu Policy PASS 7/7; Lane 2 (`qa-functional`) PASS 8/8 (`50 -> 70 -> 40 Xu`, cross-session reload, Daily Care card, EN 0 leaks, 0 page errors); Multi-screen + Meditation + EN Cultural Localization CDP visual audit PASS 7/7 screenshots (`/world`, `/daily-care`, `ZenBreathModal`, `/home`, Oracle Daily EN, Lifetime Codex EN, 0 banned calques, 0 runtime errors); Secret Scan PASS. Cổng Native APK/IPA giữ `BLOCK` theo quy chuẩn do `adb devices` trống (0 thiết bị) và thiếu `xcrun` trên Windows.

TSK-0010 — Lumi Daily Check-in Chat & Player Knowledge Memory đã hoàn tất kiểm định và chuyển trạng thái Ready Release (27/11/2026):
1. DB/Data: Migration `20261127100000` (Port 54322) tạo 2 bảng `healthclues_lumi_chats` và `healthclues_player_knowledge`, RLS chặt chẽ theo `auth.uid()`, TTL 72h cho recent_signals và tích hợp dọn sạch vào purge RPC.
2. Backend/API: 4 route `/api/healthclues/lumi/*` (`daily-prompt`, `nickname`, `reply`, `reset-memory`) đạt 6/6 test contract, Zod strict, Urgent Red-Flag guard, Allergy filter, xưng hô thân mật gắn cốt truyện Làng Mây.
3. Mobile Frontend: Service `lumiMemory.ts` (API + local fallback), `PermanentMascotHelper.tsx` tách bạch 3 trạng thái (`STATE_NICKNAME` -> `STATE_QUESTION_INPUT` -> `STATE_FEEDBACK_NUDGE`), hỏi tên 1 lần duy nhất, nút `[+ Thêm vào Hành Trình]` gọi `saveMobileGoals`, xem/sửa tên và reset trí nhớ tại Profile, 100% song ngữ `vi`/`en`.
4. Tech Lead: 0 lỗi compile scope TSK-0010, đóng gói Expo Web export 3234 modules.
5. QA Manager: Phán quyết chính thức **PASS** toàn diện 21/21 `AC-LUMI-*`, không có lỗi P0/P1, không hồi quy tính năng cũ ([Báo cáo QA Manager](reports/TSK-0010-2026-11-27-qa-manager-verdict.md)). TSK-0010 chính thức chuyển sang **Ready Release**.

Control Tower đã dispatch rework cho TSK-0003:
1. DB/Data và Backend/API đã triển khai code & migration: (a) Migration `20261125100000` seed bản ghi detective legacy object-shaped cho owner `dfc5c37c-0843-4e1b-bdb0-77ad5f79452c` trong DB cô lập; (b) Chặn stale request sau purge commit bằng bảng `healthclues_user_purge_audit`, tham số `p_admitted_at` trong RPC và route admission timestamp ([Báo cáo DB/Data](reports/TSK-0003-2026-11-25-db-data-purge-race-and-legacy.md)). Tour 0 Xu và replay giữ nguyên kết quả PASS.
2. Tech Lead đã hoàn tất review kỹ thuật độc lập: migration `20261125100000`, advisory locks kép, ranh giới giao dịch purge và admission timestamp guard (`p_admitted_at`) đều đạt chuẩn an toàn, không có deadlock; readback legacy object-shaped được xác minh qua API thật. Verdict: PASS kỹ thuật ([Báo cáo Tech Lead](reports/TSK-0003-2026-11-25-tech-lead-review.md)).
3. QA API & Data (`qa-api-data`) đã hoàn tất retest độc lập: PASS hợp đồng API, legacy object-shaped readback từ owner `dfc5c37c-0843-4e1b-bdb0-77ad5f79452c`, từ chối stale solve sau purge commit với SQLSTATE `55000` (DB giữ 0/0/0) và chấp nhận fresh solve sau purge ([Báo cáo QA API & Data](reports/TSK-0003-2026-11-25-qa-api-data-verification.md)).
4. QA Manager đã chốt phán quyết chính thức: **PASS** cho TSK-0003 trên Web/API/DB/Purge cô lập. TSK-0003 chuyển sang **Ready Release** ([Phán quyết QA Manager](reports/TSK-0003-2026-11-25-qa-manager-verdict.md)). Bàn giao Release Engineer lập manifest phát hành TSK-0003.
TSK-0002 đã PASS kỹ thuật và PASS rework trên Web (390×844 và 844×390).

Control Tower rà soát tích hợp và kiểm toán phát hành toàn diện (25/11/2026):
1. Release Engineer đã lập xong Release Manifest & Audit TSK-0003/TSK-0007 ([Báo cáo Release Audit](reports/TSK-0003-2026-11-25-release-audit.md)): đối chiếu 100% SHA-256 các route và migration, kiểm tra an toàn 0 demo/bypass.
2. Tech Lead đã hoàn tất đánh giá tích hợp hệ thống ([Báo cáo Tech Lead Integration](reports/TSK-0001-TSK-0006-2026-11-25-tech-lead-integration-review.md)): ranh giới giao dịch, lock và hợp đồng API an toàn. Cổng native giữ BLOCK kỹ thuật do thiếu runtime/emulator.
3. PM Mobile & QA Manager kiểm toán tích hợp chéo ([Báo cáo Kiểm toán Tích hợp](reports/TSK-0001-TSK-0006-2026-11-25-integrated-qa-audit.md)):
   - Phạm vi Web/API/DB: **PASS 100%** (TSK-0002, TSK-0003, TSK-0004, TSK-0007 đều ở trạng thái `Ready Release`). Chạy lại generic contract (exit 0), persistence contract (exit 0), tsc (exit 0) và validate (exit 0).
   - Cổng phát hành Native: **BLOCK nghiêm ngặt** (TSK-0005, TSK-0006, TSK-0001). Lệnh `where adb & where emulator & where xcrun` trả exit 1. Bắt buộc giữ BLOCK đến khi có thiết bị thật hoặc emulator, không giả lập PASS.

4. Control Tower Protocol Handoff: Đã ghi nhận handoff chuẩn hóa tại [.tmp/antigravity-handoff.json](.tmp/antigravity-handoff.json) tuân thủ `schemas/antigravity-handoff.schema.json` cho TSK-0003 (`ready-release`, nextOwner `release-engineer`). Mọi đợt chuyển giao tiếp theo đều bắt buộc cập nhật file này song song với BOARD.md.

Do not edit a task to `Done` merely because a worker stopped responding. The latest report, command evidence, and QA verdict must support the transition.
