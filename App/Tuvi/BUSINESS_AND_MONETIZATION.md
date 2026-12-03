# Cơ Chế Vận Hành & Mô Hình Kinh Doanh (Monetization & Engagement)

Tài liệu thiết kế mô hình Freemium cho tính năng "Nhà Tiên Tri": Cân bằng giữa việc giữ chân người dùng mỗi ngày (Retention) và tạo động lực nạp tiền (Monetization).

---

## 1. Vòng Lặp Giữ Chân Người Dùng (Daily Retention Loop)

### 1.1. Miễn phí 1 lần mỗi ngày (The Daily Ritual)
- **Cơ chế:** Mỗi ngày (reset lúc 00:00 hoặc 06:00 sáng theo giờ người chơi), người chơi được nhận **1 Bản Tin Tiên Tri Miễn Phí** (Daily Fortune & Energy).
- **Trải nghiệm:**
  - Nhận Push Notification lúc 07:00 sáng: *"✨ Nhà Tiên Tri đã mở cửa. Xem năng lượng và màu sắc may mắn của bạn hôm nay!"*
  - Người chơi vào tab, chạm nhẹ để "Giải phóng năng lượng ngày mới".
  - Hiệu ứng mở thẻ/lật sách huyền bí xuất hiện: Hiển thị màu sắc may mắn, chỉ số năng lượng, và lời khuyên ngày.
- **Giá trị mang lại:** Tạo thành một thói quen (habit) mỗi sáng giống như uống cà phê, giúp người chơi mở app đều đặn mà không tốn chi phí.

---

## 2. Các Điểm Chạm Kiếm Tiền (Monetization Touchpoints)

Khi người dùng đã hình thành niềm tin và sự tò mò với Nhà Tiên Tri, họ sẽ phát sinh các nhu cầu sâu hơn. Đây là lúc mở ra các cổng nạp tiền/trừ tài nguyên trong game.

### 2.1. Hỏi Đáp Trực Tiếp Với Nhà Tiên Tri (Deep Consultation)
- **Vấn đề:** Bản tin hàng ngày chỉ nói về năng lượng tổng quan. Người dùng có vấn đề thực tế: *"Em sắp thi cử", "Em đang cãi nhau với người yêu", "Tháng này có nên nhảy việc không?"*.
- **Cách thu phí:**
  - Tặng miễn phí 1-2 câu hỏi đầu tiên khi tạo hồ sơ để "dùng thử" (Free Trial).
  - Sau đó: Mỗi lần đặt câu hỏi tốn **X Đá Quý / Ngọc / Xu** (hoặc 1 Lượt Tiên Tri mua bằng tiền thật).
  - Gói bán: Ví dụ gói *"3 Câu hỏi Tiên Tri"*, gói *"Tư vấn Vận Khí Tuần"*.

### 2.2. Ghép Đôi Vận Mệnh (Synastry / Compatibility)
- **Tính năng:** Nhập ngày giờ sinh của Người Ấy / Đối tác / Bạn bè để xem độ tương thích:
  - Tương hợp Cung Hoàng Đạo (Zodiac Match).
  - Tương sinh/tương khắc Ngũ Hành & Can Chi (Đông Phương).
  - Gợi ý cách giao tiếp và hòa hợp với người đó.
- **Cách thu phí:** Thu phí theo từng lượt ghép đôi hoặc bán gói mở khóa vĩnh viễn tính năng so sánh độ hợp.

### 2.3. Báo Cáo Chuyên Sâu Tháng / Năm (Deep Natal Report)
- Báo cáo luận giải chi tiết lá số: Bản đồ sao toàn diện + Bát tự chuyên sâu (PDF hoặc giao diện sách lật cao cấp).
- Báo cáo vận hạn năm mới (Ví dụ: Vận trình 2027 cho tuổi Giáp Tuất).

---

## 3. Kiến Trúc Kinh Tế Trong Game (In-Game Economy Integration)

Nếu tích hợp vào hệ thống RPG/Nông trại hiện tại của game:
- Người chơi có thể dùng tài nguyên cày cuốc (như Thảo Dược quý, Nông sản chất lượng cao, hoặc Tiền vàng trong game) để đổi lấy **"Hương Trầm / Nến Thần"** dâng lên Nhà Tiên Tri.
- Khi dâng nến, Nhà Tiên Tri sẽ ban lời khuyên hoặc bùa may mắn tăng 5-10% tốc độ thu hoạch cây trồng/farm đồ trong ngày.
- Người không muốn cày cuốc có thể nạp tiền mua trực tiếp Đá Quý để hỏi Nhà Tiên Tri ngay lập tức.
