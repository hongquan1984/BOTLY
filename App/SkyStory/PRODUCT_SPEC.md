# SkyStory · Đặc tả Product pha 1

**SS-PD-001 · 28/11/2026 · Sẵn sàng review thiết kế.** Phạm vi là mobile portrait và đường vào từ Nhà Kiến Thức. Schema, quy tắc và ca nghiệm thu dưới đây là đề xuất triển khai. Chưa có ứng viên runtime.

## Người chơi và đường vào

**SkyStory** là tên nội bộ. Tên hiển thị trong `vi` và `en` là **Sky Stories**, theo ảnh mẫu. Dùng bản địa hóa hiện có của app để đọc ngôn ngữ. Duy trì đúng tám vùng, landmark ID, đường tiếp cận và trạng thái mở vùng hiện có.

1. Từ World, tới **Nhà Kiến Thức** và mở điểm tương tác. Một trình chọn tại địa danh cho hai đường rõ ràng: **Sky Stories** và **Kiến thức cơ thể**. Nút Sky Stories mở lời chào Lumi. Nút còn lại mở đúng trải nghiệm Kiến thức hiện tại.
2. **Welcome Lumi.** Lần đầu theo tài khoản và phiên bản lời chào, hiện Lumi cùng lời mời vào thư viện. **Vào thư viện** đánh dấu đã xem và mở thư viện. Đóng hoặc Back quay về trình chọn ở World và lần sau vẫn hiện lời chào nếu chưa xác nhận. Người đã xác nhận vào thẳng thư viện. Nếu ghi dấu đã xem lỗi, vẫn mở thư viện và cho phép thử lưu lại.
3. **Thư viện.** Maren · Người Giữ Truyện dẫn vào danh sách. Mỗi truyện hiển thị bìa, tên và số chương khả dụng. Có **Nghe tiếp** nếu còn một chương chưa hoàn thành có vị trí lưu. Cả thẻ và CTA đều mở chi tiết; vào màn hình vẫn tạm dừng. Không phát nhạc, voice hay video chỉ vì mở thư viện hoặc chi tiết.
4. **Chi tiết truyện và player.** Hiện poster/player, tiêu đề, người kể, mô tả nếu có, chương theo thứ tự, trạng thái và công tắc tự phát. **Bắt đầu** chọn chương khả dụng đầu tiên. **Nghe tiếp** mở chương đang dở đúng mốc đã lưu khi bấm phát. Chạm chương khác để chọn và phát chương đó. Truyện một chương dùng cùng màn hình. Back từ player toàn màn hình trở về chi tiết; Back từ chi tiết trở về thư viện tại vị trí cuộn cũ; Back từ thư viện trở về Nhà Kiến Thức và giữ vị trí trong World.

### Bảo vệ lối vào Kiến thức cũ

Source hiện tại có World 2.5D `knowledge` gọi `onOpenBodyScience`, và World 3D có `OPEN_KNOWLEDGE_LIBRARY` cùng `OPEN_BODY_SCIENCE` đang dẫn tới `BodyScienceLibraryModal`. Khi thêm trình chọn chỉ dùng danh tính điểm vào Nhà Kiến Thức được xác nhận cho từng renderer. Các shortcut, event `OPEN_BODY_SCIENCE_MODAL`, deep link và action khoa học cơ thể tiếp tục gọi modal cũ. Thêm lựa chọn Sky Stories cho đúng renderer đang dùng. Renderer chưa được tích hợp giữ đường cũ. Nếu cờ Sky Stories tắt, địa danh mở Kiến thức như trước. Lỗi catalog Sky Stories vẫn cho người chơi quay lại truy cập Kiến thức.

## Chương, tiến độ và tự phát

