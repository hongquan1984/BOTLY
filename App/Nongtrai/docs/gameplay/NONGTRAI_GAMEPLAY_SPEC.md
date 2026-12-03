# Vườn Thảo Mộc — Gameplay Specification

**Decision ID:** NT-GP-001  
**Status:** Preview implementation — Product/QA review required  
**Owner:** Product & Game Design  
**Next implementation owners:** Tech Lead, Game Logic, Mobile Frontend  
**Scope:** Prototype độc lập tại `D:\botly\App\Nongtrai`; không sửa `healthclues-mobile` trong phase này.

## 1. Mục tiêu trải nghiệm

Vườn Thảo Mộc là một vòng lặp check-in nhẹ, không phải game quản lý nông trại:

`vào vườn → thu hoạch lá theo giờ → đóng gói trà → khám phá/phá án → bán trà → nhận Xu → mở nội dung`

Người chơi có thể sưu tầm khoảng 20–30 loại thảo mộc để đọc kiến thức, nhưng màn vườn chỉ có **6 ô cố định**. Không có tưới nước, phân bón, sâu bệnh, thời tiết hay chuỗi sản xuất nhiều tầng.

## 2. Luật gameplay v1

### 2.1 Sáu ô cố định

- Mỗi người chơi có đúng 6 ô trong prototype.
- Mỗi ô chứa tối đa một cây/hạt đang trồng.
- Sau khi thu hoạch, ô trở về `empty` và người chơi có thể trồng cùng loại hoặc loại khác.
- Không mở rộng số ô trong v1; mở rộng vườn là nội dung ngoài phạm vi.

### 2.2 Hạt giống và thu hoạch

- Trồng một hạt tiêu thụ đúng 1 hạt.
- Cây chuyển sang `ready` sau **3.600 giây (1 giờ)** theo server time.
- Preview độc lập dùng **30 giây** trong mock gateway để kiểm vòng chơi. Nút tua 30 giây chỉ có trong preview. Nghiệm thu preview phải có ít nhất một lượt đợi đồng hồ thật, và ghi riêng ca dùng tua. Khi tích hợp, mốc **3.600 giây** do server xác định và client hiển thị từ timestamp trả về.
- Mỗi lần thu hoạch một ô `ready` cho đúng **5 lá** của loại cây đó.
- Cây không bị mất khi người chơi không vào app; trạng thái `ready` được giữ cho đến khi thu hoạch.
- Không tự động thu hoạch và không sinh thêm sản lượng sau khi đã `ready`.
- Hạt cơ bản có thể nhận qua check-in/gameplay; hạt hiếm mở bằng Xu, nhiệm vụ hoặc phá án.
- Hạt giống là tài nguyên hữu hạn theo từng loại; v1 không dùng tiền thật.

### 2.3 Lá, gói trà và bán trà

- Tỷ lệ đóng gói cố định: **5 lá cùng loại = 1 gói trà cùng loại**.
- Chỉ lá cùng `herbId` được ghép vào một gói; không trộn loại trong v1.
- Lá dư vẫn giữ trong kho, không bị làm tròn mất.
- Gói trà là vật phẩm bán được cho NPC; bán thành công trừ đúng số gói và cộng Xu một lần.
- Giá bán do catalog server quyết định, không do client gửi lên.
- Giá trị cao hơn của hạt hiếm/trà hiếm là progression trong game, không phải claim sức khỏe.

### 2.4 Bộ sưu tập và kiến thức

- `Collection` lưu toàn bộ các loại thảo mộc đã mở khóa, mục tiêu v1 khoảng 20–30 loại.
- Vườn chỉ hiển thị 6 ô; bộ sưu tập không đồng nghĩa với 20–30 ô trồng.
- Mỗi thảo mộc có thẻ ngắn: tên, bộ phận dùng, mô tả hương vị/hình ảnh, trạng thái mở khóa, thông tin tham khảo và nguồn.
- Nội dung kiến thức phải dùng nguồn đã được duyệt; không tự suy diễn từ tên hợp chất sang tác dụng điều trị.

### 2.5 Xu và nội dung mở khóa

Xu là tiền tệ game dùng cho:

- mua hạt giống hiếm;
- mở truyện/cảnh/video tùy chọn;
- mở khu vực/map phụ;
- mua trang trí hoặc nội dung sưu tầm;
- mua manh mối phụ nếu thiết kế vụ án cho phép.

