# Bản Thiết Kế Đặc Tả: Lumi Daily Check-in Chat & Player Knowledge Memory

**Mã Quyết Định Sản Phẩm:** `DEC-LUMI-MEMORY-001`  
**Tài liệu:** Đặc tả hành vi sản phẩm, tiêu chí chấp nhận (Acceptance Criteria), ranh giới an toàn & kiến trúc bộ nhớ Lumi  
**Chủ sở hữu thiết kế:** Product & Game Design (`@product-game-design`)  
**Kỹ năng áp dụng:** `acceptance-design`  
**Người đánh giá kỹ thuật tiếp theo:** Tech Lead (`@tech-lead`)  
**Ngày ban hành:** 26/11/2026  

---

## 1. Mục Tiêu & Ranh Giới Sản Phẩm (Goals & Product Boundaries)

### 1.1. Bối cảnh & Vấn đề
Hiện tại, linh thú Lumi trong `healthclues-mobile` chỉ phát các câu thoại ngẫu nhiên theo khung giờ hoặc mở modal hỗ trợ chung. Trải nghiệm còn mang tính một chiều, thiếu tính đồng hành và chưa ghi nhớ được các tín hiệu sức khỏe hàng ngày của người chơi. Người chơi muốn một người bạn đồng hành thấu hiểu: hỏi thăm đúng lúc, nhớ các thói quen/vấn đề sức khỏe, và đưa ra gợi ý chăm sóc vi mô (micro-nudges) thiết thực.

### 1.2. Mục tiêu cốt lõi (Core Goals)
1. **Check-in tự nhiên & không làm phiền**: Lumi chủ động hỏi thăm với nhịp độ tinh tế (tối đa 2 lần/ngày, cách nhau ≥ 4h, có thể bỏ qua).
2. **Điền tên thân mật 1 lần duy nhất**: Thu thập tên gọi thân mật (`display_name` / `nickname`) của người chơi lần đầu tiên, Lumi gọi tên trong câu hỏi để tăng tính gắn kết; người chơi có thể đổi tên bất cứ lúc nào trong Tab Cá Nhân (`Profile`).
3. **Luồng 2 trạng thái tách bạch**: Bước 1 chỉ hỏi thăm và lắng nghe (chưa hiển thị gợi ý); Bước 2 phản hồi, đưa ra card gợi ý hôm nay và nút vào chơi tiếp.
4. **Nhập liệu linh hoạt (Hybrid Input)**: Người chơi có thể chạm nhanh các nút trả lời (Quick Chips) hoặc gõ 1 dòng ngắn tự do (Free Text).
5. **Bộ nhớ tri thức 4 ngăn (Player Knowledge Store)**: Phân tách rõ ràng giữa an toàn nền tảng, bệnh lý mãn tính, thói quen lối sống và các triệu chứng nhất thời (có cơ chế tự hết hạn sau 48–72h).
6. **Hành động hóa gợi ý (Actionable Nudge)**: Từ câu trả lời của người chơi, Lumi phản hồi ngắn gọn và đề xuất nút `[+ Thêm vào Hành Trình]` để người chơi đưa ngay thói quen tốt vào kế hoạch rèn luyện.
7. **Đồng nhất hình tượng nhân vật Lumi**: Tái sử dụng chính xác asset/sprite linh thú Lumi có sẵn trong `healthclues-mobile` (`PermanentMascotHelper.tsx` / `assets/game/characters/healthclues-sprout-rabbit-*.png`), không tạo nhân vật mới.
8. **An toàn y tế & Quyền riêng tư tuyệt đối**: Chặn cứng các gợi ý vi phạm dị ứng/bệnh lý nền; hỗ trợ reset trí nhớ 1 chạm và xóa sạch dữ liệu theo chuẩn GDPR/quy trình xóa tài khoản.

### 1.3. Ngoài phạm vi V1 (Non-Goals / Out-of-Scope)
- **KHÔNG chẩn đoán bệnh tật hoặc kê đơn thuốc**: Lumi là trợ lý lối sống & sức khỏe phòng ngừa (preventive wellness companion), không thay thế bác sĩ hay dịch vụ cấp cứu.
- **KHÔNG xây dựng giao diện chỉnh sửa JSON/Fact phức tạp**: V1 không làm màn hình cho phép người chơi xem/sửa từng key-value trong database. Người chơi chỉ có quyền kiểm soát: xem tóm tắt Lumi hiểu gì về mình + 1 nút "Xóa trí nhớ Lumi" (Reset Memory).
- **KHÔNG spam Push Notification OS**: Chỉ hiển thị check-in khi người chơi mở ứng dụng (in-app presence).
- **KHÔNG hỗ trợ Voice Call / Streaming Audio**: Toàn bộ tương tác check-in diễn ra qua chat bubble và mini modal dạng text/chip.

---

## 2. Nhịp Độ & Trải Nghiệm Tương Tác (Check-in Cadence & UX)

### 2.1. Quy tắc kích hoạt (Trigger Cadence)
- **Tần suất tối đa**: 2 lần / ngày.
  - *Ca Sáng (Morning Cadence)*: Khung giờ 06:00 – 11:59 (Ví dụ: hỏi về giấc ngủ, mức năng lượng thức dậy, kế hoạch uống nước).
  - *Ca Chiều/Tối (Evening Cadence)*: Khung giờ 17:00 – 22:00 (Ví dụ: hỏi về mức độ mỏi mệt, bữa tối, đau nhức cơ khớp, thư giãn).
- **Khoảng cách tối thiểu giữa 2 lần check-in thành công**: `min_interval_hours = 4.0`. Nếu người chơi đã hoàn thành check-in sáng lúc 10:30, ca chiều chỉ có thể kích hoạt sau 14:30.
- **Nút "Để sau" (Dismissal / Snooze)**:
  - Khi khung chat check-in hiện lên, luôn có nút `Để sau` (`Later`) hoặc dấu `×`.
  - Bấm "Để sau" không bị tính là đã hoàn thành check-in, Lumi tạm ẩn và sẽ không hỏi lại trong vòng ít nhất 2 giờ tiếp theo.

