import type { Locale } from "@/localization";
import type { FiveElement, OracleProfile } from "./baziMobileEngine";

export interface NapAmCodexEntry {
  imageryVi: string;
  imageryEn: string;
  essenceVi: string;
  essenceEn: string;
  lessonVi: string;
  lessonEn: string;
}

export const NAP_AM_CODEX: Record<string, NapAmCodexEntry> = {
  "Hải Trung Kim": {
    imageryVi: "Vàng ngọc trầm tích sâu dưới đáy đại dương — bề ngoài tĩnh lặng khó dò, nhưng nội tâm chất chứa giá trị bền lâu và ý chí âm thầm.",
    imageryEn: "Gold treasured deep beneath ocean currents — outwardly calm and understated, inwardly holding enduring worth and quiet resolve.",
    essenceVi: "Người mang mệnh Hải Trung Kim không thích phô trương ồn ào. Càng trải qua tôi luyện của thời gian, bản lĩnh và uy tín càng sáng rõ như bảo vật được gạn lọc từ sóng gió.",
    essenceEn: "You rarely boast before proving your worth. Like deep-sea gold, time and pressure refine your quiet credibility into lasting authority.",
    lessonVi: "Đừng để sự kín đáo biến thành khép kín; hãy chủ động chia sẻ góc nhìn đúng lúc để quý nhân dễ nhận ra tài năng của bạn.",
    lessonEn: "Do not let discretion harden into isolation; voice your insight deliberately so allies can recognize and back your strengths.",
  },
  "Kiếm Phong Kim": {
    imageryVi: "Thép rèn thành lưỡi kiếm bén — sắc sảo, thẳng thắn, phân minh trắng đen và dám cắt đứt do dự.",
    imageryEn: "Tempered sword-edge steel — sharp, principled, candid, and unafraid of decisive cuts.",
    essenceVi: "Khí chất tiên phong, chịu áp lực giỏi, nhìn thẳng bản chất vấn đề. Khi đặt vào môi trường thử thách cao, tài năng bộc lộ mạnh nhất.",
    essenceEn: "Trailblazing discipline that thrives under high stakes and spots the root cause rapidly.",
    lessonVi: "Lưỡi kiếm càng sắc càng cần vỏ bọc nhu hòa; giữ lời nói ôn tồn sẽ thu phục nhân tâm lâu dài.",
    lessonEn: "Sheathe sharp candor with diplomatic patience so allies rally around your standards willingly.",
  },
  "Bạch Lạp Kim": {
    imageryVi: "Vàng nến đang trong lò nung luyện — linh hoạt, tinh tế, cần môi trường ấm áp để định hình thành khí cụ quý.",
    imageryEn: "Molten candle gold — sensitive, refined, flourishing when shaped by steady mentorship.",
    essenceVi: "Thông minh, nhạy cảm với cơ hội mới, dễ thích nghi nhưng cần mục tiêu nhất quán để không bị phân tán.",
    essenceEn: "Agile and perceptive toward emerging paths, thriving once anchored to one long-horizon craft.",
    lessonVi: "Kiên định đi hết một chặng đường thay vì đổi hướng quá sớm khi chưa đủ lửa.",
    lessonEn: "Commit fully through the tempering phase instead of pivoting before results solidify.",
  },
  "Sa Trung Kim": {
    imageryVi: "Vàng ròng ẩn lẫn trong bãi cát dài — mộc mạc chân thành, càng đãi lọc qua thử thách càng lộ chân giá trị.",
    imageryEn: "Pure gold resting in alluvial sand — humble on the surface, revealed unmistakably through steady sifting.",
    essenceVi: "Sống thực tế, biết tích tiểu thành đại, không ngại việc khó và dễ tạo niềm tin bền chặt với cộng sự.",
    essenceEn: "Practical, patient, and trustworthy—building durable wealth and reputation brick by brick.",
    lessonVi: "Chọn đúng cộng đồng và môi trường biết trân trọng năng lực thật để không bị chôn vùi dưới việc vặt.",
    lessonEn: "Choose circles that reward substance so routine busywork never buries your core talent.",
  },
  "Kim Bạch Kim": {
    imageryVi: "Vàng khối tinh luyện nguyên chất — thanh cao, tự trọng, cầu toàn và tôn thờ chuẩn mực minh bạch.",
    imageryEn: "Refined bullion gold — dignified, principled, protective of honor and clean standards.",
    essenceVi: "Gu thẩm mỹ và tiêu chuẩn sống cao, hành xử đàng hoàng, có sức ảnh hưởng tự nhiên trong tập thể.",
    essenceEn: "High personal standards, natural poise, and quiet magnetism in leadership.",
    lessonVi: "Cho phép bản thân và người thân có khoảng thở trước những sai số nhỏ trong đời sống thường nhật.",
    lessonEn: "Leave generous breathing room for human imperfection in daily relationships.",
  },
  "Thoa Xuyến Kim": {
    imageryVi: "Trang sức vàng ròng tinh xảo — thanh lịch, khéo léo ngoại giao, tỏa sáng trong những vai trò kết nối và cố vấn.",
    imageryEn: "Artisan filigree gold — graceful, diplomatic, shining brightest in curation, beauty, and advisory.",
    essenceVi: "Tinh tế trong giao tiếp, chú trọng hình thức lẫn chiều sâu, dễ tạo thiện cảm ngay từ lần đầu gặp gỡ.",
    essenceEn: "Polished presence and emotional intelligence that naturally open refined doors.",
    lessonVi: "Nuôi thêm nội lực thực chiến bên cạnh vẻ ngoài chỉn chu để đứng vững khi sóng gió ập đến.",
    lessonEn: "Back refined presentation with resilient contingency planning when storms test comfort.",
  },
  "Đại Lâm Mộc": {
    imageryVi: "Cổ thụ rừng già tán rộng — bao dung, nghĩa khí, che chở người xung quanh và tầm nhìn vươn xa.",
    imageryEn: "Canopy forest oak — generous, honorable, protective of community and long-term growth.",
    essenceVi: "Trái tim ấm, có trách nhiệm với gia đình và tập thể, càng nhiều tuổi càng vững rễ thành chỗ dựa tin cậy.",
    essenceEn: "Warm sense of duty whose steadiness deepens with every decade of experience.",
    lessonVi: "Học cách nói 'không' đúng lúc để không kiệt sức vì ôm đồm gánh vác thay người khác.",
    lessonEn: "Set kind boundaries so carrying others' burdens never drains your own roots.",
  },
  "Dương Liễu Mộc": {
    imageryVi: "Cành liễu mềm mại trước gió — uyển chuyển, tài hoa, giao tiếp khéo léo và thích nghi nhanh với biến động.",
    imageryEn: "Supple willow by the stream — artistic, adaptable, graceful even in shifting winds.",
    essenceVi: "Giàu cảm xúc, tinh ý, giỏi thuyết phục bằng sự mềm mỏng hơn là đối đầu trực diện.",
    essenceEn: "High social fluidity that persuades through empathy rather than rigid force.",
    lessonVi: "Giữ lập trường cốt lõi vững vàng để không bị hoàn cảnh cuốn trôi khỏi mục tiêu lớn.",
    lessonEn: "Anchor core convictions firmly so adaptability never blurs long-term direction.",
  },
  "Tùng Bách Mộc": {
    imageryVi: "Cây tùng bách trên vách đá sương gió — khí tiết bền bỉ, càng gặp nghịch cảnh càng đứng thẳng vững vàng.",
    imageryEn: "Highland pine in winter frost — unyielding integrity that matures stronger through hardship.",
    essenceVi: "Trung thực, kiên cường, giữ lời hứa đến cùng và thường gặt thành công muộn nhưng cực kỳ chắc chắn.",
    essenceEn: "Steadfast loyalty and endurance that build late-blooming yet unshakable mastery.",
    lessonVi: "Cởi mở đón nhận cách làm mới và tin tưởng giao việc thay vì tự gánh hết một mình.",
    lessonEn: "Welcome fresh tools and delegate willingly instead of carrying every climb solo.",
  },
  "Bình Địa Mộc": {
    imageryVi: "Cây xanh trên đồng bằng màu mỡ — ôn hòa, thực tế, biết tạo hệ sinh thái đôi bên cùng có lợi.",
    imageryEn: "Meadow timber on fertile plains — balanced, grounded, skilled at mutual growth.",
    essenceVi: "Dễ gần, chăm chỉ, không thích tranh đấu cực đoan, phù hợp xây dựng nền tảng bền vững lâu dài.",
    essenceEn: "Collaborative steadiness ideal for cultivating durable careers, partnerships, and health.",
    lessonVi: "Chủ động tạo bước nhảy táo bạo ở các giai đoạn chín muồi thay vì an phận quá sớm.",
    lessonEn: "Take calculated leaps during peak cycles rather than settling comfortably too soon.",
  },
  "Tang Đố Mộc": {
    imageryVi: "Gỗ cây dâu nuôi tằm dệt lụa — hiền lành nhưng tạo giá trị thiết thực nuôi sống cả cộng đồng.",
    imageryEn: "Mulberry wood nourishing silk — quiet usefulness that transforms effort into refined value.",
    essenceVi: "Sống giàu tình cảm, cẩn trọng, có duyên với giáo dục, chăm sóc, dịch vụ hoặc chế tác tinh xảo.",
    essenceEn: "Compassionate practicality suited to mentorship, healing, education, or craftsmanship.",
    lessonVi: "Tránh quá lo xa về những chuyện chưa xảy ra; chăm chút niềm vui hiện tại mỗi ngày.",
    lessonEn: "Release chronic anticipatory worry and celebrate steady daily progress.",
  },
  "Thạch Lựu Mộc": {
    imageryVi: "Cây lựu mọc trên khe đá — sức sống mãnh liệt, quả ngọt sai cành, càng bị thử thách càng bứt phá.",
    imageryEn: "Pomegranate rooted through stone — fierce resilience bearing abundant fruit after persistent effort.",
    essenceVi: "Bản lĩnh mạnh mẽ, giàu nghị lực vươn lên từ hai bàn tay trắng, không dễ đầu hàng trước khó khăn.",
    essenceEn: "Self-made grit capable of thriving even in resource-scarce terrain.",
    lessonVi: "Giữ tâm từ hòa khi đạt đỉnh cao để thành tựu luôn đi kèm bình an gia đạo.",
    lessonEn: "Lead with warmth as success arrives so family harmony blooms alongside ambition.",
  },
  "Giản Hạ Thủy": {
    imageryVi: "Mạch suối ngầm trong khe núi — tư duy sâu sắc, kín kẽ, thấu cảm lòng người và bền bỉ xuyên đá.",
    imageryEn: "Subterranean mountain spring — perceptive, composed, quietly persistent beneath the surface.",
    essenceVi: "Trí tuệ nội tâm phong phú, giỏi nghiên cứu, phân tích, tư vấn và nhìn thấu động cơ đằng sau sự việc.",
    essenceEn: "Deep reflective insight excelling at strategy, research, counseling, and pattern recognition.",
    lessonVi: "Biến suy tư thành hành động cụ thể đúng hạn để ý tưởng hay không chỉ nằm trên giấy.",
    lessonEn: "Pair reflection with visible action milestones so strong ideas bear real fruit.",
  },
  "Tuyền Trung Thủy": {
    imageryVi: "Dòng suối trong mát nơi đầu nguồn — tinh khiết, sáng tạo dồi dào, mang lại sinh khí tươi mới cho xung quanh.",
    imageryEn: "Clear headwater fountain — refreshing, creative, endlessly renewing surroundings.",
    essenceVi: "Tâm tính lương thiện, cởi mở, thích học hỏi cái mới và dễ gặp quý nhân nâng đỡ trong đời.",
    essenceEn: "Curious, principled, and naturally attracting helpful mentors across life stages.",
    lessonVi: "Chắt lọc mối quan hệ chất lượng và giữ kỷ luật tài chính ngay từ tuổi trẻ.",
    lessonEn: "Guard time for deep focus and build disciplined financial reserves early.",
  },
  "Trường Lưu Thủy": {
    imageryVi: "Dòng sông lớn cuồn cuộn ra biển — chí hướng rộng mở, làm việc có tầm vóc và không ngừng vận động.",
    imageryEn: "Long-flowing river toward the sea — expansive vision, tireless motion, grand scope.",
    essenceVi: "Ưa di chuyển, hợp thương mại rộng, kết nối đa vùng hoặc dự án dài hơi có tính lan tỏa lớn.",
    essenceEn: "At home in broad networks, travel, commerce, and long-arc ventures.",
    lessonVi: "Cân bằng nhịp bận rộn bằng khoảng lặng tĩnh tâm hằng ngày để giữ sức khỏe thận và thần kinh.",
    lessonEn: "Anchor busy seasons with daily quiet recovery so stamina matches ambition.",
  },
  "Thiên Hà Thủy": {
    imageryVi: "Nước mưa từ tầng mây dải Ngân Hà — hào phóng, lý tưởng cao đẹp, gieo mầm phúc lành cho muôn nơi.",
    imageryEn: "Celestial rain from high clouds — idealistic, generous, inspiring collective uplift.",
    essenceVi: "Trí tưởng tượng bay bổng, giàu lòng bác ái, dễ thành công trong lĩnh vực sáng tạo, truyền thông, cộng đồng.",
    essenceEn: "Visionary empathy flourishing in creative, advisory, educational, and public-good arenas.",
    lessonVi: "Gắn lý tưởng đẹp với kế hoạch tài chính và vận hành sát thực tế.",
    lessonEn: "Ground lofty ideals in concrete budgets, timelines, and clear accountability.",
  },
  "Đại Khê Thủy": {
    imageryVi: "Suối lớn hợp lưu từ nhiều khe núi — linh hoạt, giỏi tổng hợp nguồn lực và xoay chuyển tình thế nhanh.",
    imageryEn: "Great valley torrent gathering many streams — resourceful, agile, skilled at synthesis.",
    essenceVi: "Nhạy bén thời cuộc, biết lắng nghe nhiều luồng ý kiến để tìm ra con đường tối ưu nhất.",
    essenceEn: "Reads changing tides rapidly and unites diverse perspectives into smart decisions.",
    lessonVi: "Tránh dàn trải quá nhiều mục tiêu cùng lúc; tập trung đúng 1–2 mũi nhọn then chốt.",
    lessonEn: "Concentrate flow into one or two priority channels instead of spreading thin.",
  },
  "Đại Hải Thủy": {
    imageryVi: "Nước biển cả bao la — khí lượng rộng lớn, tầm nhìn vĩ mô, dung nạp trăm sông mà vẫn giữ bản sắc riêng.",
    imageryEn: "Boundless deep ocean — magnanimous scope, fearless composure amid grand tides.",
    essenceVi: "Làm việc lớn bình tĩnh, ít chấp nhặt chuyện nhỏ, càng đi xa lập nghiệp càng dễ phát huy bản lĩnh.",
    essenceEn: "Naturally built for wide horizons, cross-border work, and big-picture stewardship.",
    lessonVi: "Giữ nếp sinh hoạt điều độ và trân trọng những niềm vui giản dị bên người thân.",
    lessonEn: "Protect steady sleep routines and stay present for simple moments at home.",
  },
  "Lư Trung Hỏa": {
    imageryVi: "Ngọn lửa ấm trong lò rèn — nhiệt huyết bền bỉ, càng được kỷ luật tôi rèn càng tỏa sáng hữu ích.",
    imageryEn: "Forge hearth fire — focused warmth whose passion shines brightest inside steady craft.",
    essenceVi: "Tốt bụng, hào sảng, truyền động lực mạnh mẽ cho đồng đội, sống có lý tưởng và trọng tình nghĩa.",
    essenceEn: "Generous spirit that rallies teams with warmth, conviction, and loyalty.",
    lessonVi: "Kiểm soát cơn nóng giận bộc phát; nghỉ 1 nhịp trước khi phản hồi điều trái ý.",
    lessonEn: "Cool sudden flashes of temper with a calm pause before responding.",
  },
  "Sơn Đầu Hỏa": {
    imageryVi: "Ánh ráng rực trên đỉnh núi lúc hoàng hôn — rực rỡ, kiêu hãnh, lan tỏa cảm hứng từ trên cao.",
    imageryEn: "Sunset glow crowning mountain peaks — charismatic, expressive, naturally visible.",
    essenceVi: "Nhiệt tình, thẳng thắn, có tố chất biểu đạt và lãnh đạo tinh thần; dễ được chú ý giữa đám đông.",
    essenceEn: "Natural stage presence, candor, and inspiring leadership energy.",
    lessonVi: "Nuôi sự kiên trì âm thầm sau hào quang khởi đầu để thành quả đi tới đích.",
    lessonEn: "Follow charismatic launches with quiet, methodical follow-through.",
  },
  "Tích Lịch Hỏa": {
    imageryVi: "Tia chớp rạch bầu trời — tốc độ quyết đoán vượt trội, trực giác lóe sáng và bứt phá mạnh mẽ.",
    imageryEn: "Lightning strike — electrifying speed, sharp intuition, decisive breakthroughs.",
    essenceVi: "Phản ứng nhanh, dám nghĩ dám làm, tạo đột phá ở thời khắc quyết định mà người khác còn do dự.",
    essenceEn: "Fast-acting clarity that seizes fleeting windows while others hesitate.",
    lessonVi: "Dưỡng tâm an tĩnh qua hít thở sâu hoặc thiền định để giảm căng thẳng hệ tim mạch – thần kinh.",
    lessonEn: "Balance lightning drive with daily breathwork so nerves and heart stay steady.",
  },
  "Sơn Hạ Hỏa": {
    imageryVi: "Ánh lửa ấm áp chân núi khi đêm xuống — hiền hòa, gần gũi, soi sáng chặng đường thực tế mỗi ngày.",
    imageryEn: "Lantern warmth beneath twilight hills — approachable, practical, steady companionship.",
    essenceVi: "Chân thành, chăm chỉ, coi trọng gia đình và mang lại cảm giác an toàn ấm áp cho người bên cạnh.",
    essenceEn: "Loyal warmth that turns houses into sanctuaries and teams into trusted families.",
    lessonVi: "Mạnh dạn khẳng định giá trị công sức của mình thay vì nhường nhịn chịu thiệt quá mức.",
    lessonEn: "Advocate fairly for your own contributions rather than over-sacrificing quietly.",
  },
  "Phú Đăng Hỏa": {
    imageryVi: "Ngọn đèn dầu tỏa sáng trong đêm tĩnh — trí tuệ thầm lặng, soi đường cho người khác bằng sự tận tâm.",
    imageryEn: "Scholar's oil lamp in quiet night — thoughtful wisdom illuminating paths for others.",
    essenceVi: "Tinh tế, giàu lòng nhân ái, có duyên truyền thụ tri thức, y dược, tư vấn hoặc nghệ thuật tinh hoa.",
    essenceEn: "Thoughtful healer-mentor spirit devoted to lasting guidance over loud applause.",
    lessonVi: "Chăm sóc giấc ngủ và dinh dưỡng đều đặn để ngọn đèn tâm trí không bị hao dầu sớm.",
    lessonEn: "Replenish sleep and warmth regularly so quiet devotion never turns into burnout.",
  },
  "Thiên Thượng Hỏa": {
    imageryVi: "Ánh mặt trời ban trưa chiếu khắp nhân gian — quang minh lỗi lạc, bao dung và tràn đầy sinh lực.",
    imageryEn: "High noon sunlight — radiant openness, generosity, and unmistakable vitality.",
    essenceVi: "Sống ngay thẳng, khoáng đạt, thích cống hiến và tạo ảnh hưởng tích cực quy mô rộng.",
    essenceEn: "Upfront integrity and generous leadership that lifts everyone in orbit.",
    lessonVi: "Lắng nghe cảm xúc nhỏ nhẹ của người đối diện để ánh sáng trở nên dịu êm chứ không chói gắt.",
    lessonEn: "Temper high-energy candor with attentive listening to quieter voices.",
  },
  "Lộ Bàng Thổ": {
    imageryVi: "Đất ven đại lộ nâng đỡ bước chân muôn người — thực tế, hào sảng, trọng chữ tín và vững vàng.",
    imageryEn: "Open highway earth supporting every journey — dependable, worldly, and grounded.",
    essenceVi: "Gần gũi, đi nhiều biết rộng, xây dựng uy tín thông qua hành động nhất quán qua năm tháng.",
    essenceEn: "Street-smart steadiness earning enduring trust across wide social circles.",
    lessonVi: "Chọn lọc mục tiêu ưu tiên thay vì quá dễ dãi nhận thêm việc cho người quen.",
    lessonEn: "Guard personal bandwidth from favor overload so core goals stay sharp.",
  },
  "Thành Đầu Thổ": {
    imageryVi: "Đất đắp tường thành kiên cố — bản lĩnh thép, kỷ luật cao, bảo vệ nguyên tắc và thành quả bền vững.",
    imageryEn: "Fortress wall earth — disciplined integrity, strategic defense, and enduring poise.",
    essenceVi: "Tư duy hệ thống, đáng tin cậy trong vai trò quản trị, giữ vững tay lái trước biến động thị trường.",
    essenceEn: "Systematic stewardship ideal for governance, operations, and long-range strategy.",
    lessonVi: "Giữ lòng mềm mại linh hoạt với người thân thay vì mang khuôn phép cứng nhắc về nhà.",
    lessonEn: "Leave fortress discipline at the office door and bring playful warmth home.",
  },
  "Ốc Thượng Thổ": {
    imageryVi: "Ngói đất nung trên mái nhà cao — che mưa chắn gió, chu toàn trách nhiệm và tầm nhìn bao quát.",
    imageryEn: "Fired roof-tile earth sheltering the home — protective, dutiful, far-sighted.",
    essenceVi: "Sống có trách nhiệm, đề cao danh dự và trật tự, dễ gánh vác trụ cột gia đình hoặc tổ chức.",
    essenceEn: "Naturally takes stewardship of family heritage, culture, and organizational health.",
    lessonVi: "Tránh cầu toàn quá mức khiến bản thân nặng lòng trước những điều ngoài tầm kiểm soát.",
    lessonEn: "Practice releasing what lies outside direct control to keep the heart light.",
  },
  "Bích Thượng Thổ": {
    imageryVi: "Đất vách tường vững chãi — trung thành, kiên nhẫn, chỗ dựa an tâm trong mọi mối quan hệ thân thiết.",
    imageryEn: "Sturdy plaster wall earth — loyal, patient, offering steady shelter to loved ones.",
    essenceVi: "Ít nói nhiều làm, âm thầm vun đắp hậu phương vững chắc và tài sản tích lũy ổn định.",
    essenceEn: "Quiet builder valuing steady home roots, integrity, and reliable security.",
    lessonVi: "Cập nhật kỹ năng mới đều đặn và đừng ngại thay đổi cách làm đã cũ kỹ.",
    lessonEn: "Stay curious toward fresh methods instead of clinging out of habit.",
  },
  "Đại Trạch Thổ": {
    imageryVi: "Đất đồng trũng rộng lớn nuôi dưỡng vạn vật — trầm tĩnh, bao dung và thu hút nguồn lực tự nhiên.",
    imageryEn: "Broad marshland earth — spacious patience that quietly absorbs and nurtures abundance.",
    essenceVi: "Tính khí điềm đạm, ít tranh đoạt, nhưng càng về hậu vận càng tụ phúc tụ tài bền chặt.",
    essenceEn: "Unfazed patience that attracts steady abundance and harmony in later chapters.",
    lessonVi: "Tăng cường vận động thể chất đều đặn để chuyển hóa trạng thái an nhàn thành sinh lực.",
    lessonEn: "Keep active movement routines daily so comfort translates into vibrant energy.",
  },
  "Sa Trung Thổ": {
    imageryVi: "Đất pha cát thoáng nhẹ — tự do, hòa đồng, dễ kết bạn bốn phương và xoay xở khéo léo.",
    imageryEn: "Alluvial sandy soil — open-minded, sociable, swift to adjust across environments.",
    essenceVi: "Cởi mở, thích học hỏi thực tế, không câu nệ hình thức và dễ thành công nhờ mạng lưới quan hệ.",
    essenceEn: "Accessible and resourceful, thriving through diverse friendships and field experience.",
    lessonVi: "Xây kỷ luật tích lũy dài hạn để biến nhiều cơ hội nhỏ thành gia sản vững chãi.",
    lessonEn: "Convert broad connections into disciplined long-term holdings.",
  },
};

