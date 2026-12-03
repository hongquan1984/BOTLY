/**
 * Lifetime Destiny AI Synthesis Engine (Thiên Cơ Các - Lá Số Trọn Đời Lưu Cứng DB)
 * Generates an in-depth one-time lifetime Bát Tự + Zodiac reading (stored permanently in
 * `healthclues_oracle_profiles.lifetime_reading`), backed by a Gemini 3.x structured JSON cascade
 * and a rich Ten-God × Age-Stage deterministic expert engine when Gemini quota is unavailable.
 */

import { CAN_ELEMENT, CHI_ELEMENT, computeBaziContext, describeStemInteraction } from "./bazi-expert-engine";
import type { FiveElement, OracleProfile } from "./oracle-engine";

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

export interface LifetimeReadingCacheMap {
  vi?: LifetimeAiReading;
  en?: LifetimeAiReading;
}

/** Normalize both legacy single-locale DB blobs and dual-locale `{ vi, en }` caches. */
export function parseLifetimeReadingMap(raw: unknown): LifetimeReadingCacheMap {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const map: LifetimeReadingCacheMap = {};
  if (obj.vi && typeof obj.vi === "object") map.vi = obj.vi as LifetimeAiReading;
  if (obj.en && typeof obj.en === "object") map.en = obj.en as LifetimeAiReading;
  if (typeof obj.tongQuanCachCuc === "string") {
    const loc = obj.locale === "en" ? "en" : "vi";
    if (!map[loc]) map[loc] = raw as LifetimeAiReading;
  }
  return map;
}

const THIEN_CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"] as const;
const DIA_CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"] as const;

const CAN_POLARITY: Record<string, "Dương" | "Âm"> = {
  Giáp: "Dương", Ất: "Âm", Bính: "Dương", Đinh: "Âm", Mậu: "Dương",
  Kỷ: "Âm", Canh: "Dương", Tân: "Âm", Nhâm: "Dương", Quý: "Âm",
};

const SINH_MAP: Record<FiveElement, FiveElement> = {
  Mộc: "Hỏa", Hỏa: "Thổ", Thổ: "Kim", Kim: "Thủy", Thủy: "Mộc",
};
const PARENT_MAP: Record<FiveElement, FiveElement> = {
  Hỏa: "Mộc", Thổ: "Hỏa", Kim: "Thổ", Thủy: "Kim", Mộc: "Thủy",
};
const KHAC_MAP: Record<FiveElement, FiveElement> = {
  Mộc: "Thổ", Thổ: "Thủy", Thủy: "Hỏa", Hỏa: "Kim", Kim: "Mộc",
};
const CONTROLLER_MAP: Record<FiveElement, FiveElement> = {
  Thổ: "Mộc", Thủy: "Thổ", Hỏa: "Thủy", Kim: "Hỏa", Mộc: "Kim",
};
const EL_EN: Record<FiveElement, string> = {
  Kim: "Metal", Mộc: "Wood", Thủy: "Water", Hỏa: "Fire", Thổ: "Earth",
};

const CHI_ANIMAL_EN: Record<string, string> = {
  Tý: "Rat", Sửu: "Ox", Dần: "Tiger", Mão: "Rabbit", Thìn: "Dragon", Tỵ: "Snake",
  Ngọ: "Horse", Mùi: "Goat", Thân: "Monkey", Dậu: "Rooster", Tuất: "Dog", Hợi: "Pig",
};

