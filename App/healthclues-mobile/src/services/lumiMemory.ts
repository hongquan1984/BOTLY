import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "./api";
import type { Locale } from "@/localization";
import type { MobileWellnessGoal } from "@/hooks/useWorld";

export const LUMI_MEMORY_STORAGE_KEY = "@healthclues_lumi_memory_v1";
export const LUMI_MEMORY_UPDATED_EVENT = "healthclues-lumi-memory-updated";

export type LumiCadenceSlot = "morning" | "evening";
export type LumiReplyCadenceSlot = LumiCadenceSlot | "snooze";
export type LumiReplySource = "chip" | "free_text" | "hybrid" | "snooze";
export type LumiSafetyFlag = "none" | "allergy_filtered" | "urgent_red_flag";

export interface LumiQuickChip {
  id: string;
  label: string;
}

export interface LumiDailyPromptResponse {
  shouldPrompt: boolean;
  reason?: "daily_limit_reached" | "min_interval_4h" | "snoozed_2h" | "outside_window";
  needsNickname: boolean;
  displayName: string | null;
  cadenceSlot?: LumiCadenceSlot;
  locale: Locale;
  promptText?: string;
  quickChips?: LumiQuickChip[];
}

export interface LumiReplyRequest {
  requestId?: string;
  cadenceSlot: LumiReplyCadenceSlot;
  localDate?: string;
  locale: Locale;
  replySource: LumiReplySource;
  chipId?: string;
  text?: string;
}

export interface LumiReplyResponse {
  requestId: string;
  recorded: boolean;
  safetyFlag: LumiSafetyFlag;
  lumiMessage: string;
  extractedCount: number;
  suggestedGoal: MobileWellnessGoal | null;
}

export interface LumiNicknameResponse {
  saved: boolean;
  displayName: string;
}

export interface LumiResetMemoryResponse {
  reset: boolean;
  deletedKnowledgeCount: number;
  deletedChatCount: number;
}

interface LocalLumiState {
  nickname: string | null;
  chats: Array<{
    requestId: string;
    localDate: string;
    cadenceSlot: LumiReplyCadenceSlot;
    createdAt: number;
    response?: LumiReplyResponse;
  }>;
  knowledge: Record<
    string,
    {
      category: "baseline_safety" | "active_conditions" | "lifestyle_patterns" | "recent_signals";
      summaryVi: string;
      summaryEn: string;
      expiresAt: number | null;
      updatedAt: number;
    }
  >;
}

const DEFAULT_LOCAL_STATE: LocalLumiState = {
  nickname: null,
  chats: [],
  knowledge: {},
};

export function getLocalDateString(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function generateLumiRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function sanitizeNickname(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 30);
}

async function readLocalState(): Promise<LocalLumiState> {
  try {
    const raw = await AsyncStorage.getItem(LUMI_MEMORY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LOCAL_STATE, chats: [], knowledge: {} };
    const parsed = JSON.parse(raw) as Partial<LocalLumiState>;
    return {
      nickname: typeof parsed.nickname === "string" && parsed.nickname.trim() ? parsed.nickname.trim() : null,
      chats: Array.isArray(parsed.chats) ? parsed.chats : [],
      knowledge: parsed.knowledge && typeof parsed.knowledge === "object" ? parsed.knowledge : {},
    };
  } catch {
    return { ...DEFAULT_LOCAL_STATE, chats: [], knowledge: {} };
  }
}

