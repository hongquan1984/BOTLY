import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { addMobileCoins, addMobileXp, fetchMobileProgress, fetchWorld, spendMobileCoins } from "@/services/healthclues";

export const ECONOMY_CHANGED_EVENT = "healthclues-economy-changed";
const LOCAL_COINS_KEY = "@healthclues_local_coins_v1";
const LOCAL_COINS_DIRTY_KEY = "@healthclues_local_coins_dirty_v1";
const LOCAL_EXP_KEY = "@healthclues_local_exp_v1";
const ONBOARDING_COMPLETED_KEY = "healthclues-onboarding-completed";

export interface EconomyState {
  coins: number;
  exp: number;
  level: number;
}

export function calculateLevelFromExp(exp: number): number {
  return Math.max(1, Math.floor(exp / 100) + 1);
}

/**
 * Đọc số dư Xu vàng hiện tại. Tự động đồng bộ với ví Game Trinh Thám nếu có.
 */
export async function setStoredCoins(coins: number): Promise<number> {
  const next = Math.max(0, Math.round(coins));
  await AsyncStorage.setItem(LOCAL_COINS_KEY, String(next)).catch(() => {});
  await AsyncStorage.setItem(LOCAL_COINS_DIRTY_KEY, "1").catch(() => {});
  return next;
}

export async function getStoredCoins(): Promise<number> {
  try {
    const dirty = await AsyncStorage.getItem(LOCAL_COINS_DIRTY_KEY).catch(() => null);
    if (dirty === "1") {
      const raw = await AsyncStorage.getItem(LOCAL_COINS_KEY);
      if (raw !== null) {
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed)) return Math.max(0, parsed);
      }
    }
    const coins = (await fetchMobileProgress()).coins;
    await AsyncStorage.setItem(LOCAL_COINS_KEY, String(coins)).catch(() => {});
    return coins;
  } catch {
    try {
      const raw = await AsyncStorage.getItem(LOCAL_COINS_KEY);
      return raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }
}

/**
 * Đọc EXP cục bộ đã lưu (fallback khi backend 401 hoặc trả về 0 cũ).
 */
export async function getLocalExp(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_EXP_KEY);
    if (raw !== null) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed)) return Math.max(0, parsed);
    }
    const onboarded = await AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY);
    return onboarded === "true" ? 50 : 0;
  } catch {
    return 0;
  }
}

/**
 * Lưu tổng EXP cục bộ để đồng bộ giữa /daily-care và /world trong chế độ guest/offline.
 */
export async function setStoredExp(exp: number): Promise<number> {
  const next = Math.max(0, Math.round(exp));
  await AsyncStorage.setItem(LOCAL_EXP_KEY, String(next)).catch(() => {});
  return next;
}

/**
 * Đọc tổng EXP hiện tại. Tự động fallback sang LOCAL_EXP_KEY khi 401 hoặc server trả 0 cũ.
 */
export async function getStoredExp(): Promise<number> {
  const localExp = await getLocalExp();
  try {
    const world = await fetchWorld();
    const serverExp = Math.max(0, world.xpTotal || 0);
    const resolved = serverExp > 0 ? Math.max(serverExp, localExp) : localExp;
    if (resolved > 0) {
      await AsyncStorage.setItem(LOCAL_EXP_KEY, String(resolved)).catch(() => {});
    }
    return resolved;
  } catch {
    return localExp;
  }
}

/**
 * Cộng thêm Xu (từ Nhiệm Vụ Hàng Ngày hoặc Game Trinh Thám).
 */
export async function addCoins(amount: number): Promise<number> {
  if (amount <= 0) return await getStoredCoins();
  const current = await getStoredCoins();
  let next: number;
  try {
    const remoteNext = await addMobileCoins(Math.round(amount));
    next = remoteNext >= current + Math.round(amount) ? remoteNext : current + Math.round(amount);
  } catch {
    next = current + Math.round(amount);
  }
  await setStoredCoins(next);

  const exp = await getStoredExp();
  DeviceEventEmitter.emit(ECONOMY_CHANGED_EVENT, {
    coins: next,
    exp,
    level: calculateLevelFromExp(exp),
  } as EconomyState);

  return next;
}

/**
 * Chi tiêu Xu (mua sắm đồ nội thất Ngôi Nhà 3D).
 * Trả về true nếu đủ tiền và trừ thành công, false nếu không đủ tiền.
 */
export async function spendCoins(amount: number): Promise<boolean> {
  if (amount <= 0) return true;
  const current = await getStoredCoins();
  if (current < amount) return false;
  let success = await spendMobileCoins(Math.round(amount));
  if (!success) {
    // Allow local/guest coin spend when backend is unauthenticated
    try {
      await fetchMobileProgress();
      return false;
    } catch {
      success = true;
    }
  }
  const next = current - Math.round(amount);
  await setStoredCoins(next);

  const exp = await getStoredExp();
  DeviceEventEmitter.emit(ECONOMY_CHANGED_EVENT, {
    coins: next,
    exp,
    level: calculateLevelFromExp(exp),
  } as EconomyState);

  return true;
}

/**
 * Cộng thêm EXP (từ Onboarding, Nhiệm Vụ, hoặc Phá Án).
 * Hỗ trợ fallback lưu cục bộ (@healthclues_local_exp_v1) khi guest/401 hoặc server trả 0.
 */
export async function addExp(amount: number): Promise<number> {
  const delta = Math.round(amount);
  if (delta <= 0) return await getStoredExp();
  const currentLocal = await getLocalExp();
  let next: number;
  try {
    const serverXp = await addMobileXp(delta);
    next = Number.isFinite(serverXp) && serverXp > 0
      ? Math.max(serverXp, currentLocal + delta)
      : currentLocal + delta;
  } catch {
    next = currentLocal + delta;
  }
  await AsyncStorage.setItem(LOCAL_EXP_KEY, String(next)).catch(() => {});

  const coins = await getStoredCoins();
  DeviceEventEmitter.emit(ECONOMY_CHANGED_EVENT, {
    coins,
    exp: next,
    level: calculateLevelFromExp(next),
  } as EconomyState);

  return next;
}
