import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch, getStoredSession } from "@/services/api";
import {
  ECONOMY_CHANGED_EVENT,
  calculateLevelFromExp,
  getStoredExp,
} from "@/modules/economy/economyStorage";
import type { Locale } from "@/localization";
import type { DailyFortune, OracleProfile } from "./baziMobileEngine";

export const ORACLE_STATE_EVENT = "healthclues-oracle-state-updated";
const ORACLE_REMINDER_STORAGE_PREFIX = "@healthclues_oracle_reminder_v1";

export interface OracleConsultationItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
  ai_source: string;
  created_at: string;
}

export interface OracleEditPolicy {
  editCount: number;
  freeEditLimit: number;
  freeEditsRemaining: number;
  editFee: number;
}

export interface OracleStatusResponse {
  ok: boolean;
  hasProfile: boolean;
  profile: OracleProfile | null;
  fortune: DailyFortune | null;
  dailyRewardClaimed: boolean;
  coins: number;
  editPolicy?: OracleEditPolicy;
  recentConsultations?: OracleConsultationItem[];
}

export interface OracleUnlockResponse {
  ok: boolean;
  profile: OracleProfile;
  fortune: DailyFortune;
  dailyRewardClaimed: boolean;
  coins: number;
  editCoinsSpent?: number;
  dataChanged?: boolean;
  editPolicy?: OracleEditPolicy;
  aiSource?: string;
  message?: string;
}

export interface OracleClaimResponse {
  ok: boolean;
  claimedNow: boolean;
  coinsAwarded: number;
  coins: number;
}

export interface OracleAskResponse {
  ok: boolean;
  duplicate?: boolean;
  consultationId?: string;
  question: string;
  answer: string;
  aiSource?: string;
  coins: number;
}

export function getVnLocalDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function generateOracleRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function emitEconomyCoins(coins: number): Promise<void> {
  const exp = await getStoredExp().catch(() => 0);
  DeviceEventEmitter.emit(ECONOMY_CHANGED_EVENT, {
    coins,
    exp,
    level: calculateLevelFromExp(exp),
  });
}

async function persistReminderFlag(
  localDate: string,
  hasProfile: boolean,
  dailyRewardClaimed: boolean
): Promise<void> {
  try {
    const session = await getStoredSession();
    const key = `${ORACLE_REMINDER_STORAGE_PREFIX}:${session?.user?.id || "anon"}`;
    await AsyncStorage.setItem(
      key,
      JSON.stringify({ localDate, hasProfile, dailyRewardClaimed, updatedAt: Date.now() })
    );
  } catch {}
  DeviceEventEmitter.emit(ORACLE_STATE_EVENT, {
    localDate,
    hasProfile,
    dailyRewardClaimed,
  });
}

export async function readCachedOracleReminder(): Promise<{
  localDate: string;
  hasProfile: boolean;
  dailyRewardClaimed: boolean;
}> {
  const today = getVnLocalDate();
  try {
    const session = await getStoredSession();
    const key = `${ORACLE_REMINDER_STORAGE_PREFIX}:${session?.user?.id || "anon"}`;
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return { localDate: today, hasProfile: false, dailyRewardClaimed: false };
    const parsed = JSON.parse(raw) as {
      localDate?: string;
      hasProfile?: boolean;
      dailyRewardClaimed?: boolean;
    };
    if (parsed.localDate !== today) {
      return {
        localDate: today,
        hasProfile: Boolean(parsed.hasProfile),
        dailyRewardClaimed: false,
      };
    }
    return {
      localDate: today,
      hasProfile: Boolean(parsed.hasProfile),
      dailyRewardClaimed: Boolean(parsed.dailyRewardClaimed),
    };
  } catch {
    return { localDate: today, hasProfile: false, dailyRewardClaimed: false };
  }
}

export async function fetchOracleStatus(locale: Locale = "vi"): Promise<OracleStatusResponse> {
  const localDate = getVnLocalDate();
  const data = await apiFetch<OracleStatusResponse>(
    `/api/healthclues/oracle?localDate=${encodeURIComponent(localDate)}&locale=${encodeURIComponent(locale)}`,
    { timeoutMs: 25000 }
  );
  if (typeof data.coins === "number") {
    void emitEconomyCoins(data.coins);
  }
  await persistReminderFlag(localDate, Boolean(data.hasProfile), Boolean(data.dailyRewardClaimed));
  return data;
}

export async function unlockOracleDestiny(params: {
  fullName: string;
  birthDate: string;
  birthTime?: string;
  gender: "male" | "female" | "other";
  locale: Locale;
}): Promise<OracleUnlockResponse> {
  const localDate = getVnLocalDate();
  try {
    const data = await apiFetch<OracleUnlockResponse>("/api/healthclues/oracle", {
      method: "POST",
      body: JSON.stringify({
        action: "unlock",
        fullName: params.fullName.trim(),
        birthDate: params.birthDate,
        birthTime: params.birthTime || "",
        gender: params.gender,
        localDate,
        locale: params.locale,
      }),
      timeoutMs: 25000,
    });
    if (typeof data.coins === "number") {
      void emitEconomyCoins(data.coins);
    }
    await persistReminderFlag(localDate, true, Boolean(data.dailyRewardClaimed));
    return data;
  } catch (err: any) {
    throw new OracleApiError(
      err?.message || "Oracle unlock error",
      typeof err?.status === "number" ? err.status : 500,
      err?.code,
      err?.coins
    );
  }
}

export async function claimOracleDailyReward(locale: Locale = "vi"): Promise<OracleClaimResponse> {
  const localDate = getVnLocalDate();
  const data = await apiFetch<OracleClaimResponse>("/api/healthclues/oracle", {
    method: "POST",
    body: JSON.stringify({
      action: "claim_daily",
      localDate,
      locale,
    }),
    timeoutMs: 12000,
  });
  if (typeof data.coins === "number") {
    await emitEconomyCoins(data.coins);
  }
  await persistReminderFlag(localDate, true, true);
  return data;
}

export class OracleApiError extends Error {
  status: number;
  code?: string;
  coins?: number;
  constructor(message: string, status: number, code?: string, coins?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.coins = coins;
  }
}

export async function askOracleSage(params: {
  question: string;
  requestId?: string;
  locale: Locale;
  profile?: OracleProfile | null;
}): Promise<OracleAskResponse> {
  const requestId = params.requestId || generateOracleRequestId();
  const localDate = getVnLocalDate();

  try {
    const payload = await apiFetch<OracleAskResponse>("/api/healthclues/oracle/ask", {
      method: "POST",
      timeoutMs: 32000,
      body: JSON.stringify({
        question: params.question.trim(),
        requestId,
        locale: params.locale,
        localDate,
        ...(params.profile
          ? {
              profile: {
                fullName: params.profile.fullName,
                canChiYear: params.profile.canChiYear,
                canChiMonth: params.profile.canChiMonth,
                canChiDay: params.profile.canChiDay,
                canChiHour: params.profile.canChiHour,
                elementDetail: params.profile.elementDetail,
                element: params.profile.element,
                zodiacSign: params.profile.zodiacSign,
              },
            }
          : {}),
      }),
    });

    if (typeof payload.coins === "number") {
      await emitEconomyCoins(payload.coins);
    }

    return payload;
  } catch (err: any) {
    throw new OracleApiError(
      err?.message || "Oracle consultation error",
      typeof err?.status === "number" ? err.status : 500,
      err?.code,
      err?.coins
    );
  }
}
