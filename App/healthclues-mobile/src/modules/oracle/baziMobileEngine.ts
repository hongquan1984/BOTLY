import type { Locale } from "@/localization";
import { NAP_AM_CODEX } from "./lifetimeChartEngine";

export interface LifetimeStageReading {
  index: number;
  canChi: string;
  ageRange: string;
  yearRange: string;
  element: string;
  tone: "auspicious" | "steady" | "tempering";
  ratingLabel: string;
  stageTitle: string;
  analysis: string;
}

export interface LifetimeAiReading {
  version: number;
  locale: "vi" | "en";
  tongQuanCachCuc: string;
  congDanhSuNghiep: string;
  taiLocGiuCua: string;
  tinhDuyenGiaDao: string;
  sucKhoeDuongSinh: string;
  vanHanCanLuuY: string;
  loiKhuyenTuThan: string;
  cacChangDaiVan: LifetimeStageReading[];
  aiSource: string;
  generatedAt: string;
}

export interface OracleProfile {
  fullName: string;
  birthDate: string;
  birthTime?: string;
  gender: "male" | "female" | "other";
  zodiacSign: string;
  zodiacElement: string;
  lunarBirthDate: string;
  canChiYear: string;
  canChiMonth: string;
  canChiDay: string;
  canChiHour?: string;
  element: "Kim" | "Mộc" | "Thủy" | "Hỏa" | "Thổ";
  elementDetail: string;
  lifetimeReading?: LifetimeAiReading | null;
}

export type FiveElement = "Kim" | "Mộc" | "Thủy" | "Hỏa" | "Thổ";

export interface DailyFortune {
  date: string;
  vitalityScore: number;
  themeTitle: string;
  elementRelation: string;
  luckyColor: string;
  avoidColor: string;
  fashionAdvice: string;
  nutritionNature: string;
  universalDishes: string[];
  nutritionAdvice: string;
  favorableHours: string;
  cautionHours: string;
  shouldDo: string;
  shouldAvoid: string;
  cosmicQuote: string;
  zodiacDaily?: string;
}

export interface ElementLore {
  nature: string;
  strength: string;
  caution: string;
  health: string;
}

export const THIEN_CAN = ["Canh", "Tân", "Nhâm", "Quý", "Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ"];
export const DIA_CHI = ["Thân", "Dậu", "Tuất", "Hợi", "Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi"];

const NAP_AM_DATA: Record<string, { element: OracleProfile["element"]; detail: string }> = {
  "Giáp Tý": { element: "Kim", detail: "Hải Trung Kim" }, "Ất Sửu": { element: "Kim", detail: "Hải Trung Kim" },
  "Bính Dần": { element: "Hỏa", detail: "Lư Trung Hỏa" }, "Đinh Mão": { element: "Hỏa", detail: "Lư Trung Hỏa" },
  "Mậu Thìn": { element: "Mộc", detail: "Đại Lâm Mộc" }, "Kỷ Tỵ": { element: "Mộc", detail: "Đại Lâm Mộc" },
  "Canh Ngọ": { element: "Thổ", detail: "Lộ Bàng Thổ" }, "Tân Mùi": { element: "Thổ", detail: "Lộ Bàng Thổ" },
  "Nhâm Thân": { element: "Kim", detail: "Kiếm Phong Kim" }, "Quý Dậu": { element: "Kim", detail: "Kiếm Phong Kim" },
  "Giáp Tuất": { element: "Hỏa", detail: "Sơn Đầu Hỏa" }, "Ất Hợi": { element: "Hỏa", detail: "Sơn Đầu Hỏa" },
  "Bính Tý": { element: "Thủy", detail: "Giản Hạ Thủy" }, "Đinh Sửu": { element: "Thủy", detail: "Giản Hạ Thủy" },
  "Mậu Dần": { element: "Thổ", detail: "Thành Đầu Thổ" }, "Kỷ Mão": { element: "Thổ", detail: "Thành Đầu Thổ" },
  "Canh Thìn": { element: "Kim", detail: "Bạch Lạp Kim" }, "Tân Tỵ": { element: "Kim", detail: "Bạch Lạp Kim" },
  "Nhâm Ngọ": { element: "Mộc", detail: "Dương Liễu Mộc" }, "Quý Mùi": { element: "Mộc", detail: "Dương Liễu Mộc" },
  "Giáp Thân": { element: "Thủy", detail: "Tuyền Trung Thủy" }, "Ất Dậu": { element: "Thủy", detail: "Tuyền Trung Thủy" },
  "Bính Tuất": { element: "Thổ", detail: "Ốc Thượng Thổ" }, "Đinh Hợi": { element: "Thổ", detail: "Ốc Thượng Thổ" },
  "Mậu Tý": { element: "Hỏa", detail: "Tích Lịch Hỏa" }, "Kỷ Sửu": { element: "Hỏa", detail: "Tích Lịch Hỏa" },
  "Canh Dần": { element: "Mộc", detail: "Tùng Bách Mộc" }, "Tân Mão": { element: "Mộc", detail: "Tùng Bách Mộc" },
  "Nhâm Thìn": { element: "Thủy", detail: "Trường Lưu Thủy" }, "Quý Tỵ": { element: "Thủy", detail: "Trường Lưu Thủy" },
  "Giáp Ngọ": { element: "Kim", detail: "Sa Trung Kim" }, "Ất Mùi": { element: "Kim", detail: "Sa Trung Kim" },
  "Bính Thân": { element: "Hỏa", detail: "Sơn Hạ Hỏa" }, "Đinh Dậu": { element: "Hỏa", detail: "Sơn Hạ Hỏa" },
  "Mậu Tuất": { element: "Mộc", detail: "Bình Địa Mộc" }, "Kỷ Hợi": { element: "Mộc", detail: "Bình Địa Mộc" },
  "Canh Tý": { element: "Thổ", detail: "Bích Thượng Thổ" }, "Tân Sửu": { element: "Thổ", detail: "Bích Thượng Thổ" },
  "Nhâm Dần": { element: "Kim", detail: "Kim Bạch Kim" }, "Quý Mão": { element: "Kim", detail: "Kim Bạch Kim" },
  "Giáp Thìn": { element: "Hỏa", detail: "Phú Đăng Hỏa" }, "Ất Tỵ": { element: "Hỏa", detail: "Phú Đăng Hỏa" },
  "Bính Ngọ": { element: "Thủy", detail: "Thiên Hà Thủy" }, "Đinh Mùi": { element: "Thủy", detail: "Thiên Hà Thủy" },
  "Mậu Thân": { element: "Thổ", detail: "Đại Trạch Thổ" }, "Kỷ Dậu": { element: "Thổ", detail: "Đại Trạch Thổ" },
  "Canh Tuất": { element: "Kim", detail: "Thoa Xuyến Kim" }, "Tân Hợi": { element: "Kim", detail: "Thoa Xuyến Kim" },
  "Nhâm Tý": { element: "Mộc", detail: "Tang Đố Mộc" }, "Quý Sửu": { element: "Mộc", detail: "Tang Đố Mộc" },
  "Giáp Dần": { element: "Thủy", detail: "Đại Khê Thủy" }, "Ất Mão": { element: "Thủy", detail: "Đại Khê Thủy" },
  "Bính Thìn": { element: "Thổ", detail: "Sa Trung Thổ" }, "Đinh Tỵ": { element: "Thổ", detail: "Sa Trung Thổ" },
  "Mậu Ngọ": { element: "Hỏa", detail: "Thiên Thượng Hỏa" }, "Kỷ Mùi": { element: "Hỏa", detail: "Thiên Thượng Hỏa" },
  "Canh Thân": { element: "Mộc", detail: "Thạch Lựu Mộc" }, "Tân Dậu": { element: "Mộc", detail: "Thạch Lựu Mộc" },
  "Nhâm Tuất": { element: "Thủy", detail: "Đại Hải Thủy" }, "Quý Hợi": { element: "Thủy", detail: "Đại Hải Thủy" },
};