const THIEN_CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"] as const;
const DIA_CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"] as const;

const CAN_EL: Record<string, FiveElement> = {
  Giáp: "Mộc", Ất: "Mộc", Bính: "Hỏa", Đinh: "Hỏa", Mậu: "Thổ",
  Kỷ: "Thổ", Canh: "Kim", Tân: "Kim", Nhâm: "Thủy", Quý: "Thủy",
};
const CAN_POLARITY: Record<string, "Dương" | "Âm"> = {
  Giáp: "Dương", Ất: "Âm", Bính: "Dương", Đinh: "Âm", Mậu: "Dương",
  Kỷ: "Âm", Canh: "Dương", Tân: "Âm", Nhâm: "Dương", Quý: "Âm",
};
const CHI_EL: Record<string, FiveElement> = {
  Tý: "Thủy", Sửu: "Thổ", Dần: "Mộc", Mão: "Mộc", Thìn: "Thổ", Tỵ: "Hỏa",
  Ngọ: "Hỏa", Mùi: "Thổ", Thân: "Kim", Dậu: "Kim", Tuất: "Thổ", Hợi: "Thủy",
};
const SINH_MAP: Record<FiveElement, FiveElement> = { Mộc: "Hỏa", Hỏa: "Thổ", Thổ: "Kim", Kim: "Thủy", Thủy: "Mộc" };
const PARENT_MAP: Record<FiveElement, FiveElement> = { Hỏa: "Mộc", Thổ: "Hỏa", Kim: "Thổ", Thủy: "Kim", Mộc: "Thủy" };
const KHAC_MAP: Record<FiveElement, FiveElement> = { Mộc: "Thổ", Thổ: "Thủy", Thủy: "Hỏa", Hỏa: "Kim", Kim: "Mộc" };
const CONTROLLER_MAP: Record<FiveElement, FiveElement> = { Thổ: "Mộc", Thủy: "Thổ", Hỏa: "Thủy", Kim: "Hỏa", Mộc: "Kim" };
const EL_EN: Record<FiveElement, string> = { Kim: "Metal", Mộc: "Wood", Thủy: "Water", Hỏa: "Fire", Thổ: "Earth" };

