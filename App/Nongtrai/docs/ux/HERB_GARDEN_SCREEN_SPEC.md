# Vườn Thảo Mộc — Mobile 2D Screen Spec

**Feature:** Nongtrai / Vườn Thảo Mộc
**Owner:** UI/UX & Design System
**Status:** React Native Web preview verified — visual review and native device verification pending
**Scope:** Screen specification only. No app-main changes.

## Acceptance mới nhất — Túi làm vườn

Quyết định ngày 27/11/2026 thay các mô tả về action bar cố định, picker độc lập và Túi trà trong phần dưới. Khi túi đóng, màn vườn giữ đủ sáu ô, HUD và nút **Túi làm vườn**. Không có hàng menu chức năng cố định. Chạm **Túi làm vườn** mở panel ở tab **Hạt giống**. Chạm **Trồng hạt** tại ô trống mở cùng panel và giữ đúng ô được chọn.

| Vị trí | Hành vi nghiệm thu |
| --- | --- |
| **Hạt giống** | Xem tồn kho và giá. **Mua** gửi `buy_seed` cho đúng loại. **Trồng** gửi `plant_seed` cho đúng ô trống và tiêu đúng một hạt. |
| **Nguyên liệu** | Xem số lá theo từng loại. **Đóng gói** gửi `craft_tea` khi đủ năm lá cùng loại. Thành công trừ năm lá, thêm một gói trà cùng loại và cập nhật số lá đang xem. Khi thiếu lá, nút không thực hiện lệnh. |
| **Thành phẩm** | Xem số gói trà theo loại và giá bán theo catalog. **Bán** gửi `sell_tea` cho đúng loại trà. Thành công trừ một gói và hiển thị số Xu đã cập nhật. Khi số gói bằng không, nút không thực hiện lệnh. |
| **Thu hoạch** | Giữ nút trên ô sẵn sàng và cho phép lối tắt trong túi. Chỉ ô đủ thời gian mới thu hoạch. Mỗi ô trả năm lá đúng loại một lần rồi trở về trống. |
| **Đóng panel** | Nút **Đóng** và chạm nền ngoài panel đều trả về vườn, giữ nguyên sáu ô và tài nguyên. Chạm tab hay thao tác trong panel không tự đóng panel, ngoại trừ trồng thành công để trở về ô. |

Kiểm tra ở 390×844 và 844×390. Phân biệt kết quả preview qua mock với nghiệm thu native hoặc API có xác thực. [Ma trận Expected/Actual và ảnh candidate](../../../GameStudio/reports/NONGTRAI-2026-11-27-product-garden-bag-acceptance.md).

### Visual acceptance theo ảnh mẫu — 28/11/2026

- Khi túi đóng, cảnh đảo phủ toàn khung với tỷ lệ ảnh tự nhiên. Header nằm trên cảnh với nút quay lại tròn và bảng tên navy viền vàng ở giữa. Nếu cần hiện tài nguyên, giữ HUD gọn trên cảnh. Sáu luống xếp 3×2 và mỗi nút gieo hoặc thu hoạch, tên cây, hình cây và đồng hồ thuộc đúng lòng ô. Thanh **Túi làm vườn** dài gần ngang màn hình dọc, nổi ở đáy với icon túi và chevron, mở panel khi chạm.
- Khi mở túi, cảnh vẫn thấy phía trên panel. Panel có mặt navy, khung vàng, tiêu đề giữa và nút thu gọn ở mép trên. Ba tab nằm trên cùng thanh phân đoạn, tab được chọn có mặt teal. Hàng vật phẩm dùng hình đúng loại bên trái, tên ở giữa và số lượng vàng bên phải. Với lá được chọn, thẻ công thức hiển thị hình gói trà, tỷ lệ **5 lá → 1 túi trà**, số lá còn lại và nút tạo một túi. **Thành phẩm** giữ thao tác bán. Dùng bộ asset mẫu cho cây, túi hạt, túi trà, giỏ và túi làm vườn. Dùng hình đúng loại với mục chưa có artwork sẵn trong atlas, và giữ nguyên catalog.
- Chụp farm đóng và panel ở cả 390×844 và 844×390 trên cùng candidate. Ảnh mẫu là chân dung. Bố cục ngang cần điều chỉnh tỷ lệ khung và vị trí panel để giữ cả sáu ô cùng các vùng chạm, đồng thời để cảnh thực sự phủ khung. [Ma trận visual và điều kiện retest](../../../GameStudio/reports/NONGTRAI-2026-11-28-product-visual-rework.md).
- Vòng 2 kiểm riêng mép ngang 844×390. Cảnh nét, liền tới hai mép, không có dải ảnh phóng mờ hay đường ghép dọc. Kiểm mọi loại thảo mộc trong catalog hiện có bằng ảnh đến hết danh sách. Quế, Hoa cúc và Gừng cần artwork đúng loại, không dùng dấu ◇.
- Chụp cùng một ô và một loại cây ở ba thời điểm. Cây non có timer. Cây sẵn sàng có artwork trưởng thành khác hình cây non và nút **Thu hoạch**. Sau giao dịch thành công, ô trở lại trống, hiện **Gieo hạt** và phản hồi nhận lá. Viền vàng, họa tiết lá, gói trà vàng–tím theo loại và art giỏ/túi được đối chiếu trực tiếp với ảnh mẫu. [Gate vòng 2](../../../GameStudio/reports/NONGTRAI-2026-11-28-product-visual-rework.md).
- Ở 390×844 và 844×390, kiểm trực tiếp dấu trên **Hạt giống**, **Diếp cá** và **Quế**. Panel có khung vàng đổ bóng, nền navy có chiều sâu và tab đang chọn có viền teal cùng vệt sáng. Lớp trang trí để xuyên thao tác chạm.
- Polish cuối yêu cầu ảnh ở cả hai viewport xác nhận dấu tiếng Việt gắn đúng ký tự trong tiêu đề, tab, tên lá và trà, số dư lá và CTA. Viền panel có lớp sáng/tối quan sát được. Tab active teal có độ nổi rõ khi chuyển qua cả ba tab, chữ và vùng chạm vẫn sử dụng được. [Ma trận polish cuối](../../../GameStudio/reports/NONGTRAI-2026-11-28-product-visual-rework.md).

