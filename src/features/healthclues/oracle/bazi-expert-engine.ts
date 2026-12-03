/**
 * Bát Tự & Tử Vi Deep Expert Engine (Thiên Cơ Các)
 * Computes real Day Master (Nhật Chủ), seasonal strength, Five Elements Ten-God relations,
 * Dụng Thần / Kỵ Thần, Lưu Nhật (today) and Lưu Nguyệt (next month), and concise structured guidance.
 */

export interface BaziProfile {
  fullName: string;
  yearCanChi?: string;
  monthCanChi?: string;
  dayCanChi?: string;
  hourCanChi?: string;
  napAm?: string;
  element?: string;
  zodiac?: string;
}

export type OracleTopic = "career" | "business" | "love" | "travel" | "sports" | "general";

export const THIEN_CAN = ["Canh", "Tân", "Nhâm", "Quý", "Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ"];

export const CAN_ELEMENT: Record<
  string,
  { el: "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy"; elEn: string; yinYang: "Dương" | "Âm"; yinYangEn: string }
> = {
  Giáp: { el: "Mộc", elEn: "Wood", yinYang: "Dương", yinYangEn: "Yang" },
  Ất: { el: "Mộc", elEn: "Wood", yinYang: "Âm", yinYangEn: "Yin" },
  Bính: { el: "Hỏa", elEn: "Fire", yinYang: "Dương", yinYangEn: "Yang" },
  Đinh: { el: "Hỏa", elEn: "Fire", yinYang: "Âm", yinYangEn: "Yin" },
  Mậu: { el: "Thổ", elEn: "Earth", yinYang: "Dương", yinYangEn: "Yang" },
  Kỷ: { el: "Thổ", elEn: "Earth", yinYang: "Âm", yinYangEn: "Yin" },
  Canh: { el: "Kim", elEn: "Metal", yinYang: "Dương", yinYangEn: "Yang" },
  Tân: { el: "Kim", elEn: "Metal", yinYang: "Âm", yinYangEn: "Yin" },
  Nhâm: { el: "Thủy", elEn: "Water", yinYang: "Dương", yinYangEn: "Yang" },
  Quý: { el: "Thủy", elEn: "Water", yinYang: "Âm", yinYangEn: "Yin" },
};

export const DIA_CHI = ["Thân", "Dậu", "Tuất", "Hợi", "Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi"];

export const CHI_ELEMENT: Record<string, "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy"> = {
  Tý: "Thủy",
  Sửu: "Thổ",
  Dần: "Mộc",
  Mão: "Mộc",
  Thìn: "Thổ",
  Tỵ: "Hỏa",
  Ngọ: "Hỏa",
  Mùi: "Thổ",
  Thân: "Kim",
  Dậu: "Kim",
  Tuất: "Thổ",
  Hợi: "Thủy",
};

export const LUC_XUNG: Record<string, string> = {
  Tý: "Ngọ",
  Ngọ: "Tý",
  Sửu: "Mùi",
  Mùi: "Sửu",
  Dần: "Thân",
  Thân: "Dần",
  Mão: "Dậu",
  Dậu: "Mão",
  Thìn: "Tuất",
  Tuất: "Thìn",
  Tỵ: "Hợi",
  Hợi: "Tỵ",
};

export const LUC_HOP: Record<string, string> = {
  Tý: "Sửu",
  Sửu: "Tý",
  Dần: "Hợi",
  Hợi: "Dần",
  Mão: "Tuất",
  Tuất: "Mão",
  Thìn: "Dậu",
  Dậu: "Thìn",
  Tỵ: "Thân",
  Thân: "Tỵ",
  Ngọ: "Mùi",
  Mùi: "Ngọ",
};

const SINH_MAP: Record<string, string> = {
  Mộc: "Hỏa",
  Hỏa: "Thổ",
  Thổ: "Kim",
  Kim: "Thủy",
  Thủy: "Mộc",
};

const KHAC_MAP: Record<string, string> = {
  Mộc: "Thổ",
  Thổ: "Thủy",
  Thủy: "Hỏa",
  Hỏa: "Kim",
  Kim: "Mộc",
};

const EL_EN_NAME: Record<string, string> = {
  Mộc: "Wood",
  Hỏa: "Fire",
  Thổ: "Earth",
  Kim: "Metal",
  Thủy: "Water",
};

export function describeStemInteraction(
  dayEl: string,
  otherEl: string,
  locale: "vi" | "en" = "vi"
): string {
  const dayEn = EL_EN_NAME[dayEl] || dayEl;
  const otherEn = EL_EN_NAME[otherEl] || otherEl;
  if (otherEl === dayEl) {
    return locale === "en"
      ? `Companion (${otherEn} supports ${dayEn})`
      : `Tỷ Kiếp (${otherEl} đồng hành trợ lực)`;
  }
  if (SINH_MAP[otherEl] === dayEl) {
    return locale === "en"
      ? `Resource Star (${otherEn} generates ${dayEn})`
      : `Ấn tinh (${otherEl} sinh dưỡng ${dayEl})`;
  }
  if (SINH_MAP[dayEl] === otherEl) {
    return locale === "en"
      ? `Output Star (${dayEn} feeds ${otherEn})`
      : `Thực Thương (${dayEl} tiết khí sinh ${otherEl})`;
  }
  if (KHAC_MAP[dayEl] === otherEl) {
    return locale === "en"
      ? `Wealth Star (${dayEn} controls ${otherEn})`
      : `Tài tinh (${dayEl} chế ngự ${otherEl})`;
  }
  return locale === "en"
    ? `Authority / Pressure (${otherEn} controls ${dayEn})`
    : `Quan Sát (${otherEl} khắc chế ${dayEl} — áp lực/trách nhiệm)`;
}