export function calculateZodiac(birthDate: string, locale: Locale = "vi"): { sign: string; element: string } {
  const date = new Date(birthDate);
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const fire = locale === "en" ? "Fire" : "Lửa";
  const earth = locale === "en" ? "Earth" : "Đất";
  const air = locale === "en" ? "Air" : "Khí";
  const water = locale === "en" ? "Water" : "Nước";

  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return { sign: locale === "en" ? "Aries" : "Bạch Dương", element: fire };
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return { sign: locale === "en" ? "Taurus" : "Kim Ngưu", element: earth };
  if ((month === 5 && day >= 21) || (month === 6 && day <= 21)) return { sign: locale === "en" ? "Gemini" : "Song Tử", element: air };
  if ((month === 6 && day >= 22) || (month === 7 && day <= 22)) return { sign: locale === "en" ? "Cancer" : "Cự Giải", element: water };
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return { sign: locale === "en" ? "Leo" : "Sư Tử", element: fire };
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return { sign: locale === "en" ? "Virgo" : "Xử Nữ", element: earth };
  if ((month === 9 && day >= 23) || (month === 10 && day <= 23)) return { sign: locale === "en" ? "Libra" : "Thiên Bình", element: air };
  if ((month === 10 && day >= 24) || (month === 11 && day <= 21)) return { sign: locale === "en" ? "Scorpio" : "Bọ Cạp", element: water };
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return { sign: locale === "en" ? "Sagittarius" : "Nhân Mã", element: fire };
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return { sign: locale === "en" ? "Capricorn" : "Ma Kết", element: earth };
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return { sign: locale === "en" ? "Aquarius" : "Bảo Bình", element: air };
  return { sign: locale === "en" ? "Pisces" : "Song Ngư", element: water };
}

export function createLocalOracleProfile(
  fullName: string,
  birthDate: string,
  birthTime?: string,
  gender: "male" | "female" | "other" = "male",
  locale: Locale = "vi"
): OracleProfile {
  const d = new Date(birthDate);
  const year = Number.isNaN(d.getFullYear()) ? 1998 : d.getFullYear();
  const month = Number.isNaN(d.getMonth()) ? 9 : d.getMonth() + 1;
  const day = Number.isNaN(d.getDate()) ? 12 : d.getDate();

  const canChiYear = `${THIEN_CAN[year % 10]} ${DIA_CHI[year % 12]}`;
  const napAm = NAP_AM_DATA[canChiYear] || { element: "Thổ" as const, detail: "Thành Đầu Thổ" };
  const zodiac = calculateZodiac(birthDate, locale);

  const monthCan = THIEN_CAN[(year * 2 + month) % 10];
  const monthChi = DIA_CHI[(month + 2) % 12];
  const dayCan = THIEN_CAN[(day + 4) % 10];
  const dayChi = DIA_CHI[(day + 2) % 12];

  let canChiHour: string | undefined;
  if (birthTime && /^\d{2}:\d{2}/.test(birthTime)) {
    const [h] = birthTime.split(":").map(Number);
    const chiIdx = Math.floor(((h + 1) % 24) / 2);
    canChiHour = `${THIEN_CAN[(day * 2 + chiIdx) % 10]} ${DIA_CHI[chiIdx]}`;
  }

  return {
    fullName: fullName.trim() || (locale === "en" ? "Traveler" : "Lữ Khách"),
    birthDate,
    birthTime,
    gender,
    zodiacSign: zodiac.sign,
    zodiacElement: zodiac.element,
    lunarBirthDate: `${day}/${month}/${year}`,
    canChiYear,
    canChiMonth: `${monthCan} ${monthChi}`,
    canChiDay: `${dayCan} ${dayChi}`,
    canChiHour,
    element: napAm.element,
    elementDetail: napAm.detail,
  };
}

export function getElementLore(
  element: string,
  locale: Locale = "vi",
  elementDetail?: string
): ElementLore {
  const napAmCodex = elementDetail ? NAP_AM_CODEX[elementDetail] : undefined;
  if (locale === "en") {
    const mapEn: Record<string, ElementLore> = {
      Thổ: {
        nature: "Earth Constellation — deeply grounded, composed, and sharpened by quiet strategic wisdom.",
        strength: "Sharp analytical discipline, steadfast resilience, and long-horizon planning.",
        caution: "Guard against perfectionism and over-analyzing small details that drain vitality.",
        health: "Nourish digestion & spleen rhythm; supportive tones are Terracotta Red, Warm Sand, and Ochre.",
      },
      Kim: {
        nature: "Metal Constellation — decisive, principled, and clear-sighted under pressure.",
        strength: "Reliable execution, clear boundaries, and natural leadership integrity.",
        caution: "Soften rigid speech during conflict so goodwill remains intact.",
        health: "Support lungs & airways with warm hydration; wear Soft Gold, Cream, or Silver.",
      },
      Thủy: {
        nature: "Water Constellation — perceptive, adaptable, and calm beneath shifting currents.",
        strength: "Strong intuition, empathy, and agile problem solving.",
        caution: "Anchor late-night overthinking into one concrete morning step.",
        health: "Protect kidney reserves and sleep before 23:00; favor Deep Blue, Cream, and Pearl.",
      },
      Mộc: {
        nature: "Wood Constellation — generous, creative, and steadily reaching upward.",
        strength: "Resilient growth, compassionate mentorship, and fresh ideas.",
        caution: "Avoid carrying everyone else's burdens to the point of fatigue.",
        health: "Care for liver balance with early-morning walks; favor Forest Green and Jade.",
      },
      Hỏa: {
        nature: "Fire Constellation — radiant, courageous, and capable of rallying people forward.",
        strength: "Warm charisma, initiative, and fearless momentum.",
        caution: "Pause before making big commitments when emotions run hot.",
        health: "Cool heart & blood pressure with light meals; wear Sage Green, Coral, or Warm Sand.",
      },
    };
    const base = mapEn[element] || mapEn["Thổ"];
    return napAmCodex ? { ...base, nature: napAmCodex.imageryEn } : base;
  }

  const mapVi: Record<string, ElementLore> = {
    Thổ: {
      nature: "Khí mệnh hành Thổ vững chãi ngàn năm, tâm thế điềm tĩnh nhuốm màu trí tuệ tinh anh.",
      strength: "Tư duy logic sắc bén, kỷ luật cao, tâm thế vững vàng, giỏi hoạch định dài hạn.",
      caution: "Cần tiết chế sự cầu toàn thái quá, tránh trói buộc tâm trí vào tiểu tiết vụn vặt.",
      health: "Chú trọng dưỡng Tỳ vị & tiêu hóa; hợp màu Đỏ trầm, Tím (Hỏa sinh Thổ) và Vàng đất, Nâu.",
    },
    Kim: {
      nature: "Khí mệnh hành Kim bản lĩnh cương nghị, trọng chữ tín và tinh tường nhìn nhận sự việc.",
      strength: "Thực thi quyết đoán, trọng chữ tín, phân minh rạch ròi, tố chất dẫn dắt vững vàng.",
      caution: "Tránh nóng vội buông lời cứng rắn, cần nhu hòa để giữ trọn nhân tâm.",
      health: "Dưỡng Phế (phổi) và khí quản, uống đủ nước ấm; hợp màu Vàng cát, Trắng, Bạc.",
    },
    Thủy: {
      nature: "Khí mệnh hành Thủy sâu lắng vô tận, biến hóa linh hoạt tựa làn sóng biếc.",
      strength: "Trực giác nhạy bén, khả năng thích nghi tuyệt hảo, giỏi lắng nghe và kết nối.",
      caution: "Tránh suy nghĩ mông lung lúc đêm khuya, hãy neo giữ tâm trí bằng hành động cụ thể.",
      health: "Dưỡng Thận và giấc ngủ trước 23h; hợp màu Trắng, Xanh dương, Xanh ngọc.",
    },
    Mộc: {
      nature: "Khí mệnh hành Mộc vươn cao đón nắng, khí khái quân tử, nhân hậu bao dung.",
      strength: "Sức sống dẻo dai, sáng tạo không ngừng, luôn biết nâng đỡ người đồng hành.",
      caution: "Tránh ôm đồm quá nhiều việc của người khác mà quên tự lượng sức.",
      health: "Dưỡng Can (gan) và gân cốt, vận động nhẹ sáng sớm; hợp màu Xanh lá, Xanh rêu.",
    },
    Hỏa: {
      nature: "Khí mệnh hành Hỏa bừng bừng nhiệt huyết, chiếu sáng muôn phương tựa thái dương.",
      strength: "Truyền cảm hứng mạnh mẽ, hào sảng, dấn thân không ngại thử thách.",
      caution: "Học cách hạ nhiệt cảm xúc trước khi chốt cam kết quan trọng.",
      health: "Dưỡng Tâm (tim) và huyết áp, hạn chế đồ cay nóng; hợp màu Xanh lục, Đỏ trầm, Cam đất.",
    },
  };
  const base = mapVi[element] || mapVi["Thổ"];
  return napAmCodex ? { ...base, nature: napAmCodex.imageryVi } : base;
}