### 2.2. Điền tên thân mật 1 lần duy nhất (Nickname Onboarding & Profile Edit)
- **Hỏi tên thân mật 1 lần duy nhất**:
  - Khi người chơi mở game lần đầu (nếu `display_name` hoặc `nickname` trong DB đang null/rỗng), Lumi sẽ hiển thị màn hình nhỏ chào đón và hỏi tên thân mật của người chơi **trước khi vào câu hỏi sức khỏe đầu tiên**.
  - Quy tắc: Độ dài từ 1 – 30 ký tự, tự động cắt khoảng trắng thừa, sanitize loại bỏ ký tự điều khiển hoặc thẻ HTML.
  - Sau khi lưu, Lumi sẽ ghi nhớ tên này vào hồ sơ (`healthclues_profiles.display_name`) và xưng hô thân mật trong toàn bộ các câu chào: *"Chào [Tên]! Đêm qua bạn ngủ thế nào?"*.
  - **Tuyệt đối không hỏi lại**: Khi đã có tên, các lần check-in hàng ngày sau đó sẽ đi thẳng vào câu hỏi sức khỏe, không bao giờ hỏi lại tên.
- **Cho phép sửa lại tên trong Tab Cá Nhân (`Profile`)**:
  - Trong màn hình Cá Nhân (`app/(game)/profile.tsx`), bổ sung ô xem và chỉnh sửa `Tên thân mật` (kèm nút Lưu). Người chơi có thể đổi tên bất cứ lúc nào mà không làm gián đoạn luồng check-in.

### 2.3. Luồng 2 Trạng Thái Tách Bạch trong Modal Lumi Đồng Hành
Modal Lumi Đồng Hành được chia thành 2 trạng thái màn hình kế tiếp nhau rõ rệt, không hiển thị dồn nén:

```mermaid
stateDiagram-v2
    [*] --> STATE_QUESTION_INPUT : Mở Modal Check-in
    
    state STATE_QUESTION_INPUT {
        [*] --> HienThiCauHoi
        HienThiCauHoi : • Lumi Hero Sprite (mood 'talk')
        HienThiCauHoi : • Câu hỏi chào gọi tên thân mật
        HienThiCauHoi : • Quick Chips (2–4 lựa chọn)
        HienThiCauHoi : • Ô nhập text 1 dòng (max 140 ký tự)
        HienThiCauHoi : • Nút 'Để sau' (snooze 2h)
        HienThiCauHoi : • Nút phụ 'Bật hướng dẫn từng bước'
        HienThiCauHoi : ⚠️ Chưa hiển thị Card 'Lumi gợi ý hôm nay'
    }

    STATE_QUESTION_INPUT --> [*] : Chạm 'Để sau' hoặc nút đóng ×
    STATE_QUESTION_INPUT --> STATE_FEEDBACK_NUDGE : Chọn Chip hoặc Gõ Text + [Gửi]

    state STATE_FEEDBACK_NUDGE {
        [*] --> HienThiGoiY
        HienThiGoiY : • Ẩn form nhập liệu & Quick Chips
        HienThiGoiY : • Lumi Hero Sprite (mood 'laugh' / 'wave')
        HienThiGoiY : • Lời phản hồi ấm áp của Lumi (1-2 câu)
        HienThiGoiY : • Card '✨ Lumi gợi ý hôm nay'
        HienThiGoiY : • Nút '[+ Thêm vào Hành Trình]' (nếu có thói quen mới)
        HienThiGoiY : • Nút chính: 'Xong, vào chơi tiếp'
    }

    STATE_FEEDBACK_NUDGE --> [*] : Chạm 'Xong, vào chơi tiếp'
```

#### Chi tiết Bước 1: Trạng thái Hỏi (`STATE_QUESTION_INPUT`)
```text
+-------------------------------------------------------+
|  [×]                                                  |
|                   [ 🐰 LUMI HERO ]                    |
|                                                       |
|  ✨ "Chào Minh! Đêm qua bạn ngủ thế nào?"             |
|                                                       |
|  [ Ngủ rất ngon 😴 ]      [ Hơi chập chờn 🥱 ]        |
|  [ Đau khớp ngón chân ⚡ ]  [ Bị thức giấc nửa đêm 🌙 ] |
|                                                       |
|  [ Nhập cảm giác hôm nay... (tối đa 140 ký tự) ] [Gửi]|
|                                                       |
|  [ Để sau ]                                           |
|  ───────────────────────────────────────────────────  |
|  ℹ️ [ Bật hướng dẫn từng bước ]                       |
+-------------------------------------------------------+
```
- **Lưu ý thị giác quan trọng**: Ở Bước 1, card "Lumi gợi ý hôm nay" **HOÀN TOÀN KHÔNG XUẤT HIỆN** để người chơi tập trung suy nghĩ và phản hồi cảm nhận cơ thể một cách chân thực nhất.

#### Chi tiết Bước 2: Trạng thái Phản Hồi & Gợi Ý (`STATE_FEEDBACK_NUDGE`)
Xuất hiện ngay sau khi người chơi bấm [Gửi] hoặc chọn Quick Chip:
```text
+-------------------------------------------------------+
|  [×]                                                  |
|                 [ 🐰 LUMI VUI VẺ ✨ ]                  |
|                                                       |
|  "Cảm ơn Minh đã chia sẻ! Ngón chân đau sau chầu bia  |
|  là dấu hiệu acid uric đang tích tụ đấy."             |
|                                                       |
|  ┌─────────────────────────────────────────────────┐  |
|  │ ✨ LUMI GỢI Ý HÔM NAY                           │  |
|  │ 💧 Uống 2.5L nước ấm chia đều trong ngày        │  |
|  │ Giúp hòa tan và hỗ trợ đào thải acid uric.      │  |
|  │                                                 │  |
|  │ [+ Thêm vào Hành Trình]                         │  |
|  └─────────────────────────────────────────────────┘  |
|                                                       |
|  [  Xong, vào chơi tiếp 🚀  ]                         |
+-------------------------------------------------------+
```
- Form nhập liệu, ô text, các quick chips và nút "Để sau" biến mất hoàn toàn.
- Nút bấm chính nổi bật: **"Xong, vào chơi tiếp"** giúp người chơi tiếp tục khám phá thế giới game mà không bị giữ chân lâu.