/**
 * Exact Julian Day Number based Day Can-Chi (standard astronomical Bazi formula)
 */
export function getTodayCanChi(localDate?: string): string {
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
  // Convert 0=Giáp Can / 0=Tý Chi tables cleanly:
  const giápBaseCan = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const týBaseChi = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
  return `${giápBaseCan[canIdx]} ${týBaseChi[chiIdx]}`;
}

export function getMonthCanChiOffset(localDate?: string, monthOffset = 0): { label: string; canChi: string } {
  const base = localDate && /^\d{4}-\d{2}-\d{2}$/.test(localDate)
    ? new Date(`${localDate}T12:00:00Z`)
    : new Date();
  const target = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + monthOffset, 15));
  const y = target.getUTCFullYear();
  const m = target.getUTCMonth() + 1;
  const yearCanIdx = ((y - 4) % 10 + 10) % 10;
  // Bazi solar month branch: Feb=Dần(2), Mar=Mão(3)... Jan=Sửu(1), Dec=Tý(0)
  const chiOrder = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
  const chiIdx = m === 12 ? 0 : m === 1 ? 1 : m;
  // Ngũ Hổ Độn starting stem at Dần month
  const danStartStem = [2, 4, 6, 8, 0][yearCanIdx % 5];
  const stepsFromDan = (chiIdx - 2 + 12) % 12;
  const giápBaseCan = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const stem = giápBaseCan[(danStartStem + stepsFromDan) % 10];
  return {
    label: `${String(m).padStart(2, "0")}/${y}`,
    canChi: `${stem} ${chiOrder[chiIdx]}`,
  };
}

export function getTomorrowDateStr(localDate?: string): string {
  const base = localDate && /^\d{4}-\d{2}-\d{2}$/.test(localDate)
    ? new Date(`${localDate}T12:00:00Z`)
    : new Date();
  const next = new Date(base.getTime() + 86400000);
  return next.toISOString().slice(0, 10);
}

export function classifyOracleTopic(question = ""): OracleTopic {
  const qLower = (question || "").toLowerCase();
  if (
    ["thể thao", "chạy bộ", "chạy", "gym", "tập gym", "bơi", "cầu lông", "đá bóng", "bóng đá", "pickleball", "tennis", "yoga", "vận động", "tập luyện", "leo núi", "đạp xe", "thể dục", "sport", "workout", "exercise", "swim", "run", "fitness"].some((k) =>
      qLower.includes(k)
    )
  ) {
    return "sports";
  }
  if (
    ["hợp đồng", "đàm phán", "kinh doanh", "đầu tư", "mua bán", "tài chính", "cổ phiếu", "contract", "business", "deal", "negotiation", "invest"].some((k) =>
      qLower.includes(k)
    )
  ) {
    return "business";
  }
  if (
    ["công việc", "sự nghiệp", "thăng tiến", "nghề nghiệp", "chuyển việc", "sếp", "đồng nghiệp", "dự án", "làm ăn", "lương", "career", "job", "work", "promotion"].some((k) =>
      qLower.includes(k)
    )
  ) {
    return "career";
  }
  if (
    ["tình cảm", "người yêu", "kết hôn", "vợ", "chồng", "ly hôn", "cãi nhau", "gia đình", "love", "relationship", "partner", "marriage", "family"].some((k) =>
      qLower.includes(k)
    )
  ) {
    return "love";
  }
  if (
    ["xuất hành", "đi xa", "du lịch", "chuyển nhà", "hướng", "travel", "trip", "direction", "move"].some((k) =>
      qLower.includes(k)
    )
  ) {
    return "travel";
  }
  return "general";
}

export interface ComputedBaziContext {
  name: string;
  yearCanChi: string;
  monthCanChi: string;
  dayCanChi: string;
  hourCanChi: string;
  napAm: string;
  dayCan: string;
  dayEl: "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy";
  dayElEn: string;
  dayYinYang: "Dương" | "Âm";
  dayYinYangEn: string;
  monthChi: string;
  monthEl: string;
  isWeak: boolean;
  dungThan: string;
  kyThan: string;
  dungThanEn: string;
  kyThanEn: string;
  todayCanChi: string;
  todayRelation: string;
  todayRelationEn: string;
  tomorrowCanChi: string;
  tomorrowEl: "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy";
  tomorrowRelation: string;
  tomorrowRelationEn: string;
  tomorrowXungText: string;
  tomorrowXungTextEn: string;
  nextMonthLabel: string;
  nextMonthCanChi: string;
  nextMonthRelation: string;
  nextMonthRelationEn: string;
  xungText: string;
  xungTextEn: string;
  goldenHoursVi: string;
  goldenHoursEn: string;
  favorableColorsVi: string;
  favorableColorsEn: string;
  guideEl: "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy";
  topic: OracleTopic;
}