const NAP_AM_ARCHETYPE_EN: Record<string, string> = {
  "Hải Trung Kim": "Ocean-Deep Gold · The Quiet Strategist",
  "Lư Trung Hỏa": "Hearth-Forge Fire · The Focused Catalyst",
  "Đại Lâm Mộc": "Forest Canopy Wood · The Visionary Guardian",
  "Lộ Bàng Thổ": "Open-Road Earth · The Steadfast Builder",
  "Kiếm Phong Kim": "Tempered Blade Metal · The Decisive Pioneer",
  "Sơn Đầu Hỏa": "Peak Sunset Fire · The Inspiring Leader",
  "Giản Hạ Thủy": "Subterranean Spring · The Perceptive Thinker",
  "Thành Đầu Thổ": "Fortress Wall Earth · The Disciplined Anchor",
  "Bạch Lạp Kim": "Molten Craft Gold · The Refined Adaptor",
  "Dương Liễu Mộc": "Stream Willow Wood · The Graceful Diplomat",
  "Tuyền Trung Thủy": "Clear Fountain Water · The Curious Renewer",
  "Ốc Thượng Thổ": "Roof-Tile Earth · The Protective Steward",
  "Tích Lịch Hỏa": "Lightning Spark Fire · The Fast Breakthrough",
  "Tùng Bách Mộc": "Highland Pine Wood · The Unyielding Constant",
  "Trường Lưu Thủy": "Long-Flowing River · The Macro Explorer",
  "Sa Trung Kim": "Alluvial Gold · The Patient Discernment",
  "Sơn Hạ Hỏa": "Lantern Hearth Fire · The Loyal Companion",
  "Bình Địa Mộc": "Meadow Timber Wood · The Harmonious Grower",
  "Bích Thượng Thổ": "Sturdy Wall Earth · The Faithful Anchor",
  "Kim Bạch Kim": "Pure Bullion Metal · The High-Standard Craftsman",
  "Phúc Đăng Hỏa": "Scholar's Lamp Fire · The Wise Mentor",
  "Thiên Hà Thủy": "Celestial Rain Water · The Empathetic Idealist",
  "Đại Trạch Thổ": "Broad Valley Earth · The Spacious Accumulator",
  "Thoa Xuyến Kim": "Artisan Gold · The Tasteful Connector",
  "Tang Đố Mộc": "Silk Mulberry Wood · The Practical Nurturer",
  "Đại Khê Thủy": "Valley Torrent Water · The Agile Synthesizer",
  "Sa Trung Thổ": "Sandy Plains Earth · The Resourceful Networker",
  "Thiên Thượng Hỏa": "High-Noon Sun · The Radiant Motivator",
  "Thạch Lựu Mộc": "Stone-Rooted Wood · The Resilient Achiever",
  "Đại Hải Thủy": "Deep Ocean Water · The Grand Horizon",
};

const CYCLE_60: string[] = Array.from({ length: 60 }, (_, i) => `${THIEN_CAN[i % 10]} ${DIA_CHI[i % 12]}`);

function getTenGodShort(dayCan: string, targetCan: string, locale: "vi" | "en"): string {
  const dEl: FiveElement = CAN_ELEMENT[dayCan]?.el || "Thổ";
  const tEl: FiveElement = CAN_ELEMENT[targetCan]?.el || "Thổ";
  const samePol = CAN_POLARITY[dayCan] === CAN_POLARITY[targetCan];
  if (dEl === tEl) return samePol ? (locale === "en" ? "Aligned Peer" : "Tỷ Kiên") : locale === "en" ? "Competitive Drive" : "Kiếp Tài";
  if (SINH_MAP[dEl] === tEl) return samePol ? (locale === "en" ? "Steady Creator" : "Thực Thần") : locale === "en" ? "Bold Disruptor" : "Thương Quan";
  if (KHAC_MAP[dEl] === tEl) return samePol ? (locale === "en" ? "Venture Catalyst" : "Thiên Tài") : locale === "en" ? "Grounded Earner" : "Chính Tài";
  if (PARENT_MAP[dEl] === tEl) return samePol ? (locale === "en" ? "Deep Intuition" : "Thiên Ấn") : locale === "en" ? "Mentorship & Clarity" : "Chính Ấn";
  return samePol ? (locale === "en" ? "Crisis Commander" : "Thất Sát") : locale === "en" ? "Structured Leader" : "Chính Quan";
}

function resolveValidMonthCycleIdx(canChiYear: string, canChiMonth: string, birthDate: string): number {
  const exact = CYCLE_60.indexOf(canChiMonth.trim());
  if (exact >= 0) return exact;
  // Five Tigers Rule (Ngũ Hổ Độn) fallback when stored canChiMonth has mismatched polarity
  const yCan = canChiYear.trim().split(/\s+/)[0] || "Giáp";
  const monthNum = Number((birthDate || "1990-06-15").slice(5, 7)) || 6;
  const startStemByYearCan: Record<string, number> = {
    Giáp: 2, Kỷ: 2, // Bính Dần
    Ất: 4, Canh: 4, // Mậu Dần
    Bính: 6, Tân: 6, // Canh Dần
    Đinh: 8, Nhâm: 8, // Nhâm Dần
    Mậu: 0, Quý: 0, // Giáp Dần
  };
  const baseStemIdx = startStemByYearCan[yCan] ?? 2;
  const offset = (monthNum + 9) % 12; // Feb~Dần(0), Aug~Thân(6), Dec~Tý(10)
  const pair = `${THIEN_CAN[(baseStemIdx + offset) % 10]} ${DIA_CHI[(2 + offset) % 12]}`;
  return Math.max(0, CYCLE_60.indexOf(pair));
}