export function getElementDisplay(element: string, locale: Locale): string {
  if (locale !== "en") return element;
  const map: Record<string, string> = { Kim: "Metal", Mộc: "Wood", Thủy: "Water", Hỏa: "Fire", Thổ: "Earth" };
  return map[element] || element;
}

const CAN_EL_MOBILE: Record<string, FiveElement> = {
  Giáp: "Mộc", Ất: "Mộc", Bính: "Hỏa", Đinh: "Hỏa", Mậu: "Thổ",
  Kỷ: "Thổ", Canh: "Kim", Tân: "Kim", Nhâm: "Thủy", Quý: "Thủy",
};
const SINH_OUT_M: Record<FiveElement, FiveElement> = { Mộc: "Hỏa", Hỏa: "Thổ", Thổ: "Kim", Kim: "Thủy", Thủy: "Mộc" };
const PARENT_OF_M: Record<FiveElement, FiveElement> = { Hỏa: "Mộc", Thổ: "Hỏa", Kim: "Thổ", Thủy: "Kim", Mộc: "Thủy" };
const KHAC_OUT_M: Record<FiveElement, FiveElement> = { Mộc: "Thổ", Thổ: "Thủy", Thủy: "Hỏa", Hỏa: "Kim", Kim: "Mộc" };
const EL_EN_M: Record<FiveElement, string> = { Kim: "Metal", Mộc: "Wood", Thủy: "Water", Hỏa: "Fire", Thổ: "Earth" };

function getMobileTodayCanChi(localDate?: string): string {
  const ref = localDate && /^\d{4}-\d{2}-\d{2}$/.test(localDate)
    ? new Date(`${localDate}T12:00:00Z`)
    : new Date();
  const y = ref.getUTCFullYear();
  const m = ref.getUTCMonth() + 1;
  const d = ref.getUTCDate();
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  const jdn = d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
  const canIdx = ((jdn + 9) % 10 + 10) % 10;
  const chiIdx = ((jdn + 1) % 12 + 12) % 12;
  const giápBaseCan = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const týBaseChi = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
  return `${giápBaseCan[canIdx]} ${týBaseChi[chiIdx]}`;
}

