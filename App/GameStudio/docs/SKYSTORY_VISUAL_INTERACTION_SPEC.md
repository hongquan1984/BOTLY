# SkyStory · Đặc tả hình ảnh, tương tác và đa ngôn ngữ

28/11/2026 · TSK-0011 · Pha 1 · UI/UX & Design System · **Đề xuất để PM/Control Tower duyệt.** Chưa triển khai, chưa có bằng chứng runtime.

## Hành trình và phạm vi

- Theo đề xuất Product mới nhất, từ World → Nhà Kiến Thức → trình chọn Sky Stories hoặc Kiến thức cơ thể. Welcome Lumi hiện theo phiên bản và tài khoản. Vào thư viện đánh dấu đã xem, còn Back/Close quay về trình chọn và giữ Welcome cho lần sau. Nếu lưu dấu thất bại, vẫn vào thư viện và cho thử lưu lại. Lối Kiến thức hiện có được kiểm hồi quy. Phạm vi renderer/lối vào chờ Control Tower duyệt.
- Chương, vị trí phát và hoàn thành thuộc ID ổn định. Đổi ngôn ngữ chỉ đổi trình bày và nguồn media. Không tự phát khi mở màn. Tự phát chương kế tiếp tắt mặc định, chỉ chuyển sau sự kiện kết thúc thật và chỉ sang chương kế theo thứ tự và khả dụng khi app còn foreground. Nếu bị chặn, cho người chơi tự bấm Play.
- Đề xuất sản phẩm lưu progress, tùy chọn tự phát và phiên bản Welcome theo tài khoản. API suy owner từ phiên xác thực và cô lập từng owner. Không đưa dữ liệu sức khỏe vào progress hoặc log. SkyStory không thay onboarding ba video, kinh tế, tiến độ World hay điều kiện mở vùng.
- Tiêu chí nghiệm thu và đường dẫn ảnh nằm trong [checklist pha 1](../reports/SKYSTORY-2026-11-28-PHASE-1-ACCEPTANCE.md).

## Hệ thị giác

| Thành phần | Thiết kế đề xuất |
| --- | --- |
| Màu | Navy #111C3A cho header và CTA, navy sâu #0B142B cho viền trong, gold #E2B96F và #F5DB96 cho cạnh bắt sáng, cream #FFF0D2 cho nội dung, mực #2E1B31 cho chữ. Xác minh tương phản trên bản render và ở trạng thái pressed, disabled, focus. |
| Chữ | Dùng Spectral SemiBold/Bold đề xuất cho tiêu đề và Be Vietnam Pro cho nội dung và player. Mốc portrait 24–28 cho title, 17–20 cho card/chapter, 14–16 cho body và 12–14 cho metadata. Kiểm glyph tiếng Việt và font fallback. Tên dài xuống dòng có chủ đích. |
| Khung và nút | Viền vàng nổi, góc lá và texture giấy nhẹ. Atlas sau khi nhập chỉ tạo lớp trang trí, bỏ nhận pointer/focus. Nút, nhãn, slider, menu và toggle là control thực. Không cắt nguyên màn storyboard làm giao diện. |
| Kích thước | Lề khoảng 16 dp; nhịp 8/12/16/24 dp. Back, Close, Play/Pause, Next, Fullscreen, menu track và toggle tối thiểu 44×44 dp native hoặc 44×44 CSS px Web. Ngưỡng tương phản mục tiêu 4,5:1 với chữ thường, 3:1 với chữ lớn và ranh giới control. |

## Bố cục và hành vi

| Màn | Portrait 390×844 | Landscape 844×390 |
| --- | --- | --- |
| Welcome Lumi | Header navy, Back phía trái. Cảnh đêm và Lumi là hai lớp độc lập. Panel cream có lời mời, Close và nút mở thư viện. | Hero hoặc Lumi ở một bên, panel cream ở bên còn lại. Nội dung dài cuộn. CTA và Close luôn tiếp cận được. |
| Thư viện Maren | Hero nếu được cấp. Card cream có cover, tên, số chương và trạng thái theo dữ liệu. Card mở chi tiết; nút Tiếp tục riêng mở chương đang lưu và chỉ thực hiện một hành động. | Hero gọn hoặc cột trái; danh sách cuộn ở cột phải. Tên dài và CTA vẫn đọc được. |
| Chi tiết và player | Poster/video 16:9, Back, tên truyện/người kể, CTA phát/tiếp tục, chapter rows, tùy chọn tự phát. Điều khiển nằm trong player. | Video và điều khiển bên trái, chapter rows cuộn bên phải nếu đủ rộng. Fullscreen có lối thoát, giữ tỷ lệ và thời điểm. |