Kiến thức nền tảng và luồng chính không bị khóa hoàn toàn sau paywall/game currency. Không có giao dịch tiền thật trong prototype.

## 3. Trạng thái dữ liệu tối thiểu

```text
GardenSlot:
  slotId: 1..6
  herbId: string | null
  seedId: string | null
  state: empty | growing | ready
  plantedAt: server timestamp | null
  readyAt: server timestamp | null

Inventory:
  seeds[seedId]: integer >= 0
  leaves[herbId]: integer >= 0
  teaPackages[herbId]: integer >= 0

Economy projection (server response only):
  coins: integer >= 0
  xpTotal: integer >= 0

Collection:
  unlockedHerbIds: unique string[]
  unlockedRecipeIds: unique string[]
  unlockedContentIds: unique string[]
```

Server phải là nguồn quyết định cho `plantedAt`, `readyAt`, số lượng hạt/lá/gói trà, Xu, EXP và unlock. Client chỉ hiển thị trạng thái, gửi intent và cập nhật từ response authoritative. Preview mock không thay thế server authority và không được tích hợp production nguyên trạng.

## 4. Quy tắc thời gian và chống khai thác

- Không dùng đồng hồ thiết bị làm nguồn quyết định.
- Server tính `readyAt = plantedAt + 3600s`.
- `harvest(slotId)` phải atomic/idempotent: cùng một slot chỉ được trả thưởng một lần cho một chu kỳ trồng.
- `packTea(herbId, quantity)` phải kiểm tra và trừ lá atomically; retry cùng request không nhân đôi gói.
- `sellTea(npcId, herbId, quantity)` phải kiểm tra tồn kho, catalog giá và trừ/gộp Xu trong cùng giao dịch.
- Từ chối số lượng âm, số nguyên không hợp lệ, slot ngoài 1–6, hạt không sở hữu, herb không khớp slot và request quá cũ nếu có version.
- Mọi mutation cần `requestId`/idempotency key để retry mạng an toàn.
- Không tạo phần thưởng, user, auth bypass hoặc dữ liệu giả trong test.

## 5. Copy an toàn y khoa

Tên vật phẩm và gameplay copy giữ ở mức:

> **Trà Tía tô — thức uống thư giãn trong game.**

Thẻ kiến thức có thể hiển thị thông tin đã có nguồn, ví dụ hợp chất hoặc kết quả một nghiên cứu, nhưng phải giữ đúng bối cảnh nghiên cứu và không biến thành claim của một cốc trà. Copy bắt buộc:

> Thông tin tham khảo trong game; không thay thế thuốc, chẩn đoán hoặc tư vấn y tế.

Không dùng các câu: `chữa`, `điều trị`, `hạ acid uric`, `giảm gout`, `hết đau`, `thay thuốc`, hoặc gợi ý người chơi tự xử lý bệnh thật. Nhân vật có thể có triệu chứng trong cốt truyện, nhưng gameplay chỉ trao trạng thái như `Thư giãn`, `Dễ chịu`, `Tinh thần +10`.

## 6. Acceptance cases

### Core flow

| ID | Điều kiện/hành động | Kết quả bắt buộc |
|---|---|---|
| AC-01 | Người chơi mở vườn lần đầu | Thấy đúng 6 ô; không có ô thứ 7; nhận seed grant theo catalog |
| AC-02 | Trồng 1 hạt vào ô trống | Hạt giảm 1; ô chuyển `growing`; lưu `plantedAt/readyAt` từ server |
| AC-03 | Chưa đủ 1 giờ, bấm thu hoạch | Không có lá; hiển thị thời gian còn lại |
| AC-04 | Đủ 1 giờ, thu hoạch một lần | Nhận đúng 5 lá; ô chuyển `empty` |
| AC-05 | Bỏ app rồi quay lại sau khi ready | Ô vẫn `ready`; không mất cây; thu hoạch đúng 5 lá |
| AC-06 | Có 5 lá cùng loại | Đóng được 1 gói; lá giảm 5; gói tăng 1 |
| AC-07 | Có 4 lá hoặc trộn 2 loại | Không đóng được gói sai; tồn kho không đổi |
| AC-08 | Bán 1 gói trà | Gói giảm 1; Xu tăng đúng catalog; giao dịch chỉ ghi nhận một lần |
| AC-09 | Không đủ gói/Xu mua hạt hiếm | Mutation bị từ chối; số dư không âm và không đổi |
| AC-10 | Mở collection bằng khám phá/phá án | Herb/recipe unlock idempotent; không tạo bản ghi trùng |