function getAgeStageTheme(ageStart: number, locale: "vi" | "en"): { label: string; focus: string } {
  if (ageStart <= 16) {
    return locale === "en"
      ? { label: "Roots & Early Education", focus: "family environment, foundational curiosity, and early study habits" }
      : { label: "Gốc Rễ & Khai Trí", focus: "nền nếp gia đình, việc học tập nền tảng và tính cách thuở niên thiếu" };
  }
  if (ageStart <= 26) {
    return locale === "en"
      ? { label: "Apprenticeship & Launch", focus: "entering society, mastering core craft, testing early ambition, and picking mentors" }
      : { label: "Khởi Nghiệp & Định Hướng", focus: "bước ra xã hội, rèn tay nghề cốt lõi, chọn môi trường và người dẫn đường" };
  }
  if (ageStart <= 36) {
    return locale === "en"
      ? { label: "Breakthrough & Building", focus: "career climbing, marriage/home roots, financial momentum, and proving authority" }
      : { label: "Lập Thân & Bứt Phá", focus: "khẳng định vị thế sự nghiệp, dựng xây gia đạo và thiết lập đòn bẩy tài chính" };
  }
  if (ageStart <= 46) {
    return locale === "en"
      ? { label: "Peak Stewardship", focus: "managing heavier responsibility, converting experience into assets, and protecting vitality" }
      : { label: "Trụ Cột & Thu Hoạch", focus: "gánh vác trọng trách, chuyển hóa kinh nghiệm thành tài sản vững chắc và giữ sức bền" };
  }
  if (ageStart <= 56) {
    return locale === "en"
      ? { label: "Consolidation & Mentoring", focus: "stabilizing holdings, handing execution to juniors, and guarding long-term health" }
      : { label: "Chín Muồi & Truyền Thụ", focus: "tinh gọn danh mục, nâng đỡ thế hệ kế cận và dưỡng tâm an tạng phủ" };
  }
  if (ageStart <= 66) {
    return locale === "en"
      ? { label: "Harvest & Wisdom", focus: "reaping lifelong reputation, joyful family harmony, and unhurried wellness routines" }
      : { label: "An Hưởng & Tụ Phúc", focus: "gặt hái quả ngọt danh dự, hòa thuận con cháu và giữ nhịp dưỡng sinh khoan thai" };
  }
  return locale === "en"
    ? { label: "Serene Legacy", focus: "inner peace, gentle vitality, and passing down family wisdom" }
    : { label: "Thư Thái & Hậu Phúc", focus: "tâm thế an nhiên, giữ nguyên khí nhẹ nhàng và truyền phúc đức lâu dài" };
}

function buildStageSpecificAnalysis(
  canChi: string,
  dayCan: string,
  dayEl: FiveElement,
  usefulEl: FiveElement,
  joyEl: FiveElement,
  avoidEl: FiveElement,
  ageStart: number,
  locale: "vi" | "en"
): { tone: LifetimeStageReading["tone"]; ratingLabel: string; stageTitle: string; analysis: string } {
  const [decCan, decChi] = canChi.split(" ");
  const cEl: FiveElement = CAN_ELEMENT[decCan]?.el || "Thổ";
  const bEl: FiveElement = CHI_ELEMENT[decChi] || "Thổ";
  const tenGodStem = getTenGodShort(dayCan, decCan, locale);
  const stage = getAgeStageTheme(ageStart, locale);
  const stemRel = describeStemInteraction(dayEl, cEl, locale);
  const branchRel = describeStemInteraction(dayEl, bEl, locale);

  const hitsUseful = cEl === usefulEl || bEl === usefulEl || cEl === joyEl || bEl === joyEl;
  const bothAvoid = (cEl === avoidEl || cEl === CONTROLLER_MAP[dayEl]) && (bEl === avoidEl || bEl === CONTROLLER_MAP[dayEl]);
  const tone: LifetimeStageReading["tone"] = hitsUseful ? "auspicious" : bothAvoid ? "tempering" : "steady";

  const ratingLabel =
    tone === "auspicious"
      ? locale === "en" ? "Favorable Tide" : "Vận Phát · Hanh Thông"
      : tone === "tempering"
      ? locale === "en" ? "Disciplined Test" : "Tôi Luyện · Thử Thách"
      : locale === "en" ? "Steady Consolidation" : "Bình Ổn · Tích Lũy";

  const stageTitle =
    locale === "en"
      ? `${tenGodStem} · ${stage.label}`
      : `${tenGodStem} · ${stage.label}`;

  if (locale === "en") {
    const toneGuidance =
      tone === "auspicious"
        ? `Heavenly stem ${decCan} brings ${stemRel}, while branch ${decChi} reinforces ${branchRel}—directly activating your ${EL_EN[usefulEl]}/${EL_EN[joyEl]} support. During ${stage.focus}, allies and timing align cleanly for measurable leaps.`
        : tone === "tempering"
        ? `Both ${decCan} (${EL_EN[cEl]}) and ${decChi} (${EL_EN[bEl]}) bring heavy pressure against ${EL_EN[dayEl]} via ${stemRel}. During ${stage.focus}, avoid impulsive debt or overwork; lean on ${EL_EN[usefulEl]} prudence to turn strain into authority.`
        : `Stem ${decCan} activates ${stemRel} alongside branch ${decChi} (${branchRel}), creating a mixed, instructive tide. Focus deliberately on ${stage.focus} with disciplined pacing and reserve capital.`;
    return { tone, ratingLabel, stageTitle, analysis: toneGuidance };
  }

  let verdictVi = "";
  if (tone === "auspicious") {
    verdictVi = `Thiên Can ${decCan} mang khí ${stemRel}, kết hợp Địa Chi ${decChi} vận hành ${branchRel} — chạm đúng mạch Dụng/Hỷ Thần (${usefulEl}, ${joyEl}). Ở giai đoạn ${stage.focus}, bạn dễ gặp quý nhân nâng đỡ, công danh mở lối và tích tụ tài sản bền rõ.`;
  } else if (tone === "tempering") {
    verdictVi = `Cả Can ${decCan} (${cEl}) và Chi ${decChi} (${bEl}) đều dồn áp lực chế khắc/tiết hao lên Nhật Chủ ${dayCan} (${dayEl}) qua thế ${stemRel}. Trong chặng ${stage.focus}, tuyệt đối tránh vay mượn bốc đồng hay ôm việc quá sức; giữ vững kỷ luật ${usefulEl} sẽ biến thử thách thành uy tín lớn.`;
  } else {
    verdictVi = `Can ${decCan} kích hoạt ${stemRel} đi cùng Chi ${decChi} tạo thế ${branchRel}, mang tính chuyển tiếp vừa có cơ hội vừa đòi hỏi chắt lọc. Ở giai đoạn ${stage.focus}, thắng thế nhờ đi chắc từng bước, bồi đắp thêm hành ${usefulEl} và giữ dòng tiền dự phòng an toàn.`;
  }

  return { tone, ratingLabel, stageTitle, analysis: verdictVi };
}