const MOBILE_ELEMENT_CARE: Record<FiveElement, {
  colorsVi: string; colorsEn: string; avoidVi: string; avoidEn: string;
  styleVi: string; styleEn: string; natureVi: string; natureEn: string;
  dishesVi: string[]; dishesEn: string[]; nutWhyVi: string; nutWhyEn: string;
  goldVi: string; goldEn: string; cautVi: string; cautEn: string;
}> = {
  Kim: {
    colorsVi: "Trắng kem, Bạc ánh kim, Vàng nhạt", colorsEn: "Crisp Cream White, Soft Silver, Pale Gold",
    avoidVi: "Đỏ rực, Cam chói (Hỏa vượng khắc Kim)", avoidEn: "Bright Crimson, Neon Orange",
    styleVi: "sơ mi hoặc áo khoác nhẹ phom đứng, nhấn phụ kiện kim loại sáng", styleEn: "structured crisp white/cream layers with subtle silver accents",
    natureVi: "Tính Bình · Dưỡng Phế", natureEn: "Neutral · Lung Support",
    dishesVi: ["Lê hấp mật ong", "Cháo hạnh nhân trắng", "Trà hoa cúc ấm"], dishesEn: ["Steamed pear with honey", "Almond oat porridge", "Warm chrysanthemum tea"],
    nutWhyVi: "Hành Kim ứng với Phế (hệ hô hấp) và sắc Trắng; nhóm món thanh nhuận giúp giữ khí sắc sáng và đầu óc mạch lạc.",
    nutWhyEn: "Metal resonates with lung breath and clarity; light soothing white/golden foods replenish focus without heaviness.",
    goldVi: "15h - 17h (Giờ Thân hành Kim, quyết đoán dứt khoát)", goldEn: "15:00 - 17:00 (Sharp Metal clarity & decisive execution)",
    cautVi: "11h - 13h (Giờ Ngọ Hỏa vượng, tránh vội chốt cam kết lớn)", cautEn: "11:00 - 13:00 (Midday Fire peak; avoid rushing major promises)",
  },
  Mộc: {
    colorsVi: "Xanh lá mạ, Xanh ngọc lục bảo, Rêu trầm", colorsEn: "Sage Green, Emerald, Deep Olive",
    avoidVi: "Trắng tinh, Xám bạc (Kim vượng khắc Mộc)", avoidEn: "Stark Silver, Heavy Metallic Gray",
    styleVi: "chất liệu cotton hoặc linen thoáng nhẹ sắc xanh dịu mắt", styleEn: "breathable cotton or linen pieces in calming sage or emerald tones",
    natureVi: "Tính Mát · Dưỡng Can", natureEn: "Cooling · Liver Balance",
    dishesVi: ["Canh rau ngót / cải xanh", "Đậu xanh rau má", "Trà xanh nhài ấm"], dishesEn: ["Steamed greens broth", "Mung bean infusion", "Warm jasmine green tea"],
    nutWhyVi: "Hành Mộc ứng với Can (gan) và vị thanh mát; rau xanh và hạt đậu giúp điều hòa khí uất và nuôi sức sáng tạo.",
    nutWhyEn: "Wood corresponds to liver circulation; fresh greens and mung beans gently release pent-up tension.",
    goldVi: "05h - 07h & 07h - 09h (Giờ Mão/Thìn sinh khí vươn lên, mở đầu việc mới)", goldEn: "07:00 - 09:00 (Fresh morning Wood momentum for new initiatives)",
    cautVi: "15h - 17h (Giờ Thân Kim vượng, dễ bất đồng quan điểm nếu vội lời)", cautEn: "15:00 - 17:00 (Afternoon Metal resistance; pause before arguing)",
  },
  Thủy: {
    colorsVi: "Xanh dương đậm, Xanh than, Đen tuyền phối Trắng", colorsEn: "Deep Navy, Midnight Blue, Ink with Crisp White",
    avoidVi: "Nâu đất đặc, Vàng nghệ đậm (Thổ khắc Thủy)", avoidEn: "Heavy Mud Brown, Intense Mustard Yellow",
    styleVi: "trang phục mềm mại, rủ nhẹ tông xanh biển sâu để giữ nhịp linh hoạt", styleEn: "fluid silhouettes in deep navy or oceanic slate tones",
    natureVi: "Tính Mát · Dưỡng Thận", natureEn: "Hydrating · Kidney Reserve",
    dishesVi: ["Chè mè đen / đậu đen nhạt", "Canh rong biển đậu phụ", "Nước lọc ấm đủ 2 lít"], dishesEn: ["Black sesame soup", "Seaweed tofu broth", "Steady warm filtered water"],
    nutWhyVi: "Hành Thủy ứng với Thận và sự tĩnh tại; thực phẩm sẫm màu giàu khoáng và đủ nước giúp hạ nhiệt lo âu.",
    nutWhyEn: "Water governs kidney reserves and calm adaptability; mineral broths and hydration prevent mental fatigue.",
    goldVi: "09h - 11h & 21h - 23h (Tĩnh tâm suy xét sâu, tổng hợp thông tin)", goldEn: "09:00 - 11:00 (Deep analytical focus & calm synthesis)",
    cautVi: "13h - 15h (Giờ Mùi Thổ dễ trì trệ, nên đứng dậy đi bộ 10 phút)", cautEn: "13:00 - 15:00 (Mid-afternoon sluggishness; take a brisk 10-min stretch)",
  },
  Hỏa: {
    colorsVi: "Đỏ rượu vang, Cam đất, Hồng san hô, Tím trầm", colorsEn: "Burgundy Red, Terracotta, Coral, Muted Plum",
    avoidVi: "Đen toàn tập, Xanh dương sẫm (Thủy khắc Hỏa)", avoidEn: "All-Black, Heavy Ice Blue",
    styleVi: "điểm nhấn ấm áp như khăn, cổ áo hoặc áo khoác tông cam đất/đỏ trầm", styleEn: "warm terracotta or subtle burgundy focal layers to project steady warmth",
    natureVi: "Tính Ấm · Dưỡng Tâm", natureEn: "Warming · Heart Vitality",
    dishesVi: ["Canh cà chua đậu lăng", "Táo đỏ kỷ tử hầm nhẹ", "Trà gừng mật ong loãng"], dishesEn: ["Tomato red lentil soup", "Red date wolfberry infusion", "Light ginger honey tea"],
    nutWhyVi: "Hành Hỏa ứng với Tâm (khí huyết và nhiệt huyết); món ấm dịu màu đỏ/cam tự nhiên nâng sinh lực mà không gây bốc hỏa.",
    nutWhyEn: "Fire supports circulation and warmth; gentle warming red/amber foods uplift vitality without overheating.",
    goldVi: "09h - 11h (Giờ Tỵ Hỏa vượng ôn hòa, thuận lợi gặp gỡ & truyền cảm hứng)", goldEn: "09:00 - 11:00 (Radiant late-morning charisma for meetings & outreach)",
    cautVi: "21h - 23h (Tránh suy nghĩ căng thẳng sát giờ ngủ để bảo vệ giấc ngủ)", cautEn: "21:00 - 23:00 (Wind down screens early to protect restful sleep)",
  },
  Thổ: {
    colorsVi: "Vàng cát, Nâu cà phê nhạt, Be ấm, Vàng nghệ dịu", colorsEn: "Warm Sand, Soft Caramel, Oatmeal Beige, Muted Ochre",
    avoidVi: "Xanh lá đậm toàn thân (Mộc khắc Thổ)", avoidEn: "Heavy Forest Green Head-to-Toe",
    styleVi: "phối đồ gọn gàng tông be ấm hoặc nâu cát tạo cảm giác tin cậy, vững chãi", styleEn: "grounded warm sand or oatmeal layers projecting reliability and poise",
    natureVi: "Tính Bình · Dưỡng Tỳ Vị", natureEn: "Balanced · Digestive Grounding",
    dishesVi: ["Khoai lang hấp", "Cháo bí đỏ hạt sen", "Nước ấm pha lát gừng mỏng"], dishesEn: ["Steamed sweet potato", "Pumpkin lotus seed porridge", "Warm water with ginger slice"],
    nutWhyVi: "Hành Thổ ứng với Tỳ Vị (tiêu hóa & sự vững vàng); vị ngọt tự nhiên màu vàng đất giúp ổn định đường huyết và tinh thần.",
    nutWhyEn: "Earth governs digestion and stability; naturally sweet golden-earth foods anchor steady energy all day.",
    goldVi: "07h - 09h & 13h - 15h (Giờ Thìn/Mùi hành Thổ vững chãi, tốt cho chốt sổ & kế hoạch)", goldEn: "07:00 - 09:00 & 13:00 - 15:00 (Grounded Earth windows for planning & sign-off)",
    cautVi: "05h - 07h (Buổi sớm Mộc khí vượng, khởi động chậm rãi tránh vội vàng)", cautEn: "05:00 - 07:00 (Ease gently into the morning before making rapid commitments)",
  },
};