- Áp safe-area cả bốn cạnh, gồm notch phía cạnh ngang và vùng gesture dưới. Back hệ thống và Back trên màn thống nhất. Back từ fullscreen trở về player cùng thời điểm; Back khỏi player dừng audio trước khi trả về chi tiết hoặc thư viện. Menu track đóng về nút mở.
- Chapter row có tên, trạng thái chưa xem/đang xem/hoàn thành và tiến độ thực. Chương hiện tại có nhãn và chỉ báo, chương hoàn thành có chữ hoặc dấu kiểm, chương thiếu media có lý do hoặc cách thử lại. Chỉ ghi hoàn thành khi player nhận sự kiện kết thúc hợp lệ của chương hiện tại. Nghe lại bắt đầu từ 0 và giữ dấu hoàn thành.
- Player có Play/Pause, elapsed/duration, seek nếu được hỗ trợ, Back, Next, fullscreen nếu có và giọng đọc/phụ đề nếu khả dụng. Next bị vô hiệu khi chương kế trực tiếp không khả dụng. Chương mới bắt đầu tại 0, chương đang dở tiếp tục từ progress xác nhận. Khi trở lại thư viện, khôi phục focus và vị trí cuộn.
- Thứ tự focus theo thứ tự đọc. Tiêu đề, điều khiển, tiến độ, trạng thái đã chọn và các nhãn accessibility dùng locale. Seek có thể thao tác bằng bàn phím/screen reader hoặc control thay thế. Không thông báo mỗi giây. Hỗ trợ chữ phóng to 200%, reduce motion và phụ đề trên scrim có khoảng cách với controls.

## Fallback và phục hồi

| Tình huống | Thiết kế |
| --- | --- |
| Đang tải | Skeleton giữ kích thước card/ảnh. Thông báo loading một lần. Back vẫn dùng được. |
| Không có truyện/chương | Empty state đã dịch, khác mất mạng. Cho quay lại hoặc thử lại nếu phù hợp. |
| Thiếu hoặc lỗi cover/poster | Cover mặc định của thư viện và poster 16:9 mặc định của player. Giữ tên bằng text thật, tránh screen reader đọc lặp ảnh trang trí. File mặc định chưa được duyệt. |
| Media buffering/lỗi | Giữ progress gần nhất đã xác nhận; báo lỗi, Thử lại, Back. Không tự chạy chương kế tiếp khi lỗi. |
| Bản dịch, voice hoặc phụ đề thiếu | Chọn theo quy tắc locale dưới. Thiếu giọng không chặn video gốc. Lỗi subtitle không chặn playback; chỉ hiển thị track khả dụng và nhãn ngôn ngữ thực tế. |

## Đa ngôn ngữ và schema logic

Schema này là **đề xuất thiết kế**, chưa phải API hoặc migration đã duyệt. ID và thứ tự không phụ thuộc locale. Locale dùng mã chuẩn hóa, hỗ trợ vi, en và mở rộng. UI copy/accessibility nằm trong kho UI translations. Metadata/content nằm trong bản ghi dịch theo locale, không hardcode text tiếng Việt vào UI, seed code hoặc JSX. Ví dụ tiếng Việt trong tài liệu và ảnh là mô tả kiểm thử.

| Record | Trường tối thiểu |
| --- | --- |
| Catalog và Catalog translation | Catalog có catalogId, thứ tự storyId, defaultLocale và trạng thái publish. Bản dịch khóa catalogId + locale, chứa title, intro, hero override/alt nếu có. |
| Story và Story translation | Story có storyId, catalogId, thứ tự, cover/poster mặc định. Bản dịch khóa storyId + locale, chứa title, summary, narratorDisplayName, cover/poster override hoặc alt nếu có. |
| Chapter và Chapter translation | Chapter có chapterId, storyId, thứ tự, defaultMediaId. Bản dịch khóa chapterId + locale, chứa title, mô tả hoặc transcript reference và alt nếu có. |
| Media | Media có mediaId, chapterId, video mặc định, originalAudioLocale nếu biết, mime/stream type, duration và phiên bản timeline. Audio rendition có locale, embedded track ID hoặc voice URL và timeline. Subtitle rendition có locale, URL, format VTT/SRT, loại subtitle/caption và timeline. Video override liên kết cùng chapter. |
| Progress đề xuất | Theo hợp đồng Data dự thảo, owner suy từ phiên, chapterId, timelineRevision, positionMs, completedAt, updatedAt và revision. Mốc cũ được bảo toàn nếu timeline mới chưa có mapping. Locale và lựa chọn phụ đề là preference, không dùng làm khóa progress. |