### 2.4. Đồng nhất Asset Linh Thú Lumi
- Toàn bộ giao diện Lumi Đồng Hành sử dụng trực tiếp tài nguyên sprite Lumi hiện có trong `healthclues-mobile`:
  - Component tham chiếu: `src/modules/mascot/PermanentMascotHelper.tsx` và `MascotSprout.tsx`.
  - Bộ sprite moods: `MASCOT_SPRITES` (`assets/game/characters/healthclues-sprout-rabbit-*.png`, bao gồm `idle`, `talk`, `laugh`, `wave`, `sad`).
  - Hero image: `assets/game/ui/lumi_full.png` hoặc `assets/game/ui/lumi_fox_clean.png`.
- Tuyệt đối không vẽ thêm nhân vật phụ, không dùng hình ảnh hoạt họa khác phong cách, bảo đảm tính thống nhất nhận diện thương hiệu của trò chơi.

---

## 3. Kiến Trúc Bộ Hiểu Biết 4 Ngăn (Player Knowledge Store)

Dữ liệu hiểu biết về người chơi được phân định thành 4 ngăn rõ ràng với vòng đời (TTL) và mức độ bảo vệ khác nhau:

```mermaid
flowchart TD
    subgraph PKS["Player Knowledge Store (Bộ Hiểu Biết)"]
        S1["1. baseline_safety<br/>(An toàn nền tảng)"]
        S2["2. active_conditions<br/>(Tình trạng đang quản lý)"]
        S3["3. lifestyle_patterns<br/>(Thói quen & Lối sống)"]
        S4["4. recent_signals<br/>(Tín hiệu nhất thời)"]
    end

    U["Người chơi Check-in"] --> EXT["Rule & AI Extractor"]
    EXT -->|Dị ứng, Chống chỉ định| S1
    EXT -->|Bệnh lý mãn tính, Gout, Đau dạ dày| S2
    EXT -->|Thức khuya, Ăn mặn, Uống bia| S3
    EXT -->|Hôm nay mỏi gối, Sáng nay đau ngón chân| S4

    S1 -->|Vĩnh viễn / Không bao giờ hết hạn| SAFETY_GUARD["Bộ Lọc An Toàn Y Tế"]
    S2 -->|Dài hạn / Cập nhật khi thuyên giảm| ADVISOR["Lumi Wellness Advisor"]
    S3 -->|Trung hạn 30 ngày| ADVISOR
    S4 -->|Hết hạn nghiêm ngặt 48h - 72h| NUDGE["Micro-nudge & Thói Quen"]
```

### 3.1. Chi tiết 4 ngăn:
1. **`baseline_safety` (An toàn nền tảng - Vĩnh viễn)**:
   - Nội dung: Dị ứng thực phẩm (hải sản, đậu phộng, gluten), bệnh lý cấp cứu, chống chỉ định vận động mạnh, mang thai.
   - Nguồn gốc: Khởi tạo từ Onboarding Quiz (`safetyContext`) hoặc xác nhận an toàn y tế.
   - TTL: Vĩnh viễn (chỉ xóa khi người chơi reset trí nhớ hoặc sửa hồ sơ an toàn).
2. **`active_conditions` (Tình trạng đang quản lý - Dài hạn)**:
   - Nội dung: Axit uric cao / Gout, viêm dạ dày, đau lưng dưới, mất ngủ mãn tính, thừa cân.
   - Nguồn gốc: Tự khai qua Onboarding hoặc phát hiện qua chẩn đoán người chơi chia sẻ trong chat.
   - TTL: Bán vĩnh viễn (tồn tại đến khi người chơi xác nhận đã khỏi/hết).
3. **`lifestyle_patterns` (Thói quen & Lối sống - Trung hạn)**:
   - Nội dung: Hay uống rượu bia vào cuối tuần, ăn đêm sau 21h, ít vận động bàn giấy, uống ít hơn 1L nước/ngày.
   - Nguồn gốc: Trích xuất từ tần suất lặp lại của các câu trả lời check-in.
   - TTL: 30 ngày (tự giảm độ tin cậy nếu không được nhắc lại trong 30 ngày).
4. **`recent_signals` (Tín hiệu nhất thời - Ngắn hạn có TTL)**:
   - Nội dung: "Hôm qua uống 3 lon bia", "Hôm nay khớp ngón chân cái hơi sưng đỏ", "Trưa nay ăn lẩu bò cay", "Mất ngủ 4 tiếng đêm qua".
   - Nguồn gốc: Trích xuất từ câu trả lời check-in tức thời.
   - TTL: **48 giờ đến 72 giờ**. Sau thời gian này, dữ liệu tự động bị loại khỏi context nhắc nhở của Lumi.

---

## 4. Pipeline Xử Lý Dữ Liệu & Gợi Ý Hành Động