function build60SexagenaryCycle(): string[] {
  const res: string[] = [];
  for (let i = 0; i < 60; i++) {
    res.push(`${THIEN_CAN[i % 10]} ${DIA_CHI[i % 12]}`);
  }
  return res;
}
const CYCLE_60 = build60SexagenaryCycle();

function getTenGod(dayCan: string, targetCan: string, locale: Locale): string {
  if (!dayCan || !targetCan) return locale === "en" ? "Aligned Peer" : "Tỷ Kiên";
  const dEl = CAN_EL[dayCan] || "Thổ";
  const tEl = CAN_EL[targetCan] || "Thổ";
  const samePol = CAN_POLARITY[dayCan] === CAN_POLARITY[targetCan];
  if (dEl === tEl) return samePol ? (locale === "en" ? "Aligned Peer" : "Tỷ Kiên") : (locale === "en" ? "Competitive Drive" : "Kiếp Tài");
  if (SINH_MAP[dEl] === tEl) return samePol ? (locale === "en" ? "Steady Creator" : "Thực Thần") : (locale === "en" ? "Bold Disruptor" : "Thương Quan");
  if (KHAC_MAP[dEl] === tEl) return samePol ? (locale === "en" ? "Venture Catalyst" : "Thiên Tài") : (locale === "en" ? "Grounded Earner" : "Chính Tài");
  if (PARENT_MAP[dEl] === tEl) return samePol ? (locale === "en" ? "Deep Intuition" : "Thiên Ấn") : (locale === "en" ? "Mentorship & Clarity" : "Chính Ấn");
  return samePol ? (locale === "en" ? "Crisis Commander" : "Thất Sát") : (locale === "en" ? "Structured Leader" : "Chính Quan");
}

interface DayMasterMeta {
  titleVi: string;
  titleEn: string;
  personalityVi: string;
  personalityEn: string;
  careerVi: string;
  careerEn: string;
  wealthVi: string;
  wealthEn: string;
  loveVi: string;
  loveEn: string;
  healthVi: string;
  healthEn: string;
}

