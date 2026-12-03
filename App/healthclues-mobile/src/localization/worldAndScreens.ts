import type { Locale } from "./index";

export type BilingualText = {
  vi: string;
  en: string;
};

export function pickLocale(locale: Locale, text: BilingualText): string {
  return locale === "en" ? text.en : text.vi;
}

export const WORLD_MAP_ANCHOR_TITLES: Record<string, BilingualText> = {
  village: { vi: "Khu vườn", en: "Garden" },
  quest: { vi: "Phá án", en: "Cases" },
  knowledge: { vi: "Thiên Truyện Các", en: "Sky Stories" },
  herbs: { vi: "Thảo mộc", en: "Herbs" },
  sound: { vi: "Âm thanh", en: "Sound" },
  meditation: { vi: "Thiền", en: "Zen" },
  oracle: { vi: "Cổng Thiên Cơ Các", en: "Oracle Gate" },
};

export const WORLD_NODE_LABELS: Record<string, BilingualText> = {
  sound: { vi: "Đình Âm Thanh", en: "Sound Pavilion" },
  meditation: { vi: "Điện Thiền Định", en: "Zen Sanctuary" },
  oracle: { vi: "Cổng Thiên Cơ Các", en: "Oracle Pavilion Gate" },
  knowledge: { vi: "Thiên Truyện Các", en: "Sky Stories" },
  herbs: { vi: "Vườn Thảo Mộc", en: "Herbal Garden" },
  v_ramp: { vi: "Dốc Làng", en: "Village Ramp" },
  village: { vi: "Khu vườn", en: "Cloud Garden" },
  q_ramp: { vi: "Bậc Phá Án", en: "Case Steps" },
  quest: { vi: "Nhà Phá Án", en: "Detective Hall" },
};

export const WORLD_25D_LANDMARKS: Record<
  string,
  { subtitle: BilingualText; description: BilingualText }
> = {
  village: {
    subtitle: { vi: "Khu vườn", en: "Cloud Garden" },
    description: {
      vi: "Lối vào khu vườn riêng của bạn",
      en: "Entrance to your personal garden",
    },
  },
  quest: {
    subtitle: { vi: "Nhà Phá Án", en: "Detective Hall" },
    description: {
      vi: "Thu thập manh mối và giải mã các hồ sơ sức khỏe bí ẩn",
      en: "Gather clues and solve clinical health mystery cases",
    },
  },
  knowledge: {
    subtitle: { vi: "Thiên Truyện Các", en: "Sky Stories" },
    description: {
      vi: "Thư viện vòm chứa kho tàng tri thức sức khỏe cổ truyền",
      en: "Domed library holding traditional & clinical health wisdom",
    },
  },
  herbs: {
    subtitle: { vi: "Vườn Thảo Mộc", en: "Herbal Garden" },
    description: {
      vi: "Nhà kính ươm trồng và thu thập dược liệu tự nhiên",
      en: "Greenhouse for cultivating and collecting natural herbs",
    },
  },
  sound: {
    subtitle: { vi: "Đình Âm Thanh", en: "Sound Pavilion" },
    description: {
      vi: "Thủy đình cộng hưởng âm ba thư giãn tĩnh tâm ngắm trăng",
      en: "Lakeside pavilion resonating calming ambient soundscapes",
    },
  },
  meditation: {
    subtitle: { vi: "Điện Thiền Định", en: "Zen Sanctuary" },
    description: {
      vi: "Đài thiền trên mây giúp cân bằng thân tâm trí",
      en: "Cloud-top meditation terrace to balance body and mind",
    },
  },
  oracle: {
    subtitle: { vi: "Cổng Thiên Cơ Các", en: "Oracle Pavilion Gate" },
    description: {
      vi: "Cánh cổng linh quang dẫn vào điện Bạch Hạc Tiên Sinh",
      en: "Luminous celestial portal leading into White Crane Sage Sanctuary",
    },
  },
};