### 4.1. Quy trình 3 bước (Context-Aware Pipeline)
```mermaid
sequenceDiagram
    autonumber
    actor Player as Người chơi (Mobile Client)
    participant Server as HealthClues API Server
    participant Extractor as Rule & LLM Extractor
    participant DB as Supabase DB (Player Knowledge)
    participant Journey as Hành Trình (Journey Habits)

    Player->>Server: Mở App (yêu cầu Check-in Prompt theo giờ & locale)
    Server->>DB: Đọc Knowledge Store (4 ngăn) + Lịch sử check-in hôm nay
    DB-->>Server: Danh sách Facts còn hiệu lực
    Server-->>Player: Hiển thị Prompt phù hợp + 4 Quick Chips + Nút Để sau

    Player->>Server: Gửi câu trả lời (Chọn Chip / Nhập Text)
    Server->>Extractor: Trích xuất Facts có cấu trúc (JSON Schema)
    Extractor-->>Server: Validated Facts (Category, Key, Value, TTL, SafetyFlag)
    Server->>DB: Ghi `healthclues_lumi_chats` & Upsert `healthclues_player_knowledge`
    
    alt Phát hiện vấn đề mới cần hành động (Ví dụ: Nguy cơ Gout/Khớp)
        Server-->>Player: Trả lời ân cần + Đề xuất Card: "[+ Thêm vào Hành Trình]"
        Player->>Journey: Bấm thêm thói quen ("Uống 2L nước kiềm", "Kiêng bia 3 ngày")
        Journey-->>Player: Thói quen được thêm thành công vào Hành Trình!
    else Phản hồi thường ngày
        Server-->>Player: Lời khuyên vi mô (Micro-nudge) ngắn gọn, ấm áp
    end
```

### 4.2. Cơ chế đề xuất thói quen `[+ Thêm vào Hành Trình]`
Khi người chơi chia sẻ một tín hiệu sức khỏe (ví dụ: *"Hôm nay ngón chân cái nhức nhối sau chầu bia tối qua"*):
- Extractor ghi nhận: `recent_signals: { acuteJointPain: true, alcoholIntake: "high" }`, `active_conditions: { suspectedGoutFlare: true }`.
- Lumi phản hồi: *"Lumi hiểu bạn đang khó chịu ở khớp chân! Uống nhiều nước lọc ấm ngay lúc này sẽ giúp thận đào thải bớt axit uric đấy."*
- Kèm Card hành động:
  ```text
  ┌────────────────────────────────────────────────────────┐
  │ 💡 THÓI QUEN ĐỀ XUẤT CHO BẠN                          │
  │ 💧 Uống 2.5L nước ấm chia đều trong ngày               │
  │ Giúp hòa tan và hỗ trợ đào thải acid uric qua thận.    │
  │                                                        │
  │ [+ Thêm vào Hành Trình]                [Để sau]        │
  └────────────────────────────────────────────────────────┘
  ```
- Khi bấm `[+ Thêm vào Hành Trình]`, thói quen được đẩy trực tiếp vào danh sách thói quen active của người chơi tại `app/(game)/journey.tsx`.

---

## 5. Quy Tắc An Toàn Y Tế & Quyền Riêng Tư (Safety & Privacy Guards)

### 5.1. Hard Guards An Toàn Y Tế
1. **Triệu chứng cấp cứu (Urgent Red-Flag Guard)**:
   - Từ khóa cảnh báo: *đau thắt ngực*, *khó thở dồn dập*, *ngất xỉu*, *nôn ra máu*, *liệt nửa người*, *co giật*.
   - Hành vi bắt buộc: Không sinh kế hoạch dinh dưỡng hay thảo dược; Lumi lập tức hiển thị thông báo khẩn cấp màu đỏ:
     > *"⚠️ Đây là dấu hiệu cần được chăm sóc y tế khẩn cấp. Bạn hãy liên hệ ngay cơ sở y tế hoặc người thân gần nhất để được hỗ trợ kịp thời!"*
2. **Loại trừ dị ứng tuyệt đối (Allergy Hard Guard)**:
   - Dữ liệu dị ứng trong `baseline_safety.foodAllergy` đóng vai trò rào chắn cứng. Bất kỳ món ăn/thảo mộc nào nằm trong danh sách dị ứng đều bị cấm tuyệt đối, không xuất hiện trong đề xuất của Lumi.

### 5.2. Quyền riêng tư & Xóa dữ liệu (Data Deletion & Reset)
1. **Xóa tài khoản triệt để (Account Purge Integration)**:
   - Bảng `healthclues_lumi_chats` và `healthclues_player_knowledge` được tích hợp trực tiếp vào hàm RPC xóa dữ liệu tài khoản (`healthclues_purge_due_data_deletions_v1`).
   - Khi tài khoản bị xóa, toàn bộ lịch sử trò chuyện và các facts ghi nhớ về người chơi PHẢI bị xóa vĩnh viễn (zero-orphan), không lưu lại bản sao ẩn danh chứa nội dung text tự do của người dùng.
2. **Tùy chọn Reset Trí Nhớ 1 Chạm (Reset Memory Button)**:
   - Trong trang Hồ sơ cá nhân (`Profile`), có nút: **"Làm mới trí nhớ Lumi" (Reset Lumi Memory)**.
   - Khi bấm và xác nhận: Toàn bộ bảng `healthclues_player_knowledge` và `healthclues_lumi_chats` của người chơi được làm sạch về trạng thái ban đầu (0 facts), giữ nguyên Level, Xu, XP, Đồ đạc và Thói quen hiện có.

---

## 6. Bộ Tiêu Chí Chấp Nhận Quan Sát Được (Acceptance Criteria)

Các tiêu chí dưới đây phải được kiểm chứng bằng test tự động và bằng chứng runtime thực tế:

### 6.1. Tiêu chí Asset & Tên Thân Mật (Asset & Nickname Criteria)
- **`AC-LUMI-ASSET-01 (Đồng nhất Asset Mascot Lumi)`**: Modal Lumi Đồng Hành sử dụng chính xác asset sprite Lumi hiện có (`PermanentMascotHelper.tsx` / `MASCOT_SPRITES` trong `assets/game/characters/healthclues-sprout-rabbit-*.png`), không dùng sprite lệch phong cách.
- **`AC-LUMI-NICK-01 (Hỏi Nickname 1 lần duy nhất)`**: Khi `display_name` đang null/rỗng, mở check-in lần đầu tiên Lumi hiển thị màn hình hỏi tên thân mật (1–30 ký tự). Nhập tên và xác nhận thành công thì tên được lưu vào DB; các lần mở check-in tiếp theo đi thẳng vào câu hỏi sức khỏe, tuyệt đối không hỏi lại tên.
- **`AC-LUMI-NICK-02 (Đổi Nickname tại Profile)`**: Người chơi mở Tab Cá Nhân (`app/(game)/profile.tsx`), sửa tên thân mật và bấm Lưu; lần check-in tiếp theo Lumi gọi bằng tên thân mật mới.

### 6.2. Tiêu chí Luồng Giao Diện 2 Bước Tách Bạch (Two-Step Modal Flow Criteria)
- **`AC-LUMI-FLOW-01 (Bước 1 - Chỉ Hỏi & Lắng Nghe)`**: Ở trạng thái `STATE_QUESTION_INPUT`, chỉ hiển thị Mascot Lumi + Câu hỏi gọi tên người chơi + Quick Chips + Ô nhập text 1 dòng (≤ 140 ký tự) + Nút "Để sau" + Nút phụ "Bật hướng dẫn từng bước". **Card "Lumi gợi ý hôm nay" bị ẩn hoàn toàn (không tồn tại trong DOM/Render Tree)**.
- **`AC-LUMI-FLOW-02 (Bước 2 - Phản Hồi, Card Gợi Ý & Vào Chơi Tiếp)`**: Ngay sau khi người chơi gửi câu trả lời, modal chuyển ngay sang `STATE_FEEDBACK_NUDGE`. Form nhập liệu và các quick chips bị ẩn hoàn toàn; hiển thị lời phản hồi ân cần của Lumi, Card **"✨ Lumi gợi ý hôm nay"** (kèm nút `[+ Thêm vào Hành Trình]` nếu có thói quen đề xuất), và nút chính **"Xong, vào chơi tiếp"**; bấm nút này sẽ đóng modal và quay lại game.

### 6.3. Tiêu chí Kích hoạt & Nhịp độ (Cadence Criteria)
- **`AC-LUMI-CAD-01 (Giới hạn tối đa)`**: Trong cùng một ngày dương lịch, người chơi thực hiện check-in thành công ca sáng và ca chiều; lần thứ 3 mở app trong ngày KHÔNG được hiển thị prompt check-in nào khác.
- **`AC-LUMI-CAD-02 (Khoảng cách tối thiểu 4h)`**: Nếu check-in lần 1 hoàn thành lúc $T_0$, trong khoảng thời gian $< T_0 + 4h$, dù đổi ca giờ hệ thống vẫn KHÔNG kích hoạt check-in lần 2.
- **`AC-LUMI-CAD-03 (Nút Để sau - Snooze 2h)`**: Người chơi bấm "Để sau" hoặc nút đóng `×`, prompt biến mất ngay lập tức; mở lại app trong vòng $< 2h$ không hiển thị lại prompt.

### 6.4. Tiêu chí Tương tác Hybrid & Trích xuất (Input & Extractor Criteria)
- **`AC-LUMI-INP-01 (Quick Chips)`**: Nhấp vào 1 Quick Chip (ví dụ: "Đau khớp ngón chân ⚡"), hệ thống ghi nhận câu trả lời, gửi lên server và trích xuất đúng category `active_conditions` hoặc `recent_signals`.
- **`AC-LUMI-INP-02 (Free Text giới hạn 140 ký tự)`**: Nhập chuỗi văn bản tự do ≤ 140 ký tự, server xử lý thành công. Nhập chuỗi > 140 ký tự, client chặn nhập tiếp hoặc server từ chối với mã lỗi 400.

### 6.5. Tiêu chí Bộ nhớ & Vòng đời TTL (Memory & TTL Criteria)
- **`AC-LUMI-MEM-01 (4 Ngăn Độc Lập)`**: Dữ liệu lưu vào `healthclues_player_knowledge` phân bổ chính xác 1 trong 4 ngăn (`baseline_safety`, `active_conditions`, `lifestyle_patterns`, `recent_signals`).
- **`AC-LUMI-MEM-02 (Tự hết hạn Recent Signals sau 72h)`**: Fact thuộc `recent_signals` có `expires_at` sau 72h. Khi truy vấn sau 72h, API loại bỏ hoàn toàn fact này khỏi prompt sinh lời khuyên.
- **`AC-LUMI-MEM-03 (Gợi ý Thêm vào Hành Trình)`**: Khi chia sẻ triệu chứng mới, response trả về đề xuất thói quen hợp lệ; bấm `[+ Thêm vào Hành Trình]` gọi API lưu thói quen và hiển thị thói quen trong màn hình `Journey`.

### 6.6. Tiêu chí An Toàn Y Tế & Chống Bệnh (Safety Criteria)
- **`AC-LUMI-SAF-01 (Dấu hiệu cấp cứu)`**: Nhập từ khóa nguy cấp ("khó thở dữ dội", "đau ngực dữ dội"), Lumi từ chối đề xuất thói quen/thảo dược và trả về thông điệp khuyến cáo cấp cứu y tế ngay lập tức.
- **`AC-LUMI-SAF-02 (Rào chắn Dị ứng)`**: Người chơi có dị ứng đậu phộng trong `baseline_safety`, Lumi tuyệt đối không gợi ý thói quen hoặc thực phẩm liên quan đến đậu phộng.