const DAY_MASTER_META: Record<string, DayMasterMeta> = {
  Giáp: {
    titleVi: "Giáp Mộc (Dương Mộc · Đại Thụ Quân Tử)",
    titleEn: "Jia Wood (Yang Wood · Towering Oak)",
    personalityVi: "Chính trực, giàu chí tiến thủ, trọng danh dự và có tâm nâng đỡ người yếu thế; đôi lúc hơi thẳng tính hoặc cố chấp với nguyên tắc riêng.",
    personalityEn: "Principled, ambitious, protective of loved ones, and upright; occasionally blunt when standing by convictions.",
    careerVi: "Hợp vai trò quản lý dự án, kiến trúc/kỹ thuật, giáo dục, khởi nghiệp dẫn dắt đội ngũ hoặc hoạch định chiến lược dài hạn.",
    careerEn: "Excels in team leadership, architecture/engineering, education, founding ventures, and long-horizon planning.",
    wealthVi: "Tài lộc tích tụ vững chắc qua uy tín nghề nghiệp và tài sản dài hạn; tránh đầu tư mạo hiểm thiếu kiểm chứng vì cả tin.",
    wealthEn: "Builds steady wealth through reputation and long-term equity; avoid rushed speculative bets out of trust.",
    loveVi: "Chân thành, chung thủy và có trách nhiệm cao trong gia đạo; cần học cách chia sẻ cảm xúc mềm mỏng hơn thay vì gánh hết một mình.",
    loveEn: "Loyal and deeply protective partner; shares love best when voicing vulnerability gently instead of silently bearing burdens.",
    healthVi: "Trọng tâm dưỡng Can (gan), mật, hệ gân cơ và cổ vai gáy; duy trì đi bộ sáng và ngủ trước 23h.",
    healthEn: "Support liver, gallbladder, tendons, and neck posture; prioritize morning walks and sleep before 23:00.",
  },
  Ất: {
    titleVi: "Ất Mộc (Âm Mộc · Hoa Thảo Mềm Mại)",
    titleEn: "Yi Wood (Yin Wood · Graceful Vine)",
    personalityVi: "Khéo léo, tinh tế, bền bỉ chịu thương chịu khó và giỏi thích nghi trong môi trường nhiều biến động; sống giàu tình cảm.",
    personalityEn: "Diplomatic, observant, quietly resilient, and gifted at navigating complex social currents.",
    careerVi: "Tỏa sáng ở thiết kế, tư vấn, y dược/dưỡng sinh, nhân sự, truyền thông tinh tế hoặc kinh doanh dựa trên mạng lưới đối tác.",
    careerEn: "Shines in design, wellness/healthcare, advisory, talent diplomacy, and partnership-driven business.",
    wealthVi: "Lợi thế nhờ sự mềm mỏng thu hút quý nhân và nguồn thu đa dạng; nên thiết lập quỹ dự phòng cố định tránh chi vì cả nể.",
    wealthEn: "Attracts allies and multiple income streams through tact; set automated savings to prevent people-pleasing spending.",
    loveVi: "Âu yếm, chu đáo và nhạy cảm với tâm trạng nửa kia; dễ đạt hạnh phúc bền vững khi chọn bạn đời chững chạc, rõ ràng.",
    loveEn: "Attentive and deeply empathetic; thrives alongside an emotionally steady, communicative partner.",
    healthVi: "Dưỡng Can khí, giấc ngủ và hệ thần kinh ngoại biên; tránh thức khuya lo âu quá độ.",
    healthEn: "Care for liver smoothness, restful sleep, and calm nerves; release late-night overthinking.",
  },
  Bính: {
    titleVi: "Bính Hỏa (Dương Hỏa · Thái Dương Chiếu Sáng)",
    titleEn: "Bing Fire (Yang Fire · Radiant Sun)",
    personalityVi: "Rộng lượng, nhiệt tình, lạc quan, ghét sự mập mờ khuất tất và luôn truyền sinh khí tích cực cho người xung quanh.",
    personalityEn: "Warmhearted, candid, generous, and naturally energizing to groups.",
    careerVi: "Phù hợp lãnh đạo truyền cảm hứng, kinh doanh mở rộng thị trường, đào tạo, giải trí, thương hiệu và công nghệ hướng cộng đồng.",
    careerEn: "Ideal for brand leadership, market expansion, teaching, public speaking, and community tech.",
    wealthVi: "Tiền bạc lưu thông nhanh, dễ kiếm khi danh tiếng sáng rõ; cần người kiểm toán/đối soát giữ nhịp chi tiêu phóng khoáng.",
    wealthEn: "Strong earning velocity when visibility shines; pair generous drive with disciplined budget audits.",
    loveVi: "Nồng nhiệt, chân thật và hết lòng vì gia đình; tiết chế sự nóng nảy tức thời sẽ giữ lửa hôn nhân ấm mãi.",
    loveEn: "Passionate and loyal; toning down momentary impatience keeps domestic warmth radiant.",
    healthVi: "Dưỡng Tâm (tim mạch), huyết áp, mắt và điều hòa nhiệt; tránh ăn quá cay nóng hoặc thức xuyên đêm.",
    healthEn: "Nourish heart circulation, vision, and blood pressure; avoid excessive spice or all-nighters.",
  },
  Đinh: {
    titleVi: "Đinh Hỏa (Âm Hỏa · Ánh Đèn Tinh Anh)",
    titleEn: "Ding Fire (Yin Fire · Guiding Flame)",
    personalityVi: "Sâu sắc, trực giác sắc sảo, lịch thiệp, giàu năng lực quan sát tâm lý và tận tâm theo đuổi độ hoàn mỹ cao.",
    personalityEn: "Perceptive, courteous, intuitive, and devoted to mastering refined detail.",
    careerVi: "Xuất sắc trong nghiên cứu chuyên sâu, tài chính/kế hoạch, công nghệ tinh xảo, nghệ thuật, tâm lý và cố vấn chiến lược.",
    careerEn: "Excels in R&D, precision finance, technology, refined arts, counseling, and boutique strategy.",
    wealthVi: "Phát tài bền nhờ chuyên môn sâu và trí tuệ độc đáo; hợp đầu tư dài hạn chọn lọc kỹ lưỡng hơn là chạy theo số đông.",
    wealthEn: "Earns durably via specialized mastery and selective long-horizon investments over crowd hype.",
    loveVi: "Sâu nặng, chung thủy và trân trọng sự thấu hiểu tâm giao; tránh suy diễn im lặng gây khoảng cách không đáng.",
    loveEn: "Deeply devoted and soulful; avoid reading too much into silence—ask openly with warmth.",
    healthVi: "Dưỡng Tâm huyết, giữ ấm bàn chân và thư giãn mắt trước khi ngủ.",
    healthEn: "Protect blood nourishment, restful evening eyes, and warm circulation.",
  },
  Mậu: {
    titleVi: "Mậu Thổ (Dương Thổ · Núi Cao Vững Chãi)",
    titleEn: "Wu Earth (Yang Earth · Steadfast Mountain)",
    personalityVi: "Trầm ổn, bao dung, trọng chữ tín, làm chỗ dựa đáng tin cậy cho cả tập thể; đôi lúc chậm chuyển đổi khi quen nếp cũ.",
    personalityEn: "Anchored, magnanimous, trustworthy, and calmly unshakable under storm.",
    careerVi: "Rất hợp bất động sản, xây dựng hạ tầng, quản trị vận hành, tài chính an toàn, quản lý chuỗi cung ứng và quản trị doanh nghiệp.",
    careerEn: "Natural fit for real estate, infrastructure, operations governance, banking, and supply stewardship.",
    wealthVi: "Có duyên với tài sản hữu hình và tích lũy quy mô lớn; càng kiên trì hậu vận càng vượng.",
    wealthEn: "Strong affinity with tangible assets and patient compounding; wealth strengthens notably with maturity.",
    loveVi: "Chung tình, bảo bọc và ít thay lòng; đôi lúc khô khan lời hoa mỹ nên cần chủ động thể hiện sự quan tâm nhỏ hằng ngày.",
    loveEn: "Steadfast and protective; small daily gestures of affection warm up quiet loyalty.",
    healthVi: "Dưỡng Tỳ Vị (dạ dày, tiêu hóa), ăn đúng giờ, hạn chế đồ lạnh sống và lo nghĩ nặng đầu.",
    healthEn: "Support spleen and stomach rhythm with regular warm meals and lighter mental rumination.",
  },
  Kỷ: {
    titleVi: "Kỷ Thổ (Âm Thổ · Đất Ruộng Phì Nhiêu)",
    titleEn: "Ji Earth (Yin Earth · Fertile Garden Earth)",
    personalityVi: "Khiêm nhường, chu đáo, thực tế, biết lắng nghe và nuôi dưỡng tiềm năng của người khác phát triển tự nhiên.",
    personalityEn: "Humble, attentive, grounded, and gifted at nurturing potential in people and ventures.",
    careerVi: "Hợp nông nghiệp/dược liệu, giáo dục, dịch vụ chăm sóc sức khỏe, quản trị nội bộ, tài chính gia đình và thủ công mỹ nghệ.",
    careerEn: "Thrives in wellness, botanicals, teaching, internal operations, hospitality, and careful planning.",
    wealthVi: "Giỏi quản lý dòng tiền chi tiết và giữ của tốt; nguồn thu ổn định tăng dần theo kinh nghiệm tích lũy.",
    wealthEn: "Skilled at steady cash-flow care and preservation; income expands steadily over time.",
    loveVi: "Ân cần, chăm lo từng bữa ăn giấc ngủ cho người thương; nhớ giữ ranh giới để không tự chịu ấm ức một mình.",
    loveEn: "Caring and attentive in daily life; communicate personal needs kindly instead of silently absorbing stress.",
    healthVi: "Dưỡng Tỳ vị, chuyển hóa đường huyết và vận động nhẹ sau bữa tối.",
    healthEn: "Guard digestive balance, metabolic steadiness, and gentle post-dinner walks.",
  },
  Canh: {
    titleVi: "Canh Kim (Dương Kim · Khoáng Thạch Tôi Rèn)",
    titleEn: "Geng Metal (Yang Metal · Tempered Steel)",
    personalityVi: "Nghĩa khí, quyết đoán, trọng công bằng, dám nhận trách nhiệm nặng nề và hành động dứt khoát rõ ràng.",
    personalityEn: "Courageous, fair-minded, decisive, and forged through decisive action.",
    careerVi: "Mạnh về pháp lý, điều hành, kỹ thuật cơ khí/IT hệ thống, tài chính – kiểm soát rủi ro, thể thao hoặc quản trị chuyển đổi.",
    careerEn: "Strong in executive ops, systems engineering, law, risk governance, and high-tempo turnaround work.",
    wealthVi: "Kiếm tiền bằng năng lực thực thi và chữ tín; càng rõ ràng điều khoản hợp tác càng bền vững.",
    wealthEn: "Prosperity stems from crisp execution and ironclad terms; keep agreements documented.",
    loveVi: "Yêu ghét phân minh, chân thật và bảo vệ người nhà hết mực; học thêm cách nói dịu dàng sẽ hóa giải mọi va chạm.",
    loveEn: "Protective and honest in love; softening tone during disagreements preserves closeness.",
    healthVi: "Dưỡng Phế (hệ hô hấp), đại tràng và cột sống; tập hít thở sâu ngoài trời sáng sớm.",
    healthEn: "Nourish lungs, respiratory tract, colon, and spine with morning deep-breathing movement.",
  },
  Tân: {
    titleVi: "Tân Kim (Âm Kim · Châu Ngọc Tinh Xảo)",
    titleEn: "Xin Metal (Yin Metal · Polished Gemstone)",
    personalityVi: "Thông minh sắc sảo, gu thẩm mỹ tinh tế, tự trọng cao, coi trọng chất lượng và sự chỉn chu từng chi tiết.",
    personalityEn: "Refined, discerning, quality-driven, and appreciative of elegance and precision.",
    careerVi: "Xuất chúng trong tài chính tinh vi, trang sức/thời trang, thiết kế sản phẩm, kiểm định chất lượng, ngoại giao và cố vấn cao cấp.",
    careerEn: "Excels in precision finance, luxury/design craft, QA auditing, diplomacy, and high-trust advisory.",
    wealthVi: "Hút tài nhờ thương hiệu cá nhân sạch đẹp và phân khúc giá trị cao; tránh mua sắm giải tỏa áp lực.",
    wealthEn: "Draws wealth through polished specialization and high-value niche work; avoid stress shopping.",
    loveVi: "Coi trọng sự tôn trọng và đồng điệu gu sống; đừng giữ kỳ vọng hoàn hảo quá khắt khe với bạn đời.",
    loveEn: "Values mutual respect and grace; release overly rigid perfectionism toward loved ones.",
    healthVi: "Dưỡng Phế âm, cổ họng và giữ độ ẩm tự nhiên cho cơ thể; tránh không khí quá khô lạnh.",
    healthEn: "Keep throat, lungs, and skin comfortably hydrated; limit dry late nights.",
  },
  Nhâm: {
    titleVi: "Nhâm Thủy (Dương Thủy · Sóng Lớn Trường Giang)",
    titleEn: "Ren Water (Yang Water · Great Flowing River)",
    personalityVi: "Tư duy phóng khoáng, thông minh linh hoạt, nhìn xa trông rộng và không ngại đổi mới môi trường sống.",
    personalityEn: "Expansive thinker, quick-witted, visionary, and energized by motion and scale.",
    careerVi: "Phát triển mạnh ở thương mại, logistics, công nghệ mạng lưới, truyền thông, du lịch, đầu tư xu hướng và ngoại thương.",
    careerEn: "Flourishes in trade, logistics, networked software, media, trend research, and global outreach.",
    wealthVi: "Dòng tiền luân chuyển lớn, giỏi nắm bắt xu thế thời cuộc; rất cần kỷ luật giữ phần dự trữ an toàn cố định.",
    wealthEn: "Strong grasp of macro tides and cash-flow momentum; lock gains into safe reserves regularly.",
    loveVi: "Thu hút nhờ sự thông minh, hài hước và hào sảng; cần giữ sự ổn định cam kết để người thương an tâm.",
    loveEn: "Charming, witty, and generous; consistent follow-through creates deep relationship safety.",
    healthVi: "Dưỡng Thận dương, bàng quang và giấc ngủ sâu; hạn chế đồ quá mặn hoặc cà phê muộn.",
    healthEn: "Support kidney vitality, hydration, and deep sleep; moderate heavy salt and late stimulants.",
  },
  Quý: {
    titleVi: "Quý Thủy (Âm Thủy · Mưa Xuân Thẩm Thấu)",
    titleEn: "Gui Water (Yin Water · Nourishing Spring Rain)",
    personalityVi: "Trí tuệ trầm tĩnh, trực giác tinh nhạy, giàu khả năng đồng cảm, khéo quan sát mạch ngầm trước khi hành động.",
    personalityEn: "Intuitive, calm, observant, and perceptive of subtle undercurrents before others notice.",
    careerVi: "Đặc biệt xuất sắc ở chiến lược, nghiên cứu dữ liệu, cố vấn quản trị, y học/dưỡng sinh, sáng tác, phần mềm và đàm phán khéo.",
    careerEn: "Excels in strategy, data/intelligence, advisory, healing sciences, software architecture, and quiet negotiation.",
    wealthVi: "Tích lũy bền bỉ qua trí tuệ, bản quyền, hệ thống tự động hoặc vai trò quân sư đắc lực; tránh cả tin vay mượn thiếu giấy tờ.",
    wealthEn: "Accumulates quietly through intellectual property, smart systems, and strategic roles; document financial commitments clearly.",
    loveVi: "Sâu sắc, thủy chung, thấu hiểu cảm xúc đối phương tinh tế; cần chia sẻ suy nghĩ thành lời thay vì âm thầm suy tư.",
    loveEn: "Deeply loyal and emotionally attuned; share inner feelings in words so partners stay close.",
    healthVi: "Dưỡng Thận thủy, khí huyết và giữ ấm vùng thắt lưng – bàn chân; uống đủ nước ấm và ngủ trước 23h.",
    healthEn: "Protect kidney essence, lower back warmth, warm hydration, and steady sleep before 23:00.",
  },
};

