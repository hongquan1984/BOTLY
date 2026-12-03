# TSK-0011 · Sky Stories · Mapping hình mẫu và verdict sau rework

29/11/2026 · UI/UX & Design System. **PASS kích thước control trên fixture Web. REWORK độ khớp hình mẫu. BLOCK xác minh artwork, player thật và native.**

Đã xem trực tiếp tám ảnh Welcome/Library/Detail/Player ở 390×844 và 844×390, hai ảnh preview tích hợp sau chọn Sky Stories, cùng storyboard, atlas và pose Lumi riêng. Tính lại 76 bounds trong trace fixture, cạnh nhỏ nhất 44 CSS px, không giao vùng chạm và không tràn ngang. Đã kiểm SHA-256 của Expo export trên đĩa, khớp bản QA: 9317947F5BDE78B57A43C8687EEF74F8EABD00A42D2C8F87CA64DA4CD463527A. Fixture render component riêng và thay renderer video. Preview tích hợp vào được chooser nhưng ảnh sau tap hiện lỗi tải ở phiên sạch. Checkpoint Owner Demo trước đó ghi local authenticated flow tới playback admission với media placeholder. [Trace fixture](../GameStudio/reports/TSK-0011-visual/rework/result.json) · [QA và build](../GameStudio/reports/TSK-0011-visual/rework/README.md) · [Preview portrait](../GameStudio/reports/TSK-0011-visual/rework/live/390x844-after-chooser.png) · [Preview landscape](../GameStudio/reports/TSK-0011-visual/rework/live/844x390-after-chooser.png) · [Checkpoint](MOBILE_FRONTEND_CHECKPOINT.md).

## Checklist đối chiếu hình mẫu

Số đo trong bảng là mục tiêu triển khai kế tiếp, tính từ mép vùng an toàn. Dùng CSS px trên Web và đơn vị layout native. Dung sai ±2 cho kích thước bố cục, riêng 44×44 là ngưỡng tối thiểu. Cho nội dung tăng chiều cao khi phóng chữ. Storyboard quyết định hierarchy và art direction, với nội dung truyện lấy theo bản xuất bản.