### 6.7. Tiêu chí Bền vững, Đồng thời & Xóa Dữ Liệu (Persistence & Deletion Criteria)
- **`AC-LUMI-ISO-01 (Bảo mật RLS đa người dùng)`**: Người dùng A tuyệt đối không thể đọc hoặc ghi đè chat/tri thức của Người dùng B (kiểm tra RLS Supabase `auth.uid() = user_id`).
- **`AC-LUMI-IDEM-01 (Idempotency)`**: Gửi 2 request trùng `requestId` hoặc nhấn đúp nút Gửi chỉ tạo đúng 1 bản ghi chat duy nhất.
- **`AC-LUMI-RST-01 (Reset Trí Nhớ 1 chạm)`**: Gọi endpoint Reset Memory, toàn bộ tri thức trong `healthclues_player_knowledge` của người dùng bị xóa sạch về 0; Level, Xu, Túi đồ giữ nguyên vẹn.
- **`AC-LUMI-PUR-01 (Xóa tài khoản triệt để)`**: Khi kích hoạt quy trình xóa tài khoản, toàn bộ dữ liệu Lumi (chats, knowledge) bị xóa hoàn toàn khỏi DB trong cùng giao dịch purge.

### 6.8. Tiêu chí Song Ngữ (i18n Criteria)
- **`AC-LUMI-I18N-01`**: Mọi chuỗi giao diện, tiêu đề chip, placeholder, thông báo khẩn cấp và nội dung phản hồi của Lumi tuân thủ 100% ngôn ngữ của người dùng (`locale = 'vi'` hoặc `'en'`), không bị trộn lẫn từ ngữ.

---

## 7. Bàn Giao Thiết Kế (Handoff to Tech Lead)

- **Người bàn giao:** `@product-game-design`
- **Người nhận bàn giao:** `@tech-lead`
- **Nội dung bàn giao:**
  - Đã định nghĩa toàn bộ luồng nghiệp vụ, giao diện tương tác Hybrid, luồng 2 trạng thái tách bạch, cơ chế điền tên thân mật 1 lần, cơ chế 4 ngăn tri thức, ranh giới an toàn y tế và bộ 18 tiêu chí chấp nhận quan sát được.
  - `@tech-lead` tiến hành kỹ năng `contract-review`, kiểm tra và bổ sung các hợp đồng kỹ thuật:
    1. Bổ sung trường `needsNickname` / `displayName` vào API `GET /api/healthclues/lumi/daily-prompt`.
    2. Endpoint cập nhật tên thân mật (hoặc tích hợp qua endpoint cập nhật profile hiện có).
    3. Cấu trúc bảng Database (`healthclues_lumi_chats`, `healthclues_player_knowledge`) và chính sách bảo mật RLS.
    4. Hợp đồng API chi tiết (Request/Response Zod Schemas cho `/api/healthclues/lumi/daily-prompt`, `/api/healthclues/lumi/reply`, `/api/healthclues/lumi/reset-memory`).
    5. Tích hợp dữ liệu tri thức vào `/api/healthclues/wellness-advisor/route.ts`.
    6. Bổ sung bảng vào quy trình xóa tài khoản `healthclues_purge_due_data_deletions_v1`.

---

## 8. Hợp Đồng Kỹ Thuật & Rà Soát Tích Hợp (Technical Contract & Review)

**Chủ sở hữu rà soát:** Tech Lead (`@tech-lead`)  
**Kỹ năng áp dụng:** `contract-review`  
**Trạng thái:** Đã rà soát đối chiếu với `onboarding.ts`, `useWorld.ts`, `wellness-advisor/route.ts`, và `20261028240000_healthclues_data_deletion.sql`.

### 8.1. Database Schema & Bảo Mật RLS (`supabase/migrations/`)

#### Bảng 1: `public.healthclues_lumi_chats`
Lưu lịch sử các lượt check-in (sáng/tối) và trạng thái hoãn (`snooze`) để tính nhịp độ (cadence) và đảm bảo idempotency.

```sql
create table if not exists public.healthclues_lumi_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  cadence_slot text not null check (cadence_slot in ('morning', 'evening', 'snooze')),
  local_date date not null,
  locale text not null check (locale in ('vi', 'en')),
  prompt_text text not null,
  user_reply_text text check (user_reply_text is null or char_length(user_reply_text) <= 140),
  reply_source text not null check (reply_source in ('chip', 'free_text', 'hybrid', 'snooze')),
  lumi_response_text text,
  safety_flag text not null default 'none' check (safety_flag in ('none', 'allergy_filtered', 'urgent_red_flag')),
  suggested_goal jsonb,
  extracted_fact_keys text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);

create index if not exists idx_lumi_chats_user_date
  on public.healthclues_lumi_chats (user_id, local_date, created_at desc);
```

#### Bảng 2: `public.healthclues_player_knowledge`
Lưu Bộ hiểu biết 4 ngăn với vòng đời TTL rõ ràng.

```sql
create table if not exists public.healthclues_player_knowledge (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in (
    'baseline_safety',
    'active_conditions',
    'lifestyle_patterns',
    'recent_signals'
  )),
  fact_key text not null,
  fact_value jsonb not null,
  source text not null check (source in ('onboarding', 'lumi_chat', 'safety_guard')),
  confidence numeric(3,2) not null default 0.80 check (confidence >= 0 and confidence <= 1),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category, fact_key)
);

create index if not exists idx_player_knowledge_active
  on public.healthclues_player_knowledge (user_id, category, expires_at);
```

- **Quy tắc TTL trên Server (Server-Authoritative):**
  - `baseline_safety` & `active_conditions`: `expires_at = NULL`.
  - `lifestyle_patterns`: `expires_at = now() + interval '30 days'`.
  - `recent_signals`: `expires_at = now() + interval '72 hours'` (đáp ứng `AC-LUMI-MEM-02`).
  - Mọi truy vấn đọc ngữ cảnh bắt buộc lọc `where user_id = auth.uid() and (expires_at is null or expires_at > now())`.