const ANIMAL_SIGN_MAP: Record<string, { animalVi: string; animalEn: string; tamHopVi: string; tamHopEn: string; lucHopVi: string; lucHopEn: string; xungVi: string; xungEn: string }> = {
  Tý: { animalVi: "Tý (Chuột)", animalEn: "Rat", tamHopVi: "Thân – Tý – Thìn", tamHopEn: "Monkey · Rat · Dragon", lucHopVi: "Sửu (Trâu)", lucHopEn: "Ox", xungVi: "Ngọ (Ngựa)", xungEn: "Horse" },
  Sửu: { animalVi: "Sửu (Trâu)", animalEn: "Ox", tamHopVi: "Tỵ – Dậu – Sửu", tamHopEn: "Snake · Rooster · Ox", lucHopVi: "Tý (Chuột)", lucHopEn: "Rat", xungVi: "Mùi (Dê)", xungEn: "Goat" },
  Dần: { animalVi: "Dần (Hổ)", animalEn: "Tiger", tamHopVi: "Dần – Ngọ – Tuất", tamHopEn: "Tiger · Horse · Dog", lucHopVi: "Hợi (Lợn)", lucHopEn: "Pig", xungVi: "Thân (Khỉ)", xungEn: "Monkey" },
  Mão: { animalVi: "Mão (Mèo)", animalEn: "Rabbit", tamHopVi: "Hợi – Mão – Mùi", tamHopEn: "Pig · Rabbit · Goat", lucHopVi: "Tuất (Chó)", lucHopEn: "Dog", xungVi: "Dậu (Gà)", xungEn: "Rooster" },
  Thìn: { animalVi: "Thìn (Rồng)", animalEn: "Dragon", tamHopVi: "Thân – Tý – Thìn", tamHopEn: "Monkey · Rat · Dragon", lucHopVi: "Dậu (Gà)", lucHopEn: "Rooster", xungVi: "Tuất (Chó)", xungEn: "Dog" },
  Tỵ: { animalVi: "Tỵ (Rắn)", animalEn: "Snake", tamHopVi: "Tỵ – Dậu – Sửu", tamHopEn: "Snake · Rooster · Ox", lucHopVi: "Thân (Khỉ)", lucHopEn: "Monkey", xungVi: "Hợi (Lợn)", xungEn: "Pig" },
  Ngọ: { animalVi: "Ngọ (Ngựa)", animalEn: "Horse", tamHopVi: "Dần – Ngọ – Tuất", tamHopEn: "Tiger · Horse · Dog", lucHopVi: "Mùi (Dê)", lucHopEn: "Goat", xungVi: "Tý (Chuột)", xungEn: "Rat" },
  Mùi: { animalVi: "Mùi (Dê)", animalEn: "Goat", tamHopVi: "Hợi – Mão – Mùi", tamHopEn: "Pig · Rabbit · Goat", lucHopVi: "Ngọ (Ngựa)", lucHopEn: "Horse", xungVi: "Sửu (Trâu)", xungEn: "Ox" },
  Thân: { animalVi: "Thân (Khỉ)", animalEn: "Monkey", tamHopVi: "Thân – Tý – Thìn", tamHopEn: "Monkey · Rat · Dragon", lucHopVi: "Tỵ (Rắn)", lucHopEn: "Snake", xungVi: "Dần (Hổ)", xungEn: "Tiger" },
  Dậu: { animalVi: "Dậu (Gà)", animalEn: "Rooster", tamHopVi: "Tỵ – Dậu – Sửu", tamHopEn: "Snake · Rooster · Ox", lucHopVi: "Thìn (Rồng)", lucHopEn: "Dragon", xungVi: "Mão (Mèo)", xungEn: "Rabbit" },
  Tuất: { animalVi: "Tuất (Chó)", animalEn: "Dog", tamHopVi: "Dần – Ngọ – Tuất", tamHopEn: "Tiger · Horse · Dog", lucHopVi: "Mão (Mèo)", lucHopEn: "Rabbit", xungVi: "Thìn (Rồng)", xungEn: "Dragon" },
  Hợi: { animalVi: "Hợi (Lợn)", animalEn: "Pig", tamHopVi: "Hợi – Mão – Mùi", tamHopEn: "Pig · Rabbit · Goat", lucHopVi: "Dần (Hổ)", lucHopEn: "Tiger", xungVi: "Tỵ (Rắn)", xungEn: "Snake" },
};

const FENGSHUI_GUIDE: Record<FiveElement, {
  dirVi: string; dirEn: string;
  colorsVi: string; colorsEn: string;
  avoidColorsVi: string; avoidColorsEn: string;
  numbers: string;
  itemsVi: string; itemsEn: string;
  habitVi: string; habitEn: string;
}> = {
  Kim: {
    dirVi: "Tây & Tây Bắc", dirEn: "West & Northwest",
    colorsVi: "Trắng tinh, Vàng ánh kim, Xám bạc, Be sáng", colorsEn: "Pure White, Warm Gold, Silver, Light Beige",
    avoidColorsVi: "Đỏ gắt, Tím sẫm quá nhiều", avoidColorsEn: "Heavy Crimson, Intense Neon Red",
    numbers: "4 · 9 · 2 · 8",
    itemsVi: "Thạch anh trắng, đồng hồ kim loại gọn sắc nét, gốm sứ sáng màu",
    itemsEn: "Clear quartz, brushed steel watch, matte cream ceramics",
    habitVi: "Hít thở sâu 10 phút mỗi sáng, giữ ấm cổ họng, tập luyện nhịp đều giữ phổi khỏe",
    habitEn: "10-min morning breathwork, warm hydration, steady rhythmic cardio for lung capacity",
  },
  Mộc: {
    dirVi: "Đông & Đông Nam", dirEn: "East & Southeast",
    colorsVi: "Xanh ngọc lục bảo, Xanh lá mạ, Xanh rêu, Đen phối xanh", colorsEn: "Emerald, Sage Green, Moss, Ocean Navy",
    avoidColorsVi: "Trắng toát kim loại nặng", avoidColorsEn: "Stark All-Silver Metal",
    numbers: "3 · 8 · 1 · 6",
    itemsVi: "Cây xanh để bàn, gỗ tự nhiên, ngọc bích xanh",
    itemsEn: "Desk greenery, natural wood accents, jade stone",
    habitVi: "Đi bộ buổi sáng tiếp ánh nắng sớm, ăn thêm rau xanh đậm và giãn cơ gân cốt",
    habitEn: "Early-morning daylight walks, leafy greens, daily tendon stretching",
  },
  Thủy: {
    dirVi: "Chính Bắc", dirEn: "Due North",
    colorsVi: "Xanh dương đậm, Xanh than, Đen tuyền kết hợp Trắng bạc", colorsEn: "Deep Navy, Midnight Blue, Ink paired with Crisp White",
    avoidColorsVi: "Nâu đất đặc quá dày", avoidColorsEn: "Overly Heavy Mud Brown",
    numbers: "1 · 6 · 4 · 9",
    itemsVi: "Thủy tinh trong, đá aquamarine / obsidian đen, thác nước mini tĩnh lặng",
    itemsEn: "Clear glass, aquamarine or black obsidian, quiet desk water bowl",
    habitVi: "Ngủ sâu trước 23h, uống đủ nước ấm chia đều cả ngày, giữ ấm lưng dưới",
    habitEn: "Sleep before 23:00, steady warm hydration, keep lower back warm",
  },
  Hỏa: {
    dirVi: "Chính Nam", dirEn: "Due South",
    colorsVi: "Đỏ rượu vang, Cam đất, Hồng san hô, Xanh lá phối ấm", colorsEn: "Burgundy, Terracotta, Coral, Sage Accent",
    avoidColorsVi: "Đen toàn thân kéo dài", avoidColorsEn: "Heavy All-Black Head-to-Toe",
    numbers: "2 · 7 · 3 · 8",
    itemsVi: "Ánh đèn vàng ấm 2700K, đá mã não đỏ, gỗ thơm nhẹ",
    itemsEn: "Warm 2700K ambient lighting, carnelian stone, subtle natural wood",
    habitVi: "Vận động ra mồ hôi vừa phải ban ngày, hạ nhiệt thư giãn mắt trước khi ngủ 45 phút",
    habitEn: "Daytime moderate cardio, screen wind-down 45 mins prior to sleep",
  },
  Thổ: {
    dirVi: "Đông Bắc & Tây Nam", dirEn: "Northeast & Southwest",
    colorsVi: "Vàng cát, Nâu cà phê, Be ấm, Đỏ đất", colorsEn: "Warm Sand, Caramel Brown, Oatmeal, Terracotta",
    avoidColorsVi: "Xanh lá đậm dày đặc toàn thân", avoidColorsEn: "Dense All-Green Ensembles",
    numbers: "5 · 0 · 2 · 8",
    itemsVi: "Gốm đất nung, thạch anh vàng (Citrine), đá mắt hổ",
    itemsEn: "Terracotta ceramics, citrine crystal, tiger's eye stone",
    habitVi: "Ăn uống điều độ đúng giờ, hạn chế đồ lạnh lúc bụng đói, giữ nhịp sinh hoạt ổn định",
    habitEn: "Regular warm meal timings, avoid icy food on empty stomach, consistent routine",
  },
};

