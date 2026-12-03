# Control Tower agent tracking

- Khi Control Tower dispatch công việc cho agent, Control Tower chịu trách nhiệm điều phối đến khi công việc được xác minh hoàn tất hoặc cần người dùng can thiệp.
- Sau khi dispatch, giữ lượt điều phối mở và gọi `wait_threads`. Timeout không phải là hoàn tất: giữ cursor cuối đã xử lý, kiểm tra trạng thái, rồi gọi `wait_threads` tiếp nếu còn agent đang chạy.
- Khi agent trả kết quả hoặc blocker, kiểm tra bằng bằng chứng phù hợp, cập nhật trạng thái, và tiếp tục theo dõi các agent còn lại. Rework là một phần của assignment hiện tại và cũng phải được theo dõi đến kết quả đã xác minh.
- Không dispatch trùng assignment hoặc rework đang chạy. Dùng commentary cho các cập nhật tiến độ có ý nghĩa.
- Chỉ gửi final khi mọi việc đã được xác minh hoàn tất, người dùng yêu cầu dừng, hoặc phần còn lại cần người dùng can thiệp sau khi đã xử lý xong các phần độc lập. Khi final, nêu blocker hoặc bằng chứng PASS và đường dẫn file này nếu file đã thay đổi.

# Nongtrai herb knowledge and catalog rules

- Mỗi loại lá/hạt mới phải có đủ: tên hiển thị, tên khoa học, nơi mọc, mô tả dân gian cụ thể, hoạt chất/nhóm chất, tóm tắt nghiên cứu, nguồn tham khảo dạng URL và trạng thái review.
- Mục “Dân gian dùng” không được dùng câu chung chung kiểu “được ghi nhận ở châu Á”. Phải nêu rõ cách dùng truyền thống và phạm vi ghi nhận, dùng ngôn ngữ “từng được dùng/được ghi nhận”, không viết “chữa”, “điều trị”, “phòng bệnh” hoặc suy ra hiệu quả lâm sàng.
- Mọi bản ghi phải giữ disclaimer: “Đây là thông tin tham khảo về y học cổ truyền, không nhằm chẩn đoán, điều trị hoặc thay thế thuốc.” Chỉ bản ghi đã có nguồn và được review mới được publish.
- Catalog production phải đọc qua API `/api/healthclues/herb-catalog` từ bảng Supabase `healthclues_herb_catalog`; fixture trong `Nongtrai/src/ui/mockGateway.ts` chỉ dùng cho preview/test, không được coi là nguồn dữ liệu production.