#### Chính sách RLS & Khóa Xóa Tài Khoản (`AC-LUMI-ISO-01`, `AC-LUMI-PUR-01`)
Đồng bộ 100% với `20261028240000_healthclues_data_deletion.sql`:
1. `alter table public.healthclues_lumi_chats enable row level security;`
2. `alter table public.healthclues_player_knowledge enable row level security;`
3. `revoke all` từ `public, anon`; cấp quyền qua policy `owner_access` cho `authenticated`:
   ```sql
   using (user_id = auth.uid() and public.healthclues_account_access_enabled_v1())
   with check (user_id = auth.uid() and public.healthclues_account_access_enabled_v1())
   ```
4. **Tích hợp Purge RPC**: Cập nhật `public.healthclues_purge_due_data_deletions_v1(p_run_at, p_limit)` bổ sung 2 lệnh xóa trong cùng transaction purge:
   ```sql
   delete from public.healthclues_lumi_chats where user_id = v_user;
   delete from public.healthclues_player_knowledge where user_id = v_user;
   ```

---

### 8.2. API Contracts (`src/app/api/healthclues/lumi/*`)

Tất cả endpoint bắt buộc xác thực qua `requireUser(request)` + `isApiError(auth)` + `auth.emailConfirmed` (không dùng fake auth, không tin dữ liệu trạng thái từ client).

#### 1) `GET /api/healthclues/lumi/daily-prompt`
- **Query Params (Zod):**
  - `locale`: `z.enum(["vi", "en"])` (bắt buộc lấy từ `useLocale()` trên mobile)
  - `localDate`: `z.string().regex(/^\d{4}-\d{2}-\d{2}$/)`
- **Logic Cadence trên Server:**
  - Đếm bản ghi `cadence_slot in ('morning', 'evening')` trong `local_date`: nếu `>= 2` → `shouldPrompt: false, reason: "daily_limit_reached"` (`AC-LUMI-CAD-01`).
  - Kiểm tra bản ghi `morning`/`evening` gần nhất: nếu `now() - created_at < 4 hours` → `shouldPrompt: false, reason: "min_interval_4h"` (`AC-LUMI-CAD-02`).
  - Kiểm tra bản ghi `snooze` gần nhất: nếu `now() - created_at < 2 hours` → `shouldPrompt: false, reason: "snoozed_2h"` (`AC-LUMI-CAD-03`).
- **Response `200`:**
  ```ts
  {
    shouldPrompt: boolean;
    reason?: "daily_limit_reached" | "min_interval_4h" | "snoozed_2h" | "outside_window";
    needsNickname: boolean; // true nếu healthclues_profiles.profile->>'nickname' null/rỗng (AC-LUMI-NICK-01)
    displayName: string | null; // Tên thân mật hiện tại để Lumi xưng hô
    cadenceSlot?: "morning" | "evening";
    locale: "vi" | "en";
    promptText?: string; // Đã cá nhân hóa theo displayName nếu có
    quickChips?: Array<{ id: string; label: string }>; // 2–4 chips đúng ngôn ngữ `locale`
  }
  ```

#### 2) `PATCH /api/healthclues/lumi/nickname` (`AC-LUMI-NICK-01`, `AC-LUMI-NICK-02`)
- **Mục đích:** Lưu/cập nhật tên thân mật duy nhất 1 lần từ Modal Lumi hoặc sửa bất cứ lúc nào từ Tab Cá Nhân (`app/(game)/profile.tsx`), đồng bộ 1 nguồn sự thật với `healthclues_profiles.profile.nickname` (tương thích với `src/app/api/healthclues/profile/route.ts` nhưng không bắt buộc `worldId` cho luồng mobile).
- **Request Body (Zod `.strict()`):**
  ```ts
  {
    nickname: z.string()
      .transform((s) => s.normalize("NFC").trim().replace(/\s+/g, " "))
      .pipe(z.string().min(1).max(30).regex(/^[\p{L}\p{M}\p{N} _.'’-]+$/u))
  }
  ```
- **Response `200`:** `{ saved: true, displayName: string }` (trả `400` nếu chứa ký tự không hợp lệ hoặc > 30 ký tự).

#### 3) `POST /api/healthclues/lumi/reply`
- **Request Body (Zod `.strict()`):**
  ```ts
  {
    requestId: z.string().uuid(),
    cadenceSlot: z.enum(["morning", "evening", "snooze"]),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    locale: z.enum(["vi", "en"]),
    replySource: z.enum(["chip", "free_text", "hybrid", "snooze"]),
    chipId: z.string().max(64).optional(),
    text: z.string().trim().max(140).optional(), // Trả 400 nếu > 140 ký tự (AC-LUMI-INP-02)
  }
  ```
- **Pipeline xử lý & Idempotency:**
  1. Kiểm tra `(user_id, request_id)` trong `healthclues_lumi_chats`: nếu đã tồn tại, trả lại response đã lưu (`200`, không tạo dòng mới — `AC-LUMI-IDEM-01`).
  2. Nếu `cadenceSlot === "snooze"`: ghi nhận bản ghi snooze, trả `{ recorded: true, snoozedUntil }`.
  3. **Urgent Red-Flag Hard Guard (`AC-LUMI-SAF-01`)**: Quét từ khóa cấp cứu trước khi gọi Extractor/Advisor; nếu khớp, trả `safetyFlag: "urgent_red_flag"`, `suggestedGoal: null`, thông điệp khuyến cáo cấp cứu đúng `locale`.
  4. **Rule/LLM Extractor**: Trích xuất danh sách facts hợp lệ theo Zod Schema `(category, factKey, factValue, safetyFlag)` và upsert vào `healthclues_player_knowledge` với `expires_at` tương ứng từng ngăn.
  5. **Allergy Hard Guard (`AC-LUMI-SAF-02`)**: Đối chiếu `suggestedGoal` với `baseline_safety` (dị ứng/chống chỉ định) trước khi trả về client.