const MOBILE_ZODIAC_VARIANTS: Array<{ keys: string[]; vi: [string, string, string]; en: [string, string, string] }> = [
  {
    keys: ["bạch dương", "aries"],
    vi: [
      "Hôm nay Bạch Dương dễ gặp tình huống đòi hỏi bạn phản ứng nhanh trước thay đổi đột xuất; tâm trạng hăng hái nhưng hơi thiếu kiên nhẫn nếu đồng đội chậm nhịp; nên hít sâu 5 giây rồi chia nhỏ việc để bứt tốc đúng chỗ.",
      "Hôm nay Bạch Dương có thể chạm mặt một lời thách thức nhẹ trong công việc; tâm trạng muốn chứng tỏ bản lĩnh ngay lập tức; nên dùng số liệu rõ ràng thay vì tranh luận hơn thua bằng cảm tính.",
      "Hôm nay Bạch Dương dễ bị cuốn vào nhiều lời rủ rê hoặc ý tưởng mới cùng lúc; tâm trạng phấn khởi nhưng dễ phân tâm; nên chốt 1 việc quan trọng nhất làm xong trước 15h.",
    ],
    en: [
      "Aries may meet a sudden shift in plans today; feeling eager yet slightly impatient with slower teammates—pause briefly and break the task into clean steps.",
      "Aries could face a friendly challenge at work; feeling fired up to prove yourself—rely on clear facts rather than heated debate.",
      "Aries may juggle too many fresh ideas at once; upbeat yet scattered—finish your #1 deliverable before 15:00.",
    ],
  },
  {
    keys: ["kim ngưu", "taurus"],
    vi: [
      "Hôm nay Kim Ngưu dễ gặp chuyện liên quan đến chi tiêu hoặc điều khoản quyền lợi; tâm trạng thận trọng nhưng hơi cứng nhắc khi phải đổi lịch; nên giữ sự điềm đạm và kiểm tra kỹ con số trước khi gật đầu.",
      "Hôm nay Kim Ngưu dễ nhận được một lời nhờ vả tốn thời gian từ người quen; tâm trạng hơi ngại từ chối dù bản thân đang bận; nên ưu tiên lịch trình của mình một cách nhẹ nhàng mà dứt khoát.",
      "Hôm nay Kim Ngưu gặp nhịp làm việc ổn định nhưng hơi lặp lại; tâm trạng muốn tìm sự thư giãn qua bữa ăn ngon; nên thưởng cho mình món lành mạnh và đi ngủ sớm.",
    ],
    en: [
      "Taurus may deal with budget or agreement details today; feeling cautious yet resistant to sudden changes—verify figures calmly before nodding yes.",
      "Taurus might receive a time-consuming favor request; reluctant to say no—protect your core schedule with polite clarity.",
      "Taurus faces a steady but repetitive pace; craving comfort—enjoy a nourishing meal and wind down early.",
    ],
  },
  {
    keys: ["song tử", "gemini"],
    vi: [
      "Hôm nay Song Tử dễ nhận dồn dập tin nhắn, cuộc gọi hoặc thông tin trái chiều; tâm trạng tò mò, nhạy bén nhưng dễ rối vì quá nhiều lựa chọn; nên ghi lại 3 ý chính và xác nhận lại bằng văn bản.",
      "Hôm nay Song Tử dễ có cuộc trò chuyện bất ngờ mở ra góc nhìn mới; tâm trạng hào hứng thích chia sẻ; nên lắng nghe thêm nửa nhịp để không lỡ chi tiết quan trọng đối phương cài cắm.",
      "Hôm nay Song Tử có thể hơi chán với các đầu việc giấy tờ đơn điệu; tâm trạng bay bổng muốn đổi gió; nên xử lý phần việc khô khan vào buổi sáng cho nhẹ đầu.",
    ],
    en: [
      "Gemini may receive mixed messages or busy chat threads today; curious yet prone to overload—capture 3 key bullets in writing to confirm clarity.",
      "Gemini could spark a lively unexpected conversation; upbeat and talkative—listen closely so you don't miss subtle cues.",
      "Gemini may feel restless with routine paperwork; knock out administrative tasks early in the morning.",
    ],
  },
  {
    keys: ["cự giải", "cancer"],
    vi: [
      "Hôm nay Cự Giải dễ nhạy cảm trước thái độ hoặc câu nói vô tình của người thân, đồng nghiệp; tâm trạng hơi tự thu mình lại; nên tách bạch cảm xúc cá nhân khỏi sự việc để lòng nhẹ nhàng hơn.",
      "Hôm nay Cự Giải dễ gặp tình huống cần chăm lo hậu cần cho gia đình hoặc nhóm chung; tâm trạng tận tâm nhưng dễ mệt thầm; nên chia sẻ bớt đầu việc thay vì gánh hết một mình.",
      "Hôm nay trực giác của Cự Giải rất sáng khi đánh giá lòng người; tâm trạng ấm áp và muốn gắn kết; nên chủ động hỏi thăm một người bạn lâu ngày chưa gặp.",
    ],
    en: [
      "Cancer may feel extra sensitive to an offhand remark today; inclined to withdraw—separate tone from intent to stay centered.",
      "Cancer could step into a caretaker role for family or teammates; devoted yet quietly drained—delegate small tasks instead of carrying all alone.",
      "Cancer's intuition about people runs sharp today; warm and reflective—reach out to someone you trust.",
    ],
  },
  {
    keys: ["sư tử", "leo"],
    vi: [
      "Hôm nay Sư Tử dễ gặp tình huống cần đứng ra chốt việc hoặc bảo vệ quan điểm trước tập thể; tâm trạng tự tin nhưng dễ nóng ruột nếu người khác chậm nhịp; nên lắng nghe trọn ý rồi mới kết luận để giữ trọn uy tín.",
      "Hôm nay Sư Tử dễ nhận được sự chú ý hoặc lời khen về năng lực dẫn dắt; tâm trạng phấn chấn xen chút áp lực phải làm thật hoàn hảo; nên chọn việc cốt lõi làm chắc thay vì ôm đồm thể diện.",
      "Hôm nay Sư Tử có thể vướng va chạm nhỏ vì cái tôi khi góp ý thẳng; tâm trạng hơi tự ái nếu chưa được ghi nhận ngay; nên giữ nụ cười điềm tĩnh để biến căng thẳng thành sự nể trọng.",
    ],
    en: [
      "Leo may step up to lead or defend a stance in front of others today; confident yet impatient with slow pacing—hear everyone out before finalizing to command deeper respect.",
      "Leo could draw spotlight or praise for leadership; energized yet pressured to be flawless—focus on depth over showmanship.",
      "Leo might brush against ego friction in candid talks; stay composed and let steady results speak.",
    ],
  },
  {
    keys: ["xử nữ", "virgo"],
    vi: [
      "Hôm nay Xử Nữ dễ bắt gặp nhiều lỗi nhỏ hoặc sự thiếu chỉn chu từ người xung quanh; tâm trạng tỉ mỉ nhưng dễ bực ngầm vì cầu toàn; nên ưu tiên sửa 2 điểm ảnh hưởng lớn nhất thay vì soi từng tiểu tiết.",
      "Hôm nay Xử Nữ có dịp sắp xếp lại hồ sơ, kế hoạch hoặc thói quen sinh hoạt; tâm trạng tỉnh táo và thực tế; nên chốt mốc thời gian vừa sức để tránh tự tạo áp lực.",
      "Hôm nay Xử Nữ dễ suy nghĩ lặp lại về một việc đã qua; tâm trạng hơi căng thẳng vùng vai gáy; nên đứng dậy vươn vai và uống nước ấm giữa giờ.",
    ],
    en: [
      "Virgo may spot messy details left by others today; analytical yet irritable from perfectionism—fix the 2 highest-impact issues first.",
      "Virgo thrives when tidying plans, schedules, or health habits today; clear-headed—set realistic milestones.",
      "Virgo could replay a past minor worry; relieve tension with a brief midday walk and warm hydration.",
    ],
  },
  {
    keys: ["thiên bình", "libra"],
    vi: [
      "Hôm nay Thiên Bình dễ đứng giữa hai luồng ý kiến trái ngược; tâm trạng muốn làm hài lòng đôi bên nhưng lại do dự khó chốt; nên đặt tiêu chí công bằng lên giấy để chọn phương án dứt khoát.",
      "Hôm nay Thiên Bình dễ có cuộc hẹn giao lưu hoặc đàm phán nhẹ nhàng; tâm trạng duyên dáng, ưa hòa khí; nên nói rõ mong muốn của mình thay vì chỉ chiều theo số đông.",
      "Hôm nay Thiên Bình cần tránh trì hoãn việc quan trọng vì chờ thời điểm hoàn hảo; tâm trạng dễ phân vân buổi chiều; nên xử lý gọn phần khó ngay trong buổi sáng.",
    ],
    en: [
      "Libra may stand between two opposing viewpoints today; eager for harmony yet hesitant—write down fair criteria and choose decisively.",
      "Libra enjoys smooth social rapport today; gracious yet overly accommodating—voice your own priority kindly.",
      "Libra should avoid postponing tough choices while waiting for ideal timing; tackle key tasks early.",
    ],
  },
  {
    keys: ["bọ cạp", "scorpio"],
    vi: [
      "Hôm nay Bọ Cạp dễ nhìn ra điểm ẩn hoặc động cơ thật phía sau một lời đề nghị; tâm trạng sâu sắc nhưng hơi đa nghi; nên giữ bình tĩnh quan sát thêm trước khi phản ứng công khai.",
      "Hôm nay Bọ Cạp rất hợp giải quyết việc khó đòi hỏi tập trung cao độ; tâm trạng quyết liệt và kín đáo; nên tránh giữ ấm ức trong lòng mà hãy trao đổi thẳng thắn trên tinh thần xây dựng.",
      "Hôm nay Bọ Cạp dễ mệt nếu tự ép mình kiểm soát mọi biến số; tâm trạng cần khoảng lặng riêng tư; nên dành 15 phút buổi tối thả lỏng hoàn toàn.",
    ],
    en: [
      "Scorpio may spot hidden motives behind an offer today; perceptive yet guarded—observe quietly before showing your hand.",
      "Scorpio excels at deep focus problem solving today; intense—share feedback constructively rather than bottling frustration.",
      "Scorpio can tire from over-controlling every variable; carve out 15 quiet minutes tonight to recharge.",
    ],
  },
  {
    keys: ["nhân mã", "sagittarius"],
    vi: [
      "Hôm nay Nhân Mã dễ nảy ra ý tưởng đi xa, học mới hoặc mở rộng dự án; tâm trạng lạc quan nhưng hơi vội hứa hẹn vượt khả năng sắp xếp; nên kiểm tra lại lịch trình trước khi nhận lời.",
      "Hôm nay Nhân Mã dễ gặp chút gò bó bởi quy trình giấy tờ lặp lại; tâm trạng hơi bứt rứt muốn đổi không khí; nên tranh thủ đi bộ ngoài trời lúc trưa để lấy lại hứng khởi.",
      "Hôm nay Nhân Mã có duyên gặp người cùng chí hướng hoặc nhận tin vui từ xa; tâm trạng cởi mở, hài hước; nên giữ lời nói chừng mực để tránh vô tình chạm tự ái người nghe.",
    ],
    en: [
      "Sagittarius may spark big expansion or travel ideas today; optimistic yet prone to overpromising—check your calendar before saying yes.",
      "Sagittarius could feel boxed in by routine rules; restless—step outside briefly at midday to reset momentum.",
      "Sagittarius connects easily with upbeat allies today; keep playful remarks considerate.",
    ],
  },
  {
    keys: ["ma kết", "capricorn"],
    vi: [
      "Hôm nay Ma Kết dễ nhận thêm trách nhiệm hoặc mốc hạn gấp từ cấp trên/khách hàng; tâm trạng nghiêm túc nhưng dễ căng cứng; nên phân rã mốc việc theo giờ và giữ bữa ăn đúng giấc.",
      "Hôm nay Ma Kết có cơ hội củng cố uy tín bằng sự bền bỉ âm thầm; tâm trạng thực tế và điềm tĩnh; nên khen ngợi bản thân và đồng đội khi xong từng chặng nhỏ.",
      "Hôm nay Ma Kết dễ quên nghỉ ngơi vì mải chạy tiến độ; tâm trạng hơi khô khan với người thân; nên dành 10 phút tối hỏi han nhẹ nhàng gia đình.",
    ],
    en: [
      "Capricorn may shoulder an added deadline today; disciplined yet stiff—slice milestones by hour and eat meals on time.",
      "Capricorn builds quiet authority through steady follow-through today; pragmatic—acknowledge small wins along the way.",
      "Capricorn risks skipping rest while chasing targets; share a warm check-in with loved ones tonight.",
    ],
  },
  {
    keys: ["bảo bình", "aquarius"],
    vi: [
      "Hôm nay Bảo Bình dễ nảy ra giải pháp khác biệt so với lối mòn cũ; tâm trạng độc lập nhưng dễ thấy lạc nhịp nếu tập thể phản ứng chậm; nên giải thích từng bước dễ hiểu để mọi người theo kịp.",
      "Hôm nay Bảo Bình dễ gặp thay đổi bất ngờ trong lịch hẹn hoặc công cụ làm việc; tâm trạng bình thản thích ứng nhanh; nên sao lưu dữ liệu quan trọng để yên tâm trọn ngày.",
      "Hôm nay Bảo Bình cần tránh tách biệt cảm xúc quá mức khi người thân tìm sự chia sẻ; tâm trạng lý trí; nên lắng nghe nhiều hơn khuyên giải.",
    ],
    en: [
      "Aquarius may invent an unconventional fix today; independent yet frustrated if peers hesitate—walk them through one step at a time.",
      "Aquarius adapts smoothly to sudden schedule or tool hiccups; back up important files cleanly.",
      "Aquarius can seem overly detached in personal chats; listen warmly before offering logic.",
    ],
  },
  {
    keys: ["song ngư", "pisces"],
    vi: [
      "Hôm nay Song Ngư dễ bị tác động bởi bầu không khí xung quanh hoặc câu chuyện buồn của người khác; tâm trạng mơ màng giàu đồng cảm nhưng dễ hao năng lượng; nên đặt ranh giới nhẹ nhàng và tập trung vào 1 việc trước mắt.",
      "Hôm nay Song Ngư có cảm hứng sáng tạo và trực giác nghệ thuật cao; tâm trạng dịu dàng, dễ xúc động; nên ghi chú ngay ý tưởng thoáng qua trước khi bị xao nhãng.",
      "Hôm nay Song Ngư dễ chần chừ trước một quyết định thực tế về tiền bạc hay thời gian; tâm trạng ngại va chạm; nên nhờ một người lý trí góp ý thêm trước khi chọn.",
    ],
    en: [
      "Pisces may absorb surrounding moods or others' worries today; empathetic yet easily drained—hold gentle boundaries and anchor on one concrete task.",
      "Pisces enjoys vivid creative intuition today; jot down fleeting inspirations before distractions hit.",
      "Pisces may hesitate on a practical money or schedule choice; ask a grounded friend for a quick second opinion.",
    ],
  },
];