export const WORLD_25D_UI = {
  walkingToLandmark: (subtitle: string, locale: Locale) =>
    locale === "en"
      ? `🚶 Walking along the stone path to ${subtitle}…`
      : `🚶 Đang dạo bước trên con đường đá tới ${subtitle}…`,
  walkingToPlaza: {
    vi: "🚶 Đang di chuyển đến vị trí đã chọn trên sân chính…",
    en: "🚶 Walking to the selected spot on the main plaza…",
  },
  arrivedLandmark: (subtitle: string, locale: Locale) =>
    locale === "en"
      ? `✨ Arrived at ${subtitle} — Tap "Explore" to open!`
      : `✨ Đã tới ${subtitle} — Chạm "Vào khám phá" để mở!`,
  arrivedPlaza: {
    vi: "✨ Đã di chuyển đến vị trí đã chọn trên sân chính!",
    en: "✨ Arrived at the selected spot on the main plaza!",
  },
  defaultHint: {
    vi: "🎯 Chạm vào địa danh trên bản đồ hoặc chạm bất kỳ đâu trên sân chính để dạo bước",
    en: "🎯 Tap a landmark on the map or anywhere on the plaza to walk there",
  },
  returningPlaza: {
    vi: "🏡 Đang quay về Sân chính (Plaza P1)...",
    en: "🏡 Returning to Main Plaza (P1)...",
  },
  plazaPill: {
    vi: "🏛️ Vùng tự do di chuyển (Sân chính)",
    en: "🏛️ Free-roam area (Main Plaza)",
  },
  exploreBtn: { vi: "Vào khám phá ▶", en: "Explore ▶" },
  walkingBtn: { vi: "Đang đi…", en: "Walking…" },
  walkHereBtn: { vi: "Đi tới đây ▶", en: "Walk here ▶" },
  soundToggleA11y: { vi: "Bật tắt âm thanh", en: "Toggle sound" },
  soundMuted: { vi: "🔇 Tắt tiếng", en: "🔇 Muted" },
  soundOn: { vi: "🔊 Âm thanh", en: "🔊 Sound" },
  pathOn: { vi: "📍 Đường: Bật", en: "📍 Path: On" },
  pathOff: { vi: "📍 Đường đi", en: "📍 Paths" },
  openingItem: (itemId: string, locale: Locale) =>
    locale === "en" ? `✨ Opening [${itemId}]...` : `✨ Đang mở [${itemId}]...`,
};

export const RPG_MENU_TEXT: Record<
  string,
  { label: BilingualText; infoTitle: BilingualText; infoDesc: BilingualText }
> = {
  bag: {
    label: { vi: "Túi đồ", en: "Bag" },
    infoTitle: { vi: "🎒 Túi Đồ Thám Hiểm", en: "🎒 Explorer Bag" },
    infoDesc: {
      vi: "Đang chứa vật phẩm khám phá (Bình thảo dược, Thạch anh xanh, Cuộn bí kíp...).",
      en: "Contains collected items (Herbal infusions, Green quartz, Lore scrolls...).",
    },
  },
  journey: {
    label: { vi: "Hành trình", en: "Journey" },
    infoTitle: { vi: "📖 Nhật Ký Hành Trình", en: "📖 Journey Journal" },
    infoDesc: {
      vi: "Khám phá tiến độ các mục tiêu và lộ trình chăm sóc sức khỏe.",
      en: "Track your wellness goal progress and daily health roadmap.",
    },
  },
  quest: {
    label: { vi: "Nhiệm vụ", en: "Quests" },
    infoTitle: { vi: "📜 Bảng Nhiệm Vụ", en: "📜 Quest Board" },
    infoDesc: {
      vi: "Nhiệm vụ thám hiểm rèn luyện sức khỏe mỗi ngày.",
      en: "Daily exploration quests to build healthy habits.",
    },
  },
  detective: {
    label: { vi: "Phá án", en: "Cases" },
    infoTitle: { vi: "🔍 Hồ Sơ Phá Án", en: "🔍 Case Files" },
    infoDesc: {
      vi: "Thu thập manh mối từ các cảnh giới để giải mã ca bệnh lâm sàng.",
      en: "Gather clues across realms to solve clinical health mysteries.",
    },
  },
  account: {
    label: { vi: "Tài khoản", en: "Profile" },
    infoTitle: { vi: "👑 Hồ Sơ Thám Hiểm Giả", en: "👑 Adventurer Profile" },
    infoDesc: {
      vi: "Xem thông tin cá nhân, huy hiệu danh dự và cấp độ thám hiểm.",
      en: "View personal details, honor badges, and explorer level.",
    },
  },
  home: {
    label: { vi: "Khu Vườn", en: "Garden" },
    infoTitle: { vi: "🏡 Về Khu Vườn", en: "🏡 Herb Garden" },
    infoDesc: {
      vi: "Đưa nhân vật quay về Khu Vườn thảo mộc của bạn.",
      en: "Return your character to your Herb Garden.",
    },
  },
};

export const RPG_MENU_UI = {
  collapseA11y: { vi: "Thu gọn menu", en: "Collapse menu" },
  expandA11y: { vi: "Mở rộng menu", en: "Expand menu" },
};