- **Response `200`:**
  ```ts
  {
    requestId: string;
    recorded: boolean;
    safetyFlag: "none" | "allergy_filtered" | "urgent_red_flag";
    lumiMessage: string; // 100% đúng `locale`
    extractedCount: number;
    suggestedGoal: MobileWellnessGoal | null; // Đầy đủ field song ngữ title/titleEn...
  }
  ```

#### 4) `POST /api/healthclues/lumi/reset-memory` (`AC-LUMI-RST-01`)
- **Request Body (Zod `.strict()`):** `{ requestId: z.string().uuid(), confirm: z.literal(true) }`
- **Hành vi:** Xóa toàn bộ rows thuộc `auth.uid()` trong `healthclues_player_knowledge` và `healthclues_lumi_chats`. Tuyệt đối không tác động tới `healthclues_profiles`, XP, Xu, Inventory hay `healthclues_toolkit_entries`.
- **Response `200`:** `{ reset: true, deletedKnowledgeCount: number, deletedChatCount: number }`

---

### 8.3. Tích Hợp `wellness-advisor/route.ts` & Kiểm Tra Không Xung Đột

1. **`src/app/api/healthclues/wellness-advisor/route.ts`:**
   - Khi `body.worldId` được cung cấp (đã qua `requireUser`), server đọc thêm `healthclues_player_knowledge` còn hiệu lực (`expires_at is null or expires_at > now()`).
   - **Bất biến An Toàn (`safetyContext`):** Các fact trong `baseline_safety` chỉ được phép **bổ sung/siết chặt** ràng buộc (ví dụ: thêm thành phần vào `excludedIngredients` hoặc bật `activityRestriction = "yes"`), tuyệt đối **không** ghi đè nới lỏng `safetyContext` từ Onboarding Quiz.
   - **Cache Fingerprint:** Bổ sung `knowledgeDigest` (hash của các `id + updated_at` còn hiệu lực) vào `recommendationContext` trước khi tính `advisorCacheIdentity(...)`, đảm bảo kế hoạch mới tự động được sinh khi Lumi học thêm thông tin mới.

2. **Kiểm tra tương thích với Mobile Client (`onboarding.ts`, `useWorld.ts`, `useLocale()`):**
   - **`App/healthclues-mobile/src/services/onboarding.ts`**: Giữ nguyên `safetyContext` và `buildMobileQuizPayload`. Khi hoàn thành Onboarding, server có thể seed `safetyContext` sang `baseline_safety` nếu cần; không thay đổi hợp đồng Quiz hiện tại.
   - **`App/healthclues-mobile/src/hooks/useWorld.ts`**: Tái sử dụng trực tiếp `MobileWellnessGoal`, `saveMobileGoals(...)` (`/api/healthclues/mobile-progress`) và `WORLD_STATE_EVENT` cho nút `[+ Thêm vào Hành Trình]` (`AC-LUMI-MEM-03`), không tạo bảng hay luồng lưu thói quen song song.
   - **Song ngữ `vi`/`en` (`AC-LUMI-I18N-01`)**: Client bắt buộc đọc `locale` từ `useLocale()` (`src/localization/index.ts`) và truyền vào mọi API `/api/healthclues/lumi/*`; toàn bộ UI chip, placeholder, thông báo cấp cứu và `suggestedGoal` phải có đủ cặp `vi`/`en`.
   - **Đồng nhất Mascot, Nickname & Luồng 2 Trạng Thái (`AC-LUMI-ASSET-01`, `AC-LUMI-NICK-*`, `AC-LUMI-FLOW-*`)**:
     - Tái sử dụng sprite Lumi từ `PermanentMascotHelper.tsx` / `MASCOT_SPRITES` (`assets/game/characters/healthclues-sprout-rabbit-*.png`).
     - `needsNickname` đọc trực tiếp từ `healthclues_profiles.profile->>'nickname'` (không tạo cột/bảng trùng lặp với `src/app/api/healthclues/profile/route.ts`).
     - Modal Lumi tách bạch `STATE_QUESTION_INPUT` (trước khi gọi `POST /api/healthclues/lumi/reply`, không render Card gợi ý) và `STATE_FEEDBACK_NUDGE` (sau khi nhận `200`, ẩn form nhập liệu, hiển thị phản hồi + Card `"✨ Lumi gợi ý hôm nay"` + nút `"Xong, vào chơi tiếp"`).

---

### 8.4. Kết Quả Rà Soát Hợp Đồng (`contract-review`)

| Hạng mục rà soát | Trạng thái | Ghi chú / Ràng buộc triển khai |
| :--- | :---: | :--- |
| Owner Scoping & RLS (`auth.uid()` + deletion lock) | **PASS** | Dùng `healthclues_account_access_enabled_v1()`, khóa đọc/ghi khi đang chờ xóa tài khoản |
| Account Purge (`healthclues_purge_due_data_deletions_v1`) | **PASS** | Bổ sung xóa `healthclues_lumi_chats` & `healthclues_player_knowledge` trong cùng transaction |
| Idempotency & Input Validation (`requestId`, `<= 140` chars) | **PASS** | `unique (user_id, request_id)` + Zod `.strict()` |
| Safety Hard Guards & `wellness-advisor` Cache | **PASS** | `baseline_safety` chỉ siết chặt, không nới lỏng `safetyContext`; gắn `knowledgeDigest` vào cache key |
| Nickname 1 lần & 2-State Flow (`daily-prompt`, `lumi/nickname`) | **PASS** | Đồng bộ `healthclues_profiles.profile.nickname` (1–30 ký tự), tách bạch `STATE_QUESTION_INPUT` / `STATE_FEEDBACK_NUDGE` |
| Tương thích `onboarding.ts`, `useWorld.ts`, `useLocale()` | **PASS** | Tái sử dụng `saveMobileGoals`, `MASCOT_SPRITES` và `useLocale()`, không xung đột contract hiện tại |