const ELEMENT_GUIDANCE: Record<
  "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy",
  {
    hoursVi: string;
    hoursEn: string;
    colorsVi: string;
    colorsEn: string;
  }
> = {
  Thủy: {
    hoursVi: "15h–17h (Giờ Thân · Kim sinh Thủy) hoặc 17h–19h (Giờ Dậu)",
    hoursEn: "15:00–17:00 (Metal fosters Water) or 17:00–19:00",
    colorsVi: "Trắng, Ánh bạc (Kim), Xanh dương, Đen (Thủy); hạn chế Vàng đất (Thổ)",
    colorsEn: "Silver-white (Metal), Navy blue & deep slate (Water); minimize heavy ochre",
  },
  Mộc: {
    hoursVi: "05h–07h (Giờ Mão) hoặc 21h–23h (Giờ Hợi · Thủy sinh Mộc)",
    hoursEn: "05:00–07:00 (Wood) or 21:00–23:00 (Water nourishes Wood)",
    colorsVi: "Xanh ngọc, Xanh lá (Mộc), Xanh biển (Thủy); tránh Trắng sáng quá gắt (Kim)",
    colorsEn: "Emerald, Forest green (Wood), Deep blue (Water); avoid stark metallic white",
  },
  Hỏa: {
    hoursVi: "09h–11h (Giờ Tỵ) hoặc 11h–13h (Giờ Ngọ)",
    hoursEn: "09:00–11:00 or 11:00–13:00 (Fire vitality peak)",
    colorsVi: "Xanh rêu (Mộc tiếp Hỏa), Đỏ trầm, Cam đất (Hỏa); tránh Đen tuyền (Thủy)",
    colorsEn: "Moss green (Wood), Terracotta & warm amber (Fire); avoid all-black",
  },
  Thổ: {
    hoursVi: "07h–09h (Giờ Thìn), 13h–15h (Giờ Mùi) hoặc 09h–11h (Giờ Tỵ · Hỏa sinh Thổ)",
    hoursEn: "07:00–09:00, 13:00–15:00 (Earth) or 09:00–11:00 (Fire warms Earth)",
    colorsVi: "Đỏ gạch, Cam trầm (Hỏa) hoặc Vàng cát, Nâu ấm (Thổ); giảm Xanh lá đậm",
    colorsEn: "Brick red, warm amber (Fire), sand beige & mocha (Earth)",
  },
  Kim: {
    hoursVi: "13h–15h (Giờ Mùi · Thổ sinh Kim) hoặc 15h–17h (Giờ Thân)",
    hoursEn: "13:00–15:00 (Earth nurtures Metal) or 15:00–17:00",
    colorsVi: "Vàng kem, Nâu nhạt (Thổ), Trắng, Xám bạc (Kim); tránh Đỏ rực (Hỏa)",
    colorsEn: "Cream ochre, sand brown (Earth), silver-white & slate grey (Metal)",
  },
};

