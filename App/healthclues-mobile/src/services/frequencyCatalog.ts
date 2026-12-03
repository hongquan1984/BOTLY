export type FrequencyGroup = "brainwave" | "solfeggio";

export interface FrequencyTrack {
  id: string;
  group: FrequencyGroup;
  kind: "binaural" | "isochronic" | "solfeggio";
  hzLabel: string;
  titleVi: string;
  titleEn: string;
  badgeVi: string;
  badgeEn: string;
  shortVi: string;
  shortEn: string;
  detailVi: string;
  detailEn: string;
  headphoneRecommended?: boolean;
  asset: number;
}

export const MEDITATION_BELL_ASSET: number = require("../../assets/thiendinh/chuong_thien.wav");

export const FREQUENCY_TRACKS: FrequencyTrack[] = [
  {
    id: "binaural_delta_2hz",
    group: "brainwave",
    kind: "binaural",
    hzLabel: "Delta 2 Hz",
    titleVi: "Delta 2 Hz · Sóng ngủ sâu (Tai nghe)",
    titleEn: "Delta 2 Hz · Deep Sleep (Headphones)",
    badgeVi: "Sóng não Delta",
    badgeEn: "Delta Wave",
    shortVi: "Ưu tiên giấc ngủ sâu, phục hồi ban đêm",
    shortEn: "Deep sleep & nighttime recovery",
    detailVi:
      "Tạo nhịp chênh 2 Hz giữa hai tai (174 Hz / 176 Hz), đưa nhịp sóng não chậm dần về vùng Delta. Phù hợp nhất khi nghe bằng tai nghe trước giờ ngủ.",
    detailEn:
      "Creates a 2 Hz stereo beat (174 Hz / 176 Hz) to ease brainwaves toward slow Delta rhythms. Best experienced with headphones before bed.",
    headphoneRecommended: true,
    asset: require("../../assets/thiendinh/binaural_delta_2hz_carrier_174hz.wav"),
  },
  {
    id: "isochronic_delta_2hz",
    group: "brainwave",
    kind: "isochronic",
    hzLabel: "Delta 2 Hz (Iso)",
    titleVi: "Delta 2 Hz · Xung êm (Loa ngoài)",
    titleEn: "Delta 2 Hz · Isochronic (Speaker)",
    badgeVi: "Sóng não Delta",
    badgeEn: "Delta Wave",
    shortVi: "Ngủ sâu, nghe loa ngoài không cần tai nghe",
    shortEn: "Deep sleep, works on speakers",
    detailVi:
      "Xung nhịp 2 Hz tăng giảm mượt trên nền 174 Hz giúp thư giãn sâu để dễ chợp mắt mà không cần đeo tai nghe.",
    detailEn:
      "Smooth 2 Hz pulsed modulation over a 174 Hz tone for deep relaxation without needing headphones.",
    asset: require("../../assets/thiendinh/isochronic_delta_2hz_carrier_174hz.wav"),
  },
  {
    id: "binaural_theta_5hz",
    group: "brainwave",
    kind: "binaural",
    hzLabel: "Theta 5 Hz",
    titleVi: "Theta 5 Hz · Thiền định sâu (Tai nghe)",
    titleEn: "Theta 5 Hz · Deep Meditation (Headphones)",
    badgeVi: "Sóng não Theta",
    badgeEn: "Theta Wave",
    shortVi: "Thư giãn sâu, buông lỏng suy nghĩ",
    shortEn: "Deep relaxation & meditative calm",
    detailVi:
      "Nhịp chênh 5 Hz (285 Hz / 290 Hz) hỗ trợ trạng thái thiền sâu, làm dịu dòng suy nghĩ miên man khi nhắm mắt thở chậm.",
    detailEn:
      "5 Hz stereo beat (285 Hz / 290 Hz) supports deep meditation and quiets racing thoughts during slow breathing.",
    headphoneRecommended: true,
    asset: require("../../assets/thiendinh/binaural_theta_5hz_carrier_285hz.wav"),
  },
  {
    id: "isochronic_theta_5hz",
    group: "brainwave",
    kind: "isochronic",
    hzLabel: "Theta 5 Hz (Iso)",
    titleVi: "Theta 5 Hz · Xung êm (Loa ngoài)",
    titleEn: "Theta 5 Hz · Isochronic (Speaker)",
    badgeVi: "Sóng não Theta",
    badgeEn: "Theta Wave",
    shortVi: "Thiền định sâu không cần tai nghe",
    shortEn: "Deep meditation on speaker",
    detailVi:
      "Xung nhịp 5 Hz êm mượt trên nền 285 Hz, phù hợp mở loa ngoài khi ngồi thiền hoặc thả lỏng cơ thể.",
    detailEn:
      "Smooth 5 Hz isochronic pulses over 285 Hz, ideal over phone speakers during seated meditation.",
    asset: require("../../assets/thiendinh/isochronic_theta_5hz_carrier_285hz.wav"),
  },
  {
    id: "binaural_alpha_10hz",
    group: "brainwave",
    kind: "binaural",
    hzLabel: "Alpha 10 Hz",
    titleVi: "Alpha 10 Hz · Thư giãn tỉnh táo (Tai nghe)",
    titleEn: "Alpha 10 Hz · Relaxed Focus (Headphones)",
    badgeVi: "Sóng não Alpha",
    badgeEn: "Alpha Wave",
    shortVi: "Thư giãn nhẹ nhàng, giảm căng thẳng",
    shortEn: "Calm awareness & stress relief",
    detailVi:
      "Nhịp chênh 10 Hz trên nền 432 Hz giúp cơ thể thả lỏng nhưng đầu óc vẫn nhẹ nhàng, tỉnh táo.",
    detailEn:
      "10 Hz stereo beat on a 432 Hz carrier eases stress while keeping your mind gently alert.",
    headphoneRecommended: true,
    asset: require("../../assets/thiendinh/binaural_alpha_10hz_carrier_432hz.wav"),
  },
  {
    id: "isochronic_alpha_10hz",
    group: "brainwave",
    kind: "isochronic",
    hzLabel: "Alpha 10 Hz (Iso)",
    titleVi: "Alpha 10 Hz · Xung êm (Loa ngoài)",
    titleEn: "Alpha 10 Hz · Isochronic (Speaker)",
    badgeVi: "Sóng não Alpha",
    badgeEn: "Alpha Wave",
    shortVi: "Thư giãn tỉnh táo qua loa ngoài",
    shortEn: "Relaxed focus on speaker",
    detailVi:
      "Xung 10 Hz dịu nhẹ trên nền 432 Hz, thích hợp nghe nền lúc nghỉ trưa hoặc tập thở xả stress.",
    detailEn:
      "Gentle 10 Hz pulses over 432 Hz for midday breaks and stress-relief breathing.",
    asset: require("../../assets/thiendinh/isochronic_alpha_10hz_carrier_432hz.wav"),
  },
  {
    id: "binaural_beta_16hz",
    group: "brainwave",
    kind: "binaural",
    hzLabel: "Beta 16 Hz",
    titleVi: "Beta 16 Hz · Tập trung nhẹ (Tai nghe)",
    titleEn: "Beta 16 Hz · Light Focus (Headphones)",
    badgeVi: "Sóng não Beta",
    badgeEn: "Beta Wave",
    shortVi: "Tỉnh táo, tập trung nhẹ ban ngày",
    shortEn: "Daytime alertness & clarity",
    detailVi:
      "Nhịp chênh 16 Hz (256 Hz / 272 Hz) hỗ trợ lấy lại sự tỉnh táo sau giờ nghỉ, không gây buồn ngủ.",
    detailEn:
      "16 Hz stereo beat (256 Hz / 272 Hz) supports crisp daytime focus without drowsiness.",
    headphoneRecommended: true,
    asset: require("../../assets/thiendinh/binaural_beta_16hz_carrier_256hz.wav"),
  },
  {
    id: "binaural_gamma_40hz",
    group: "brainwave",
    kind: "binaural",
    hzLabel: "Gamma 40 Hz",
    titleVi: "Gamma 40 Hz · Minh mẫn nhanh (Tai nghe)",
    titleEn: "Gamma 40 Hz · Crisp Focus (Headphones)",
    badgeVi: "Sóng não Gamma",
    badgeEn: "Gamma Wave",
    shortVi: "Xử lý tập trung ngắn, tỉnh thức",
    shortEn: "Short high-focus clarity",
    detailVi:
      "Nhịp chênh 40 Hz (256 Hz / 296 Hz) thường dùng cho các phiên thở ngắn 3–5 phút để tăng độ minh mẫn.",
    detailEn:
      "40 Hz stereo beat (256 Hz / 296 Hz) suited for short 3–5 minute clarity sessions.",
    headphoneRecommended: true,
    asset: require("../../assets/thiendinh/binaural_gamma_40hz_carrier_256hz.wav"),
  },
  {
    id: "solfeggio_174hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "174 Hz",
    titleVi: "174 Hz · Thư giãn nền & an toàn",
    titleEn: "174 Hz · Grounding & Comfort",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Âm trầm ấm dịu, thả lỏng cơ thể",
    shortEn: "Warm low tone for body relaxation",
    detailVi:
      "Tần số thấp nhất trong bộ Solfeggio, âm sắc trầm ấm dễ chịu, thích hợp cho bài Body Scan và thả lỏng cơ bắp.",
    detailEn:
      "Lowest tone in the Solfeggio set, warm and grounding—ideal for Body Scan and physical relaxation.",
    asset: require("../../assets/thiendinh/solfeggio_174hz.wav"),
  },
  {
    id: "solfeggio_285hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "285 Hz",
    titleVi: "285 Hz · Cân bằng & phục hồi",
    titleEn: "285 Hz · Balance & Renewal",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Thư giãn sâu, lấy lại cân bằng",
    shortEn: "Deep calm & inner balance",
    detailVi:
      "Âm nền êm dịu giúp nhịp thở ổn định, tạo cảm giác cân bằng và nhẹ nhõm sau ngày làm việc căng thẳng.",
    detailEn:
      "Gentle resonance that steadies breathing and restores a sense of calm after busy days.",
    asset: require("../../assets/thiendinh/solfeggio_285hz.wav"),
  },
  {
    id: "solfeggio_396hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "396 Hz",
    titleVi: "396 Hz · Giải tỏa căng thẳng",
    titleEn: "396 Hz · Release Tension",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Dịu lo âu, buông bỏ áp lực",
    shortEn: "Ease worry & let go of stress",
    detailVi:
      "Thường được chọn trong các bài thở xả stress để làm dịu cảm giác bồn chồn và nặng nề tâm trí.",
    detailEn:
      "Popular for stress-relief breathwork to soften restlessness and mental heaviness.",
    asset: require("../../assets/thiendinh/solfeggio_396hz.wav"),
  },
  {
    id: "solfeggio_417hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "417 Hz",
    titleVi: "417 Hz · Làm mới tâm trạng",
    titleEn: "417 Hz · Fresh Mindset",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Chuyển hóa cảm giác trì trệ",
    shortEn: "Clear stagnation & reset mood",
    detailVi:
      "Âm sắc sáng vừa phải, giúp làm mới tinh thần và cắt đứt mạch suy nghĩ lặp lại.",
    detailEn:
      "Moderately bright tone to refresh mood and gently interrupt repetitive thoughts.",
    asset: require("../../assets/thiendinh/solfeggio_417hz.wav"),
  },
  {
    id: "tuning_432hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "432 Hz",
    titleVi: "432 Hz · Âm chuẩn thiền định",
    titleEn: "432 Hz · Natural Meditation Tuning",
    badgeVi: "Cộng hưởng",
    badgeEn: "Resonance",
    shortVi: "Êm tai tự nhiên, dễ đi vào giấc ngủ",
    shortEn: "Soft natural tuning for sleep & calm",
    detailVi:
      "Âm chuẩn 432 Hz dịu hơn chuẩn 440 Hz thông thường, rất dễ chịu khi nghe lâu cùng nhịp thở 4-7-8.",
    detailEn:
      "Softer than standard 440 Hz, comfortable for extended listening alongside 4-7-8 breathing.",
    asset: require("../../assets/thiendinh/tuning_432hz.wav"),
  },
  {
    id: "solfeggio_528hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "528 Hz",
    titleVi: "528 Hz · Tĩnh tâm & thư thái",
    titleEn: "528 Hz · Peace & Clarity",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Thanh thản, tập trung hơi thở",
    shortEn: "Peaceful clarity during breathwork",
    detailVi:
      "Âm tần số quen thuộc trong thiền chánh niệm, mang lại cảm giác sáng rõ và bình an.",
    detailEn:
      "Classic mindfulness frequency offering a clear, peaceful backdrop while breathing.",
    asset: require("../../assets/thiendinh/solfeggio_528hz.wav"),
  },
  {
    id: "solfeggio_639hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "639 Hz",
    titleVi: "639 Hz · Hài hòa cảm xúc",
    titleEn: "639 Hz · Emotional Harmony",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Dịu cảm xúc, an yên nội tâm",
    shortEn: "Gentle emotional balance",
    detailVi:
      "Tần số hài hòa phù hợp khi tâm trạng dao động, giúp nhịp thở đều và êm hơn.",
    detailEn:
      "Harmonizing tone suited for settling emotional ups and downs during steady breathing.",
    asset: require("../../assets/thiendinh/solfeggio_639hz.wav"),
  },
  {
    id: "solfeggio_741hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "741 Hz",
    titleVi: "741 Hz · Thanh lọc tâm trí",
    titleEn: "741 Hz · Mental Declutter",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Giảm nhiễu suy nghĩ, nhẹ đầu",
    shortEn: "Reduce mental noise",
    detailVi:
      "Âm cao vừa phải giúp gạt bớt sự rối rắm suy nghĩ, nên mở ở âm lượng nhỏ 25–40%.",
    detailEn:
      "Crisp tone for clearing mental clutter—recommended at a gentle 25–40% volume.",
    asset: require("../../assets/thiendinh/solfeggio_741hz.wav"),
  },
  {
    id: "solfeggio_852hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "852 Hz",
    titleVi: "852 Hz · Tĩnh lặng sâu",
    titleEn: "852 Hz · Deep Stillness",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Thiền quán sâu, tĩnh lặng nội tâm",
    shortEn: "Deep contemplative stillness",
    detailVi:
      "Âm sắc trong trẻo hỗ trợ giữ sự chú tâm vào hơi thở mà không bị phân tán.",
    detailEn:
      "Clear tone that anchors attention on the breath without distraction.",
    asset: require("../../assets/thiendinh/solfeggio_852hz.wav"),
  },
  {
    id: "solfeggio_963hz",
    group: "solfeggio",
    kind: "solfeggio",
    hzLabel: "963 Hz",
    titleVi: "963 Hz · Không gian thanh thoát",
    titleEn: "963 Hz · Spacious Calm",
    badgeVi: "Solfeggio",
    badgeEn: "Solfeggio",
    shortVi: "Cảm giác thoáng đãng, tĩnh tại",
    shortEn: "Airy stillness & quiet space",
    detailVi:
      "Tần số cao nhất trong bộ Solfeggio, tạo không gian trong trẻo; nên mở âm lượng nhỏ dịu nhẹ.",
    detailEn:
      "Highest tone in the Solfeggio set, creating an airy quiet space—best at low volume.",
    asset: require("../../assets/thiendinh/solfeggio_963hz.wav"),
  },
];