/**
 * Rich, per-pillar, non-repetitive deterministic Lifetime Destiny Reading (also used if Gemini is busy).
 */
export function synthesizeDeterministicLifetimeReading(
  profile: OracleProfile,
  locale: "vi" | "en" = "vi",
  aiSourceOverride?: string
): LifetimeAiReading {
  const bazi = computeBaziContext(
    {
      fullName: profile.fullName,
      yearCanChi: profile.canChiYear,
      monthCanChi: profile.canChiMonth,
      dayCanChi: profile.canChiDay,
      hourCanChi: profile.canChiHour,
      napAm: profile.elementDetail,
      element: profile.element,
      zodiac: profile.zodiacSign,
    },
    "",
    undefined,
    locale
  );

  const dayCan = bazi.dayCan || profile.canChiDay.trim().split(/\s+/)[0] || "Giáp";
  const yCan = profile.canChiYear.trim().split(/\s+/)[0] || "Giáp";
  const dayEl: FiveElement = bazi.dayEl || CAN_ELEMENT[dayCan]?.el || profile.element || "Thổ";
  const usefulEl: FiveElement = bazi.guideEl || (bazi.isWeak ? PARENT_MAP[dayEl] : CONTROLLER_MAP[dayEl]);
  const joyEl: FiveElement = bazi.isWeak ? dayEl : KHAC_MAP[dayEl];
  const avoidEl: FiveElement = bazi.isWeak ? CONTROLLER_MAP[dayEl] : PARENT_MAP[dayEl];
  const dayMasterDesc =
    locale === "en"
      ? `${dayCan} ${bazi.dayElEn} (${bazi.dayYinYangEn})`
      : `${dayCan} ${dayEl} (${bazi.dayYinYang})`;
  const strengthLabel = bazi.isWeak
    ? locale === "en"
      ? "Receptive Flow (gains edge from mentorship & allies)"
      : "Thân Nhược (Ưa Ấn tinh & Tỷ Kiếp trợ lực)"
    : locale === "en"
    ? "High-Drive Flow (channels vitality through focus & structure)"
    : "Thân Vượng (Nguyên khí dồi dào)";
  const usefulStr = locale === "en" ? bazi.dungThanEn : bazi.dungThan;
  const avoidStr = locale === "en" ? bazi.kyThanEn : bazi.kyThan;
  const yearChi = profile.canChiYear.trim().split(/\s+/).pop() || "Tý";
  const animalEn = CHI_ANIMAL_EN[yearChi] || "Rat";
  const archetypeEn = NAP_AM_ARCHETYPE_EN[profile.elementDetail] || `${profile.elementDetail} (${EL_EN[profile.element]})`;
  const zodiacMatch = (profile.zodiacSign || "").match(/\(([^)]+)\)/);
  const zodiacSignEn = zodiacMatch ? zodiacMatch[1].trim() : profile.zodiacSign;
  const zodiacElEnMap: Record<string, string> = { Lửa: "Fire", Đất: "Earth", Khí: "Air", Nước: "Water" };
  const zodiacElementEn = zodiacElEnMap[(profile.zodiacElement || "").trim()] || profile.zodiacElement;

  const isYangYear = CAN_POLARITY[yCan] === "Dương";
  const isMale = profile.gender !== "female";
  const isForward = (isYangYear && isMale) || (!isYangYear && !isMale);
  const monthIdx = resolveValidMonthCycleIdx(profile.canChiYear, profile.canChiMonth, profile.birthDate);
  const birthYearNum = Number((profile.birthDate || "1990").slice(0, 4)) || 1990;
  const birthDayNum = Number((profile.birthDate || "1990-06-15").slice(8, 10)) || 15;
  const startAge = 3 + (birthDayNum % 7);

  const cacChangDaiVan: LifetimeStageReading[] = Array.from({ length: 7 }, (_, i) => {
    const step = i + 1;
    const idx = ((monthIdx + (isForward ? step : -step)) % 60 + 60) % 60;
    const canChi = CYCLE_60[idx];
    const [decCan, decChi] = canChi.split(" ");
    const cEl: FiveElement = CAN_ELEMENT[decCan]?.el || "Thổ";
    const bEl: FiveElement = CHI_ELEMENT[decChi] || "Thổ";
    const ageStart = startAge + i * 10;
    const ageEnd = ageStart + 9;
    const yearStart = birthYearNum + ageStart - 1;
    const yearEnd = birthYearNum + ageEnd - 1;
    const built = buildStageSpecificAnalysis(canChi, dayCan, dayEl, usefulEl, joyEl, avoidEl, ageStart, locale);

    return {
      index: step,
      canChi,
      ageRange: locale === "en" ? `Age ${ageStart}–${ageEnd}` : `${ageStart} – ${ageEnd} tuổi`,
      yearRange: `${yearStart} – ${yearEnd}`,
      element: locale === "en" ? `${EL_EN[cEl]} / ${EL_EN[bEl]}` : `${cEl} / ${bEl}`,
      tone: built.tone,
      ratingLabel: built.ratingLabel,
      stageTitle: built.stageTitle,
      analysis: built.analysis,
    };
  });

  const organsByEl: Record<FiveElement, { vi: string; en: string }> = {
    Kim: { vi: "Phế (phổi), xoang mũi, da và đại tràng", en: "lungs, airways, skin, and respiratory stamina" },
    Mộc: { vi: "Can (gan), mật, hệ gân cơ và vùng cổ vai gáy", en: "liver balance, tendons, eyes, and neck tension" },
    Thủy: { vi: "Thận thủy, bàng quang, giấc ngủ và vùng thắt lưng", en: "kidney reserves, sleep depth, and lower back" },
    Hỏa: { vi: "Tâm (tim mạch), huyết áp, mắt và nhịp cảm xúc", en: "heart circulation, blood pressure, and restful calm" },
    Thổ: { vi: "Tỳ vị (dạ dày, tiêu hóa) và nhịp chuyển hóa", en: "spleen/stomach digestion and metabolic regularity" },
  };

  if (locale === "en") {
    return {
      version: 1,
      locale: "en",
      tongQuanCachCuc: `${profile.fullName} pairs Sun Sign ${zodiacSignEn} and Year of the ${animalEn} with the "${archetypeEn}" Eastern archetype (${dayMasterDesc} · ${strengthLabel}). Your strongest lifelong multiplier comes from ${usefulStr}, helping you turn external demands into quiet strategic authority.`,
      congDanhSuNghiep: `Thrives in roles blending strategy, analytical clarity, advisory trust, or structured systems backed by ${usefulStr}. Career ceilings rise sharpest alongside reliable operational partners rather than fighting chaotic short-term battles solo.`,
      taiLocGiuCua: `Wealth builds most reliably through long-term assets, specialized mastery, and documented agreements. Avoid rushed emotional bets or informal lending during heavy ${avoidStr} periods.`,
      tinhDuyenGiaDao: `Deeply devoted and protective yet prone to carrying worries privately. Expressing honest feelings early—rather than expecting loved ones to decode silence—keeps home life warm across busy decades.`,
      sucKhoeDuongSinh: `Primary lifelong wellness anchor centers on ${organsByEl[dayEl].en}. Guard consistent sleep prior to 23:00, pace stress with ${EL_EN[usefulEl]}-balancing habits, and keep rhythmic movement weekly.`,
      vanHanCanLuuY: `Peak pressure windows occur when ${avoidStr} spikes against your ${dayMasterDesc} core—watch for chronic fatigue, candid comments causing friction, and rushed paperwork. Pause for overnight clarity and schedule preventive health checkups each decade pivot.`,
      loiKhuyenTuThan: `Lead with calm steadiness while letting trusted allies see your full value; patient preparation outperforms frantic speed in every chapter.`,
      cacChangDaiVan,
      aiSource: aiSourceOverride || "Eastern Five-Element Codex (Lifetime Archive)",
      generatedAt: new Date().toISOString(),
    };
  }

  return {
    version: 1,
    locale: "vi",
    tongQuanCachCuc: `${profile.fullName} mang nạp âm ${profile.elementDetail} (${profile.element}), Nhật Chủ ${dayMasterDesc} — thế cục ${strengthLabel}, giao thoa cùng cung ${profile.zodiacSign}. Cốt cách bên ngoài điềm đạm hoặc tự tin tỏa sáng đúng lúc, nhưng giá trị thật nằm ở chiều sâu suy xét và bản lĩnh bền bỉ qua năm tháng. Dụng/Hỷ Thần cốt lõi suốt đời là ${usefulStr}.`,
    congDanhSuNghiep: `Sự nghiệp hợp nhất với các lĩnh vực đòi hỏi trí tuệ hệ thống, chiến lược, cố vấn, kỹ thuật/tài chính chuẩn xác hoặc quản trị bền vững. Khi đứng cạnh cộng sự giỏi thực thi hoặc môi trường trọng chữ tín (kích hoạt hành ${usefulEl}), đường công danh bật rất vững, càng có tuổi càng đắt giá.`,
    taiLocGiuCua: `Tiền tài của lá số này thiên về tích lũy chắc, gia tăng theo uy tín và tài sản dài hạn hơn là đánh nhanh thắng nhanh nhất thời. Cần dứt khoát tránh góp vốn cảm tính, cho vay miệng thiếu giấy tờ hoặc đuổi theo phong trào vào các năm hành ${avoidStr} vượng.`,
    tinhDuyenGiaDao: `Trong tình cảm là người trọng nghĩa, sâu nặng và lo lắng chu toàn cho gia đình, nhưng đôi khi quen tự gánh áp lực hoặc giấu tâm sự vào trong. Chỉ cần học cách chia sẻ suy nghĩ nhẹ nhàng sớm hơn với bạn đời, gia đạo sẽ là hậu phương vững vàng nhất cả đời.`,
    sucKhoeDuongSinh: `Trọng điểm tạng phủ cần dưỡng suốt đời theo Nhật Chủ ${dayMasterDesc}: chú ý ${organsByEl[dayEl].vi}. Duy trì nếp ngủ trước 23h, uống đủ nước ấm, tập vận động nhịp đều sáng sớm và dưỡng khí hành ${usefulEl} sẽ giúp nguyên khí giữ ổn định tới hậu vận.`,
    vanHanCanLuuY: `Các điểm vận hạn cần đề phòng trong đời tập trung vào những năm hành ${avoidStr} dồn mạnh gây áp lực hoặc tiết khí quá mức: dễ gặp sức ép trách nhiệm, thị phi do hiểu lầm lời nói thẳng hoặc kiệt sức vì ôm đồm. Hóa giải bằng cách đọc kỹ giấy tờ, giữ quĩ dự phòng riêng và chủ động khám sức khỏe định kỳ trước mỗi bước ngoặt 10 năm.`,
    loiKhuyenTuThan: `Lấy sự điềm tĩnh làm gốc, lấy chữ tín và Dụng Thần ${usefulEl} làm la bàn: đừng nóng vội ở vận rèn luyện, và biết chia sẻ thành quả ở vận phát để phúc lộc bền tới tuổi già.`,
    cacChangDaiVan,
    aiSource: aiSourceOverride || "Bát Tự Expert Codex (Lifetime Fallback)",
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Calls Gemini 3.x once to produce an in-depth structured JSON lifetime reading for persistence in DB.
 * Falls back smoothly to `synthesizeDeterministicLifetimeReading` if Gemini quota/network fails.
 */
export async function generateLifetimeReadingForDb(
  profile: OracleProfile,
  locale: "vi" | "en" = "vi"
): Promise<LifetimeAiReading> {
  const baseline = synthesizeDeterministicLifetimeReading(profile, locale);
  const geminiKey = process.env.GEMINI_API_KEY || "";
  if (!geminiKey) {
    return baseline;
  }

  const bazi = computeBaziContext(
    {
      fullName: profile.fullName,
      yearCanChi: profile.canChiYear,
      monthCanChi: profile.canChiMonth,
      dayCanChi: profile.canChiDay,
      hourCanChi: profile.canChiHour,
      napAm: profile.elementDetail,
      element: profile.element,
      zodiac: profile.zodiacSign,
    },
    "",
    undefined,
    locale
  );
  const dayMasterDesc =
    locale === "en"
      ? `${bazi.dayCan} ${bazi.dayElEn} (${bazi.dayYinYangEn})`
      : `${bazi.dayCan} ${bazi.dayEl} (${bazi.dayYinYang})`;
  const strengthLabel = bazi.isWeak
    ? locale === "en" ? "Weak (Needs Resource & Companion)" : "Thân Nhược (Ưa Ấn & Tỷ Kiếp)"
    : locale === "en" ? "Strong (Needs Output, Wealth or Control)" : "Thân Vượng";
  const usefulStr = locale === "en" ? bazi.dungThanEn : bazi.dungThan;
  const avoidStr = locale === "en" ? bazi.kyThanEn : bazi.kyThan;

  const stageSeeds = baseline.cacChangDaiVan
    .map((s) => `${s.index}. ${s.canChi} (${s.element}, ${s.ageRange}, ${s.yearRange}, hiện đang phân loại: ${s.ratingLabel})`)
    .join("\n");

  const systemInstruction =
    locale === "en"
      ? `You are an insightful Eastern Five-Element Life & Wellness Strategist writing for an international audience.
Create a permanent, deeply personalized FULL LIFETIME Personality & 10-Year Chapters Codex to be archived in the user's database.
Write in vivid, empowering modern English (combining Sun Sign + Chinese Zodiac Animal + Five Elements). NEVER expose jarring untranslated terms or ominous literal calques like "7 Killings", "Hurting Officer", "Rob Wealth", or "Weak Body". Keep classical terms subtle and explained clearly. Output STRICT valid JSON with NO markdown wrapper, and ensure every one of the 7 chapters has completely distinct, concrete analysis.`
      : `Bạn là Bạch Hạc Tiên Sinh — bậc thầy Mệnh Lý Bát Tự, Nạp Âm 60 Hoa Giáp và Giao thoa Cung Hoàng Đạo.
Hãy luận giải CHUYÊN SÂU TRỌN ĐỜI 1 LẦN DUY NHẤT cho lữ khách để lưu cố định vào Database hồ sơ.
BẮT BUỘC trả về JSON hợp lệ thuần (không markdown), văn phong sâu sắc, thực tế, thuyết phục. Mỗi chặng Đại Vận 10 năm PHẢI có tiêu đề & luận giải RIÊNG BIỆT sát với Can-Chi của đúng vận đó và lứa tuổi đó — TUYỆT ĐỐI KHÔNG lặp lại câu mẫu giống nhau giữa các vận.`;

  const archetypeEnPrompt = NAP_AM_ARCHETYPE_EN[profile.elementDetail] || profile.elementDetail;
  const animalEnPrompt = CHI_ANIMAL_EN[profile.canChiYear.trim().split(/\s+/).pop() || "Tý"] || "Rat";
  const zodiacMatchP = (profile.zodiacSign || "").match(/\(([^)]+)\)/);
  const zodiacSignEnPrompt = zodiacMatchP ? zodiacMatchP[1].trim() : profile.zodiacSign;
  const zodiacElEnPromptMap: Record<string, string> = { Lửa: "Fire", Đất: "Earth", Khí: "Air", Nước: "Water" };
  const zodiacElEnPrompt = zodiacElEnPromptMap[(profile.zodiacElement || "").trim()] || profile.zodiacElement;

  const userPrompt =
    locale === "en"
      ? `Profile: Name=${profile.fullName}, Birth=${profile.birthDate} ${profile.birthTime || ""}, Gender=${profile.gender}
Bridge Identity: Western Sun Sign ${zodiacSignEnPrompt} (${zodiacElEnPrompt}) · Chinese Zodiac Year of the ${animalEnPrompt} (${profile.canChiYear}) · Archetype "${archetypeEnPrompt}"
Core Element: ${dayMasterDesc} (${strengthLabel}) | Balancing Elements: ${usefulStr} | Caution Elements: ${avoidStr}

7 Ten-Year Life Chapters (keep index, canChi, ageRange, yearRange, element exact):
${stageSeeds}

Return EXACT JSON:
{
  "tongQuanCachCuc": "3-4 vivid sentences blending Sun Sign, Year Animal, Five-Element Archetype & life theme",
  "congDanhSuNghiep": "3-4 sentences on lifelong career strengths, best work environments & growth catalysts",
  "taiLocGiuCua": "3 sentences on wealth habits, compounding style & financial blind spots to avoid",
  "tinhDuyenGiaDao": "3 sentences on relationship style, communication needs & long-term harmony",
  "sucKhoeDuongSinh": "3 sentences on practical health reserves, burnout warning signs & everyday habits (plain modern wellness language)",
  "vanHanCanLuuY": "3-4 sentences on recurring life warning patterns, tense periods & actionable safeguards",
  "loiKhuyenTuThan": "1-2 memorable closing sentences of practical wisdom",
  "cacChangDaiVan": [
    { "index": 1, "stageTitle": "Distinct empowering chapter title (e.g. 'Chapter 1 · Mentorship & Rising Spark')", "analysis": "2-3 specific sentences tailored to this chapter's element shift and age stage" }
  ]
}`
      : `Hồ sơ: Họ tên=${profile.fullName}, Ngày sinh=${profile.birthDate} ${profile.birthTime || ""}, Giới tính=${profile.gender === "female" ? "Nữ" : "Nam"}
Tứ Trụ: Năm ${profile.canChiYear} | Tháng ${profile.canChiMonth} | Ngày ${profile.canChiDay} (Nhật Chủ ${dayMasterDesc}, ${strengthLabel}) | Giờ ${profile.canChiHour || "chưa rõ"}
Nạp Âm: ${profile.elementDetail} (${profile.element}) | Cung Hoàng Đạo: ${profile.zodiacSign} (${profile.zodiacElement})
Dụng/Hỷ Thần: ${usefulStr} | Kỵ Thần: ${avoidStr}

7 chặng Đại Vận 10 năm cần luận giải RIÊNG TỪNG CHẶNG:
${stageSeeds}

Trả về ĐÚNG cấu trúc JSON sau:
{
  "tongQuanCachCuc": "3-4 câu luận chuyên sâu toàn cục bản mệnh, Nhật Chủ vượng/nhược, Nạp Âm và giao thoa Cung Hoàng Đạo",
  "congDanhSuNghiep": "3-4 câu về đường công danh sự nghiệp trọn đời, ngành nghề/vai trò tỏa sáng nhất và cách phối hợp quý nhân",
  "taiLocGiuCua": "3 câu về kiểu kiếm tiền, cách tích lũy giữ của và bẫy hao tài cần tránh",
  "tinhDuyenGiaDao": "3 câu về tình duyên, hôn nhân, cách hóa giải bất đồng và giữ ấm gia đạo",
  "sucKhoeDuongSinh": "3 câu về tạng phủ yếu điểm trọn đời cần dưỡng, dấu hiệu cảnh báo và nếp sinh hoạt hộ mệnh",
  "vanHanCanLuuY": "3-4 câu về các vận hạn lớn, năm/hành xung khắc cần đề phòng trong đời và cách hóa giải cụ thể",
  "loiKhuyenTuThan": "1-2 câu dặn dò đắt giá nhất cho cả cuộc đời",
  "cacChangDaiVan": [
    { "index": 1, "stageTitle": "Chủ đề ngắn riêng cho vận này", "analysis": "2-3 câu luận giải RIÊNG cho Can-Chi và đúng độ tuổi của vận này (không lặp chữ của vận khác)" }
  ]
}`;

  const models = ["gemini-3.1-flash-lite-preview", "gemini-3-flash-preview", "gemini-flash-latest"];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ parts: [{ text: userPrompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.55,
              maxOutputTokens: 2800,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          signal: AbortSignal.timeout(6500),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const parsed = JSON.parse(cleaned) as Partial<LifetimeAiReading>;

      if (
        !parsed.tongQuanCachCuc ||
        !parsed.congDanhSuNghiep ||
        !parsed.vanHanCanLuuY ||
        !Array.isArray(parsed.cacChangDaiVan) ||
        parsed.cacChangDaiVan.length < 5
      ) {
        continue;
      }

      const aiStageMap = new Map<number, { stageTitle?: string; analysis?: string }>();
      for (const item of parsed.cacChangDaiVan) {
        if (typeof item?.index === "number") {
          aiStageMap.set(item.index, item);
        }
      }

      const mergedStages: LifetimeStageReading[] = baseline.cacChangDaiVan.map((baseStage) => {
        const aiItem = aiStageMap.get(baseStage.index);
        return {
          ...baseStage,
          stageTitle:
            typeof aiItem?.stageTitle === "string" && aiItem.stageTitle.trim()
              ? aiItem.stageTitle.trim()
              : baseStage.stageTitle,
          analysis:
            typeof aiItem?.analysis === "string" && aiItem.analysis.trim().length >= 25
              ? aiItem.analysis.trim()
              : baseStage.analysis,
        };
      });

      return {
        version: 1,
        locale,
        tongQuanCachCuc: String(parsed.tongQuanCachCuc).trim(),
        congDanhSuNghiep: String(parsed.congDanhSuNghiep).trim(),
        taiLocGiuCua: String(parsed.taiLocGiuCua || baseline.taiLocGiuCua).trim(),
        tinhDuyenGiaDao: String(parsed.tinhDuyenGiaDao || baseline.tinhDuyenGiaDao).trim(),
        sucKhoeDuongSinh: String(parsed.sucKhoeDuongSinh || baseline.sucKhoeDuongSinh).trim(),
        vanHanCanLuuY: String(parsed.vanHanCanLuuY).trim(),
        loiKhuyenTuThan: String(parsed.loiKhuyenTuThan || baseline.loiKhuyenTuThan).trim(),
        cacChangDaiVan: mergedStages,
        aiSource: `Google Gemini Live AI (${model})`,
        generatedAt: new Date().toISOString(),
      };
    } catch {
      // Try next fallback model smoothly
    }
  }

  return baseline;
}