- Tất cả chương đã publish và khả dụng đều mở ngay, theo `order`. Người chơi có thể chọn chương sau, nghe lại hoặc bỏ dở. Chapter draft/archived bị lọc khỏi catalog. Chapter đã publish nhưng media tạm lỗi có nút thử lại, không khóa chương kế. Không có khóa bằng Xu, EXP, nhiệm vụ hoặc yêu cầu xem đủ. Hoàn thành và xem lại không cấp thưởng hay sửa tiến độ Kiến thức cũ.
- Trạng thái hiển thị gồm **Chưa nghe**, **Đang nghe**, **Đã hoàn thành** và **Tạm thời chưa phát được**. Chỉ event player kết thúc media hợp lệ trên chapter đang phát mới đánh dấu hoàn thành. Pause, exit, lỗi, đổi locale hoặc đổi chapter không hoàn thành chương. Seek đến cuối rồi nhận event kết thúc cũng được tính, vì completion chỉ là dấu theo dõi cá nhân.
- Resume lưu mốc theo chapter cho tài khoản hiện tại. Cập nhật định kỳ khoảng 10 giây khi phát và thử lưu ngay khi pause, seek hoàn tất, rời màn hình hoặc background. Chương mới bắt đầu từ 0. Chương đã xong hiển thị **Nghe lại**, phát lại từ đầu khi chọn, và giữ dấu hoàn thành. Màn chi tiết chọn chương khả dụng đang dở gần nhất; nếu không có, chọn chương khả dụng chưa hoàn thành đầu tiên. Khi tất cả đã xong, cho nghe lại từ chương đầu. Đổi locale không tạo bản ghi progress mới.
- **Tự phát chương tiếp theo** mặc định tắt. User bật thì tiến trình và cài đặt đi cùng tài khoản. Chỉ tự phát sau khi một chương kết thúc trong phiên đang phát do người dùng khởi động, app còn foreground, và chapter kế tiếp theo thứ tự phát được. Dừng tại chương cuối hoặc chương kế tạm lỗi. Nếu hệ điều hành chặn autoplay, hiện **Phát chương tiếp theo** và giữ yên. Pause/background/đóng không khởi động phát mới.

## Nội dung và schema logic

Mỗi thư mục trực tiếp dưới thư mục content là một truyện. Manifest thư mục khai báo toàn bộ chapter. Pipeline nội dung phát hiện thư mục và tạo index/catalog có phiên bản. App đọc index và render theo dữ liệu. Thêm truyện hoặc chương chỉ cần thêm/chỉnh manifest và asset rồi publish catalog; không đăng ký route, import, nhãn hoặc chapter trong UI. Bản có ID trùng, đường dẫn thoát thư mục, thứ tự trùng, metadata bắt buộc thiếu hoặc media không hợp lệ bị từ chối trước publish. Một lỗi cập nhật không thay catalog hợp lệ đang phục vụ.

| Thực thể | Trường và ràng buộc thiết kế |
| --- | --- |
| Catalog index | `schemaVersion`, `catalogVersion`, `availableLocales[]`, `localized[]` với `locale` và nhãn/giới thiệu biên tập nếu có, `stories[]` chứa tham chiếu manifest đã publish. Locale là mã BCP 47 có thể mở rộng. |
| Story manifest | `storyId` ổn định, `order`, `revision`, `status`, `localized[]` có `locale,title,summary,narratorCredit,coverAlt` và `coverRef?`, `defaultCoverRef`, `chapters[]` ít nhất một mục. |
| Chapter | `chapterId` ổn định trong truyện, `order`, `status`, `mediaRevision`, `timelineId`, `durationMs`, `localized[]` có `locale,title,summary?,posterAlt`; `defaultVideo` chứa `ref,audioLocale?,posterRef?`; `audioVariants[]` theo `locale` với `audioTrackId`, `voiceUrl` hoặc bản video có tiếng lồng; `subtitles[]` có `locale,ref,format` (`vtt` hoặc `srt`), và `timelineId`. |
| Progress của owner | Khóa `ownerId,storyId,chapterId`; `positionMs,mediaRevision,timelineId,completedAt?,updatedAt,revision`. Prefs theo owner gồm `autoplayNext` và `welcomeVersionSeen`. Owner lấy từ phiên xác thực; client gửi intent và vị trí, không gửi owner có hiệu lực xác thực. Không lưu lịch sử nghe chi tiết hoặc dữ liệu sức khỏe. |