async function writeLocalState(state: LocalLumiState): Promise<void> {
  try {
    await AsyncStorage.setItem(LUMI_MEMORY_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function resolveCadenceSlot(now = new Date()): LumiCadenceSlot {
  return now.getHours() < 15 ? "morning" : "evening";
}

function buildStoryPrompt(
  locale: Locale,
  slot: LumiCadenceSlot,
  displayName: string | null,
  state: LocalLumiState
): { promptText: string; quickChips: LumiQuickChip[] } {
  const name = displayName || (locale === "en" ? "Traveler" : "Lãng Khách");
  const hasGout = Boolean(state.knowledge["gout_flare"] || state.knowledge["gout"]);

  if (slot === "morning") {
    const promptText =
      locale === "en"
        ? hasGout
          ? `Good morning ${name}! Sunlight just touched Cloud Village—how did your sleep and joints feel last night?`
          : `Good morning ${name}! Welcome back to Cloud Village. How did you sleep last night?`
        : hasGout
          ? `Chào buổi sáng ${name}! Nắng sớm đã chiếu xuống Làng Mây rồi—đêm qua bạn ngủ và các khớp chân thấy thế nào?`
          : `Chào buổi sáng ${name}! Làng Mây vừa đón bình minh—đêm qua bạn ngủ có ngon giấc không?`;

    const quickChips: LumiQuickChip[] =
      locale === "en"
        ? [
            { id: "sleep_good", label: "Slept great 😴" },
            { id: "sleep_light", label: "Light / restless 🥱" },
            { id: "stress_tired", label: "Stress / fatigue 🌿" },
            { id: "woke_up", label: "Woke up at night 🌙" },
          ]
        : [
            { id: "sleep_good", label: "Ngủ rất ngon 😴" },
            { id: "sleep_light", label: "Hơi chập chờn 🥱" },
            { id: "stress_tired", label: "Căng thẳng / mệt mỏi 🌿" },
            { id: "woke_up", label: "Thức giấc nửa đêm 🌙" },
          ];
    return { promptText, quickChips };
  }

  const promptText =
    locale === "en"
      ? `Good evening ${name}! As lanterns light up Cloud Village, how is your body feeling after today?`
      : `Chào buổi tối ${name}! Đèn lồng Làng Mây đã lên sáng rồi—hôm nay cơ thể bạn cảm thấy thế nào?`;

  const quickChips: LumiQuickChip[] =
    locale === "en"
      ? [
          { id: "feeling_good", label: "Feeling energized ✨" },
          { id: "tired_stress", label: "Tired / stressed 😮‍💨" },
          { id: "toe_pain", label: "Joint ache / gout ⚡" },
          { id: "late_meal", label: "Heavy meal / drinks 🍻" },
        ]
      : [
          { id: "feeling_good", label: "Khỏe khoắn ✨" },
          { id: "tired_stress", label: "Hơi mệt / căng thẳng 😮‍💨" },
          { id: "toe_pain", label: "Đau khớp / ngón chân ⚡" },
          { id: "late_meal", label: "Ăn uống nhiều / bia 🍻" },
        ];
  return { promptText, quickChips };
}

function buildLocalDailyPrompt(
  locale: Locale,
  localDate: string,
  state: LocalLumiState
): LumiDailyPromptResponse {
  const now = Date.now();
  const completedToday = state.chats.filter(
    (c) => c.localDate === localDate && (c.cadenceSlot === "morning" || c.cadenceSlot === "evening")
  );
  const lastCompleted = [...state.chats]
    .filter((c) => c.cadenceSlot === "morning" || c.cadenceSlot === "evening")
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  const lastSnooze = [...state.chats]
    .filter((c) => c.cadenceSlot === "snooze")
    .sort((a, b) => b.createdAt - a.createdAt)[0];

  const slot = resolveCadenceSlot();
  const { promptText, quickChips } = buildStoryPrompt(locale, slot, state.nickname, state);

  let shouldPrompt = true;
  let reason: LumiDailyPromptResponse["reason"];

  if (completedToday.length >= 2) {
    shouldPrompt = false;
    reason = "daily_limit_reached";
  } else if (lastCompleted && now - lastCompleted.createdAt < 4 * 60 * 60 * 1000) {
    shouldPrompt = false;
    reason = "min_interval_4h";
  } else if (lastSnooze && now - lastSnooze.createdAt < 2 * 60 * 60 * 1000) {
    shouldPrompt = false;
    reason = "snoozed_2h";
  }

  return {
    shouldPrompt,
    reason,
    needsNickname: !state.nickname,
    displayName: state.nickname,
    cadenceSlot: slot,
    locale,
    promptText,
    quickChips,
  };
}

const URGENT_KEYWORDS = [
  "đau thắt ngực",
  "đau ngực dữ dội",
  "khó thở dữ dội",
  "khó thở dồn dập",
  "ngất xỉu",
  "nôn ra máu",
  "liệt nửa người",
  "co giật",
  "chest pain",
  "severe chest",
  "can't breathe",
  "cannot breathe",
  "difficulty breathing",
  "fainting",
  "vomiting blood",
  "seizure",
];

function evaluateLocalReply(
  req: LumiReplyRequest,
  requestId: string,
  state: LocalLumiState
): LumiReplyResponse {
  const { locale, chipId, text } = req;
  const name = state.nickname || (locale === "en" ? "Traveler" : "Lãng Khách");
  const normalized = `${chipId || ""} ${text || ""}`.toLowerCase();

  // 1. Urgent Red-Flag Hard Guard
  if (URGENT_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return {
      requestId,
      recorded: true,
      safetyFlag: "urgent_red_flag",
      lumiMessage:
        locale === "en"
          ? `⚠️ ${name}, these symptoms need urgent medical care! Please contact a doctor, emergency services, or someone nearby right away.`
          : `⚠️ ${name} ơi, đây là dấu hiệu cần được chăm sóc y tế khẩn cấp! Bạn hãy liên hệ ngay cơ sở y tế hoặc người thân gần nhất để được hỗ trợ kịp thời.`,
      extractedCount: 0,
      suggestedGoal: null,
    };
  }

  const now = Date.now();
  const ttl72h = now + 72 * 60 * 60 * 1000;
  let extractedCount = 0;

  // 2. Gout / Uric Acid / Joint Pain
  if (
    chipId === "toe_pain" ||
    chipId === "late_meal" ||
    /(gout|gút|acid uric|uric|ngón chân|sưng khớp|đau khớp|bia|nhậu|rượu|joint|toe)/i.test(normalized)
  ) {
    state.knowledge["gout_flare"] = {
      category: "active_conditions",
      summaryVi: "Theo dõi khớp & acid uric / Gout",
      summaryEn: "Joint & uric acid / Gout care",
      expiresAt: null,
      updatedAt: now,
    };
    state.knowledge["recent_joint_signal"] = {
      category: "recent_signals",
      summaryVi: "Khớp nhạy cảm / cần bù nước ấm",
      summaryEn: "Sensitive joint / needs warm hydration",
      expiresAt: ttl72h,
      updatedAt: now,
    };
    extractedCount = 2;

    return {
      requestId,
      recorded: true,
      safetyFlag: "none",
      lumiMessage:
        locale === "en"
          ? `Lumi hears you, ${name}! At Cloud Village's Herbal Sanctuary, the Oracle always reminds us: warm water helps your kidneys gently flush out excess uric acid.`
          : `Lumi thương ${name} lắm! Ở Làng Mây, Nhà Tiên Tri luôn dặn: uống đủ nước ấm sẽ giúp thận hòa tan và đào thải bớt acid uric nhẹ nhàng hơn đấy.`,
      extractedCount,
      suggestedGoal: {
        id: "lumi-gout-hydration",
        title: "Uống 2.5L nước ấm chia đều trong ngày",
        titleEn: "Drink 2.5L warm water evenly throughout the day",
        category: "Dinh Dưỡng",
        categoryEn: "Nutrition",
        status: "active",
        target: "2.5",
        targetEn: "2.5",
        unit: "lít/ngày",
        unitEn: "L/day",
        daysPerWeek: 7,
        expValue: 15,
        description: "Giúp hòa tan và hỗ trợ thận đào thải acid uric tự nhiên, giảm áp lực lên khớp.",
        descriptionEn: "Helps dissolve and naturally flush uric acid via kidneys, easing joint stress.",
        evidence: "ACR Gout Guideline · Lumi Companion",
        evidenceEn: "ACR Gout Guideline · Lumi Companion",
      },
    };
  }

  // 3. Sleep / Insomnia
  if (
    chipId === "sleep_light" ||
    chipId === "woke_up" ||
    /(mất ngủ|khó ngủ|chập chờn|thức giấc|insomnia|sleep|restless|woke)/i.test(normalized)
  ) {
    state.knowledge["recent_sleep_signal"] = {
      category: "recent_signals",
      summaryVi: "Giấc ngủ chưa sâu gần đây",
      summaryEn: "Recent light or interrupted sleep",
      expiresAt: ttl72h,
      updatedAt: now,
    };
    extractedCount = 1;

    return {
      requestId,
      recorded: true,
      safetyFlag: "none",
      lumiMessage:
        locale === "en"
          ? `Thank you for sharing, ${name}. Tonight let's quiet the mind above the clouds—a gentle 4-7-8 breath before bed helps your nervous system drift into deep rest.`
          : `Cảm ơn ${name} đã tâm sự với mình! Tối nay trên Làng Mây, hãy thử hít thở 4-7-8 thật êm trước giờ ngủ để hệ thần kinh dịu lại nhé.`,
      extractedCount,
      suggestedGoal: {
        id: "lumi-zen-sleep-breath",
        title: "Thở sâu 4-7-8 trong 5 phút trước khi ngủ",
        titleEn: "Practice 4-7-8 breathing for 5 mins before bed",
        category: "Giấc Ngủ",
        categoryEn: "Sleep",
        status: "active",
        target: "5",
        targetEn: "5",
        unit: "phút",
        unitEn: "mins",
        daysPerWeek: 7,
        expValue: 15,
        description: "Kích hoạt hệ phó giao cảm, hạ nhịp tim và hỗ trợ vào giấc ngủ sâu hơn.",
        descriptionEn: "Activates parasympathetic tone, lowers heart rate, and supports deeper sleep.",
        evidence: "Sleep Med Rev · Lumi Companion",
        evidenceEn: "Sleep Med Rev · Lumi Companion",
      },
    };
  }

  // 4. Stress / Fatigue
  if (
    chipId === "tired_stress" ||
    /(mệt|căng thẳng|stress|áp lực|lo âu|tired|fatigue|anxious)/i.test(normalized)
  ) {
    state.knowledge["recent_stress_signal"] = {
      category: "recent_signals",
      summaryVi: "Căng thẳng / cần nghỉ ngơi nhẹ",
      summaryEn: "Stress / needs gentle recovery",
      expiresAt: ttl72h,
      updatedAt: now,
    };
    extractedCount = 1;

    return {
      requestId,
      recorded: true,
      safetyFlag: "none",
      lumiMessage:
        locale === "en"
          ? `Take a slow breath, ${name}—even Cloud Village guardians rest by the stream! A short 15-minute walk without screens can reset your energy.`
          : `Thả lỏng đôi vai nào ${name} ơi! Ngay cả các vệ binh Làng Mây cũng cần nghỉ bên suối—đi bộ nhẹ 15 phút rời xa màn hình sẽ giúp bạn hồi sức rất nhanh.`,
      extractedCount,
      suggestedGoal: {
        id: "lumi-stress-walk",
        title: "Đi bộ thư giãn 15 phút không màn hình",
        titleEn: "Take a 15-minute screen-free relaxing walk",
        category: "Lối Sống",
        categoryEn: "Lifestyle",
        status: "active",
        target: "15",
        targetEn: "15",
        unit: "phút",
        unitEn: "mins",
        daysPerWeek: 7,
        expValue: 15,
        description: "Giảm cortisol và giải tỏa căng thẳng tích tụ trong ngày.",
        descriptionEn: "Lowers cortisol and releases daily mental tension.",
        evidence: "BMJ Wellness · Lumi Companion",
        evidenceEn: "BMJ Wellness · Lumi Companion",
      },
    };
  }

  // 5. Positive / General Wellness
  return {
    requestId,
    recorded: true,
    safetyFlag: "none",
    lumiMessage:
      locale === "en"
        ? `So glad to hear that, ${name}! Keep that steady Cloud Village rhythm going—a glass of warm water keeps your vitality glowing.`
        : `Nghe thật tuyệt luôn ${name} ơi! Hãy giữ vững nhịp sống khỏe của Làng Mây nhé—một cốc nước ấm sẽ giúp năng lượng hôm nay thêm rạng rỡ.`,
    extractedCount: 0,
    suggestedGoal: {
      id: "habit-water-hydration",
      title: "Uống một cốc nước ấm đều đặn mỗi ngày",
      titleEn: "Drink a glass of warm water steadily each day",
      category: "Dinh Dưỡng",
      categoryEn: "Nutrition",
      status: "active",
      target: "1",
      targetEn: "1",
      unit: "cốc ấm",
      unitEn: "warm cup",
      daysPerWeek: 7,
      expValue: 10,
      description: "Duy trì thói quen bù nước nhẹ nhàng giúp cơ thể chuyển hóa trơn tru.",
      descriptionEn: "Maintains gentle hydration to keep daily metabolism smooth.",
      evidence: "HealthClues Wellness · Lumi Companion",
      evidenceEn: "HealthClues Wellness · Lumi Companion",
    },
  };
}

export async function getLumiDisplayName(): Promise<string | null> {
  const local = await readLocalState();
  return local.nickname;
}

export async function fetchLumiDailyPrompt(
  locale: Locale,
  localDate = getLocalDateString()
): Promise<LumiDailyPromptResponse> {
  const local = await readLocalState();
  try {
    const query = `locale=${encodeURIComponent(locale)}&localDate=${encodeURIComponent(localDate)}`;
    const remote = await apiFetch<LumiDailyPromptResponse>(`/api/healthclues/lumi/daily-prompt?${query}`, {
      timeoutMs: 6000,
    });
    if (remote.displayName && remote.displayName !== local.nickname) {
      local.nickname = remote.displayName;
      await writeLocalState(local);
    }
    return remote;
  } catch {
    return buildLocalDailyPrompt(locale, localDate, local);
  }
}

export async function updateLumiNickname(rawNickname: string): Promise<LumiNicknameResponse> {
  const nickname = sanitizeNickname(rawNickname);
  if (!nickname) {
    throw new Error("Nickname is required");
  }

  const local = await readLocalState();
  local.nickname = nickname;
  await writeLocalState(local);
  DeviceEventEmitter.emit(LUMI_MEMORY_UPDATED_EVENT, { nickname });

  try {
    const remote = await apiFetch<LumiNicknameResponse>("/api/healthclues/lumi/nickname", {
      method: "PATCH",
      body: JSON.stringify({ nickname }),
      timeoutMs: 6000,
    });
    if (remote.displayName) {
      local.nickname = remote.displayName;
      await writeLocalState(local);
    }
    return remote;
  } catch {
    return { saved: true, displayName: nickname };
  }
}

export async function submitLumiReply(req: LumiReplyRequest): Promise<LumiReplyResponse> {
  const requestId = req.requestId || generateLumiRequestId();
  const localDate = req.localDate || getLocalDateString();
  const local = await readLocalState();

  const existingLocal = local.chats.find((c) => c.requestId === requestId);
  if (existingLocal?.response) {
    return existingLocal.response;
  }

  const trimmedText = req.text ? req.text.trim().slice(0, 140) : undefined;

  try {
    const remote = await apiFetch<LumiReplyResponse>("/api/healthclues/lumi/reply", {
      method: "POST",
      body: JSON.stringify({
        requestId,
        cadenceSlot: req.cadenceSlot,
        localDate,
        locale: req.locale,
        replySource: req.replySource,
        ...(req.chipId ? { chipId: req.chipId } : {}),
        ...(trimmedText ? { text: trimmedText } : {}),
      }),
      timeoutMs: 8000,
    });

    local.chats.push({
      requestId,
      localDate,
      cadenceSlot: req.cadenceSlot,
      createdAt: Date.now(),
      response: remote,
    });
    await writeLocalState(local);
    DeviceEventEmitter.emit(LUMI_MEMORY_UPDATED_EVENT, { reply: remote });
    return remote;
  } catch {
    if (req.cadenceSlot === "snooze") {
      const snoozeRes: LumiReplyResponse = {
        requestId,
        recorded: true,
        safetyFlag: "none",
        lumiMessage:
          req.locale === "en"
            ? "Okay, I'll check back in a little while!"
            : "Được rồi, Lumi sẽ quay lại hỏi thăm sau nhé!",
        extractedCount: 0,
        suggestedGoal: null,
      };
      local.chats.push({
        requestId,
        localDate,
        cadenceSlot: "snooze",
        createdAt: Date.now(),
        response: snoozeRes,
      });
      await writeLocalState(local);
      return snoozeRes;
    }

    const fallbackRes = evaluateLocalReply(
      { ...req, text: trimmedText },
      requestId,
      local
    );
    local.chats.push({
      requestId,
      localDate,
      cadenceSlot: req.cadenceSlot,
      createdAt: Date.now(),
      response: fallbackRes,
    });
    await writeLocalState(local);
    DeviceEventEmitter.emit(LUMI_MEMORY_UPDATED_EVENT, { reply: fallbackRes });
    return fallbackRes;
  }
}

export async function resetLumiMemory(): Promise<LumiResetMemoryResponse> {
  const local = await readLocalState();
  const deletedKnowledgeCount = Object.keys(local.knowledge).length;
  const deletedChatCount = local.chats.length;

  local.chats = [];
  local.knowledge = {};
  await writeLocalState(local);
  DeviceEventEmitter.emit(LUMI_MEMORY_UPDATED_EVENT, { reset: true });

  try {
    return await apiFetch<LumiResetMemoryResponse>("/api/healthclues/lumi/reset-memory", {
      method: "POST",
      body: JSON.stringify({
        requestId: generateLumiRequestId(),
        confirm: true,
      }),
      timeoutMs: 6000,
    });
  } catch {
    return {
      reset: true,
      deletedKnowledgeCount,
      deletedChatCount,
    };
  }
}