export const WORLD_SCREEN_TEXT = {
  realmPill: { vi: "Vương Quốc", en: "Kingdom" },
  realmA11y: { vi: "Vương Quốc HealthClues", en: "HealthClues Realm" },
  valleyPill: { vi: "Thung Lũng", en: "Valley" },
  valleyA11y: {
    vi: "Thung Lũng Giấc Ngủ Tạm Khóa",
    en: "Sleep Valley Temporarily Locked",
  },
  valleyLockedMsg: {
    vi: "Thung Lũng Giấc Ngủ đang tạm khóa để nâng cấp. Vui lòng khám phá Vương Quốc HealthClues!",
    en: "Sleep Valley is temporarily locked for upgrades. Please explore HealthClues Realm!",
  },
  overworldTitle: {
    vi: "8 Vùng Đất Sinh Cảnh HealthClues",
    en: "8 HealthClues World Biomes",
  },
  overworldSub: {
    vi: "Khám phá hệ sinh thái sống khỏe. Vùng đất hiện đang mở: Vương Quốc HealthClues.",
    en: "Explore the wellness ecosystem. Currently open: HealthClues Realm.",
  },
  biomeDeveloping: (name: string, locale: Locale) =>
    locale === "en"
      ? `${name} is under development. Explore HealthClues Realm first!`
      : `${name} đang được phát triển, hãy khám phá Vương Quốc trước!`,
  biomeOpenLabel: {
    vi: "Đang mở khám phá · Trại thám hiểm",
    en: "Open for exploration · Base Camp",
  },
  biomeLockedLabel: {
    vi: "Tạm khóa nâng cấp",
    en: "Locked for upgrades",
  },
  enterBiomeBtn: { vi: "Vào Vùng Đất", en: "Enter Realm" },
  closeDetailsA11y: { vi: "Đóng chi tiết", en: "Close details" },
  myHomeBadge: { vi: "⭐ TỔ ẤM CỦA BẠN", en: "⭐ YOUR COZY HOME" },
  myHomeOnline: { vi: "🟢 Đang mở cửa", en: "🟢 Open Now" },
  myHomeTitle: { vi: "Chalet Gỗ Ấm Áp", en: "Warm Wooden Chalet" },
  myHomeSubtitle: {
    vi: "Phong cách Bắc Âu · Cấp 2 · Đầy đủ nội thất",
    en: "Nordic Style · Lv. 2 · Fully Furnished",
  },
  enterMyHomeBtn: {
    vi: "Bước Vào Nhà Của Bạn 🏡",
    en: "Enter Your Home 🏡",
  },
  neighborhoodHeading: {
    vi: "BẢN ĐỒ KHU PHỐ CÁC CƯ DÂN (MINH HỌA)",
    en: "NEIGHBORHOOD RESIDENTS MAP (SHOWCASE)",
  },
  neighborhoodSub: {
    vi: "Khám phá ngôi nhà của những người bạn cùng rèn luyện lối sống lành mạnh trong làng:",
    en: "Explore the homes of fellow villagers practicing healthy habits together:",
  },
  yourHouseBadge: { vi: "Nhà của bạn", en: "Your Home" },
  enterHomeNowBtn: { vi: "Vào Nhà Ngay 🏡", en: "Enter Home Now 🏡" },
  sentWishBtn: { vi: "Đã Gửi Lời Chúc ❤️", en: "Wish Sent ❤️" },
  visitAndHeartBtn: {
    vi: "Ghé Thăm & Gửi Tim (+5 EXP)",
    en: "Visit & Send Heart (+5 EXP)",
  },
  evidenceHeading: {
    vi: "Bằng chứng & Hướng dẫn:",
    en: "Evidence & Guide:",
  },
  breathingTitle: {
    vi: "Thực Hành Thở 4-7-8",
    en: "4-7-8 Breathing Practice",
  },
  breathInhale: { vi: "Hít vào chậm (4s)", en: "Inhale slowly (4s)" },
  breathHold: { vi: "Giữ hơi (7s)", en: "Hold breath (7s)" },
  breathExhale: { vi: "Thở ra êm (8s)", en: "Exhale gently (8s)" },
  breathFinishBtn: {
    vi: "Hoàn Thành Bài Tập (+10 EXP)",
    en: "Complete Exercise (+10 EXP)",
  },
  peerOnline: {
    vi: "🟢 Bạn đồng hành online",
    en: "🟢 Companion online",
  },
  peerWaveBtn: { vi: "Vẫy tay chào bạn", en: "Wave hello" },
  peerCheerBtn: { vi: "Cổ vũ cùng sống khỏe", en: "Send wellness cheer" },
  peerTeaBtn: {
    vi: "Mời một tách trà thảo mộc",
    en: "Offer herbal tea",
  },
  watermillMsg: {
    vi: "Guồng Nước Suối: Tiếng suối róc rách thanh bình bên sườn núi.",
    en: "Stream Watermill: Peaceful babbling brook along the mountainside.",
  },
  fountainMsg: {
    vi: "Quảng Trường & Giếng Ước: Bạn đã uống ngụm nước trong lành (+10 EXP)!",
    en: "Plaza & Wishing Well: You took a refreshing sip of spring water (+10 EXP)!",
  },
  visitedLandmark: (label: string, locale: Locale) =>
    locale === "en" ? `Visited: ${label}` : `Đã ghé thăm: ${label}`,
  checkinSuccess: {
    vi: "Điểm danh thành công! +10 EXP đã được ghi nhận.",
    en: "Check-in complete! +10 EXP recorded.",
  },
  checkinAlreadyDone: {
    vi: "Hôm nay bạn đã hoàn thành điểm danh rồi!",
    en: "You already completed today's check-in!",
  },
  checkinMemo: {
    vi: "Điểm danh nhanh từ Bản Đồ RPG",
    en: "Quick check-in from RPG Map",
  },
  profileHonor: (lvl: number, xp: number, locale: Locale) =>
    locale === "en"
      ? `Current Honor Profile: Level ${lvl} · ${xp} EXP earned.`
      : `Hồ sơ vinh danh hiện tại: Cấp ${lvl} · ${xp} EXP tích lũy.`,
  savedHabitsToJourney: (count: number, locale: Locale) =>
    locale === "en"
      ? `Saved ${count} habits to your Journey!`
      : `Đã lưu thành công ${count} thói quen vào mục Hành Trình!`,
  rewardDefaultTitle: {
    vi: "Chìa Khóa Cổ Vật Cổ Xưa",
    en: "Ancient Relic Key",
  },
  rewardSubtitle: {
    vi: "Chiến Thắng Vệ Binh Thói Quen",
    en: "Defeated the Habit Guardian",
  },
  rewardDefaultDesc: {
    vi: "Chúc mừng bạn đã trả lời chính xác câu đố y khoa! Nhận Chìa Khóa Cổ Vật để mở rộng lưu trữ thói quen.",
    en: "Congrats on solving the medical riddle! Receive an Ancient Relic Key to expand your habit slots.",
  },
};