## 1. Mục tiêu trải nghiệm

Tạo một màn hình vườn 2D nhẹ, dễ hiểu và có cảm giác game ngay trong lần mở đầu tiên. Người chơi chỉ cần chọn hạt, chờ cây sẵn sàng, thu hoạch lá và đóng gói trà. Màn hình không mô phỏng game quản lý nông trại: không có tưới nước, sâu bệnh, phân bón, thời tiết hoặc chuỗi sản xuất nhiều tầng.

Vườn chỉ có **6 ô trồng cố định**. Danh sách nhiều loại thảo mộc nằm trong bộ sưu tập/hạt giống, không tạo thêm ô theo số lượng cây.

## 2. Player flow

```text
Mở Vườn → xem 6 ô → chọn ô trống → chọn hạt → cây tự phát triển
        → ô sẵn sàng → Thu hoạch → nhận lá → Đóng gói trà
        → xem Túi trà / Bộ sưu tập / Kiến thức
```

### Quy tắc hiển thị chính

- Mỗi ô chỉ chứa một loại cây tại một thời điểm.
- Thu hoạch không làm mất cây trước thời điểm sẵn sàng.
- Sau khi thu hoạch, ô trở về `Trống` và cho phép trồng cây khác hoặc trồng lại cây vừa thu hoạch.
- Thời gian và phần thưởng do gameplay/server quyết định; UI chỉ hiển thị trạng thái đã nhận từ logic authoritative.
- Không hiển thị ngôn ngữ điều trị bệnh trên màn hình vật phẩm. Trà chỉ có nhãn gameplay như `Thư giãn`.

## 3. Bố cục màn hình

- Khi túi đóng, ảnh farm v2 phủ khung. Bảng tên **Vườn Đảo Mây** và bốn bộ đếm nằm trên cảnh. Sáu vùng chạm theo lòng luống chứa nhãn gieo, bộ đếm hoặc nút thu hoạch. Nút **Túi làm vườn** nằm ở đáy và chạm được mà không cần cuộn trang.
- Ở 390×844, túi mở từ cạnh dưới và khung nhìn dịch lên để lộ nhà kính. Ở 844×390, ảnh phong cảnh ngang riêng phủ toàn màn hình, giữ tỷ lệ. Vùng chạm của sáu luống neo theo lòng luống trong ảnh ngang. Túi mở ở giữa và nội dung dài cuộn trong panel.
- Nút **Đóng**, chạm nền ngoài panel và back của hệ thống đóng túi. Chạm luống trống mở tab **Hạt giống** cho đúng luống. Luống đang lớn hiện thời gian. Luống sẵn sàng cho thu hoạch trực tiếp.

## 4. HUD và Túi làm vườn