Manifest có tối thiểu một block metadata hoàn chỉnh bằng `en` hoặc `vi` cho mỗi truyện và chapter đã publish; mục tiêu phát hành đầu là có cả hai locale. Mỗi bảng dịch hoặc asset locale thuộc nội dung biên tập. UI chỉ dùng khóa bản địa hóa, kể cả accessibility label, pluralization, lỗi và thông báo fallback. Chuỗi dưới đây là đầu vào để biên tập bản dịch, không nhúng trong component hay dùng nội dung ảnh làm chữ hiển thị.

### Locale, voice và phụ đề

- Với mỗi block metadata, thử locale app chính xác → locale gốc của app (ví dụ `vi-VN → vi`) → `en` → `vi`, bỏ giá trị trùng. Chọn một block đầy đủ cho mỗi cấp catalog/story/chapter, tránh trộn tiêu đề và mô tả trong cùng block. Wrapper UI vẫn dùng ngôn ngữ app qua localization hiện có. Thêm bảng locale dữ liệu không đòi sửa renderer; để người dùng chọn locale chưa có trong app, cần bàn giao phần cấu hình localization của app.
- Audio chọn bản khớp locale app chính xác hoặc locale gốc. Nếu thiếu lồng tiếng hoặc track lỗi, chạy video/âm thanh mặc định của chapter và vẫn giữ metadata đã dịch cùng mọi phụ đề phù hợp. Hiện nhãn nguồn audio khi khác ngôn ngữ app. Không phát đồng thời giọng mặc định và voice riêng. Nếu dùng voice URL, track cần đồng bộ phát, pause, seek và có khả năng thay thế giọng gốc. Nếu player không hỗ trợ trộn/đồng bộ đáng tin cậy, dependency media là bản video đã mux tiếng; trong lúc thiếu bản đó dùng video mặc định.
- Phụ đề chọn riêng theo chuỗi locale app → locale gốc → en → vi. Cho tắt hoặc chọn một track sẵn có, hiển thị đúng tên ngôn ngữ track. Nếu không có track thì ẩn chọn phụ đề hoặc hiển thị trạng thái không có; phụ đề lỗi không chặn video. Chấp nhận đầu vào .vtt/.srt theo locale. Pipeline được chuẩn hóa sang dạng player hỗ trợ, giữ timestamp và nội dung. Không dùng phụ đề của timeline khác.
- Chuyển audio/locale dùng lại vị trí khi media cùng timeline hoặc có mapping được duyệt. Nếu phiên bản mới có timeline khác và thiếu mapping, hiện thông báo và bắt đầu phiên bản đó từ 0 khi người dùng xác nhận phát. Giữ trạng thái completed theo chapter; không ghi đè mốc cũ chỉ vì mở bản dịch.

### Ghi và khôi phục tiến độ

API tiến độ đề xuất chỉ đọc/ghi dữ liệu của tài khoản đã xác thực, kiểm chapter hợp lệ và giới hạn vị trí theo thời lượng. Completion giữ nguyên khi replay. Ghi lại cùng request không nhân thay đổi. Từ chối ghi với revision đã cũ khi hai thiết bị cùng phát, lấy lại tiến độ mới nhất và cho thiết bị đang xem tiếp tục ở vị trí đang phát. Lần lưu sau chỉ chạy sau khi đồng bộ revision. Seek lùi do người dùng thực hiện vẫn lưu được với revision mới. Khi hết phiên, yêu cầu đăng nhập lại theo lối hiện có. Không suy diễn bản ghi của tài khoản khác từ cache.

## Copy và trạng thái mobile