export const HOME_SCREEN_TEXT = {
  newBadge: { vi: "Mới!", en: "New!" },
  lightAuto: {
    vi: "Ánh sáng: Tự động theo giờ thực",
    en: "Lighting: Auto by real time",
  },
  lightDay: { vi: "Ánh sáng: Ban ngày", en: "Lighting: Daytime" },
  lightNight: { vi: "Ánh sáng: Ban đêm", en: "Lighting: Nighttime" },
  modeAuto: { vi: "Tự động", en: "Auto" },
  modeDayShort: { vi: "Ngày", en: "Day" },
  modeDayFull: { vi: "Ban ngày", en: "Daytime" },
  modeNightShort: { vi: "Đêm", en: "Night" },
  modeNightFull: { vi: "Ban đêm", en: "Nighttime" },
  parallaxStandard: { vi: "Chiều sâu 2.5D: Chuẩn", en: "2.5D Depth: Standard" },
  parallaxStrong: { vi: "Chiều sâu 2.5D: Mạnh mẽ", en: "2.5D Depth: Strong" },
  parallaxGentle: { vi: "Chiều sâu 2.5D: Dịu nhẹ", en: "2.5D Depth: Gentle" },
  parallaxOff: { vi: "Chiều sâu 2.5D: Đã tắt", en: "2.5D Depth: Off" },
  fullScreen: { vi: "Full màn", en: "Fullscreen" },
  overview: { vi: "Toàn cảnh", en: "Overview" },
  claimGiftShort: { vi: "Nhận Quà", en: "Claim Gift" },
  claimGiftFull: { vi: "Nhận Quà (1/2)", en: "Claim Gift (1/2)" },
  openFirstGiftHint: {
    vi: "Mở Quà Tân Gia đầu tiên để nhận Sofa →",
    en: "Open your first Housewarming Gift to get a Sofa →",
  },
  allCount: (count: number, locale: Locale) =>
    locale === "en" ? `All ${count} items` : `Đủ ${count} món`,
  lockedItem: { vi: "Chưa mở", en: "Locked" },
  welcomeHouseDesc: {
    vi: "Ngôi nhà gỗ ấm cúng tại Làng Sống Khỏe đang chờ bạn trang hoàng. Mở ngay món quà đầu tiên để đặt vào Phòng Khách!",
    en: "Your cozy wooden cabin in Wellness Village awaits! Open your first gift to furnish the Living Room.",
  },
  sofaDesc: {
    vi: "Sofa êm ái đặt tại trung tâm Phòng Khách ngắm cảnh tuyết trắng.",
    en: "Plush sofa placed in the center of the Living Room overlooking the snow.",
  },
  rewardBadge: {
    vi: "Phần Thưởng Nhiệm Vụ Sống Khỏe",
    en: "Wellness Quest Reward",
  },
  pick1Of2Title: {
    vi: "Chọn 1 Trong 2 Món Nội Thất",
    en: "Choose 1 of 2 Furniture Items",
  },
  pick1Of2Desc: {
    vi: "Chọn món đồ bạn yêu thích nhất để bày trí vào căn nhà nghỉ dưỡng của mình.",
    en: "Pick your favorite piece to decorate your wellness retreat.",
  },
  selectedTag: { vi: "Đã chọn", en: "Selected" },
  confirmClaimBtn: { vi: "Xác Nhận Nhận Thưởng", en: "Confirm Reward" },
  laterBtn: { vi: "Để sau", en: "Later" },
  unlockViaGiftBtn: {
    vi: "Mở khóa qua Nhận Quà (1/2) →",
    en: "Unlock via Claim Gift (1/2) →",
  },
  resetHouseTitle: { vi: "Đặt Lại Căn Nhà?", en: "Reset Home?" },
  resetHouseDesc: {
    vi: "Thao tác này đưa toàn bộ nội thất về trạng thái trống ban đầu để nhận lại quà tân gia từ đầu.",
    en: "This resets all furniture to empty so you can replay the housewarming gifts from the start.",
  },
  confirmResetBtn: { vi: "Xác Nhận Đặt Lại", en: "Confirm Reset" },
  cancelBtn: { vi: "Hủy", en: "Cancel" },
  toastWelcomeSofa: {
    vi: "Tân gia thành công! Bộ Sofa đã được bày trí trong Phòng Khách.",
    en: "Housewarming complete! The Sofa is now placed in the Living Room.",
  },
  toastAllCollected: {
    vi: "Bạn đã sưu tập đủ 10/10 món nội thất Làng Sống Khỏe!",
    en: "You've collected all 10/10 Wellness Village furniture items!",
  },
  toastResetDone: {
    vi: "Đã đặt lại căn nhà về trạng thái ban đầu.",
    en: "Home has been reset to its initial state.",
  },
};

