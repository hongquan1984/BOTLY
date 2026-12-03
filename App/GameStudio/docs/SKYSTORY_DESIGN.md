# SkyStory · Spec thiết kế pha 1

Trạng thái **Planned**, 28/11/2026. Yêu cầu tích hợp World và đa ngôn ngữ đã nhận. Tên API, schema vật lý, định dạng phát và quy tắc version còn chờ Tech Lead/Product duyệt. Thư mục `D:\botly\App\SkyStory` đang trống. Chưa có runtime hoặc media inventory để xác nhận.

## World và phạm vi

Người chơi vào World → chọn địa danh SkyStory thay Nhà Kiến Thức → xem catalog → mở truyện/chương → phát hoặc tiếp tục → đóng và về World tại vị trí trước đó. Các tính năng Kiến thức hiện hành tiếp tục mở từ những lối riêng hiện có. Product lập bảng lối vào trước/sau cho 2.5D, 3D, tour và lối ngoài địa danh, xác nhận lối giữ lại nếu một tính năng hiện chỉ có ở địa danh đó.

Kiểm tra hiện trạng cho thấy landmark 2.5D dùng ID `knowledge`; World bridge gom `OPEN_KNOWLEDGE_LIBRARY`, `OPEN_BODY_SCIENCE` và một số alias vào Body Science. Tour cũng phát `OPEN_KNOWLEDGE_LIBRARY`; `bld_bookshop` xuất hiện trong nhiều ngữ cảnh. Đề xuất dùng action SkyStory riêng cho đúng landmark/context, giữ ID bản đồ, điểm tiếp cận và action Kiến thức dùng chung. Kiểm tra tour, Body Science, Knowledge/Saves và các lối khác trong inventory trước khi tích hợp. Giữ tám Overworld ID/artwork và phạm vi vùng chơi.

## Media, catalog và progress

- Video, cover, poster, audio và subtitle là tài sản HTTPS trên VPS/CDN. API/DB sở hữu ID, thứ tự, trạng thái publish, bản dịch, tham chiếu media và progress theo owner. App tải catalog từ API. Component chỉ chứa view/labels lấy từ i18n và state UI. Không đóng gói danh sách truyện hoặc thay API lỗi bằng danh sách dựng sẵn.
- Auth lấy owner từ phiên đã xác thực. Quyền phát media riêng tư, nếu áp dụng, được kiểm tra tại API trước khi cấp URL sống ngắn. Auth/Security xác nhận allowlist origin, CORS và ngăn ghi token, signed URL hay secret vào log. Owner chỉ đọc/ghi tiến trình của mình. QA test dữ liệu cô lập qua Auth/API/DB thật.
- Game Logic xác định resume, hoàn thành, seek, replay, xử lý ghi chậm/retry và xung đột phiên. Tiến trình gắn với ID chương chuẩn và timeline media dùng chung giữa ngôn ngữ; track/locale không tạo tiến trình thứ hai. Nếu phiên bản video khác timeline, phải chốt mapping/version trước khi áp dụng resume.

## Locale và phát video

Dùng locale app đã chuẩn hóa BCP 47. Chuỗi fallback thống nhất: **locale app chính xác → ngôn ngữ cơ sở nếu khác → en → vi**, loại trùng. Hỗ trợ `vi`, `en` ban đầu và thêm locale qua dữ liệu. UI strings theo hệ i18n hiện có, kể cả landmark, loading/empty/error, nút player, nhãn track và thông báo accessibility. Metadata catalog/truyện/chương bản địa hóa trong DB, tách khỏi ID canonical và media. API trả locale đã chọn cho từng bản ghi và báo rõ fallback; title bắt buộc của một bản ghi lấy từ một bản dịch có thể phát hành.

Tách ba lựa chọn. Metadata dùng chuỗi fallback. Audio ưu tiên track hoặc voice URL khớp locale app/ngôn ngữ cơ sở; nếu thiếu bản lồng tiếng phù hợp hoặc track không phát được, quay về video mặc định với audio gốc. Subtitle chọn độc lập theo fallback, hỗ trợ tắt hoặc chọn track; bản dịch và phụ đề sẵn có vẫn hiển thị khi không có voice. Schema nhận `.vtt` và `.srt`. Tech Lead chốt khả năng player và chuyển đổi SRT sang VTT khi runtime cần. Voice URL phải đồng bộ với timeline; kiểm tra cả seek/resume. Không hiển thị bản lồng tiếng hay phụ đề là đã sẵn sàng nếu API không có bản tương ứng.

UI/UX thiết kế catalog, chi tiết truyện, chapter player, trạng thái tải/rỗng/lỗi/thử lại, dừng và quay về World, accessibility cho controls/track. Giữ logic media tải lỗi độc lập với metadata và progress.