export function computeBaziContext(
  profile: BaziProfile,
  question: string,
  localDate?: string,
  locale: "vi" | "en" = "vi"
): ComputedBaziContext {
  const name = profile.fullName || (locale === "en" ? "Traveler" : "Lữ Khách");
  const yearCanChi = profile.yearCanChi || "Mậu Dần";
  const monthCanChi = profile.monthCanChi || "Tân Dậu";
  const dayCanChi = profile.dayCanChi || "Kỷ Hợi";
  const hourCanChi = profile.hourCanChi || "Kỷ Tỵ";
  const napAm = profile.napAm || "Thành Đầu Thổ";

  const dayParts = dayCanChi.trim().split(/\s+/);
  const dayCan = dayParts[0] || "Kỷ";
  const dayChi = dayParts[1] || "Hợi";
  const dayInfo = CAN_ELEMENT[dayCan] || { el: "Thổ" as const, elEn: "Earth", yinYang: "Âm" as const, yinYangEn: "Yin" };

  const monthParts = monthCanChi.trim().split(/\s+/);
  const monthChi = monthParts[1] || "Dậu";
  const monthEl = CHI_ELEMENT[monthChi] || "Kim";

  const todayCanChi = getTodayCanChi(localDate);
  const todayParts = todayCanChi.trim().split(/\s+/);
  const todayCan = todayParts[0] || "Giáp";
  const todayChi = todayParts[1] || "Tý";
  const todayInfo = CAN_ELEMENT[todayCan] || { el: "Mộc" as const, elEn: "Wood", yinYang: "Dương" as const, yinYangEn: "Yang" };

  const tomorrowDateStr = getTomorrowDateStr(localDate);
  const tomorrowCanChi = getTodayCanChi(tomorrowDateStr);
  const tomorrowParts = tomorrowCanChi.trim().split(/\s+/);
  const tomorrowCan = tomorrowParts[0] || "Ất";
  const tomorrowChi = tomorrowParts[1] || "Sửu";
  const tomorrowInfo = CAN_ELEMENT[tomorrowCan] || { el: "Mộc" as const, elEn: "Wood", yinYang: "Âm" as const, yinYangEn: "Yin" };

  const nextMonth = getMonthCanChiOffset(localDate, 1);
  const nextMonthCan = nextMonth.canChi.split(/\s+/)[0] || "Tân";
  const nextMonthChi = nextMonth.canChi.split(/\s+/)[1] || "Sửu";
  const nextMonthCanEl = CAN_ELEMENT[nextMonthCan]?.el || "Kim";

  let isWeak = false;
  let dungThan = "Hỏa (Ấn tinh) & Thổ (Tỷ Kiếp)";
  let kyThan = "Thủy (Tài vượng) & Mộc (Quan Sát)";
  let dungThanEn = "Fire (Resource) & Earth (Companion)";
  let kyThanEn = "Water (Excess Wealth) & Wood (Pressure)";

  if (dayInfo.el === "Thổ") {
    if (["Kim", "Thủy", "Mộc"].includes(monthEl)) isWeak = true;
    dungThan = isWeak ? "Hỏa (Ấn tinh sinh Thân) & Thổ (Tỷ Kiếp trợ lực)" : "Kim (Thực Thương) & Thủy (Tài tinh)";
    kyThan = isWeak ? "Mộc (Quan Sát khắc Thân) & Thủy (tán khí)" : "Hỏa (Ấn quá dày) & Thổ";
    dungThanEn = isWeak ? "Fire (Resource) & Earth (Companion)" : "Metal (Output) & Water (Wealth)";
    kyThanEn = isWeak ? "Wood (Control) & excess Water" : "Excess Fire & Earth";
  } else if (dayInfo.el === "Kim") {
    if (["Hỏa", "Thủy", "Mộc"].includes(monthEl)) isWeak = true;
    dungThan = isWeak ? "Thổ (Ấn tinh bồi đắp) & Kim (Tỷ Kiếp vững vàng)" : "Thủy (Thực Thương) & Mộc (Tài tinh)";
    kyThan = isWeak ? "Hỏa (Quan Sát khắc Thân) & Thủy (tiết khí)" : "Thổ & Kim quá vượng";
    dungThanEn = isWeak ? "Earth (Resource) & Metal (Companion)" : "Water (Output) & Wood (Wealth)";
    kyThanEn = isWeak ? "Fire (Pressure) & excess Water" : "Excess Earth & Metal";
  } else if (dayInfo.el === "Thủy") {
    if (["Thổ", "Hỏa", "Mộc"].includes(monthEl)) isWeak = true;
    dungThan = isWeak ? "Kim (Ấn tinh sinh nguồn) & Thủy (Tỷ Kiếp đồng hành)" : "Mộc (Thực Thương) & Hỏa (Tài tinh)";
    kyThan = isWeak ? "Thổ (Quan Sát áp lực) & Hỏa (tiêu hao nguyên khí)" : "Kim (Ấn) & Thủy quá vượng";
    dungThanEn = isWeak ? "Metal (Resource) & Water (Companion)" : "Wood (Output) & Fire (Wealth)";
    kyThanEn = isWeak ? "Earth (Constraint) & Fire (Drain)" : "Excess Metal & Water";
  } else if (dayInfo.el === "Mộc") {
    if (["Kim", "Hỏa", "Thổ"].includes(monthEl)) isWeak = true;
    dungThan = isWeak ? "Thủy (Ấn tinh tưới mát) & Mộc (Tỷ Kiếp vươn cao)" : "Hỏa (Thực Thương) & Thổ (Tài tinh)";
    kyThan = isWeak ? "Kim (Quan Sát đốn chặt) & Hỏa (tiết hao)" : "Thủy & Mộc quá vượng";
    dungThanEn = isWeak ? "Water (Resource) & Wood (Companion)" : "Fire (Output) & Earth (Wealth)";
    kyThanEn = isWeak ? "Metal (Control) & Fire (Burnout)" : "Excess Water & Wood";
  } else {
    if (["Thủy", "Kim", "Thổ"].includes(monthEl)) isWeak = true;
    dungThan = isWeak ? "Mộc (Ấn tinh tiếp củi) & Hỏa (Tỷ Kiếp rực sáng)" : "Thổ (Thực Thương) & Kim (Tài tinh)";
    kyThan = isWeak ? "Thủy (Quan Sát dập tắt) & Thổ (tiết khí)" : "Mộc & Hỏa quá vượng";
    dungThanEn = isWeak ? "Wood (Resource) & Fire (Companion)" : "Earth (Output) & Metal (Wealth)";
    kyThanEn = isWeak ? "Water (Pressure) & Earth (Dispersion)" : "Excess Wood & Fire";
  }

  const yearChi = yearCanChi.trim().split(/\s+/).pop() || "Dần";
  const hourChi = hourCanChi.trim().split(/\s+/).pop() || "Tỵ";
  const pillars = [
    { pos: "trụ năm", posEn: "Year Pillar", chi: yearChi },
    { pos: "trụ tháng", posEn: "Month Pillar", chi: monthChi },
    { pos: "trụ ngày", posEn: "Day Pillar", chi: dayChi },
    { pos: "trụ giờ", posEn: "Hour Pillar", chi: hourChi },
  ];

  const notesVi: string[] = [];
  const notesEn: string[] = [];
  const tmrNotesVi: string[] = [];
  const tmrNotesEn: string[] = [];
  for (const p of pillars) {
    if (LUC_XUNG[todayChi] === p.chi) {
      notesVi.push(`${todayChi} xung ${p.chi} (${p.pos})`);
      notesEn.push(`${todayChi} clashes ${p.chi} (${p.posEn})`);
    } else if (LUC_HOP[todayChi] === p.chi) {
      notesVi.push(`${todayChi} nhị hợp ${p.chi} (${p.pos})`);
      notesEn.push(`${todayChi} harmonizes with ${p.chi} (${p.posEn})`);
    }
    if (LUC_XUNG[tomorrowChi] === p.chi) {
      tmrNotesVi.push(`Ngày mai ${tomorrowChi} xung ${p.chi} (${p.pos})`);
      tmrNotesEn.push(`Tomorrow ${tomorrowChi} clashes ${p.chi} (${p.posEn})`);
    } else if (LUC_HOP[tomorrowChi] === p.chi) {
      tmrNotesVi.push(`Ngày mai ${tomorrowChi} nhị hợp ${p.chi} (${p.pos})`);
      tmrNotesEn.push(`Tomorrow ${tomorrowChi} harmonizes with ${p.chi} (${p.posEn})`);
    }
    if (LUC_XUNG[nextMonthChi] === p.chi) {
      notesVi.push(`Tháng sau ${nextMonthChi} xung ${p.chi} (${p.pos})`);
      notesEn.push(`Next month ${nextMonthChi} clashes ${p.chi} (${p.posEn})`);
    } else if (LUC_HOP[nextMonthChi] === p.chi) {
      notesVi.push(`Tháng sau ${nextMonthChi} hợp ${p.chi} (${p.pos})`);
      notesEn.push(`Next month ${nextMonthChi} harmonizes ${p.chi} (${p.posEn})`);
    }
  }

  // Primary guiding element for colors/hours based on actual Dụng Thần
  const guideEl: "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy" = isWeak
    ? dayInfo.el
    : ((SINH_MAP[dayInfo.el] as "Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy") || dayInfo.el);
  const guidance = ELEMENT_GUIDANCE[guideEl];

  return {
    name,
    yearCanChi,
    monthCanChi,
    dayCanChi,
    hourCanChi,
    napAm,
    dayCan,
    dayEl: dayInfo.el,
    dayElEn: dayInfo.elEn,
    dayYinYang: dayInfo.yinYang,
    dayYinYangEn: dayInfo.yinYangEn,
    monthChi,
    monthEl,
    isWeak,
    dungThan,
    kyThan,
    dungThanEn,
    kyThanEn,
    todayCanChi,
    todayRelation: describeStemInteraction(dayInfo.el, todayInfo.el, "vi"),
    todayRelationEn: describeStemInteraction(dayInfo.el, todayInfo.el, "en"),
    tomorrowCanChi,
    tomorrowEl: tomorrowInfo.el,
    tomorrowRelation: describeStemInteraction(dayInfo.el, tomorrowInfo.el, "vi"),
    tomorrowRelationEn: describeStemInteraction(dayInfo.el, tomorrowInfo.el, "en"),
    tomorrowXungText: tmrNotesVi.length > 0 ? tmrNotesVi.join("; ") : "Ngày mai Địa Chi bình ổn, không phạm trực xung",
    tomorrowXungTextEn: tmrNotesEn.length > 0 ? tmrNotesEn.join("; ") : "Tomorrow's Earthly Branch stays balanced with no direct clash",
    nextMonthLabel: nextMonth.label,
    nextMonthCanChi: nextMonth.canChi,
    nextMonthRelation: describeStemInteraction(dayInfo.el, nextMonthCanEl, "vi"),
    nextMonthRelationEn: describeStemInteraction(dayInfo.el, nextMonthCanEl, "en"),
    xungText: notesVi.length > 0 ? notesVi.join("; ") : "Không phạm trực xung gay gắt",
    xungTextEn: notesEn.length > 0 ? notesEn.join("; ") : "No harsh direct Branch Clash",
    goldenHoursVi: guidance.hoursVi,
    goldenHoursEn: guidance.hoursEn,
    favorableColorsVi: guidance.colorsVi,
    favorableColorsEn: guidance.colorsEn,
    guideEl,
    topic: classifyOracleTopic(question),
  };
}