- HUD hiển thị Lá, Hạt giống, Xu và EXP từ projection.
- **Hạt giống** hiển thị biểu tượng nhỏ, tên, giá, số hạt và nút Mua trong một hàng ngang. Khi vào từ một luống trống, nút Trồng xuất hiện trong cùng hàng. Nút Mua và Trồng có vùng chạm tối thiểu 44 px. Danh sách cuộn dọc.
- **Nguyên liệu** hiển thị hình, tên và số lá theo loại. Chạm một hàng để chọn công thức. Thẻ công thức hiển thị hình túi trà, tỷ lệ 5 lá cùng loại cho 1 túi, số lá còn lại sau khi đóng gói hoặc số lá còn thiếu theo tồn hiện tại. Thẻ nằm dưới danh sách ở màn dọc và cạnh danh sách ở màn ngang.
- **Thành phẩm** hiển thị các túi đã đóng, số lượng và nút **Bán**. Khi túi trà bằng 0, tab hiện trạng thái rỗng.
- Hạt giống và Nguyên liệu dùng cùng hình theo ID thảo mộc. Quế, Hoa cúc và Gừng có hình bổ sung. Thẻ công thức và Thành phẩm dùng gói trà vàng–tím với hình đúng loại lá. Tab đang chọn có nền teal, chữ vàng và gạch chân sáng.
- **Bộ sưu tập** nằm trong túi. Preview độc lập mô phỏng thời gian trồng 30 giây và có nút `Preview +30 giây`. UI đọc timestamp từ gateway. Thời gian production theo contract vẫn là 60 phút.
- Âm thanh mở và đóng túi, mua, gieo, cây sẵn sàng, thu hoạch, đóng gói và bán chỉ phát sau thao tác đầu tiên. Các tín hiệu nghiệp vụ dựa trên trạng thái hoặc kết quả thành công từ gateway. Khi thiếu hỗ trợ âm thanh, giao diện vẫn dùng feedback trực quan.

### Trạng thái và feedback

- Empty plot: `Ô trống` / nút `Trồng hạt`.
- Planted: `Đã trồng: {tên cây}` / `Còn {thời lượng}`.
- Ready: `Sẵn sàng thu hoạch` / nút `Thu hoạch`.
- Harvest success: `Đã thu hoạch {n} lá {tên cây}`.
- Pack success: `Đã đóng gói 1 Trà {tên cây}`.
- Insufficient seed: `Không đủ hạt giống`.
- Insufficient leaves: `Cần {n} lá để đóng gói trà`.
- Loading: `Đang tải khu vườn…`.
- Error: `Không tải được khu vườn` / nút `Thử lại`.
- Offline/retry: `Đang chờ kết nối để đồng bộ`.

## 5. Plot states

Mỗi ô có visual, label và hành động riêng; không dùng màu sắc đơn độc để phân biệt.

| State | Visual | Label | Primary action |
|---|---|---|---|
| `empty` | Đất trống, dấu cộng, viền rõ | `Ô trống` | `Trồng hạt` |
| `growing` | Sprite cây non riêng, tên, timer và thanh tiến độ | `{cây}` và thời gian còn lại | Hiển thị tiến độ |
| `ready` | Sprite cây trưởng thành riêng và nút có hình giỏ | `Thu hoạch` | `Thu hoạch` |
| `selected` | Focus ring tương phản, card mô tả | Giữ label state | Theo state |
| `disabled/loading` | Skeleton hoặc opacity giảm | `Đang tải…` | Không thao tác |

Không dùng countdown làm nguồn sự thật. Khi trở lại app, UI phải lấy lại trạng thái từ logic/persistence và tính thời gian theo timestamp hợp lệ.

## 6. Chọn và mua hạt

- Mở Túi làm vườn để xem và mua hạt ở tab **Hạt giống**. Chạm một luống trống để mở cùng tab với luống đích đã được chọn.
- Hạt có thể mua hoặc trồng theo catalog, số lượng và trạng thái mở khóa từ gateway. Lệnh trồng dùng nhãn truy cập `Trồng {tên cây}`.

## 7. Đóng gói và bán trà

- Tại **Nguyên liệu**, thẻ công thức của loại lá đã chọn đọc số lá cần từ catalog và tồn kho từ gateway. Nút làm một túi chỉ bật khi đủ lá của loại đó. Mọi ghi nhận chờ gateway trả kết quả.
- Tại **Thành phẩm**, chỉ bán túi đã có. Trà là vật phẩm gameplay, với nội dung kiến thức và nguồn tham khảo nằm trong Bộ sưu tập.

## 8. Bộ sưu tập và Kiến thức

- `Bộ sưu tập` hiển thị tiến độ: `{đã mở}/{tổng số} thảo mộc`.
- Thẻ cây có: tên, hình, trạng thái mở khóa, bộ phận dùng trong game, hương vị/mô tả ngắn, công thức trà đã mở.
- `Kiến thức` là lớp thông tin riêng, mở từ thẻ cây; không ép người chơi đọc trước khi thu hoạch.
- Nội dung sức khỏe phải hiển thị theo dạng tham khảo có nguồn và không thay đổi gameplay reward.
- Nếu có citation, dùng link/nguồn rõ ràng; không đặt claim y tế vào tên item, nút bán hoặc badge hiệu ứng.

## 9. Touch, accessibility và responsive