| Ngữ cảnh | `vi` | `en` |
| --- | --- | --- |
| Tên, lựa chọn cũ | Sky Stories · Kiến thức cơ thể | Sky Stories · Body Science |
| Lumi | Chào bạn, mình là Lumi! Bà Maren đang đợi trong thư viện. | Hi, I’m Lumi! Maren is waiting in the library. |
| CTA welcome | Vào thư viện | Enter the library |
| Maren | Maren · Người Giữ Truyện. Bạn muốn nghe chuyện nào tối nay? | Maren · Story Keeper. What would you like to hear tonight? |
| Điều khiển | Bắt đầu · Nghe tiếp · Nghe lại · Tự phát chương tiếp theo · Phụ đề | Start · Resume · Replay · Autoplay next chapter · Subtitles |
| Loading | Đang mở thư viện… / Đang tải chương… | Opening the library… / Loading chapter… |
| Catalog rỗng hợp lệ | Thư viện chưa có truyện. Bạn có thể quay lại Nhà Kiến Thức. | There are no stories in the library yet. You can return to the Knowledge House. |
| Catalog/media lỗi | Chưa tải được thư viện. / Chưa phát được chương này. Thử lại | Couldn’t load the library. / Couldn’t play this chapter. Try again |
| Offline | Bạn đang ngoại tuyến. Kết nối lại để phát chương. | You’re offline. Reconnect to play this chapter. |
| Audio fallback | Âm thanh gốc · {ngôn ngữ} | Original audio · {language} |
| Save lỗi hoặc offline | Chưa đồng bộ vị trí nghe. | Listening position hasn’t synced yet. |

Loading có nút Back hoạt động và giữ layout. Error có **Thử lại** ngay tại thư viện hoặc chapter hiện tại, giữ cuộn/selection/mốc trước lỗi. Empty chỉ xuất hiện khi catalog hợp lệ trả danh sách rỗng. Offline có thể xem metadata hợp lệ đã cache; không hứa tải video để xem offline trong pha 1. Nếu đang xem khi mất mạng, giữ mốc chưa đồng bộ của owner trong phiên và thử lại khi kết nối về. Nếu đóng app trước khi đồng bộ, lần sau mở dùng mốc server gần nhất. Lỗi ảnh bìa dùng placeholder cùng kích thước, giữ tiêu đề đọc được.

## Tham khảo visual và nghiệm thu

Ảnh ba màn hình định hình header navy viền vàng, cảnh mưa và nhà kính ở welcome, lời chào Lumi trên nền giấy, chân dung Maren và thẻ truyện có bìa, cùng player phía trên chương. Artwork Lumi riêng là tham khảo nhân vật ưu tiên. Bộ khung/icon vàng là asset tham khảo; các nhãn, dấu hoàn thành, thanh progress, thời lượng và công tắc render theo trạng thái thật. Tên truyện và số chương trong mockup chỉ là nội dung minh họa cho đến khi Content xác nhận manifest, bản dịch và quyền media.

[Mockup ba màn](<E:/Cache/Temp/codex-clipboard-7319dbd6-a8f3-4cff-9957-81ae8fea4e2e.png>) · [Khung và icon](<E:/Cache/Temp/codex-clipboard-c96df2b5-766f-4bfd-bc55-2af9c4b2626b.png>) · [Artwork Lumi](<E:/Cache/Temp/codex-clipboard-21d9bb89-2d97-46a6-bbb9-648d0a5f2d7c.png>).