export function analyzeBaziDeep(
  profile: BaziProfile,
  question: string,
  todayCanChiOverride?: string,
  locale: "vi" | "en" = "vi",
  localDate?: string
): string {
  const ctx = computeBaziContext(profile, question, localDate, locale);
  const activeToday = todayCanChiOverride || ctx.todayCanChi;
  const asksNextMonth = /tháng\s*(sau|tới|kế)|next\s*month/i.test(question);
  const asksTomorrow = /(\bmai\b|ngày\s*mai|hôm\s*sau|tomorrow)/i.test(question);
  const targetDayLabel = asksTomorrow ? ctx.tomorrowCanChi : activeToday;
  const targetRelVi = asksTomorrow ? ctx.tomorrowRelation : ctx.todayRelation;
  const targetRelEn = asksTomorrow ? ctx.tomorrowRelationEn : ctx.todayRelationEn;
  const targetBranchVi = asksTomorrow ? ctx.tomorrowXungText : ctx.xungText;
  const targetBranchEn = asksTomorrow ? ctx.tomorrowXungTextEn : ctx.xungTextEn;

  const SPORTS_REC_VI: Record<"Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy", string> = {
    Thủy: "Bơi lội, đạp xe nhịp đều hoặc chạy bộ thong thả (giúp lưu thông Thủy khí, hạn chế dồn lực quá mạnh vào khớp gối)",
    Kim: "Cầu lông, tennis nhẹ, tập tạ kỹ thuật hoặc chạy bộ buổi chiều (giờ Thân hành Kim giúp hô hấp khỏe và dứt khoát)",
    Mộc: "Đi bộ nhanh dưới tán cây, cầu lông, yoga giãn cơ hoặc chạy bền buổi sáng sớm (mở gân cốt và Can khí)",
    Hỏa: "Pickleball, bóng rổ nhẹ hoặc cardio vừa sức vào khung mát (tránh tập giữa trưa nắng gắt gây bốc hỏa)",
    Thổ: "Gym nền tảng, pilates, đi bộ leo dốc vừa sức hoặc thái cực quyền (bồi đắp Tỳ Vị và độ vững cột sống)",
  };
  const SPORTS_REC_EN: Record<"Mộc" | "Hỏa" | "Thổ" | "Kim" | "Thủy", string> = {
    Thủy: "Swimming, steady cycling, or easy tempo jogging (supports Water circulation without jarring joints)",
    Kim: "Badminton, technique-focused strength work, or afternoon runs (sharpens lung stamina)",
    Mộc: "Brisk park walks, stretching yoga, or early morning endurance sets (releases tendon tension)",
    Hỏa: "Pickleball, casual court games, or moderate cardio outside midday peak heat",
    Thổ: "Foundational gym work, pilates, incline walking, or core stability training",
  };

  const hasTomorrowClash = /xung\s+(Tý|Sửu|Dần|Mão|Thìn|Tỵ|Ngọ|Mùi|Thân|Dậu|Tuất|Hợi)|clashes\s+/i.test(targetBranchVi);
  const sportsVerdictVi = ctx.isWeak
    ? hasTomorrowClash || /Quan Sát|Thực Thương/i.test(targetRelVi)
      ? `CÓ THỂ ĐI THỂ THAO NHẸ–VỪA (tránh đối kháng va chạm mạnh): ${asksTomorrow ? `Ngày mai (${ctx.tomorrowCanChi})` : `Hôm nay (${activeToday})`} mang thế ${targetRelVi} và ${targetBranchVi}, bản mệnh đang ${ctx.dayEl} Thân Nhược nên giữ nhịp vừa phải 35–45 phút để hồi phục thay vì vắt kiệt sức.`
      : `THUẬN LỢI ĐỂ TẬP THỂ THAO TỐT: ${asksTomorrow ? `Ngày mai (${ctx.tomorrowCanChi})` : `Hôm nay (${activeToday})`} mang thế ${targetRelVi}, tiếp lực cho Dụng Thần ${ctx.dungThan} và ${targetBranchVi} nên tinh thần & cơ bắp đáp ứng rất tốt.`
    : hasTomorrowClash
    ? `NÊN TẬP VỪA SỨC, KHỞI ĐỘNG KỸ CỔ CỔ TAY/CỔ CHÂN: Thân Vượng muốn giải phóng năng lượng tốt, nhưng ${targetBranchVi} nhắc bạn khởi động kỹ 10 phút trước khi vào bài chính.`
    : `RẤT NÊN ĐI THỂ THAO ĐỂ XẢ KHÍ THỪA: Bản mệnh Thân Vượng gặp ${asksTomorrow ? `ngày mai ${ctx.tomorrowCanChi}` : activeToday} (${targetRelVi}) tập luyện giúp tiêu hóa năng lượng dư, ngủ sâu và đầu óc cực kỳ sảng khoái.`;

  const sportsVerdictEn = ctx.isWeak
    ? hasTomorrowClash || /Authority|Output/i.test(targetRelEn)
      ? `GO FOR LIGHT-TO-MODERATE WORKOUTS (skip heavy contact): ${asksTomorrow ? `Tomorrow (${ctx.tomorrowCanChi})` : `Today (${activeToday})`} shows ${targetRelEn}; pace yourself for 35–45 minutes and focus on hydration.`
      : `GREAT WINDOW FOR SPORTS: ${asksTomorrow ? `Tomorrow (${ctx.tomorrowCanChi})` : `Today (${activeToday})`} supports you (${targetRelEn}) with clean stamina.`
    : `EXCELLENT DAY TO WORK OUT HARDER: Warm up thoroughly for 10 minutes (${targetBranchEn}) and channel excess energy cleanly.`;

  if (locale === "en") {
    const statusStr = ctx.isWeak
      ? "Receptive Flow (thrives with Resource support & trusted allies)"
      : "High-Drive Temperament (channels energy best via focused Output & Strategy)";
    const headingMap: Record<OracleTopic, string> = {
      sports: asksTomorrow ? `TOMORROW'S SPORTS & FITNESS (${ctx.tomorrowCanChi})` : "SPORTS & PHYSICAL ENERGY",
      career: "CAREER TRAJECTORY & WORKLOAD",
      business: "NEGOTIATION, CONTRACTS & CAPITAL",
      love: "RELATIONSHIPS & HARMONY",
      travel: "DEPARTURE & DIRECTION",
      general: "SELF ALIGNMENT & TIMING",
    };

    let bodyLines: string[] = [];
    if (ctx.topic === "sports") {
      bodyLines = [
        `• Verdict: ${sportsVerdictEn}`,
        `• Ideal Activity: ${SPORTS_REC_EN[ctx.guideEl]}. Avoid training on an empty stomach or skipping warm-ups.`,
      ];
    } else if (ctx.topic === "career") {
      bodyLines = [
        `• Transit shift${asksNextMonth ? ` (${ctx.nextMonthCanChi} · ${ctx.nextMonthLabel})` : asksTomorrow ? ` (Tomorrow ${ctx.tomorrowCanChi})` : ""}: ${asksNextMonth ? ctx.nextMonthRelationEn : targetRelEn}. Expect heavier deliverables, but Useful Element (${ctx.dungThanEn}) brings senior backing if progress is clear.`,
        `• Practical move: Prioritize 1 high-visibility task early rather than scattering across side requests.`,
      ];
    } else if (ctx.topic === "business") {
      bodyLines = [
        `• Negotiation pressure: ${targetRelEn} alerts against rushing milestones or verbal promises without written terms.`,
        `• Practical move: Let counterparts present their full offer first, then anchor on verifiable clauses.`,
      ];
    } else if (ctx.topic === "love") {
      bodyLines = [
        `• Relational climate: Branch dynamics (${targetBranchEn}) may trigger unspoken expectations. Pause before reacting defensively.`,
        `• Practical move: Express steady presence through one concrete supportive action.`,
      ];
    } else if (ctx.topic === "travel") {
      bodyLines = [
        `• Transit note: ${targetBranchEn}. Add a 20-minute buffer and double-check travel documents before departure.`,
        `• Practical move: Favor unhurried morning scheduling aligned with your supportive element.`,
      ];
    } else {
      bodyLines = [
        `• ${asksTomorrow ? `Tomorrow's transit (${ctx.tomorrowCanChi})` : `Current balance`} (${targetRelEn}): Channel ${ctx.dungThanEn} cleanly into one decisive priority and avoid spreading energy thin.`,
        `• Practical move: Verify facts calmly before committing to changes.`,
      ];
    }

    return `1. [BAZI CHART & TRANSIT BASIS]:
• Chart: ${ctx.name} · ${ctx.napAm} (${ctx.yearCanChi} | ${ctx.monthCanChi} | ${ctx.dayCanChi} | ${ctx.hourCanChi})
• Day Master: ${ctx.dayCan} ${ctx.dayElEn} (${ctx.dayYinYangEn}), Month ${ctx.monthChi} → ${statusStr}.
• Useful: ${ctx.dungThanEn} | Avoid: ${ctx.kyThanEn}.
• Timing: Today ${activeToday} (${ctx.todayRelationEn}) · Tomorrow ${ctx.tomorrowCanChi} (${ctx.tomorrowRelationEn}) · ${targetBranchEn}.

2. [PRACTICAL ANALYSIS - ${headingMap[ctx.topic]}]:
${bodyLines.join("\n")}

3. [CONCRETE ACTION STRATEGY]:
• Best Hours: ${ctx.goldenHoursEn}
• Supportive Colors: ${ctx.favorableColorsEn}`;
  }

  const statusStr = ctx.isWeak
    ? "Thân Nhược (cần Ấn & Tỷ Kiếp sinh trợ)"
    : "Thân Vượng (cần Thực Thương & Tài chế hóa)";
  const headingMap: Record<OracleTopic, string> = {
    sports: asksTomorrow ? `CHƠI THỂ THAO NGÀY MAI (${ctx.tomorrowCanChi})` : "THỂ THAO & VẬN ĐỘNG CÂN BẰNG KHÍ",
    career: asksNextMonth ? `CÔNG VIỆC THÁNG SAU (${ctx.nextMonthCanChi})` : asksTomorrow ? `CÔNG VIỆC NGÀY MAI (${ctx.tomorrowCanChi})` : "CÔNG VIỆC & SỰ NGHIỆP",
    business: asksTomorrow ? `GIAO DỊCH NGÀY MAI (${ctx.tomorrowCanChi})` : "ĐÀM PHÁN, GIAO DỊCH & TÀI LỘC",
    love: "TÌNH CẢM, GIA ĐẠO & HÒA KHÍ",
    travel: asksTomorrow ? `XUẤT HÀNH NGÀY MAI (${ctx.tomorrowCanChi})` : "XUẤT HÀNH & PHƯƠNG HƯỚNG",
    general: asksTomorrow ? `VẬN TRÌNH NGÀY MAI (${ctx.tomorrowCanChi})` : "ĐỊNH HƯỚNG BẢN THÂN & KHÍ VẬN",
  };

  let bodyLines: string[] = [];
  if (ctx.topic === "sports") {
    bodyLines = [
      `• Kết luận Bát Tự: ${sportsVerdictVi}`,
      `• Môn & cường độ hợp Dụng Thần (${ctx.dungThan}): ${SPORTS_REC_VI[ctx.guideEl]}. Uống đủ nước ấm điện giải nhẹ và giãn cơ 5–10 phút trước/sau buổi tập.`,
    ];
  } else if (ctx.topic === "career") {
    bodyLines = [
      `• Tín hiệu vận khí${asksNextMonth ? ` tháng ${ctx.nextMonthLabel} (${ctx.nextMonthCanChi})` : asksTomorrow ? ` ngày mai (${ctx.tomorrowCanChi})` : ""}: Lưu vận mang thế ${asksNextMonth ? ctx.nextMonthRelation : targetRelVi}. Khối lượng việc hoặc yêu cầu kỷ luật tăng lên, nhưng mượn đúng Dụng Thần ${ctx.dungThan} sẽ có người có kinh nghiệm nâng đỡ gỡ nút.`,
      `• Việc cần làm ngay: Chốt 1 đầu việc trọng tâm tạo kết quả đo lường được thay vì ôm đồm dàn trải; báo cáo tiến độ rõ ràng và tránh phản ứng cảm tính.`,
    ];
  } else if (ctx.topic === "business") {
    bodyLines = [
      `• Thế cục giao dịch (${targetDayLabel}): Tương tác ${targetRelVi} nhắc bạn cẩn trọng trước lời hứa tiến độ hoặc cam kết miệng chưa có điều khoản nghiệm thu rõ ràng.`,
      `• Chiến thuật chốt việc: Để đối tác trình bày hết yêu cầu trước, kiểm kỹ phụ lục thanh toán và chỉ chốt vào khung giờ hợp Dụng Thần.`,
    ];
  } else if (ctx.topic === "love") {
    bodyLines = [
      `• Khí vận gia đạo (${targetDayLabel}): Tương tác Chi (${targetBranchVi}) dễ khiến kỳ vọng ngầm tạo căng thẳng nhỏ nếu cái tôi lấn át.`,
      `• Cách hóa giải: Chủ động lắng nghe 10 phút trước khi phản hồi, thể hiện bằng hành động quan tâm cụ thể thay vì tranh luận đúng sai.`,
    ];
  } else if (ctx.topic === "travel") {
    bodyLines = [
      `• Lưu ý di chuyển (${targetDayLabel}): ${targetBranchVi}. Cần kiểm tra giấy tờ/lịch trình trước 1 nhịp và dự phòng thêm 20 phút di chuyển.`,
      `• Hướng & giờ thuận: Ưu tiên đi vào khung giờ trợ Thân bên dưới để hành trình thông suốt.`,
    ];
  } else {
    bodyLines = [
      `• Vận khí ${asksTomorrow ? `ngày mai (${ctx.tomorrowCanChi})` : "hiện tại"}: Lưu Nhật mang thế ${targetRelVi} (${targetBranchVi}). Nên tập trung đúng Dụng Thần ${ctx.dungThan}, giữ nhịp sinh hoạt điều độ để xoay chuyển thế chủ động.`,
      `• Điểm tựa thực tế: Chọn 1 mục tiêu ưu tiên rõ ràng nhất cho mốc thời gian bạn hỏi và chuẩn bị kỹ trước khi hành động.`,
    ];
  }

  return `1. [CĂN CỨ MỆNH LÝ BÁT TỰ]:
• Lá số: ${ctx.name} · ${ctx.napAm} (${ctx.yearCanChi} · ${ctx.monthCanChi} · ${ctx.dayCanChi} · ${ctx.hourCanChi})
• Nhật Chủ: ${ctx.dayCan} ${ctx.dayEl} (${ctx.dayYinYang}), sinh tháng ${ctx.monthChi} (${ctx.monthEl}) → ${statusStr}.
• Dụng Thần: ${ctx.dungThan} | Kỵ Thần: ${ctx.kyThan}.
• Lưu Vận: Hôm nay ${activeToday} (${ctx.todayRelation}) · Ngày mai ${ctx.tomorrowCanChi} (${ctx.tomorrowRelation}) · ${targetBranchVi}${asksNextMonth ? ` · Tháng sau ${ctx.nextMonthLabel} ${ctx.nextMonthCanChi} (${ctx.nextMonthRelation})` : ""}.

2. [PHÂN TÍCH THỰC CHIẾN - ${headingMap[ctx.topic]}]:
${bodyLines.join("\n")}

3. [SÁCH LƯỢC HÀNH ĐỘNG CỤ THỂ]:
• Giờ vàng hành động: ${ctx.goldenHoursVi}
• Y phục bổ Dụng Thần: ${ctx.favorableColorsVi}`;
}