### Replay, concurrency, recovery

| ID | Tình huống | Kết quả bắt buộc |
|---|---|---|
| AC-11 | Bấm `harvest` liên tục hoặc retry cùng requestId | Chỉ một phần thưởng 5 lá |
| AC-12 | Hai thiết bị cùng thu hoạch một slot | Một request thành công; request còn lại nhận trạng thái đã thu hoạch, không nhân đôi |
| AC-13 | Mất mạng sau khi bấm thu hoạch | Khi reconnect, client đọc lại authoritative state; không tự cộng thêm |
| AC-14 | Đăng xuất/đăng nhập lại cùng tài khoản | 6 slot, inventory, Xu, EXP và collection giữ nguyên |
| AC-15 | Đăng nhập tài khoản khác | Không đọc được vườn/kho/collection tài khoản trước |
| AC-16 | Client chỉnh đồng hồ hoặc payload giá | Server vẫn dùng server time/catalog; không nhận reward giả |

### UI/device

| ID | Màn hình | Kết quả bắt buộc |
|---|---|---|
| AC-17 | Portrait 390×844 | Sáu ô, HUD và CTA không chồng nhau; text không bị cắt |
| AC-18 | Landscape 844×390 | Layout vẫn thao tác được hoặc hiển thị trạng thái unsupported rõ ràng |
| AC-19 | `empty/growing/ready` | Ba trạng thái phân biệt bằng hình, màu và text; không chỉ dựa vào màu |
| AC-20 | Mở kiến thức trà | Có copy an toàn y khoa và nguồn; không có claim điều trị |

## 7. Test data chuẩn

```json
{
  "herbs": [
    {"herbId": "tia_to", "displayName": "Tía tô", "rarity": "common", "leavesPerHarvest": 5, "leavesPerTea": 5, "sellPrice": 20},
    {"herbId": "diep_ca", "displayName": "Diếp cá", "rarity": "common", "leavesPerHarvest": 5, "leavesPerTea": 5, "sellPrice": 20},
    {"herbId": "que", "displayName": "Quế", "rarity": "rare", "leavesPerHarvest": 5, "leavesPerTea": 5, "sellPrice": 60}
  ],
  "garden": {"slotCount": 6, "growthSeconds": 3600},
  "player": {"seeds": {"tia_to": 6, "diep_ca": 1}, "leaves": {}, "teaPackages": {}},
  "economyProjection": {"coins": 100, "xpTotal": 0}
}
```

Fixture trên chỉ minh họa projection; Xu/EXP không thuộc local domain state và không được client tự cộng.

## 7.1 Trạng thái implementation và blocker hiện tại

- Đã có: domain implementation, 6-slot preview UI, mock gateway, contract fixtures và static smoke checks.
- Catalog preview hiện là fixture partial gồm 6 herb/6 tea (`catalogCount: 6`, `isPartial: true`); mục tiêu 20–30 là product direction, chưa phải số lượng runtime đã có.
- Chưa có: API adapter/runtime, migration/RLS, authenticated E2E, server reconciliation, native Expo runtime và emulator/device screenshots.
- `npm run typecheck` và focused unit runtime hiện BLOCK do dependencies/runner chưa sẵn sàng; không ghi các static checks thành PASS feature.
- QA Visual Device và QA Functional/API Data hiện BLOCK; QA Manager chưa cấp verdict release.

## 8. Ngoài phạm vi v1

- Không sửa route hoặc renderer của `healthclues-mobile`.
- Không tạo schema/API mới trước khi Tech Lead kiểm tra contract dùng chung.
- Không 3D hóa vườn; prototype có thể dùng nền 2D và 6 điểm tương tác.
- Không tưới, bón phân, sâu bệnh, thời tiết, lai giống, giá thị trường động hay giao dịch tiền thật.
- Không kết luận bệnh, chẩn đoán hoặc điều trị qua trà.

## 9. Handoff

- **Review owner:** Tech Lead & Architect — xác nhận boundary với DB/API Xu/EXP dùng chung.
- **Implementation owner:** Game Logic + Mobile Frontend — triển khai state machine và UI trong `Nongtrai`.
- **QA owner:** QA Functional — chạy AC-01..AC-16.
- **Visual QA:** QA Visual Device — chạy AC-17..AC-20 trên kích thước mobile và runtime được hỗ trợ.
- **Release gate:** QA Manager — chỉ chuyển sang Ready Release khi có evidence runtime, test result và không còn Rework.