- Mọi target chính tối thiểu 44×44pt; ưu tiên 48×48pt cho ô đất và nút thu hoạch.
- Có focus state nhìn thấy được cho keyboard/switch access.
- Screen reader đọc theo mẫu: `Ô 1, Tía tô, sẵn sàng thu hoạch, nút Thu hoạch`.
- Không truyền ý nghĩa chỉ bằng màu; thêm icon, text hoặc pattern.
- Contrast text/UI đạt WCAG AA trong các lớp HUD và card.
- Font scale lớn không làm mất nút chính; card có thể cuộn.
- Safe area áp dụng cho tai thỏ, thanh điều hướng và landscape.
- Haptic/animation là bổ trợ, không phải điều kiện duy nhất để biết thu hoạch thành công.
- Motion có thể giảm khi người dùng bật Reduce Motion; glow/pulse phải có trạng thái tĩnh thay thế.

## 10. Visual acceptance checklist

### Portrait

- [ ] 390×844 hiển thị đủ header, resource HUD, nền, 6 ô và nút Túi làm vườn.
- [ ] Không có text, badge hoặc nút nào chồng lên ô khác.
- [ ] Ô sẵn sàng dễ nhận biết khi không có animation.
- [ ] `Thu hoạch` disabled đúng khi không có cây ready.
- [ ] Picker và Túi làm vườn không bị cắt bởi safe area.

### Landscape

- [ ] 844×390 giữ đủ 6 ô và nút Túi làm vườn.
- [ ] Không ép người chơi scroll ngang.
- [ ] Sáu vùng chạm nằm trên đúng luống. Túi đóng được bằng nút hoặc chạm ngoài.
- [ ] Xoay màn hình không làm mất selected plot hoặc duplicate action.

### Interaction

- [ ] Ô trống mở đúng picker và trồng đúng loại hạt.
- [ ] Ô planted hiển thị đúng tên cây và trạng thái thời gian.
- [ ] Ô ready thu hoạch đúng một lần cho mỗi trạng thái ready.
- [ ] Thu hoạch cập nhật Lá/Hạt giống theo kết quả authoritative.
- [ ] Đủ 5 lá đóng được 1 gói trà; thiếu lá hiển thị lý do rõ.
- [ ] Bộ sưu tập/kiến thức mở đúng cây, không làm thay đổi tài nguyên.
- [ ] Loading, error, retry và offline state đều có UI quan sát được.

### Visual quality

- [ ] Nền 2D không bị méo hoặc crop mất vùng anchor ở portrait/landscape.
- [ ] Text và icon cùng một hệ thống spacing, radius, typography của mobile app.
- [ ] Có screenshot evidence ở cả hai orientation cho `empty`, `planted`, `ready`.
- [ ] Không dùng mock data hoặc fake success để đánh dấu PASS.

## 11. Out of scope

- Không thêm tưới nước, phân bón, sâu bệnh, thời tiết hoặc hệ thống đất.
- Không tạo 20 ô chỉ vì có 20 loại thảo mộc.
- Không sửa route, component, database hoặc API của `healthclues-mobile` trong prototype này.
- Không kết luận, chẩn đoán hoặc hứa hẹn điều trị bệnh từ vật phẩm trà.

## 12. Handoff và acceptance owner

- **Implementation owner:** Mobile Frontend + Game Logic.
- **Contract reviewer:** Tech Lead & Architect.
- **Visual evidence owner:** QA Visual Device.
- **Functional verdict owner:** QA Functional.
- **Final gate:** QA Manager.

Feature chỉ chuyển khỏi UI review khi implementation có screenshot portrait/landscape, exact labels khớp spec, các state và error/retry đã được kiểm tra. Tài liệu này không tự tạo ra PASS cho runtime.

## 13. Current evidence and blockers

- Static preview đã có 6 slot, các state chính, loading/error/retry, sync state và touch-target rules theo audit.
- `npm run smoke` chỉ là static preview check; không chứng minh Expo/native rendering.
- React Native Web có ảnh và kiểm tra thao tác ở `390×844` và `844×390`. [Báo cáo polish cuối](../../evidence/visual-polish-final/REPORT.md) có bằng chứng chữ tiếng Việt và độ nổi của panel. Safe area và xoay màn hình trên emulator hoặc thiết bị còn chờ xác minh.
- [Bằng chứng timer preview 30 giây](../../evidence/preview-growth-30s/REPORT.md) ghi riêng kết quả chờ/tua giờ của gateway mock và mốc 60 phút trong domain.
- Chưa được nối API thật; mock gateway không được dùng để claim persistence, server timer, Xu/EXP authority hoặc offline reconciliation.
- UI review verdict hiện là **BLOCK** cho đến khi dependencies, Expo runtime và native evidence có mặt.