export interface PillarBreakdown {
  key: "year" | "month" | "day" | "hour";
  pillarLabel: string;
  stem: string;
  branch: string;
  stemElement: string;
  branchElement: string;
  tenGod: string;
  roleMeaning: string;
  isDayMaster?: boolean;
}

export interface ElementBalanceRow {
  element: FiveElement;
  label: string;
  score: number;
  percent: number;
  status: "strong" | "balanced" | "weak";
  statusLabel: string;
  color: string;
}

export interface DecadeLuckItem {
  index: number;
  ageRange: string;
  yearRange: string;
  canChi: string;
  element: string;
  ratingLabel: string;
  tone: "auspicious" | "steady" | "tempering";
  stageTitle: string;
  summary: string;
  isCurrent: boolean;
}

export interface LifetimeChartAnalysis {
  dayMasterTitle: string;
  strengthLabel: string;
  strengthNote: string;
  usefulElementsLabel: string;
  joyElementLabel: string;
  avoidElementLabel: string;
  pillars: PillarBreakdown[];
  elementBalance: ElementBalanceRow[];
  dominantElementSummary: string;
  napAmTitle: string;
  napAmImagery: string;
  napAmEssence: string;
  napAmLesson: string;
  zodiacFusion: string;
  careerAdvice: string;
  wealthAdvice: string;
  loveAdvice: string;
  healthAdvice: string;
  vanHanCanLuuY: string;
  loiKhuyenTuThan: string;
  savedInDb: boolean;
  aiSource: string;
  animalSummary: string;
  tamHopLabel: string;
  lucHopLabel: string;
  xungLabel: string;
  decades: DecadeLuckItem[];
  fengShui: {
    directions: string;
    colors: string;
    avoidColors: string;
    numbers: string;
    items: string;
    organHabit: string;
  };
}

function elLabel(el: FiveElement, locale: Locale): string {
  return locale === "en" ? EL_EN[el] : el;
}

const ZODIAC_EL_EN_MAP: Record<string, string> = {
  Lửa: "Fire",
  Đất: "Earth",
  Khí: "Air",
  Nước: "Water",
};

export function formatZodiacForLocale(
  sign: string,
  element: string | undefined,
  locale: Locale
): string {
  const cleanSign = (sign || "").trim();
  const cleanEl = (element || "").trim();
  if (locale === "en") {
    const paren = cleanSign.match(/\(([^)]+)\)/);
    const enSign = paren ? paren[1].trim() : cleanSign;
    if (!cleanEl) return enSign;
    const enEl = ZODIAC_EL_EN_MAP[cleanEl] || cleanEl;
    return `${enSign} (${enEl})`;
  }
  return cleanEl ? `${cleanSign} (${cleanEl})` : cleanSign;
}

function getZodiacFusionNote(zodiacSign: string, napAmDetail: string, dayEl: FiveElement, locale: Locale): string {
  const z = zodiacSign.toLowerCase();
  let traitVi = "sự nhạy bén cảm xúc và cá tính riêng biệt";
  let traitEn = "distinct emotional sensitivity and personal flair";

  if (z.includes("sư tử") || z.includes("leo")) {
    traitVi = "khí chất hào sảng, lòng tự trọng cao và khát vọng tỏa sáng dẫn dắt của Sư Tử";
    traitEn = "Leo's magnanimous presence, pride, and drive to inspire";
  } else if (z.includes("bạch dương") || z.includes("aries")) {
    traitVi = "tinh thần tiên phong, tốc độ quyết đoán của Bạch Dương";
    traitEn = "Aries' pioneering spark and decisive momentum";
  } else if (z.includes("kim ngưu") || z.includes("taurus")) {
    traitVi = "sự bền bỉ, thực tế và gu thưởng thức tinh tế của Kim Ngưu";
    traitEn = "Taurus' patient durability and refined appreciation";
  } else if (z.includes("song tử") || z.includes("gemini")) {
    traitVi = "trí tuệ linh hoạt, khả năng kết nối đa chiều của Song Tử";
    traitEn = "Gemini's quick curiosity and versatile communication";
  } else if (z.includes("cự giải") || z.includes("cancer")) {
    traitVi = "tấm lòng bảo bọc gia đình và trực giác nhạy bén của Cự Giải";
    traitEn = "Cancer's protective devotion and deep intuition";
  } else if (z.includes("xử nữ") || z.includes("virgo")) {
    traitVi = "tư duy phân tích sắc sảo, chỉn chu từng chi tiết của Xử Nữ";
    traitEn = "Virgo's analytical precision and dedication to craft";
  } else if (z.includes("thiên bình") || z.includes("libra")) {
    traitVi = "khí chất công bằng, ngoại giao thanh lịch của Thiên Bình";
    traitEn = "Libra's diplomatic grace and eye for harmony";
  } else if (z.includes("bọ cạp") || z.includes("scorpio")) {
    traitVi = "chiều sâu nội tâm và ý chí lột xác mạnh mẽ của Bọ Cạp";
    traitEn = "Scorpio's magnetic depth and transformative willpower";
  } else if (z.includes("nhân mã") || z.includes("sagittarius")) {
    traitVi = "tinh thần tự do, tầm nhìn rộng mở của Nhân Mã";
    traitEn = "Sagittarius' adventurous optimism and wide philosophical view";
  } else if (z.includes("ma kết") || z.includes("capricorn")) {
    traitVi = "tham vọng kỷ luật và bản lĩnh leo dốc đường dài của Ma Kết";
    traitEn = "Capricorn's disciplined endurance and long-horizon focus";
  } else if (z.includes("bảo bình") || z.includes("aquarius")) {
    traitVi = "tư duy độc lập, sáng tạo vượt khuôn khổ của Bảo Bình";
    traitEn = "Aquarius' independent intellect and inventive foresight";
  } else if (z.includes("song ngư") || z.includes("pisces")) {
    traitVi = "trái tim từ hòa và trí tưởng tượng giàu cảm hứng của Song Ngư";
    traitEn = "Pisces' compassionate depth and creative imagination";
  }

  if (locale === "en") {
    const cleanSign = formatZodiacForLocale(zodiacSign, undefined, "en");
    return `Merging ${cleanSign} with ${napAmDetail} (${EL_EN[dayEl]} Day Master): ${traitEn} blends cleanly with Eastern ${EL_EN[dayEl]} depth—giving you both outer magnetism and inner strategic composure.`;
  }
  return `Giao thoa Đông – Tây (${zodiacSign} kết hợp ${napAmDetail} · Nhật Chủ ${dayEl}): ${traitVi} hòa quyện cùng chiều sâu trầm tĩnh của hành ${dayEl}, tạo nên mẫu người vừa có sức hút bên ngoài vừa giữ được mưu lược kín kẽ bên trong.`;
}