| Mục | Hình mẫu và điều kiện đạt | Quan sát sau rework |
| --- | --- | --- |
| F01 · Header ornate | Plaque navy chạy hết khung, gờ vàng, lá ở hai góc, điểm sao hai bên tên; dùng artwork ornaments đã duyệt. Back chevron trái, title serif ở tâm hình học ±2, Close icon trong panel Welcome hoặc ở header theo ngữ cảnh. Header 56–62, icon 20–24 trong hit 44×44, hai slot biên đối xứng. | Cả hai ảnh dùng viền dưới thẳng, thiếu góc lá, sao và chevron. Header serif và palette đã lên. Portrait trace cho thấy Back rộng 83,22 và Close 63,50, tạo khoảng lệch tâm slot tiêu đề khoảng 10 px trong bố cục hiện tại. [Portrait](../GameStudio/reports/TSK-0011-visual/rework/390x844-welcome.png) |
| F02 · Welcome full-bleed | Cảnh mưa, nhà kính và đảo mây phủ khung từ ngay dưới header tới đáy, dùng crop có điểm neo. Ở portrait Lumi rộng 144–168, chồng mép trên panel tối đa 24 và tránh vùng chữ/nút. Panel giấy 358 trước inset, padding 20, lời chào serif, copy tách dòng và CTA navy/gold cao ≥48. Landscape 45/55 cho vùng nhân vật và panel, CTA vẫn chạm được. | Nền navy phẳng ở hai hướng, sprite Lumi repo nằm trọn trong panel, thiếu cảnh và vai trò nối nhân vật với mép panel. Panel kem và CTA đúng hướng màu. CTA fixture cao 44, thiếu 4 px so với CTA chính 48. [Portrait](../GameStudio/reports/TSK-0011-visual/rework/390x844-welcome.png) · [Landscape](../GameStudio/reports/TSK-0011-visual/rework/844x390-welcome.png) |
| F03 · Thư viện và card | Hero Maren đọc sách, sát mép khung dưới header ở portrait; phần bên dưới là nền giấy, heading và lời dẫn trước danh sách. Card cream viền gold, cover bên trái 112×84 (4:3), chữ và số chương bản địa hóa bên phải, chevron 20–24. Mỗi card min 104, padding 8, gap 12; CTA Nghe tiếp riêng nếu có dữ liệu. Landscape hero khoảng 40%, danh sách bên phải. | Không thấy hero Maren hay lời dẫn. Portrait dùng slot bìa navy trống gần toàn bề rộng card và nút Mở truyện riêng. Landscape đã đặt bìa bên trái nhưng vẫn là slot trống rộng. Kiểm lại với ít nhất ba bìa QA đã duyệt và tên dài. [Portrait](../GameStudio/reports/TSK-0011-visual/rework/390x844-library.png) · [Landscape](../GameStudio/reports/TSK-0011-visual/rework/844x390-library.png) |
| F04 · Detail và chapter rows | Panel giấy nối liền bên dưới poster 16:9, title/người kể theo hierarchy mẫu và CTA navy-gold dạng capsule. Row cream viền vàng min 56, padding ngang 12, cách nhau 8. Row hiện tại dùng tint tím + nhãn/tiến độ 4–6; chương hoàn thành có dấu check xanh và tên trạng thái; Play/Pause nằm cuối hàng trong hit 44. Giữ cột chapter riêng ở landscape. | Poster slot đúng hình học, landscape đã chia hai cột. Nền detail/rows vẫn navy, chương là nút văn bản rộng và vạch phân cách. Row chọn vàng phẳng, thiếu khung cream/tím và icon trạng thái theo mẫu. Ảnh fixture chưa chứng minh trạng thái completed. [Portrait](../GameStudio/reports/TSK-0011-visual/rework/390x844-detail.png) · [Landscape](../GameStudio/reports/TSK-0011-visual/rework/844x390-detail.png) |
| F05 · Player, icon và CTA | Poster 16:9, nút Play tròn giữa poster khi chờ; overlay đáy có Play/Pause, elapsed, seek, duration, fullscreen. Icon 20–24, nút Play giữa ≥48×48, mỗi control và trục hit seek ≥44. Dùng scrim cho caption/controls, chừa khoảng 8; Next xuất hiện theo product flow. CTA chính capsule navy có viền gold và leaf caps, ≥48, nhấn và focus nhìn thấy được. | Ảnh paused fixture là slot navy trống và nút chữ Phát/Tiếp tục bên dưới. Chưa có bằng chứng overlay video thật, timing, seek, fullscreen hoặc icon playback hoạt động. Ảnh lỗi/Retry xác minh được nhánh lỗi fixture. [Portrait](../GameStudio/reports/TSK-0011-visual/rework/390x844-player.png) · [Landscape](../GameStudio/reports/TSK-0011-visual/rework/844x390-player.png) · [Lỗi player](../GameStudio/reports/TSK-0011-visual/rework/390x844-player-error.png) |

## Asset bắt buộc để nghiệm thu fidelity

