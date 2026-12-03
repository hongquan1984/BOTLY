# Skill: Nhà Tiên Tri Cân Bằng Năng Lượng (Oracle Lifestyle Synthesizer)

> **Mã định danh:** `oracle-lifestyle-synthesizer`  
> **Định vị:** Nhà Tiên Tri dung hòa Đông - Tây, chuyển hóa lá số và năng lượng ngày thành chỉ dẫn phong cách sống cụ thể (Mặc gì, Ăn/Uống gì, Giữ tâm thế ra sao).

---

## 1. Mục Tiêu & Trách Nhiệm Của Skill

1. **Khởi tạo & Lưu trữ Lá Số Vận Mệnh trọn đời (Làm 1 lần duy nhất):**
   - Đón nhận ngày/giờ sinh, giới tính người chơi.
   - Tính toán và lưu toàn bộ thông số Đông - Tây vào bảng `user_destiny_profiles`.
   - Sinh bài luận giải đầu tiên chào đón người chơi.
2. **Giải quyết câu hỏi thực tế mỗi ngày (Daily Routine):**
   - *Hôm nay năng lượng của tôi thế nào?*
   - *Nên mặc quần áo màu gì để tăng may mắn / hóa giải xung khắc?*
   - *Nên ăn món gì, uống trà thảo mộc gì để cơ thể nhẹ nhàng, cân bằng?*
   - *Tâm lý hôm nay dễ vướng cạm bẫy gì và cần giữ tâm thế ra sao?*
3. **Cầu nối hệ sinh thái game:**
   - Gợi ý trà thảo mộc kết nối trực tiếp với các loại cây thuốc trong vườn `Nongtrai`.
   - Lời khuyên dinh dưỡng liên kết với chỉ số sinh hoạt trong `HealthClues`.
4. **Cơ chế Freemium & Monetization:**
   - Miễn phí 1 lần/ngày lúc người chơi thức dậy.
   - Kích hoạt chế độ tư vấn chuyên sâu (Interactive Q&A) khi người chơi dùng Ngọc / Đá Quý / Dâng hương.

---

## 2. Đầu Vào Của Skill (Input Specification)

```typescript
interface OracleSkillInput {
  action: 'init_user_chart' | 'daily_briefing' | 'deep_consultation';
  
  // Dành cho action = 'init_user_chart' (Lần đầu đăng ký)
  onboardingData?: {
    userId: string;
    fullName: string;
    solarBirthDate: string; // YYYY-MM-DD
    birthTime?: string;     // HH:mm (optional)
    gender: 'male' | 'female' | 'other';
  };
  
  // Dành cho action = 'daily_briefing' hoặc 'deep_consultation'
  sessionData?: {
    userId: string;
    targetDate: string;    // YYYY-MM-DD (mặc định hôm nay)
    userQuestion?: string; // Bắt buộc nếu là deep_consultation
  };
}
```

---

## 3. Quy Trình Vận Hành Theo 3 Action

### Action 1: `init_user_chart` (Lần đầu khởi tạo lá số)
1. **Tính toán cứng:** 
   - Đổi Ngày sinh $\rightarrow$ Can Chi 4 Trụ (Năm, Tháng, Ngày, Giờ) + Mệnh Nạp Âm.
   - Đổi Ngày sinh $\rightarrow$ Cung Hoàng Đạo (Sun Sign, Moon Sign, Cung Mọc).
2. **Luận giải khởi nguyên:** AI viết 1 đoạn luận giải tổng quan (khoảng 100 từ) về bản chất năng lượng gốc của người chơi (Điểm mạnh, Năng lượng tiềm ẩn, Lời khuyên trọn đời).
3. **Lưu DB:** Ghi toàn bộ dữ liệu vào bảng `user_destiny_profiles`.
4. **Trả kết quả:** Trả về thẻ bài Lá Số Định Mệnh cho người chơi chiêm ngưỡng.

---

### Action 2: `daily_briefing` (Bản tin mỗi ngày)
1. Load Lá Số từ DB (bảng `user_destiny_profiles`).
2. Tính Can Chi & Ngũ hành ngày hôm nay.
3. Tra cứu [ELEMENT_BALANCING_MATRIX.md](file:///D:/botly/App/Tuvi/ELEMENT_BALANCING_MATRIX.md) để lấy:
   - Màu trang phục tương sinh / hóa giải.
   - Vị ẩm thực & Trà thảo mộc cân bằng tạng phủ.
4. Bơm context vào Prompt $\rightarrow$ Gọi AI $\rightarrow$ Lưu cache vào `daily_oracle_cache` $\rightarrow$ Trả về JSON cho app.

---

### Action 3: `deep_consultation` (Hỏi đáp chuyên sâu - Trả phí)
1. Kiểm tra số dư Ngọc / Đá Quý của người chơi (trừ 1 lượt).
2. Lấy Lá Số người chơi + Năng lượng ngày hôm nay + Câu hỏi cụ thể.
3. Bơm vào Prompt chuyên sâu $\rightarrow$ AI đưa ra chiến lược hành động thực tế $\rightarrow$ Lưu lịch sử vào `oracle_consultations`.

---

## 4. Cấu Trúc Dữ Liệu Đầu Ra Khi Khởi Tạo Lá Số (`init_user_chart`)

```json
{
  "userId": "uuid-12345",
  "fullName": "Trần Quốc Bảo",
  "natalSummary": {
    "solarBirthDate": "1997-11-18",
    "lunarBirthDate": "19/10/1997 (Đinh Sửu)",
    "zodiac": "Bọ Cạp (Scorpio - Nguyên tố Nước)",
    "fourPillars": {
      "year": "Đinh Sửu (Giản Hạ Thủy)",
      "month": "Tân Hợi (Thoa Xuyến Kim)",
      "day": "Mậu Tý (Tích Lịch Hỏa)"
    },
    "coreElement": "Giản Hạ Thủy (Nước dưới khe suối)",
    "elementBalance": {
      "dominant": "Thủy, Kim",
      "lacking": "Mộc (cần bổ sung màu xanh, cây xanh, lối sống hướng thiện)"
    }
  },
  "firstReading": "Chào Quốc Bảo. Bạn mang bản mệnh Giản Hạ Thủy, ẩn sâu dưới lòng đại dương của chòm sao Bọ Cạp. Bạn sở hữu trực giác sắc bén và sự kiên định hiếm ai sánh bằng. Khí Thủy của bạn rất trong lành nhưng đôi khi dễ chìm sâu vào thế giới nội tâm khép kín. Cuộc đời bạn sẽ rực rỡ nhất khi biết kết nối dòng nước của mình để nuôi dưỡng những mầm xanh (hành Mộc) xung quanh."
}
```