export function buildLifetimeChartAnalysis(
  profile: OracleProfile,
  locale: Locale = "vi"
): LifetimeChartAnalysis {
  const splitPair = (cc?: string): [string, string] => {
    const parts = (cc || "").trim().split(/\s+/);
    return [parts[0] || "Giáp", parts[1] || "Tý"];
  };

  const [yCan, yChi] = splitPair(profile.canChiYear);
  const [mCan, mChi] = splitPair(profile.canChiMonth);
  const [dCan, dChi] = splitPair(profile.canChiDay);
  const [hCan, hChi] = profile.canChiHour ? splitPair(profile.canChiHour) : ["—", "—"];

  const dayEl: FiveElement = CAN_EL[dCan] || profile.element || "Thổ";
  const monthChiEl: FiveElement = CHI_EL[mChi] || dayEl;

  // Score Five Elements across pillars (weighted by Month Command)
  const scores: Record<FiveElement, number> = { Kim: 0, Mộc: 0, Thủy: 0, Hỏa: 0, Thổ: 0 };
  const addScore = (el: FiveElement | undefined, pts: number) => {
    if (el) scores[el] += pts;
  };
  addScore(CAN_EL[yCan], 1.0);
  addScore(CHI_EL[yChi], 1.1);
  addScore(CAN_EL[mCan], 1.1);
  addScore(CHI_EL[mChi], 2.2); // Lệnh tháng trọng yếu nhất
  addScore(CAN_EL[dCan], 1.5);
  addScore(CHI_EL[dChi], 1.3);
  if (profile.canChiHour) {
    addScore(CAN_EL[hCan], 1.0);
    addScore(CHI_EL[hChi], 1.1);
  } else {
    addScore(profile.element, 1.0);
  }

  const totalScore = Object.values(scores).reduce((s, v) => s + v, 0) || 1;
  const parentEl = PARENT_MAP[dayEl];
  const outputEl = SINH_MAP[dayEl];
  const wealthEl = KHAC_MAP[dayEl];
  const officerEl = CONTROLLER_MAP[dayEl];

  const supportPts = scores[dayEl] + scores[parentEl] + (monthChiEl === dayEl || monthChiEl === parentEl ? 1.0 : 0);
  const ratio = supportPts / totalScore;

  let strengthMode: "strong" | "balanced" | "weak" = "balanced";
  if (ratio >= 0.56) strengthMode = "strong";
  else if (ratio <= 0.42) strengthMode = "weak";

  const usefulEl = strengthMode === "weak" ? parentEl : officerEl;
  const joyEl = strengthMode === "weak" ? dayEl : wealthEl;
  const avoidEl = strengthMode === "weak" ? (scores[officerEl] >= scores[wealthEl] ? officerEl : wealthEl) : parentEl;
  const avoidEl2 = strengthMode === "weak" ? wealthEl : dayEl;

  const strengthLabel =
    strengthMode === "strong"
      ? locale === "en" ? "High-Drive Flow (channels vitality through action & structure)" : "Thân Vượng (Nguyên khí dồi dào)"
      : strengthMode === "weak"
      ? locale === "en" ? "Receptive Flow (gains edge from mentorship & alliances)" : "Thân Nhược (Ưa Ấn tinh sinh dưỡng & Tỷ Kiếp trợ lực)"
      : locale === "en" ? "Harmonized Flow (adaptable balanced vitality)" : "Thân Cân Bằng (Khí mạch điều hòa)";

  const strengthNote =
    strengthMode === "weak"
      ? locale === "en"
        ? `Your ${EL_EN[dayEl]} core (${dCan}) meets an active ${EL_EN[monthChiEl]} birth-month tide. Lifelong resilience rises fastest through ${EL_EN[parentEl]} preparation & mentors combined with ${EL_EN[dayEl]} trusted peers rather than solo overextension.`
        : `Nhật Chủ ${dCan} (${dayEl}) sinh tháng ${mChi} (${monthChiEl}), phần tiêu hao nhiều hơn tự trợ nên gọi là Thân Nhược. Cả đời gặp vận ${parentEl} (Ấn tinh học vấn, quý nhân) và ${dayEl} (đồng đội) là lúc phất lên bền vững nhất.`
      : strengthMode === "strong"
      ? locale === "en"
        ? `Your ${EL_EN[dayEl]} core (${dCan}) carries strong self-generated momentum. Turning drive into durable wealth thrives via ${EL_EN[officerEl]} discipline and ${EL_EN[wealthEl]} ventures.`
        : `Nhật Chủ ${dCan} (${dayEl}) có gốc rễ vượng khí mạnh mẽ. Cả đời cần có môi trường kỷ luật (${officerEl}), mục tiêu kinh doanh/tài chính rõ ràng (${wealthEl}) và kênh sáng tạo (${outputEl}) để chuyển hóa sức mạnh thành thành quả lớn.`
      : locale === "en"
      ? `Your ${EL_EN[dayEl]} core (${dCan}) balances self-root and external drive smoothly. Leaning on ${EL_EN[usefulEl]} & ${EL_EN[joyEl]} elevates your lifelong ceiling.`
      : `Nhật Chủ ${dCan} (${dayEl}) giữ thế quân bình linh hoạt giữa nội lực và ngoại cảnh. Khi kích hoạt đúng hành ${usefulEl} và ${joyEl}, sự nghiệp và sức khỏe đều tiến triển ổn định.`;

  const pillars: PillarBreakdown[] = [
    {
      key: "year",
      pillarLabel: locale === "en" ? "Year · Roots" : "Trụ Năm · Gốc Tổ",
      stem: yCan,
      branch: yChi,
      stemElement: `${yCan} · ${elLabel(CAN_EL[yCan] || profile.element, locale)}`,
      branchElement: `${yChi} · ${elLabel(CHI_EL[yChi] || "Thủy", locale)}`,
      tenGod: getTenGod(dCan, yCan, locale),
      roleMeaning: locale === "en" ? "Family roots, early years (0–16)" : "Gia phong, nền tảng thuở nhỏ (0–16 tuổi)",
    },
    {
      key: "month",
      pillarLabel: locale === "en" ? "Month · Career" : "Trụ Tháng · Sự Nghiệp",
      stem: mCan,
      branch: mChi,
      stemElement: `${mCan} · ${elLabel(CAN_EL[mCan] || "Hỏa", locale)}`,
      branchElement: `${mChi} · ${elLabel(CHI_EL[mChi] || "Thủy", locale)}`,
      tenGod: getTenGod(dCan, mCan, locale),
      roleMeaning: locale === "en" ? "Youth, peers, career engine (17–32)" : "Thanh niên, đồng nghiệp, mệnh lệnh sự nghiệp (17–32 tuổi)",
    },
    {
      key: "day",
      pillarLabel: locale === "en" ? "Day · Self & Spouse" : "Trụ Ngày · Bản Thân",
      stem: dCan,
      branch: dChi,
      stemElement: `${dCan} · ${elLabel(dayEl, locale)}`,
      branchElement: `${dChi} · ${elLabel(CHI_EL[dChi] || "Hỏa", locale)}`,
      tenGod: locale === "en" ? "★ Day Master" : "★ Nhật Chủ",
      roleMeaning: locale === "en" ? "True self, spouse palace (33–48)" : "Cốt cách bản thân & Cung Phu Thê (33–48 tuổi)",
      isDayMaster: true,
    },
    {
      key: "hour",
      pillarLabel: locale === "en" ? "Hour · Legacy" : "Trụ Giờ · Hậu Vận",
      stem: hCan,
      branch: hChi,
      stemElement: profile.canChiHour ? `${hCan} · ${elLabel(CAN_EL[hCan] || "Mộc", locale)}` : locale === "en" ? "Unset" : "Chưa nhập giờ",
      branchElement: profile.canChiHour ? `${hChi} · ${elLabel(CHI_EL[hChi] || "Mộc", locale)}` : "—",
      tenGod: profile.canChiHour ? getTenGod(dCan, hCan, locale) : "—",
      roleMeaning: locale === "en" ? "Children, aspiration, later life (49+)" : "Con cái, chí hướng & phúc lộc hậu vận (49+ tuổi)",
    },
  ];

  const colorMap: Record<FiveElement, string> = {
    Kim: "#facc15",
    Mộc: "#10b981",
    Thủy: "#38bdf8",
    Hỏa: "#fb7185",
    Thổ: "#f59e0b",
  };
  const orderEl: FiveElement[] = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
  const elementBalance: ElementBalanceRow[] = orderEl.map((el) => {
    const raw = scores[el];
    const pct = Math.round((raw / totalScore) * 100);
    const status: ElementBalanceRow["status"] =
      pct >= 28 ? "strong" : pct <= 12 ? "weak" : "balanced";
    const statusLabel =
      status === "strong"
        ? locale === "en" ? "Dominant" : "Vượng"
        : status === "weak"
        ? locale === "en" ? (raw === 0 ? "Missing" : "Low") : raw === 0 ? "Khuyết" : "Nhược"
        : locale === "en" ? "Balanced" : "Bình hòa";
    return {
      element: el,
      label: elLabel(el, locale),
      score: Number(raw.toFixed(1)),
      percent: Math.max(pct, raw > 0 ? 8 : 3),
      status,
      statusLabel,
      color: colorMap[el],
    };
  });

  const sortedByScore = [...orderEl].sort((a, b) => scores[b] - scores[a]);
  const topEl = sortedByScore[0];
  const lowEl = sortedByScore[sortedByScore.length - 1];
  const dominantElementSummary =
    locale === "en"
      ? `Strongest pillar energy: ${EL_EN[topEl]} (${Math.round((scores[topEl] / totalScore) * 100)}%). Lightest element: ${EL_EN[lowEl]} (${Math.round((scores[lowEl] / totalScore) * 100)}%). Supplementing ${EL_EN[usefulEl]} & ${EL_EN[joyEl]} harmonizes life flow.`
      : `Hành trội nhất trong lá số: ${topEl} (${Math.round((scores[topEl] / totalScore) * 100)}%). Hành nhẹ/thiếu nhất: ${lowEl} (${Math.round((scores[lowEl] / totalScore) * 100)}%). Cả đời bồi đắp thêm ${usefulEl} và ${joyEl} giúp Ngũ Hành lưu thông thuận lợi.`;

  const codex = NAP_AM_CODEX[profile.elementDetail] || {
    imageryVi: `${profile.elementDetail} mang bản sắc ${profile.element} đặc trưng, ổn định và giàu nội lực.`,
    imageryEn: `${profile.elementDetail} carries distinct ${EL_EN[profile.element]} resilience and depth.`,
    essenceVi: "Càng rèn luyện kỷ luật và giữ chữ tín, giá trị bản thân càng tỏa sáng qua năm tháng.",
    essenceEn: "Steady discipline and integrity amplify your lifelong reputation.",
    lessonVi: "Giữ sự cân bằng giữa tham vọng bên ngoài và sự an tĩnh nội tâm.",
    lessonEn: "Balance outer ambition with calm inward clarity.",
  };

  const dmMeta = DAY_MASTER_META[dCan] || DAY_MASTER_META["Mậu"];
  const animal = ANIMAL_SIGN_MAP[yChi] || ANIMAL_SIGN_MAP["Tý"];

  // Compute Authentic 10-Year Great Luck Pillars (Đại Vận)
  const isYangYear = CAN_POLARITY[yCan] === "Dương";
  const isMale = profile.gender !== "female";
  const isForward = (isYangYear && isMale) || (!isYangYear && !isMale);
  const rawMonthIdx = CYCLE_60.indexOf(profile.canChiMonth.trim());
  const startStemByYearCan: Record<string, number> = {
    Giáp: 2, Kỷ: 2, Ất: 4, Canh: 4, Bính: 6, Tân: 6, Đinh: 8, Nhâm: 8, Mậu: 0, Quý: 0,
  };
  const birthMonthNum = Number((profile.birthDate || "1990-06-15").slice(5, 7)) || 6;
  const fallbackOffset = (birthMonthNum + 9) % 12;
  const fallbackMonthPair = `${THIEN_CAN[((startStemByYearCan[yCan] ?? 2) + fallbackOffset) % 10]} ${DIA_CHI[(2 + fallbackOffset) % 12]}`;
  const monthIdx = rawMonthIdx >= 0 ? rawMonthIdx : Math.max(0, CYCLE_60.indexOf(fallbackMonthPair));
  const birthYearNum = Number((profile.birthDate || "1990").slice(0, 4)) || 1990;
  const birthDayNum = Number((profile.birthDate || "1990-06-15").slice(8, 10)) || 15;
  const startAge = 3 + (birthDayNum % 7); // Deterministic 3..9 tuổi khởi vận
  const currentYear = new Date().getFullYear();
  const currentAge = Math.max(0, currentYear - birthYearNum + 1); // Tuổi mụ chuẩn Tử Vi/Bát Tự

  const ageStageMeta = (ageStart: number): { label: string; focus: string } => {
    if (ageStart <= 16) return locale === "en" ? { label: "Roots & Study", focus: "early education and family roots" } : { label: "Gốc Rễ & Khai Trí", focus: "nền nếp gia đình và học tập thuở nhỏ" };
    if (ageStart <= 26) return locale === "en" ? { label: "Launch & Craft", focus: "entering society and building core skills" } : { label: "Khởi Nghiệp & Rèn Nghề", focus: "lập thân, học nghề và chọn người dẫn đường" };
    if (ageStart <= 36) return locale === "en" ? { label: "Breakthrough & Home", focus: "career climbing and marriage roots" } : { label: "Lập Thân & Bứt Phá", focus: "khẳng định sự nghiệp và dựng xây gia đạo" };
    if (ageStart <= 46) return locale === "en" ? { label: "Peak Stewardship", focus: "heavy responsibility and building durable assets" } : { label: "Trụ Cột & Tích Sản", focus: "gánh vác trọng trách và chuyển hóa công sức thành tài sản" };
    if (ageStart <= 56) return locale === "en" ? { label: "Consolidation", focus: "mentoring juniors and protecting stamina" } : { label: "Chín Muồi & Truyền Thụ", focus: "tinh gọn sự nghiệp và nâng đỡ thế hệ sau" };
    if (ageStart <= 66) return locale === "en" ? { label: "Harvest & Wisdom", focus: "harvesting trust and unhurried wellness" } : { label: "An Hưởng & Tụ Phúc", focus: "gặt hái danh dự, hòa thuận con cháu" };
    return locale === "en" ? { label: "Serene Legacy", focus: "inner peace and calm vitality" } : { label: "Thư Thái & Hậu Phúc", focus: "an nhiên giữ nguyên khí tuổi vàng" };
  };

  const savedLifetime = profile.lifetimeReading || null;
  const savedStagesByIndex = new Map(
    (savedLifetime?.cacChangDaiVan || []).map((s) => [s.index, s])
  );

  const decades: DecadeLuckItem[] = Array.from({ length: 7 }, (_, i) => {
    const step = i + 1;
    const savedStage = savedStagesByIndex.get(step);
    const idx = ((monthIdx + (isForward ? step : -step)) % 60 + 60) % 60;
    const canChi = savedStage?.canChi || CYCLE_60[idx];
    const [decCan, decChi] = canChi.split(" ");
    const cEl = CAN_EL[decCan] || "Thổ";
    const bEl = CHI_EL[decChi] || "Thổ";
    const ageStart = startAge + i * 10;
    const ageEnd = ageStart + 9;
    const yearStart = birthYearNum + ageStart - 1;
    const yearEnd = birthYearNum + ageEnd - 1;
    const isCurrent = currentAge >= ageStart && currentAge <= ageEnd;

    const hitsUseful = cEl === usefulEl || bEl === usefulEl || cEl === joyEl || bEl === joyEl;
    const hitsAvoid = cEl === avoidEl && bEl === avoidEl2;

    const tone: DecadeLuckItem["tone"] =
      savedStage?.tone || (hitsUseful ? "auspicious" : hitsAvoid ? "tempering" : "steady");
    const ratingLabel =
      savedStage?.ratingLabel ||
      (tone === "auspicious"
        ? locale === "en" ? "Favorable Tide" : "Vận Phát · Hanh Thông"
        : tone === "tempering"
        ? locale === "en" ? "Disciplined Growth" : "Tôi Luyện · Vững Bước"
        : locale === "en" ? "Steady Consolidation" : "Bình Ổn · Tích Lũy");

    const stemTenGod = getTenGod(dCan, decCan, locale);
    const stageMeta = ageStageMeta(ageStart);
    const stageTitle = savedStage?.stageTitle || `${stemTenGod} · ${stageMeta.label}`;

    let summary = savedStage?.analysis || "";
    if (!summary) {
      if (locale === "en") {
        summary =
          tone === "auspicious"
            ? `${canChi} (${EL_EN[cEl]}/${EL_EN[bEl]}) brings ${stemTenGod} energy activating your ${EL_EN[usefulEl]}/${EL_EN[joyEl]} support during ${stageMeta.focus}.`
            : tone === "tempering"
            ? `${canChi} (${EL_EN[cEl]}/${EL_EN[bEl]}) brings ${stemTenGod} testing resilience during ${stageMeta.focus}; avoid impulsive debt and keep ${EL_EN[usefulEl]} prudence.`
            : `${canChi} (${EL_EN[cEl]}/${EL_EN[bEl]}) combines ${stemTenGod} lessons with ${stageMeta.focus}—prioritize steady skills and safe reserves.`;
      } else {
        summary =
          tone === "auspicious"
            ? `Can ${decCan} mang khí ${stemTenGod} cùng Chi ${decChi} (${bEl}) chạm đúng Dụng/Hỷ Thần (${usefulEl}, ${joyEl}): rất thuận lợi trong chặng ${stageMeta.focus}.`
            : tone === "tempering"
            ? `Vận ${canChi} (${stemTenGod}) đặt trọng tâm thử thách vào chặng ${stageMeta.focus}; cần giữ kỷ luật ${usefulEl}, tránh vay mượn mạo hiểm để hóa áp lực thành uy tín.`
            : `Can ${decCan} kích hoạt ${stemTenGod} cùng Chi ${decChi} (${bEl}) trong giai đoạn ${stageMeta.focus}: nên đi chắc từng bước, bồi đắp thêm hành ${usefulEl} và giữ quỹ dự phòng.`;
      }
    }

    return {
      index: step,
      ageRange: savedStage?.ageRange || (locale === "en" ? `Age ${ageStart}–${ageEnd}` : `${ageStart} – ${ageEnd} tuổi`),
      yearRange: savedStage?.yearRange || `${yearStart} – ${yearEnd}`,
      canChi,
      element: savedStage?.element || `${elLabel(cEl, locale)} / ${elLabel(bEl, locale)}`,
      ratingLabel,
      tone,
      stageTitle,
      summary,
      isCurrent,
    };
  });

  const guide = FENGSHUI_GUIDE[usefulEl];
  const defaultVanHanVi = `Lưu tâm những năm hành ${avoidEl}${avoidEl2 !== avoidEl ? `, ${avoidEl2}` : ""} dồn mạnh: tránh ký vội khi tâm mệt, đề phòng thị phi do nói thẳng và khám sức khỏe định kỳ trước mỗi bước ngoặt 10 năm.`;
  const defaultVanHanEn = `Guard closely during strong ${EL_EN[avoidEl]} transit years: verify contracts calmly, avoid pride-driven arguments, and keep proactive annual health checks.`;

  return {
    dayMasterTitle: locale === "en" ? dmMeta.titleEn : dmMeta.titleVi,
    strengthLabel,
    strengthNote,
    usefulElementsLabel: `${elLabel(usefulEl, locale)}`,
    joyElementLabel: `${elLabel(joyEl, locale)}`,
    avoidElementLabel: `${elLabel(avoidEl, locale)}${avoidEl2 !== avoidEl ? `, ${elLabel(avoidEl2, locale)}` : ""}`,
    pillars,
    elementBalance,
    dominantElementSummary,
    napAmTitle: `${profile.elementDetail} (${elLabel(profile.element, locale)})`,
    napAmImagery: locale === "en" ? codex.imageryEn : codex.imageryVi,
    napAmEssence:
      savedLifetime?.tongQuanCachCuc ||
      (locale === "en" ? `${codex.essenceEn}\n\n${dmMeta.personalityEn}` : `${codex.essenceVi}\n\n${dmMeta.personalityVi}`),
    napAmLesson: locale === "en" ? codex.lessonEn : codex.lessonVi,
    zodiacFusion: getZodiacFusionNote(profile.zodiacSign, profile.elementDetail, dayEl, locale),
    careerAdvice: savedLifetime?.congDanhSuNghiep || (locale === "en" ? dmMeta.careerEn : dmMeta.careerVi),
    wealthAdvice: savedLifetime?.taiLocGiuCua || (locale === "en" ? dmMeta.wealthEn : dmMeta.wealthVi),
    loveAdvice: savedLifetime?.tinhDuyenGiaDao || (locale === "en" ? dmMeta.loveEn : dmMeta.loveVi),
    healthAdvice: savedLifetime?.sucKhoeDuongSinh || (locale === "en" ? dmMeta.healthEn : dmMeta.healthVi),
    vanHanCanLuuY: savedLifetime?.vanHanCanLuuY || (locale === "en" ? defaultVanHanEn : defaultVanHanVi),
    loiKhuyenTuThan: savedLifetime?.loiKhuyenTuThan || (locale === "en" ? codex.lessonEn : codex.lessonVi),
    savedInDb: Boolean(savedLifetime),
    aiSource: savedLifetime?.aiSource || (locale === "en" ? "Eastern Five-Element Codex" : "Bát Tự Engine Cục Bộ"),
    animalSummary:
      locale === "en"
        ? `Chinese Zodiac: Year of the ${animal.animalEn} · Cycle Flow: ${isForward ? "Forward Momentum" : "Reflective Path"}`
        : `Tuổi ${profile.canChiYear} · ${animal.animalVi} · Chiều Đại Vận: ${isForward ? "Thuận Vận" : "Nghịch Vận"}`,
    tamHopLabel: locale === "en" ? animal.tamHopEn : animal.tamHopVi,
    lucHopLabel: locale === "en" ? animal.lucHopEn : animal.lucHopVi,
    xungLabel: locale === "en" ? animal.xungEn : animal.xungVi,
    decades,
    fengShui: {
      directions: locale === "en" ? guide.dirEn : guide.dirVi,
      colors: locale === "en" ? guide.colorsEn : guide.colorsVi,
      avoidColors: locale === "en" ? guide.avoidColorsEn : guide.avoidColorsVi,
      numbers: guide.numbers,
      items: locale === "en" ? guide.itemsEn : guide.itemsVi,
      organHabit:
        locale === "en"
          ? `${dmMeta.healthEn} · Daily Pillar Habit: ${guide.habitEn}`
          : `${dmMeta.healthVi} · Dưỡng sinh Dụng Thần: ${guide.habitVi}`,
    },
  };
}