| Slot UI | Asset phải hiện trong candidate | Bàn giao và fallback |
| --- | --- | --- |
| Header và CTA | Plaque navy/gold và ornament lá/sao theo mẫu. CTA dùng capsule navy/gold từ atlas, tách mép để co giãn. | Atlas ngoài repo theo đặc tả. Cần import bản duyệt có alpha sạch. Atlas không có riêng plaque header ba màn hoặc cụm sao đúng mẫu, cần bản tách lớp hoặc ornament tương đương được Product duyệt. |
| Welcome | Cảnh mưa/nhà kính/đảo mây độc lập, Lumi alpha riêng, khung giấy/góc vàng. | Dùng pose Lumi riêng nếu Product duyệt. Pose đèn ở storyboard và sprite fox trong fixture là hai phương án khác. Shape panel uốn của storyboard cần khung riêng hoặc cách tách góc được duyệt. |
| Library | Hero Maren độc lập, bìa do catalog cung cấp; frame cream/gold cho card. | Hero/bìa cần file được duyệt với tiêu điểm crop. Default cover 4:3 khi thiếu ảnh; lưu ảnh thật và ảnh fallback riêng. |
| Detail/player | Poster từ chapter/story, default poster 16:9, viền gold, chapter cream và active tint; icon Back/X/Play/Pause/check/fullscreen/chevron từ atlas đã duyệt hoặc bộ icon được duyệt cùng phong cách. | Art, icon glyph và frame dùng làm lớp hình ảnh. Hit targets, text, slider/toggle, thời lượng và tiến độ là control/state. Next playback có tên bản địa hóa riêng, tránh lẫn với chevron đi vào thẻ. |
 
Ba file ngoài repo gồm storyboard, atlas và Lumi pose riêng. Không dùng nguyên ảnh ghép ba màn làm background/controls. Background nhà kính và Maren cần xuất file độc lập để crop khi xoay. Cần ghi asset source/approval, crop và hình mặc định trong manifest ảnh nghiệm thu. [Inventory và định danh attachment](../GameStudio/docs/SKYSTORY_VISUAL_INTERACTION_SPEC.md#hình-mẫu-file-hiện-có-và-phụ-thuộc).

## Mapping token để Frontend áp dụng

| Vai trò | Giá trị |
| --- | --- |
| Nền và chữ | shell #0B142B, header/CTA #111C3A, paper #FFF0D2, paper ink #2E1B31, gold #E2B96F, highlight #F5DB96. Các màu cơ sở đã có trong rework. |
| Chapter | idle dùng paper/ink, active đề xuất fill #EAD6F5 và stroke #9F61CB, progress #7938AA, completed check nền #387A28 và glyph cream. Xác minh tương phản trên ảnh render. |
| Hình học | content inset 16, gap 8/12/16/24, paper panel radius 20, card/row radius 12, poster radius 12, cover radius 8. CTA pill radius nửa chiều cao. |
| Chữ và trạng thái | Spectral Bold 26/32 cho title, 18/24 cho title card, Be Vietnam Pro 16/24 body, 13/18 metadata. Hit 44, CTA chính 48, focus 2. Chữ thường ≥4,5:1 và ranh giới control ≥3:1. |

Mapping ghi tại SkyStory để Mobile Frontend áp vào rework tiếp theo. Lượt review này chỉ cập nhật tài liệu, giữ nguồn chạy và logic API thuộc lane triển khai.

## Gate chụp lại

- Mỗi viewport 390×844 và 844×390, chụp Welcome, library có nhiều card, detail có ít nhất ba trạng thái chương, player trước Play và đang phát với controls/caption, cùng lỗi ảnh/video. Lặp VI/EN với cùng candidate. Kiểm chữ 200%, focus và safe area native ở thiết bị mục tiêu.
- Thu lại bounds cho Back, Close, CTA, chapter action, seek, Next, Fullscreen. Kiểm clip Play/Pause/seek/Back và xoay khi đang phát. Fixture video thay thế chỉ dùng cho kiểm layout; bằng chứng player tích hợp cần media thực được duyệt.
- Lưu ảnh, số đo và manifest dưới GameStudio/reports/SKYSTORY/evidence/<build-id>/<platform>/<locale>/<width>x<height>/. Manifest ghi hash build, nguồn asset, loại môi trường, viewport/DPR và state. [Checklist interaction và naming](../GameStudio/reports/TSK-0011-2026-11-29-ui-ux-visual-audit.md).

**Bàn giao Control Tower / Mobile Frontend** Rework header, Welcome, Maren/card và chapter rows theo F01–F04. Media/Content xác nhận asset được duyệt. Visual QA cần candidate mới có artwork để chốt fidelity, và cần player thật để chốt F05.