1. **Bản dịch.** Dò locale app hiện tại, tiếp theo locale ngôn ngữ gốc nếu khác, rồi en, rồi vi và loại trùng. Ví dụ vi-VN → vi → en; fr-CA → fr → en → vi. Chọn một bản dịch đã publish có trường lõi đầy đủ cho từng Catalog, Story và Chapter. Nội dung publish có ít nhất một bản dịch dùng được ở en hoặc vi, mục tiêu ra mắt có cả hai. Nhãn locale thực tế đi cùng dữ liệu. Nếu không có record hợp lệ, dùng trạng thái đã dịch báo thiếu bản dịch hoặc nội dung không khả dụng. Không hiện khóa dịch, nhãn trống hoặc nội dung của truyện khác.
2. **Âm thanh.** Ưu tiên track khả dụng người chơi chọn, hoặc track khớp locale app/locale ngôn ngữ gốc nếu chưa có lựa chọn. Thiếu lồng tiếng tương ứng thì phát **video mặc định với âm thanh gốc**, vẫn hiển thị metadata đã dịch và phụ đề nếu có. Gắn nhãn âm thanh gốc và locale thực nếu khác ngôn ngữ app. Không suy từ fallback metadata rằng có giọng tương ứng. Voice URL rời phải đồng bộ pause, seek, buffer và timing, tránh phát cả hai tiếng. Nếu nền tảng không hỗ trợ, chỉ đưa vào menu rendition lồng tiếng đã được kiểm.
3. **Phụ đề.** Ưu tiên tùy chọn đã lưu kể cả Tắt, rồi đề xuất app locale/locale ngôn ngữ gốc → en → vi. Hiển thị locale đang bật, tránh bật ngầm tiếng khác. Cho dùng metadata và phụ đề VI với video gốc EN khi thiếu voice VI. VTT/SRT là định dạng đầu vào theo locale. Theo dự thảo kiến trúc, chuẩn hóa SRT sang VTT khi publish, bảo toàn timestamp và nội dung, rồi kiểm cue trên từng player hỗ trợ.
4. **Đổi locale khi đang xem.** Giữ chapter, progress và Play/Pause. Cập nhật nhãn và track khả dụng. Đổi track đồng timeline giữ vị trí; timeline khác cần mapping đã duyệt hoặc xác nhận điểm bắt đầu. Khi lỗi khôi phục, không ghi đè progress cũ bằng 0.

## Hình mẫu, file hiện có và phụ thuộc

| Hạng mục | Phân loại | Cách dùng |
| --- | --- | --- |
| codex-clipboard-7319dbd6-a8f3-4cff-9957-81ae8fea4e2e.png | Storyboard tại E:/Cache/Temp, ngoài repo | Ba màn Welcome, thư viện Maren và detail/player. Chữ, CTA và tiến độ minh họa. Hero Maren, cảnh riêng và cover cần bàn giao riêng. |
| codex-clipboard-c96df2b5-766f-4bfd-bc55-2af9c4b2626b.png | Atlas tại E:/Cache/Temp, ngoài repo | Nền nút navy, frame cream, Back/Close/Play/Pause/Complete/Fullscreen/Next. Nhập khi quyền dùng, crop, alpha và kích thước an toàn đã xác nhận. |
| codex-clipboard-21d9bb89-2d97-46a6-bbb9-648d0a5f2d7c.png | Ảnh Lumi riêng tại E:/Cache/Temp, ngoài repo | Storyboard dùng pose khác. PM chốt pose Welcome và bản nhập. |
| Sprite/font repo | File track Git | healthclues-mobile/assets/game/ui/lumi_fox_clean.png, lumi_fox_transparent.png, lumi_full.png; references/lumi.png là ảnh tham khảo hiện có. Font Spectral và Be Vietnam Pro trong healthclues-mobile/assets/fonts/. Sprite hiện có là lựa chọn dự phòng cần duyệt, không đồng nhất với attachment mới. |
| Media repo | File track Git, thuộc onboarding | healthclues-mobile/assets/videos/story_intro_*.mp4 là video onboarding, chưa được duyệt làm truyện. Chưa xác nhận media SkyStory, cover/poster mặc định, voice URL hoặc caption riêng SkyStory. |

- **PM/Product** duyệt lối vào, tên hiển thị theo locale, pose Lumi, quyền dùng art, media và phạm vi progress; chốt khác biệt giữa flow landmark trong planning packet và trình chọn hai lối trong Product spec, cùng nhịp checkpoint 10 giây trong Product và 15 giây trong Architecture.
- **Content/Media** bàn giao manifest ID, bản dịch và phê duyệt theo locale, cover/poster, video mặc định, voice/caption và timeline. Cần ca QA thiếu lồng tiếng nhưng có bản dịch và phụ đề.
- **Mobile Frontend/Tech Lead** xác minh player, khả năng track, SRT/VTT, fullscreen và accessibility trên Web/native. Xem xét tái dùng useLocale, MASCOT_SPRITES và safe-area hiện có. Theo dự thảo kiến trúc, spike expo-video theo SDK hiện tại trước khi chọn player. expo-av hiện dùng cho BGM. Xác minh global mute, background, khôi phục BGM sau thoát và signed HTTPS Range/CORS.
- **Backend/Data** review schema, quyền, lưu progress theo owner và cung cấp staging Auth/API/DB thật. **QA** chạy checklist trên đúng artifact, lưu ảnh và trace theo đường dẫn đã chốt.

- Tài liệu đối chiếu gồm [Product spec](../../SkyStory/PRODUCT_SPEC.md), [Architecture](../../SkyStory/ARCHITECTURE.md) và [schema logic TSK-0011](SKYSTORY_SCHEMA.md).