export function buildZodiacDailyInsight(
  zodiacSign: string,
  targetDate: string = new Date().toISOString().slice(0, 10),
  locale: Locale = "vi"
): string {
  const lower = (zodiacSign || "").toLowerCase();
  const matchedIdx = MOBILE_ZODIAC_VARIANTS.findIndex((z) => z.keys.some((k) => lower.includes(k)));
  const entry = matchedIdx >= 0 ? MOBILE_ZODIAC_VARIANTS[matchedIdx] : MOBILE_ZODIAC_VARIANTS[4];
  const dayNum = targetDate.split("-").reduce((acc, part) => acc + (parseInt(part, 10) || 0), 0);
  const variantIdx = (dayNum + (matchedIdx >= 0 ? matchedIdx : 0)) % 3;
  return locale === "en" ? entry.en[variantIdx] : entry.vi[variantIdx];
}

export function synthesizeLocalDailyFortune(
  profile: OracleProfile,
  targetDate: string,
  locale: Locale = "vi"
): DailyFortune {
  const todayCanChi = getMobileTodayCanChi(targetDate);
  const [todayCan, todayChi] = todayCanChi.split(" ");
  const todayEl: FiveElement = CAN_EL_MOBILE[todayCan] || "Thổ";
  const todayNapAm = NAP_AM_DATA[todayCanChi] || { element: todayEl, detail: "Thành Đầu Thổ" };
  const userEl: FiveElement = profile.element || "Thổ";
  const zodiacDaily = buildZodiacDailyInsight(profile.zodiacSign, targetDate, locale);

  let balanceEl: FiveElement = userEl;
  let relationTagVi = "";
  let relationTagEn = "";
  let whyVi = "";
  let whyEn = "";
  let shouldDoVi = "";
  let shouldAvoidVi = "";
  let shouldDoEn = "";
  let shouldAvoidEn = "";
  let quoteVi = "";
  let quoteEn = "";
  let vitalityScore = 86;

  if (todayEl === userEl) {
    balanceEl = SINH_OUT_M[userEl];
    vitalityScore = 89;
    relationTagVi = `Tỷ Kiếp (${todayEl} đồng hành ${userEl})`;
    relationTagEn = `Companion (${EL_EN_M[todayEl]} aligns with ${EL_EN_M[userEl]})`;
    whyVi = `Bản mệnh ${profile.elementDetail} (${userEl}) gặp ngày ${todayCanChi} (${todayEl}) tương hòa nên khí lực dồi dào, nhưng dễ cứng nhắc hoặc tranh chấp cái tôi. Vì vậy cần bổ sung hành ${balanceEl} (${userEl} sinh ${balanceEl}) để tiết tú năng lượng thừa thành sáng tạo và tài lộc.`;
    whyEn = `Your ${EL_EN_M[userEl]} chart meets a matching ${EL_EN_M[todayEl]} day (${todayCanChi}), giving strong drive but risking stubbornness. Add ${EL_EN_M[balanceEl]} to channel force into smooth creativity.`;
    shouldDoVi = `Chủ động trình bày ý tưởng sáng tạo hoặc chốt đầu việc cần quyết đoán. → Vì sao: Ngày đồng hành tiếp thêm tự tin và sự hậu thuẫn hành ${balanceEl} giúp lời nói có sức thuyết phục mềm mại.`;
    shouldAvoidVi = `Tránh đôi co giành phần đúng tuyệt đối với cộng sự. → Vì sao: Hai hành ${userEl} gặp nhau dễ sinh cố chấp, nếu thiếu ${balanceEl} điều tiết rất dễ sứt mẻ hòa khí.`;
    shouldDoEn = `Present your core idea or close high-confidence work early. → Why: Matching ${EL_EN_M[userEl]} boosts drive while ${EL_EN_M[balanceEl]} keeps delivery persuasive.`;
    shouldAvoidEn = `Avoid digging into stubborn ego battles. → Why: Double ${EL_EN_M[userEl]} amplifies rigidity unless vented gently through ${EL_EN_M[balanceEl]}.`;
    quoteVi = "Sức mạnh thật sự nằm ở khả năng biến nhiệt huyết dồi dào thành giá trị bền lâu cho người xung quanh.";
    quoteEn = "True strength channels abundant drive into graceful, lasting results rather than friction.";
  } else if (SINH_OUT_M[todayEl] === userEl) {
    balanceEl = todayEl;
    vitalityScore = 93;
    relationTagVi = `Đại Cát · Ấn Tinh (${todayEl} sinh ${userEl})`;
    relationTagEn = `Auspicious Resource (${EL_EN_M[todayEl]} nourishes ${EL_EN_M[userEl]})`;
    whyVi = `Bản mệnh ${profile.elementDetail} (${userEl}) gặp ngày ${todayCanChi} (${todayEl}) là thế Ấn Tinh tương sinh (${todayEl} trực tiếp bồi đắp ${userEl}). Quý nhân và hoàn cảnh dễ nâng đỡ; bổ sung nhẹ chính hành ${balanceEl} kết hợp ${userEl} giúp đón trọn sinh khí thuận lợi.`;
    whyEn = `Your ${EL_EN_M[userEl]} destiny meets a supportive ${EL_EN_M[todayEl]} day (${todayCanChi}) where today naturally nourishes you. Lean lightly on ${EL_EN_M[balanceEl]} tones to ride this favorable current.`;
    shouldDoVi = `Khởi động việc khó, xin lời khuyên tiền bối hoặc hoàn tất hồ sơ quan trọng. → Vì sao: Thế ${todayEl} sinh ${userEl} mang lại trí tuệ sáng và quý nhân sẵn lòng trợ lực.`;
    shouldAvoidVi = `Tránh chần chừ ỷ lại hoặc cầu toàn quá mức khiến lỡ nhịp đẹp. → Vì sao: Năng lượng đang thuận, nếu suy nghĩ vòng vo sẽ tự làm chậm dòng chảy tốt lành.`;
    shouldDoEn = `Launch demanding work or seek mentor sign-off cleanly. → Why: ${EL_EN_M[todayEl]} directly feeds ${EL_EN_M[userEl]}, bringing sharp clarity and backing.`;
    shouldAvoidEn = `Avoid passive hesitation or overthinking minor flaws. → Why: Over-caution stalls an unusually supportive transit.`;
    quoteVi = "Thuận gió thì giương buồm; giữ tâm khiêm nhường và bắt tay làm ngay là cách đón phúc khí trọn vẹn nhất.";
    quoteEn = "When the wind backs your sails, pair humility with prompt execution to capture the full tide.";
  } else if (SINH_OUT_M[userEl] === todayEl) {
    balanceEl = PARENT_OF_M[userEl];
    vitalityScore = 82;
    relationTagVi = `Thực Thương tiết khí (${userEl} sinh ${todayEl})`;
    relationTagEn = `Creative Output (${EL_EN_M[userEl]} feeds ${EL_EN_M[todayEl]})`;
    whyVi = `Bản mệnh ${profile.elementDetail} (${userEl}) gặp ngày ${todayCanChi} (${todayEl}) là thế ${userEl} xuất lực sinh cho ${todayEl}, nên bạn dễ dồn nhiều tâm sức cho người khác hoặc công việc khiến cuối ngày hơi hụt pin. Vì vậy cần bổ sung hành ${balanceEl} (Ấn tinh sinh ${userEl}) để nạp lại nguyên khí.`;
    whyEn = `Your ${EL_EN_M[userEl]} chart pours energy out into a ${EL_EN_M[todayEl]} day (${todayCanChi}), which favors expression yet drains stamina. Replenish with ${EL_EN_M[balanceEl]} to keep reserves full.`;
    shouldDoVi = `Dành sức cho 1–2 việc tạo giá trị thật sự, xen kẽ 10 phút nghỉ giữa buổi. → Vì sao: Ngày tiết khí rất hợp sáng tạo và giao tiếp, nhưng cần giữ van hồi sức hành ${balanceEl}.`;
    shouldAvoidVi = `Tránh ôm đồm giúp việc bao đồng hoặc thức khuya dùng màn hình. → Vì sao: Mệnh đang xuất lực cho ngày, thức muộn càng làm cạn nguyên khí ${userEl}.`;
    shouldDoEn = `Focus output on 1–2 meaningful deliverables with short recovery breaks. → Why: ${EL_EN_M[userEl]} fuels ${EL_EN_M[todayEl]} creativity best when anchored by ${EL_EN_M[balanceEl]}.`;
    shouldAvoidEn = `Avoid overcommitting to everyone's favors or scrolling late at night. → Why: Output days drain reserves fast if you skip rest.`;
    quoteVi = "Cho đi là điều đáng quý, nhưng giữ lại cho mình nguồn năng lượng đầy mới giúp bạn đi đường dài.";
    quoteEn = "Generosity shines brightest when your own inner well stays steadily replenished.";
  } else if (KHAC_OUT_M[userEl] === todayEl) {
    balanceEl = PARENT_OF_M[userEl];
    vitalityScore = 85;
    relationTagVi = `Tài Tinh chế ngự (${userEl} khắc ${todayEl})`;
    relationTagEn = `Wealth & Control (${EL_EN_M[userEl]} governs ${EL_EN_M[todayEl]})`;
    whyVi = `Bản mệnh ${profile.elementDetail} (${userEl}) gặp ngày ${todayCanChi} (${todayEl}) tạo thế ${userEl} khắc chế ${todayEl} — thuận lợi nắm bắt kết quả, giao dịch nhưng phải tốn sức kiểm soát. Vì vậy cần bổ sung hành ${balanceEl} (sinh trợ cho ${userEl}) giúp bạn đủ tỉnh táo và bền lực để gánh thành quả.`;
    whyEn = `Your ${EL_EN_M[userEl]} destiny governs a ${EL_EN_M[todayEl]} day (${todayCanChi}), bringing tangible results at the cost of focused effort. Add ${EL_EN_M[balanceEl]} to reinforce stamina while managing decisions.`;
    shouldDoVi = `Rà soát kỹ số liệu, điều khoản và chốt mục tiêu tài chính rõ ràng. → Vì sao: Thế Tài Tinh đang mở cơ hội thu kết quả, càng chuẩn bị kỹ càng dễ nắm phần thắng.`;
    shouldAvoidVi = `Tránh đầu tư bốc đồng hoặc ký nhanh khi chưa đọc hết điều kiện kèm theo. → Vì sao: Mệnh đang phải dùng sức chế ngự ${todayEl}, vội vàng dễ để lọt sai sót đắt giá.`;
    shouldDoEn = `Audit numbers, milestones, and contract clauses deliberately. → Why: Wealth alignment rewards disciplined preparation today.`;
    shouldAvoidEn = `Avoid impulse spending or rushing verbal guarantees. → Why: Controlling today's flow requires clear margin against blind spots.`;
    quoteVi = "Muốn gánh được quả ngọt lớn, rễ cây phải cắm đủ sâu và tay lái phải đủ vững.";
    quoteEn = "Great outcomes stay in your hands when backed by patient verification and calm stamina.";
  } else {
    balanceEl = PARENT_OF_M[userEl];
    vitalityScore = 79;
    relationTagVi = `Quan Sát áp lực (${todayEl} khắc ${userEl}) · Thông quan bằng ${balanceEl}`;
    relationTagEn = `Disciplined Pressure (${EL_EN_M[todayEl]} checks ${EL_EN_M[userEl]}) · Bridge with ${EL_EN_M[balanceEl]}`;
    whyVi = `Bản mệnh ${profile.elementDetail} (${userEl}) gặp ngày ${todayCanChi} (${todayEl}) là thế ${todayEl} khắc chế ${userEl}, dễ xuất hiện áp lực tiến độ, nguyên tắc khắt khe hoặc cảm giác mệt căng. Vì vậy cần bổ sung hành ${balanceEl} để làm cầu nối thông quan (${todayEl} sinh ${balanceEl}, ${balanceEl} sinh ${userEl}), biến áp lực thành sự nâng đỡ.`;
    whyEn = `Your ${EL_EN_M[userEl]} chart faces a ${EL_EN_M[todayEl]} day (${todayCanChi}) that presses against ${EL_EN_M[userEl]}, bringing strict deadlines or tension. Bridge the friction with ${EL_EN_M[balanceEl]} to convert pressure into backing.`;
    shouldDoVi = `Làm từng việc có checklist rõ ràng, giữ giọng nói điềm tĩnh khi trao đổi việc khó. → Vì sao: Hành ${balanceEl} đóng vai trò hòa giải giúp bạn biến yêu cầu khắt khe của ngày ${todayEl} thành bước tiến vững chắc.`;
    shouldAvoidVi = `Tránh phản ứng đối đầu trực diện khi bị góp ý hoặc cố sức khi bụng đói/mệt. → Vì sao: Ngày Quan Sát đang khắc chế ${userEl}, đối đầu thẳng rất dễ kiệt sức và mất điểm không đáng.`;
    shouldDoEn = `Work from a clear checklist and stay diplomatic under strict review. → Why: ${EL_EN_M[balanceEl]} acts as the Five-Element bridge softening ${EL_EN_M[todayEl]}'s friction.`;
    shouldAvoidEn = `Avoid defensive pushback when criticized or pushing while exhausted. → Why: Conserve ${EL_EN_M[userEl]} poise instead of clashing head-on.`;
    quoteVi = "Áp lực không làm gãy người có tâm tĩnh; biết mượn cầu nối nhu hòa sẽ biến nghịch cảnh thành đòn bẩy.";
    quoteEn = "Steady grace turns external pressure into structure rather than burnout.";
  }

  const care = MOBILE_ELEMENT_CARE[balanceEl];

  if (locale === "en") {
    return {
      date: targetDate,
      vitalityScore,
      themeTitle: `Day ${todayCanChi} (${EL_EN_M[todayEl]}) · ${todayNapAm.detail}`,
      elementRelation: `${relationTagEn} — ${whyEn}`,
      luckyColor: care.colorsEn,
      avoidColor: care.avoidEn,
      fashionAdvice: `Supplement ${EL_EN_M[balanceEl]} today via ${care.styleEn} to balance ${EL_EN_M[todayEl]} interacting with your ${EL_EN_M[userEl]} natal element.`,
      nutritionNature: care.natureEn,
      universalDishes: care.dishesEn,
      nutritionAdvice: care.nutWhyEn,
      favorableHours: care.goldEn,
      cautionHours: care.cautEn,
      shouldDo: shouldDoEn,
      shouldAvoid: shouldAvoidEn,
      cosmicQuote: quoteEn,
      zodiacDaily,
    };
  }

  return {
    date: targetDate,
    vitalityScore,
    themeTitle: `Ngày ${todayCanChi} (${todayEl}) · ${todayNapAm.detail}`,
    elementRelation: `${relationTagVi} — ${whyVi}`,
    luckyColor: care.colorsVi,
    avoidColor: care.avoidVi,
    fashionAdvice: `Hôm nay cần bồi đắp hành ${balanceEl}, hãy ưu tiên ${care.styleVi} để dung hòa khí ngày ${todayCanChi} (${todayChi}).`,
    nutritionNature: care.natureVi,
    universalDishes: care.dishesVi,
    nutritionAdvice: care.nutWhyVi,
    favorableHours: care.goldVi,
    cautionHours: care.cautVi,
    shouldDo: shouldDoVi,
    shouldAvoid: shouldAvoidVi,
    cosmicQuote: quoteVi,
    zodiacDaily,
  };
}

