# Vườn Thảo Mộc — Feature Package

Feature này là một package độc lập để phát triển hệ thống **Vườn Thảo Mộc** trước khi tích hợp vào `healthclues-mobile`.

## Trạng thái hiện tại

**Preview độc lập có bằng chứng Chromium.** Package có domain state machine, contract, fixture và màn hình React Native/Expo. API/DB adapter, authenticated E2E và runtime Android/iOS còn chờ xác minh.

Không được coi package này là đã tích hợp vào app chính. Mock không được dùng làm nguồn sự thật cho Xu, EXP, timer, inventory hoặc unlock khi tích hợp production.

Kiến trúc chi tiết nằm tại:

- [`docs/architecture/FEATURE_ARCHITECTURE.md`](docs/architecture/FEATURE_ARCHITECTURE.md)

## Mục tiêu gameplay

Vòng lặp tối thiểu:

```text
check-in / chơi game
  -> nhận hoặc sử dụng hạt giống
  -> gieo tối đa 6 ô
  -> sau 1 giờ cây sẵn sàng thu hoạch
  -> thu hoạch lá
  -> đủ 5 lá đóng 1 gói trà
  -> khám phá / phá án
  -> bán trà cho NPC nhận Xu
  -> dùng Xu mở nội dung hoặc hạt hiếm
```

Vườn chỉ có 6 ô cố định. Hai mươi hoặc nhiều hơn loại thảo mộc nằm trong kho giống, bộ sưu tập và tab Kiến thức; không biến thành 20 ô quản lý đồng thời.

## Ranh giới an toàn

- Package này không tạo Auth, ví Xu, ví EXP hoặc database riêng.
- Không tự cộng Xu/EXP ở client và không dùng `AsyncStorage` làm nguồn sự thật cho phần thưởng.
- Timer 1 giờ được tính từ timestamp server; client chỉ hiển thị đếm ngược và có thể cache trạng thái để dùng offline.
- Trà là vật phẩm gameplay/thư giãn trong game. Nội dung kiến thức phải tách khỏi claim điều trị và có nguồn được duyệt.
- Giai đoạn này không sửa `healthclues-mobile`, `GameStudio` hoặc production database.

## Phân biệt preview và production

- `src/ui/mockGateway.ts` dùng `PREVIEW_GROWTH_SECONDS = 30` cho catalog và hạn thu hoạch của preview độc lập. Bật `EXPO_PUBLIC_NONGTRAI_PREVIEW=1` để chờ 30 giây hoặc dùng nút `Preview +30 giây`. Quy tắc production và contract mẫu vẫn là 3.600 giây.
- Hạt giống hiển thị theo hàng ngang, với vùng chạm Mua và Trồng tối thiểu 44 px. Hiệu ứng âm thanh chỉ bật sau thao tác người chơi, dùng Web Audio trên web và WAV cục bộ qua Expo AV trên native. Khi thiếu hỗ trợ âm thanh, các thao tác vẫn chạy.
- Preview có thể dùng state in-memory để minh họa thao tác, nhưng không chứng minh persistence, idempotency, owner isolation hay economy authority.
- Xu phải do shared server coin ledger cấp và trả readback; EXP chỉ được cấp bởi server event/ledger đã duyệt. Feature không được tự cộng Xu/EXP ở client.
- Catalog hiện là fixture staging **partial gồm 6 herb/6 tea**, không phải catalog sản phẩm cuối và không được hard-code thành 20/30 mục.

## Blocker còn lại trước khi tích hợp

1. Cài dependencies và chứng minh `npm run typecheck`, Expo bundling và focused domain tests chạy được.
2. Tạo/review API adapter thật qua session hiện có; chưa có API runtime, migration, RLS hoặc authenticated two-user evidence.
3. Nối command với server-authoritative timer, inventory, shared Xu ledger và EXP event (nếu được phê duyệt); mock hiện chưa đủ cho production.
4. Chạy Android emulator hoặc thiết bị thật, chụp evidence portrait `390×844` và landscape `844×390`, kiểm tra safe area/touch/rotation.
5. Chạy regression sau integration trên Auth, World, Daily Care, Journey, Inventory, Profile và detective flow.
6. QA Functional, QA Visual Device, Tech Lead và QA Manager review lại; hiện verdict tổng thể là **BLOCK**, chưa được ghi PASS.

## Khi nào được tích hợp

Chỉ tạo integration adapter sau khi package có contract review, unit/contract tests, authenticated E2E, visual/device QA và QA Manager verdict. Adapter phải gọi API dùng chung và không sao chép logic economy vào app.

## Kiểm chứng hiện tại

Đã có bằng chứng giới hạn:

```text
npm run smoke       PASS (static preview checks)
GameStudio validate PASS (control-plane only)
git diff --check    PASS ở các lần audit/rework trước
```

Kết quả `npm test`, `npm run smoke`, `npm run typecheck`, luồng Chromium và trạng thái Expo export nằm trong [báo cáo kiểm chứng mới nhất](evidence/preview-growth-30s/REPORT.md). Native và API/DB có xác thực còn chờ kiểm chứng.

Không claim PASS feature từ static smoke hoặc fixture validation.