| ID | Ca nghiệm thu và kết quả cần quan sát |
| --- | --- |
| SS-01 · World và hồi quy | Trên mobile portrait, tiếp cận cùng landmark từ World, mở Sky Stories rồi Back về đúng điểm. Mở Kiến thức cơ thể từ địa danh và shortcut cũ; modal và dữ liệu Kiến thức vẫn mở. Mô phỏng feature flag tắt, catalog lỗi và thử lại. |
| SS-02 · Welcome và navigation | Tài khoản mới thấy Lumi, vào thư viện, mở truyện, chọn chapter, Back theo từng cấp. Tài khoản đã xác nhận vào thẳng thư viện. Đóng welcome chưa xác nhận giữ welcome cho lần sau. Không có playback tự khởi động. |
| SS-03 · Content data | Publish thử một thư mục một chương và một thư mục nhiều chương trên staging. Cả hai xuất hiện và phát đúng thứ tự mà không có diff UI. Fixture trùng ID, chapter thiếu media hoặc path sai bị chặn; draft không hiện; catalog đang dùng vẫn mở. |
| SS-04 · Locale | Kiểm `vi`, `en`, `vi-VN` và một locale thử thiếu nội dung. Quan sát thứ tự locale app → ngôn ngữ gốc → en → vi, số chương bản địa hóa, glyph đầy đủ và không có nhãn tiếng Việt gắn cứng trên UI tiếng Anh. Đổi locale giữ story/chapter và mốc nghe. |
| SS-05 · Audio/subtitle | Có voice locale thì chọn đúng track, audio mặc định không phát chồng. Bỏ voice `vi` thì video gốc phát, chữ `vi` và phụ đề `vi` vẫn có. Bỏ phụ đề `vi` thì thử en/vi theo chuỗi thực tế, có thể tắt. Kiểm sample đầu vào .vtt và .srt, pause/seek đồng bộ, track lỗi không làm crash hay phát chương khác. |
| SS-06 · Resume/completion | Phát, seek, pause, đóng hoặc background, mở lại đúng chapter và mốc đã đồng bộ với sai số player ≤2 giây sau thao tác pause. Đổi thiết bị cùng owner đọc được mốc. End đánh dấu hoàn thành, replay giữ dấu, owner khác không đọc được dữ liệu. Ghi lặp hoặc revision cũ không làm mất mốc mới. |
| SS-07 · Tự phát | Mặc định tắt. Với hai chương khả dụng, bật thì chuyển đúng một lần sau end. Tắt, pause, chapter kế lỗi, app background, chapter cuối hoặc player chặn đều có hành vi đã nêu. Không cộng Xu/EXP. |
| SS-08 · Rỗng/lỗi/offline | Chạy catalog rỗng, timeout, media lỗi, offline cache/no cache, phụ đề lỗi và mất mạng khi lưu. Copy đúng và không nhầm loading với empty; thử lại tại nơi đang xem; có thể quay về World và mở Kiến thức cũ. |
| SS-09 · Portrait và accessibility | Trên iOS và Android ở 360×640, 390×844, mở đủ ba màn, bật font lớn, kiểm safe area, vuốt/cuộn, Back hệ thống, focus và screen reader. Mỗi CTA/điều khiển tối thiểu 44×44 dp, icon có tên, trạng thái không chỉ dựa vào màu. Poster/khung giữ tỷ lệ, danh sách cuộn tới chương cuối. Chụp welcome, thư viện, chi tiết/player và lỗi ở cả `vi`/`en`. |

## Dependency và bàn giao

- **PM/Tech Lead** xác nhận mapping Nhà Kiến Thức cho 2.5D/3D, cờ triển khai, schema/pipeline manifest, API owner scope và quy tắc đồng bộ trước khi giao source. Ranh giới này không tái sử dụng ghi chú sức khỏe hoặc bảng reward.
- **Content/Localization** bàn giao ít nhất một truyện một chương và một truyện nhiều chương, metadata vi/en, quyền ảnh/video/audio, subtitle locale, timeline và bản dịch các khóa UI. Không mặc định các video onboarding hiện có là chapter. Xác nhận quyền sử dụng và hình rời của Lumi, Maren, bìa và khung.
- **Mobile** thẩm định player theo SDK Expo mà repo đang dùng, chứng minh audio track/voice, subtitle, seek/resume, audio focus và background trên iOS/Android trước khi chọn giải pháp. **QA** giữ evidence riêng cho validator/catalog, API owner, Web nếu được hỗ trợ, và native portrait. Fixture local giúp test luồng, nhưng release cần nội dung được cấp quyền và runtime xác thực.