export const JOURNEY_SCREEN_TEXT = {
  errEmptyTitle: {
    vi: "Vui lòng nhập tên thói quen sống khỏe của bạn.",
    en: "Please enter a name for your healthy habit.",
  },
  defaultTarget: { vi: "Hằng ngày", en: "Daily" },
  defaultUnit: { vi: "mục tiêu", en: "goal" },
  defaultDesc: (title: string, locale: Locale) =>
    locale === "en"
      ? `Habit "${title}" practiced consistently every day.`
      : `Thói quen "${title}" rèn luyện đều đặn hằng ngày.`,
  defaultEvidence: {
    vi: "Người dùng tự thiết lập",
    en: "User-created habit",
  },
  toastAdded: {
    vi: "Đã thêm thói quen mới vào Hành Trình (+20 EXP)!",
    en: "Added new habit to your Journey (+20 EXP)!",
  },
  errSaveFailed: {
    vi: "Không thể lưu thói quen.",
    en: "Could not save habit.",
  },
  saveHabitBtn: {
    vi: "LƯU THÓI QUEN VÀO HÀNH TRÌNH (+20 EXP)",
    en: "SAVE HABIT TO JOURNEY (+20 EXP)",
  },
};

export const DAILY_CARE_TEXT = {
  checkinMemo: {
    vi: "Điểm danh nhiệm vụ hàng ngày",
    en: "Daily quest check-in",
  },
  feedbackAwarded: (exp: number, locale: Locale) =>
    locale === "en"
      ? `Check-in confirmed (+${exp} EXP)!`
      : `Đã xác nhận điểm danh (+${exp} EXP)!`,
  feedbackUpdated: {
    vi: "Đã cập nhật trạng thái hoàn thành hôm nay!",
    en: "Updated today's completion status!",
  },
  feedbackSaved: {
    vi: "Đã lưu bảng nhiệm vụ hôm nay.",
    en: "Saved today's quest board.",
  },
  feedbackError: {
    vi: "Không thể xác nhận lúc này. Vui lòng thử lại.",
    en: "Could not confirm right now. Please try again.",
  },
  saveCheckinA11y: {
    vi: "Lưu điểm danh hôm nay",
    en: "Save today's check-in",
  },
};

export const INVENTORY_TEXT = {
  breathCompleteToast: (name: string, locale: Locale) =>
    locale === "en"
      ? `Great job completing ${name} (+20 EXP)!`
      : `Hoàn thành xuất sắc bài tập ${name} (+20 EXP)!`,
};

export const PROFILE_TEXT = {
  freqDaily: { vi: "Hằng ngày", en: "Daily" },
  freqWeekdays: { vi: "Thứ 2–6", en: "Mon–Fri" },
  freqWeekly: { vi: "Hằng tuần", en: "Weekly" },
  reminderOff: {
    vi: "Đã tắt lịch nhắc nhở hằng ngày.",
    en: "Daily reminder schedule turned off.",
  },
  reminderSavedNoPerm: (time: string, locale: Locale) =>
    locale === "en"
      ? `Saved ${time} schedule. Please enable notification permissions in device settings.`
      : `Đã lưu khung giờ ${time}, vui lòng cấp quyền thông báo trong cài đặt thiết bị.`,
  reminderSavedSynced: (time: string, synced: boolean, locale: Locale) =>
    locale === "en"
      ? `Saved wellness reminder at ${time}${synced ? " (synced)" : ""}.`
      : `Đã lưu nhắc nhở sống khỏe lúc ${time}${synced ? " (đã đồng bộ)" : ""}.`,
  deleteAccountNotice: {
    vi: "Yêu cầu xóa tài khoản đang được xử lý theo quy định bảo mật.",
    en: "Account deletion request is being processed per privacy policy.",
  },
};