export function buildLocalBaziFallbackAnswer(
  profile: OracleProfile,
  question: string,
  locale: Locale = "vi"
): string {
  const hourStr = profile.canChiHour || "Kỷ Tỵ";
  const dayCan = profile.canChiDay.split(" ")[0] || "Bính";
  if (locale === "en") {
    return `WHITE CRANE SAGE NATAL ASSESSMENT:

1. [BAZI CHART & TODAY'S INTERACTION]:
• Traveler: ${profile.fullName} | Chart: Year ${profile.canChiYear} · Month ${profile.canChiMonth} · Day ${profile.canChiDay} · Hour ${hourStr}.
• Day Master ${dayCan} interacts with today's flow requiring steady grounded preparation before committing.

2. [PRACTICAL ANALYSIS]:
• Opportunity: Your composed ${profile.elementDetail} temperament wins trust when backed by clear facts.
• Caution: Avoid letting counterparty time pressure rush you past contract clauses or unspoken conditions.

3. [CONCRETE ACTION STRATEGY]:
• Golden Window: 09:00 – 11:00 or 13:00 – 15:00 for decisive talks.
• Attire: Warm sand, terracotta, or earth neutral tones to anchor calm authority.`;
  }

  return `BẠCH HẠC TIÊN SINH THẨM ĐỊNH LÁ SỐ:

1. [CĂN CỨ BÁT TỰ & THẾ CỤC HÔM NAY]:
• Lữ khách: ${profile.fullName} | Bản mệnh: ${profile.elementDetail} (${profile.element}).
• Tứ Trụ: Năm ${profile.canChiYear} · Tháng ${profile.canChiMonth} · Ngày ${profile.canChiDay} · Giờ ${hourStr}.
• Nhật Chủ ${dayCan} hôm nay cần sự vững chãi của Dụng Thần trợ lực, tránh để cảm xúc nhất thời làm tán khí.

2. [PHÂN TÍCH THỰC CHIẾN]:
• Cơ hội: Thế mạnh điềm tĩnh và logic của bạn tạo ưu thế lớn nếu chủ động kiểm soát nhịp trao đổi.
• Cạm bẫy: Cẩn trọng trước những lời hứa hẹn vội vã hoặc sức ép tiến độ khiến bạn bỏ sót chi tiết cốt lõi liên quan tới "${question.slice(0, 60)}".

3. [SÁCH LƯỢC HÀNH ĐỘNG CỤ THỂ]:
• Khung giờ vàng: 09h – 11h (Giờ Tỵ) hoặc 13h – 15h (Giờ Mùi) để bàn chuyện trọng đại.
• Y phục: Ưu tiên tông Vàng cát, Cam đất hoặc Đỏ trầm để tăng trường khí tự tin.`;
}
