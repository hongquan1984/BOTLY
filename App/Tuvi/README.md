# Hệ Thống "Nhà Tiên Tri" (The Oracle System)

Tài liệu thiết kế kiến trúc, nguyên lý kết hợp Đông - Tây, ma trận cân bằng ngũ hành, thiết kế Prompt thông minh cho AI và mô hình kinh doanh (Monetization) cho tính năng Chiêm Tinh / Tử Vi / Bát Tự & Lối Sống Cân Bằng.

---

## 1. Mục lục tài liệu trong thư mục này

1. [ORACLE_SKILL.md](file:///D:/botly/App/Tuvi/ORACLE_SKILL.md) - **Đặc tả Skill Nhà Tiên Tri** (`oracle-lifestyle-synthesizer`): Pipeline xử lý 4 bước, Input/Output Schema JSON cho Frontend.
2. [ELEMENT_BALANCING_MATRIX.md](file:///D:/botly/App/Tuvi/ELEMENT_BALANCING_MATRIX.md) - **Ma Trận Cân Bằng Ngũ Hành & Lối Sống**: 25 cặp tương tác Ngũ Hành, quy chuẩn chi tiết về Màu sắc trang phục, Ẩm thực ngũ vị, Trà thảo dược và Quản trị tinh thần.
3. [ORACLE_SYSTEM_SPEC.md](file:///D:/botly/App/Tuvi/ORACLE_SYSTEM_SPEC.md) - **Nguyên lý kiến trúc & Database**: Mô hình 3 lớp (Deterministic Engine -> Rules Engine -> AI Synthesizer) & Schema PostgreSQL/Supabase.
4. [PROMPT_TEMPLATES.md](file:///D:/botly/App/Tuvi/PROMPT_TEMPLATES.md) - **Bộ Master Prompt AI**: Kỹ thuật chống nói chung chung (Anti-Generic), Prompt Daily Briefing và Prompt Deep Consultation.
5. [BUSINESS_AND_MONETIZATION.md](file:///D:/botly/App/Tuvi/BUSINESS_AND_MONETIZATION.md) - **Mô hình kinh tế & Giữ chân**: 1 lần Daily Free lúc thức dậy (Retention loop) và thu phí bằng Ngọc / Đá quý khi hỏi sâu.

---

## 2. Triết lý thiết kế cốt lõi

1. **Không mê tín dị đoan - Định vị là "Daily Energy, Self-Care & Lifestyle"**:
   - Không đưa ra các phán đoán tiêu cực, gây hoang mang, sợ hãi (tai họa, chia tay, tang tóc, phá sản).
   - Đưa ra lời khuyên tâm lý tích cực, cân bằng năng lượng, quản trị cảm xúc và gợi ý phong cách sống thực tiễn: **Mặc gì - Ăn/Uống gì - Giữ tâm thế ra sao**.

2. **Dữ liệu cứng (Deterministic) trước, AI (Generative) sau**:
   - AI không tự "bịa" ra ngày hôm nay là ngày gì.
   - Hệ thống code chuyển đổi ngày giờ sinh -> Can Chi, Ngũ Hành, Chòm sao, Tương quan ngày hôm nay.
   - AI chỉ nhận các thông số đã tính toán chính xác và đóng vai trò **Nhà Phân Tích Thông Tuệ** diễn giải thành lời khuyên mượt mà.

3. **Gộp 1 đầu vào, phân công vai trò rõ ràng**:
   - Người dùng nhập 1 lần: Tên, Ngày Tháng Năm, Giờ sinh, Giới tính.
   - Bát Tự lo **Năng lượng vật chất** (Màu sắc may mắn, Giờ hoàng đạo, Hành khắc/hợp).
   - Chiêm Tinh lo **Cảm xúc & Tâm lý** (Sun/Moon sign, Vibe hôm nay, Giao tiếp).
   - Dưỡng sinh/Thảo mộc kết nối trực tiếp vào hệ thống **Nongtrai & HealthClues**.