export const LUMI_CHAT_TEXT = {
  nicknameTitle: {
    vi: "Chào bạn mới đến Làng Mây! ✨",
    en: "Welcome to Cloud Village! ✨",
  },
  nicknamePrompt: {
    vi: "Nhà Tiên Tri bảo Lumi phải gọi đúng tên thì phép màu sống khỏe mới linh nghiệm. Bạn muốn Lumi gọi bạn là gì?",
    en: "The Oracle told Lumi to call you by name for our wellness journey to begin! What should Lumi call you?",
  },
  nicknamePlaceholder: {
    vi: "Nhập tên thân mật (1–30 ký tự)...",
    en: "Enter your nickname (1–30 chars)...",
  },
  nicknameErrorEmpty: {
    vi: "Hãy nhập tên thân mật để Lumi nhớ nhé.",
    en: "Please enter a nickname for Lumi to remember.",
  },
  nicknameSaveBtn: {
    vi: "Ghi nhớ tên mình ✨",
    en: "Remember My Name ✨",
  },
  inputPlaceholder: {
    vi: "Chia sẻ cảm giác hôm nay... (tối đa 140 ký tự)",
    en: "Share how you feel today... (max 140 chars)",
  },
  sendBtn: {
    vi: "Gửi",
    en: "Send",
  },
  laterBtn: {
    vi: "Để sau",
    en: "Later",
  },
  restartTourLink: {
    vi: "Bật hướng dẫn từng bước",
    en: "Turn on step-by-step tour",
  },
  suggestionCardTitle: {
    vi: "✨ Lumi gợi ý hôm nay",
    en: "✨ Lumi's Suggestion Today",
  },
  addToJourneyBtn: {
    vi: "+ Thêm vào Hành Trình",
    en: "+ Add to Journey",
  },
  addedToJourneyBtn: {
    vi: "✓ Đã thêm vào Hành Trình",
    en: "✓ Added to Journey",
  },
  donePlayBtn: {
    vi: "Xong, vào chơi tiếp 🚀",
    en: "Done, back to game 🚀",
  },
  urgentBadge: {
    vi: "⚠️ Lưu ý an toàn y tế",
    en: "⚠️ Medical Safety Notice",
  },
};

export const PROFILE_LUMI_TEXT = {
  lumiSectionTitle: {
    vi: "Đồng Hành Cùng Lumi",
    en: "Lumi Companion",
  },
  nicknameLabel: {
    vi: "Tên thân mật",
    en: "Nickname",
  },
  nicknamePlaceholder: {
    vi: "Chưa đặt tên thân mật...",
    en: "No nickname set yet...",
  },
  saveNicknameBtn: {
    vi: "Lưu tên",
    en: "Save",
  },
  nicknameSavedNotice: (name: string, locale: Locale) =>
    locale === "en"
      ? `Lumi will now call you "${name}"!`
      : `Lumi sẽ gọi bạn là "${name}" từ bây giờ!`,
  nicknameInvalidNotice: {
    vi: "Vui lòng nhập tên thân mật từ 1–30 ký tự.",
    en: "Please enter a nickname between 1 and 30 characters.",
  },
  resetMemoryBtn: {
    vi: "Làm mới trí nhớ Lumi",
    en: "Reset Lumi Memory",
  },
  resetMemoryDesc: {
    vi: "Xóa các ghi chú trò chuyện của Lumi (giữ nguyên Cấp, Xu & Hành Trình)",
    en: "Clear Lumi's chat memory (keeps Level, Coins & Journey)",
  },
  resetMemoryDoneNotice: {
    vi: "Đã làm mới trí nhớ của Lumi về trạng thái ban đầu.",
    en: "Lumi's memory has been reset to a fresh start.",
  },
  resetConfirmTitle: {
    vi: "Làm mới trí nhớ Lumi?",
    en: "Reset Lumi Memory?",
  },
  resetConfirmBody: {
    vi: "Toàn bộ lịch sử trò chuyện và tín hiệu sức khỏe Lumi đã ghi nhớ sẽ được xóa sạch. Cấp độ, Xu, Túi đồ và Hành Trình của bạn vẫn giữ nguyên.",
    en: "All Lumi chat history and remembered health signals will be cleared. Your Level, Coins, Bag, and Journey remain untouched.",
  },
};

