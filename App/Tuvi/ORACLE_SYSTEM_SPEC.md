# Nguyên Lý Tính Toán, Cốt Truyện & Kiến Trúc Hệ Thống Thiên Cơ Các

Tài liệu chi tiết về Cốt truyện (Lore), Lời dẫn nhập môn của Bạch Hạc Tiên Sinh, quy trình Khởi tạo & Lưu trữ Lá Số Vận Mệnh trọn đời, kèm luồng tính toán hàng ngày và thiết kế Database (PostgreSQL / Supabase).

---

## 1. Cốt Truyện & Lời Dẫn Khởi Đầu (Lore & Introduction Narrative)

### 1.1. Bối cảnh Thiên Cơ Các & Bạch Hạc Tiên Sinh:
- **Thiên Cơ Các (The Celestial Pavilion):** Điện thờ ngắm sao cổ kính ngự trên đỉnh núi cao quanh năm mây mù bao phủ, nơi giao thoa giữa các chòm sao thiên văn và dòng chảy 5 nguyên tố ngũ hành của đất trời.
- **Bạch Hạc Tiên Sinh (Master White Crane):** Bậc hiền giả tiên phong đạo cốt, ẩn cư nơi đây hàng trăm năm, thấu suốt dịch lý càn khôn nhưng chưa từng bước chân xuống núi, không màng danh lợi trần thế.
- **Cơ duyên thiên định:** Nay thấy tinh tú lay chuyển, người chơi lặn lội đến đây được xem là kỳ duyên ngàn năm có một. Tiên sinh mới phá lệ khai mở Tinh Bàn để định vị tinh tú và hướng dẫn lối sống cân bằng cho lữ khách.

### 1.2. Lời Dẫn Thoại Mở Màn Chính Thức (In-Game Dialogue):
> *"Lão phu ẩn cư nơi đỉnh **Thiên Cơ Các** này đã trăm năm, chưa từng bước chân xuống núi, bụi trần thế sự chẳng màng. Nay thấy tinh tú lay chuyển, gặp được ngươi lặn lội đến đây... âu cũng là kỳ duyên ngàn năm có một.*  
>  
> *Hãy khắc ghi thời khắc ngươi giáng thế vào Tinh Bàn. Lão phu sẽ khai mở huyền cơ bản mệnh, chỉ dẫn ngươi cách đón cát tị hung, y phục cát tường và dưỡng sinh mỗi ngày..."*

---

## 2. Vòng Đời Dữ Liệu Người Chơi (Lifecycle)

```
[BƯỚC 1: ONBOARDING - CHỈ LÀM 1 LẦN DUY NHẤT]
Người chơi bước vào Thiên Cơ Các. Bạch Hạc Tiên Sinh mở lời dẫn ngàn năm ẩn cư.
Người chơi điền: Họ tên, Ngày/Tháng/Năm sinh, Giờ sinh (tùy chọn), Giới tính.
                      │
                      ▼
[BƯỚC 2: TÍNH TOÁN & LƯU LÁ SỐ VĨNH VIỄN]
- Code Engine tính toàn bộ thông số:
  * Cung Hoàng Đạo (Zodiac) & Cung Mọc/Mặt Trăng (nếu có giờ sinh)
  * Can Chi 4 Trụ (Năm, Tháng, Ngày, Giờ)
  * Ngũ Hành Bản Mệnh (Nạp Âm 60 Hoa Giáp) & Đếm Ngũ Hành Khuyết/Thừa
- Lưu trọn bộ vào bảng `user_destiny_profiles`.
                      │
                      ▼
[BƯỚC 3: MỖI NGÀY MỞ APP (DAILY BRIEFING)]
- App tự động load Lá Số đã lưu từ DB (không hỏi lại).
- So sánh Lá Số vs. Ngũ Hành ngày hôm nay theo ELEMENT_BALANCING_MATRIX.
- AI xuất bản tin súc tích: Mặc gì, Ăn/Uống gì (chuẩn toàn cầu), Giờ tốt/lưu ý, Việc nên/tránh.
- Lưu cache ngày vào `daily_oracle_cache`.
                      │
                      ▼
[BƯỚC 4: HỎI ĐÁP CHUYÊN SÂU (DEEP CONSULTATION - TRẢ PHÍ)]
- Người chơi đặt câu hỏi cụ thể (tiêu tốn 1 Tiên Ngọc 💎).
- Bạch Hạc Tiên Sinh dùng Lá Số Trọn Đời + Năng lượng ngày để đưa ra chiến lược hành động.
```

---

## 3. Thiết Kế Cơ Sở Dữ Liệu Chi Tiết (PostgreSQL / Supabase Schema)

### 3.1. Bảng Hồ Sơ & Lá Số Trọn Đời: `user_destiny_profiles`
```sql
create table if not exists user_destiny_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  solar_birth_date date not null,
  birth_time time,                    -- null nếu người chơi không nhớ giờ sinh
  gender text check (gender in ('male', 'female', 'other')),
  is_lunar boolean default false,
  
  -- Thông số Tây Phương (Horoscope)
  zodiac_sign text not null,          -- e.g. 'Xử Nữ (Virgo)'
  zodiac_element text not null,       -- 'Đất (Earth)', 'Nước', 'Lửa', 'Khí'
  moon_sign text,
  ascendant_sign text,
  
  -- Thông số Đông Phương (Bát Tự)
  lunar_birth_date text not null,     -- e.g. '15/08/1995'
  can_chi_year text not null,         -- e.g. 'Ất Hợi'
  can_chi_month text not null,        -- e.g. 'Giáp Thân'
  can_chi_day text not null,          -- e.g. 'Bính Dần'
  can_chi_hour text,                  -- e.g. 'Mậu Tý'
  element text not null,              -- 'Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'
  element_detail text not null,       -- e.g. 'Sơn Đầu Hỏa', 'Thành Đầu Thổ'
  
  -- Cân bằng năng lượng gốc
  favorable_element text[],           -- Ngũ hành cần bổ sung
  unfavorable_element text[],         -- Ngũ hành dư thừa
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### 3.2. Bảng Lưu Trữ Cache Hàng Ngày: `daily_oracle_cache`
```sql
create table if not exists daily_oracle_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  target_date date not null,
  
  vitality_score int not null check (vitality_score between 0 and 100),
  theme_title text not null,          -- e.g. 'Hỏa sinh Thổ (Đại Cát)'
  element_relation text not null,
  
  -- Lối sống toàn cầu
  primary_color text not null,        -- Màu trang phục may mắn
  avoid_color text not null,          -- Màu nên hạn chế
  nutrition_nature text not null,     -- 'Cooling' / 'Warming' / 'Neutral'
  universal_dishes text[] not null,   -- ['Salad dưa chuột', 'Táo', 'Nước chanh']
  favorable_hours text not null,      -- '07h - 09h'
  caution_hours text not null,        -- '11h - 13h'
  
  should_do text not null,
  should_avoid text not null,
  cosmic_quote text not null,
  
  created_at timestamptz default now(),
  unique(user_id, target_date)
);
```