export const ORACLE_TEXT = {
  pavilionTitle: {
    vi: "Thiên Cơ Các",
    en: "Oracle Pavilion",
  },
  sageName: {
    vi: "Bạch Hạc Tiên Sinh",
    en: "White Crane Sage",
  },
  speechIdle: {
    vi: "Ta có lời nhắn cho bạn.",
    en: "I have a message for you.",
  },
  speechResult: (name: string, locale: Locale) =>
    locale === "en"
      ? `Greetings ${name}, here is your cosmic alignment.`
      : `Lữ khách ${name}, bản mệnh hôm nay đã rõ.`,
  worldReminderTitle: {
    vi: "Thiên Cơ Các",
    en: "Oracle Pavilion",
  },
  worldReminderNew: {
    vi: "Lời Nhắn Mới · +20 Xu",
    en: "Daily Message · +20 Coins",
  },
  worldReminderDone: {
    vi: "Lá Số & Lời Nhắn",
    en: "Chart & Advice",
  },
  dailyCareCardTitle: {
    vi: "🪶 Lời Nhắn Của Bạch Hạc Tiên Sinh Hôm Nay",
    en: "🪶 Today's Message from White Crane Sage",
  },
  dailyCareCardDescUnclaimed: {
    vi: "Khai mở lá số Bát Tự, xem giờ hoàng đạo & nhận +20 Xu dưỡng sinh",
    en: "Unlock your Bazi alignment, golden hours & claim +20 wellness Coins",
  },
  dailyCareCardDescClaimed: {
    vi: "Đã nhận lời nhắn hôm nay · Chạm để xem lại hoặc thỉnh an Tiên Sinh",
    en: "Today's message viewed · Tap to review chart or consult the Sage",
  },
  dailyCareCardCtaNew: {
    vi: "Nhận +20 Xu",
    en: "Claim +20",
  },
  dailyCareCardCtaView: {
    vi: "Mở Thiên Cơ",
    en: "Open",
  },
  onboardingTitle: {
    vi: "Khai Mở Bản Mệnh",
    en: "Unlock Natal Chart",
  },
  onboardingSub: {
    vi: "Ghi lại ngày giờ sinh vào Tinh Bản để Tiên Sinh khai mở huyền cơ",
    en: "Enter your birth details into the Star Chart for a tailored Bazi reading",
  },
  namePlaceholder: {
    vi: "Nhập họ và tên",
    en: "Enter full name",
  },
  dateLabel: {
    vi: "Ngày sinh (YYYY-MM-DD)",
    en: "Birth Date (YYYY-MM-DD)",
  },
  timeLabel: {
    vi: "Giờ sinh (HH:mm)",
    en: "Birth Time (HH:mm)",
  },
  genderMale: {
    vi: "● Nam (Dương)",
    en: "● Male (Yang)",
  },
  genderFemale: {
    vi: "● Nữ (Âm)",
    en: "● Female (Yin)",
  },
  unlockBtn: {
    vi: "KHAI MỞ BẢN MỆNH",
    en: "UNLOCK NATAL CHART",
  },
  tabChart: {
    vi: "📜 Lá Số Bản Mệnh",
    en: "📜 Natal Chart",
  },
  tabDaily: {
    vi: "☀️ Lời Nhắn Hôm Nay",
    en: "☀️ Daily Message",
  },
  editInfo: {
    vi: "↺ Đổi thông tin",
    en: "↺ Edit info",
  },
  fourPillarsTitle: {
    vi: "TỨ TRỤ BÁT TỰ",
    en: "FOUR PILLARS (BAZI)",
  },
  fourPillarsSub: {
    vi: "(NĂM · THÁNG · NGÀY · GIỜ)",
    en: "(YEAR · MONTH · DAY · HOUR)",
  },
  pillarYear: { vi: "Năm", en: "Year" },
  pillarMonth: { vi: "Tháng", en: "Month" },
  pillarDay: { vi: "Ngày", en: "Day" },
  pillarHour: { vi: "Giờ", en: "Hour" },
  natureTitle: {
    vi: "🌟 Cốt Cách Khí Mệnh",
    en: "🌟 Core Natal Temperament",
  },
  strengthTitle: { vi: "⚡ Thế Mạnh", en: "⚡ Strengths" },
  cautionTitle: { vi: "⚠️ Tiết Chế", en: "⚠️ Mindful Balance" },
  healthTitle: {
    vi: "🌿 Gốc Rễ Dưỡng Sinh Tạng Phủ",
    en: "🌿 Constitutional Wellness Root",
  },
  claimDailyBtn: {
    vi: "✨ NHẬN LỜI NHẮN & +20 XU HÔM NAY",
    en: "✨ CLAIM DAILY MESSAGE (+20 COINS)",
  },
  claimedDailyBadge: {
    vi: "✓ Đã nhận +20 Xu hôm nay",
    en: "✓ Claimed +20 Coins today",
  },
  fashionLabel: { vi: "👘 Y phục & Sắc độ cân bằng:", en: "👘 Balancing Attire:" },
  fashionLuckyPrefix: { vi: "Nên mặc:", en: "Wear:" },
  fashionAvoidPrefix: { vi: "Hạn chế:", en: "Avoid:" },
  foodLabel: { vi: "🥗 Dinh dưỡng cân bằng:", en: "🥗 Balancing Nutrition:" },
  shouldDoLabel: { vi: "✅ Hôm nay nên làm:", en: "✅ Do Today:" },
  shouldAvoidLabel: { vi: "⛔ Hôm nay cần tránh:", en: "⛔ Avoid Today:" },
  zodiacCardTitle: { vi: "🌟 Cung Hoàng Đạo Hôm Nay", en: "🌟 Today's Zodiac Insight" },
  elementWhyHeading: { vi: "🧭 Luận giải Mệnh & Ngày:", en: "🧭 Element & Day Breakdown:" },
  goldenHourLabel: { vi: "⏰ Thời khắc vàng:", en: "⏰ Golden Hours:" },
  cautionHourLabel: { vi: "Giờ lưu ý:", en: "Caution Window:" },
  askHeader: {
    vi: "💬 Thỉnh An Tiên Sinh",
    en: "💬 Consult the Sage",
  },
  askCostBadge: {
    vi: "🪙 30 Xu / lượt",
    en: "🪙 30 Coins",
  },
  askPlaceholder: {
    vi: "Hỏi về công việc, hợp đồng, tình cảm, xuất hành...",
    en: "Ask about contracts, career, harmony, or travel...",
  },
  askChip1: {
    vi: "💼 Đàm phán hợp đồng hôm nay?",
    en: "💼 Negotiating a major contract today?",
  },
  askChip2: {
    vi: "❤️ Tình cảm & gia đạo?",
    en: "❤️ Harmony & relationships?",
  },
  askChip3: {
    vi: "🧭 Xuất hành hướng nào tốt?",
    en: "🧭 Best departure window & direction?",
  },
  videoStatusNatal: {
    vi: "Bạch Hạc Tiên Sinh đang bấm đốt ngón tay, định vị Tứ Trụ Bát Tự...",
    en: "White Crane Sage is casting your Four Pillars Bazi chart...",
  },
  videoSubNatal: {
    vi: "Đang liên kết Can Chi, Ngũ Hành & Cốt Cách Tiên Thiên",
    en: "Aligning Heavenly Stems, Earthly Branches & Elements",
  },
  videoStatusAsk: {
    vi: "Bạch Hạc Tiên Sinh đang bấm đốt ngón tay, thấu thị càn khôn...",
    en: "White Crane Sage is divining your chart & daily transit...",
  },
  videoSubAsk: {
    vi: "Đang thẩm định Tứ Trụ Bát Tự & tương tác Lưu Nhật",
    en: "Analyzing Day Master, Useful Elements & Transit Clashes",
  },
  popupBadgeNatal: {
    vi: "✨ TỨ TRỤ TIÊN THIÊN",
    en: "✨ NATAL FOUR PILLARS",
  },
  popupBadgeAsk: {
    vi: "✨ BÁT TỰ THỰC CHIẾN",
    en: "✨ BAZI PRACTICAL READING",
  },
  popupTitleNatal: {
    vi: "Lá Số Bản Mệnh Khởi Khái",
    en: "Natal Destiny Overview",
  },
  popupTitleAsk: {
    vi: "Bạch Hạc Tiên Sinh Luận Giải",
    en: "White Crane Sage Reading",
  },
  popupBtnProceedDaily: {
    vi: "XEM LỜI NHẮN HÔM NAY (🪙 NHẬN +20 XU) →",
    en: "VIEW DAILY MESSAGE (🪙 CLAIM +20 COINS) →",
  },
  popupBtnProceedDailyClaimed: {
    vi: "XEM LỜI NHẮN HÔM NAY →",
    en: "VIEW TODAY'S MESSAGE →",
  },
  popupBtnCloseAsk: {
    vi: "ĐÃ THẤU HIỂU · TRỞ VỀ THIÊN CƠ CÁC",
    en: "UNDERSTOOD · RETURN TO PAVILION",
  },
  errAuthRequired: {
    vi: "Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập. Vui lòng đăng nhập lại để lưu lá số & nhận Xu.",
    en: "Your sign-in session expired or is missing. Please sign in again to save your chart and claim Coins.",
  },
  reloginBtn: {
    vi: "Đăng nhập lại →",
    en: "Sign in again →",
  },
  errInsufficientCoins: {
    vi: "Cần ít nhất 30 Xu để thỉnh an Tiên Sinh!",
    en: "At least 30 Coins required to consult the Sage!",
  },
  errInvalidDate: {
    vi: "Ngày sinh vui lòng nhập theo định dạng YYYY-MM-DD (VD: 1998-09-12).",
    en: "Please enter birth date in YYYY-MM-DD format (e.g. 1998-09-12).",
  },
  toastClaimSuccess: {
    vi: "✨ Khai mở lời nhắn hôm nay thành công! +20 Xu",
    en: "✨ Today's Oracle message unlocked! +20 Coins",
  },
  toastAlreadyClaimed: {
    vi: "Bạn đã nhận +20 Xu Thiên Cơ hôm nay rồi.",
    en: "You already claimed today's +20 Oracle Coins.",
  },
  latestAnswerLabel: {
    vi: "📜 Luận giải gần nhất:",
    en: "📜 Latest Reading:",
  },
  natalDetailBtn: {
    vi: "📜 XEM CHI TIẾT LÁ SỐ BẢN MỆNH TRỌN ĐỜI →",
    en: "📜 VIEW FULL LIFETIME NATAL CHART →",
  },
  natalDetailPill: {
    vi: "📜 Chi tiết trọn đời →",
    en: "📜 Full Chart →",
  },
  natalDetailSub: {
    vi: "Mở bảng Tứ Trụ, Thập Thần, Ngũ Hành vượng khuyết, Đại Vận 10 năm & Cẩm nang trọn đời",
    en: "Explore Four Pillars, Five Elements balance, 10-year Luck Cycles & Lifetime Codex",
  },
  lifetimeBadge: {
    vi: "MỆNH BÀN TRỌN ĐỜI · BÁT TỰ & NẠP ÂM",
    en: "LIFETIME ARCHETYPE CODEX · FIVE ELEMENTS",
  },
  lifetimeTitle: {
    vi: "Lá Số Bản Mệnh Trọn Đời",
    en: "Full Lifetime Destiny Chart",
  },
  lifetimeCloseBtn: {
    vi: "ĐÓNG BẢNG CHI TIẾT · QUAY LẠI",
    en: "CLOSE LIFETIME CHART · BACK",
  },
  coinsLabel: (coins: number, locale: Locale) =>
    locale === "en" ? `${coins.toLocaleString()} Coins` : `${coins.toLocaleString()} Xu`,
};


