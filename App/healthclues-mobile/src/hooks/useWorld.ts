import { useState, useEffect, useCallback, useRef } from "react";
import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const WORLD_STATE_EVENT = "healthclues-world-state-changed";
const LOCAL_GOALS_KEY = "@healthclues_local_goals_v1";
const LOCAL_GOALS_DIRTY_KEY = "@healthclues_local_goals_dirty_v1";
import {
  fetchWorld,
  submitDailyCheckin,
  fetchMobileProgress,
  saveMobileGoals,
  saveMobileCheckin,
  WorldApiResponse,
  CheckinPayload,
  CheckinResult,
  MobileCheckinEntry,
  MobileCheckinMood,
} from "../services/healthclues";
import {
  ECONOMY_CHANGED_EVENT,
  addExp as persistAddExp,
  calculateLevelFromExp,
  getLocalExp,
  getStoredCoins,
  setStoredExp,
} from "../modules/economy/economyStorage";

export interface MobileWellnessGoal {
  id: string;
  title: string;
  category: string;
  status: "active" | "saved_for_later" | "skipped";
  target?: string;
  unit?: string;
  daysPerWeek?: number;
  expValue?: number;
  description?: string;
  evidence?: string;
  titleEn?: string;
  categoryEn?: string;
  targetEn?: string;
  unitEn?: string;
  descriptionEn?: string;
  evidenceEn?: string;
}

export const CANONICAL_STARTER_HABITS: MobileWellnessGoal[] = [
  {
    id: "habit-water-hydration",
    title: "Duy Trì Uống Đủ Nước Hàng Ngày",
    titleEn: "Maintain Daily Hydration",
    category: "Dinh Dưỡng",
    categoryEn: "Nutrition",
    status: "active",
    target: "Từng ngụm nhỏ",
    targetEn: "Small sips",
    unit: "đều đặn",
    unitEn: "regularly",
    daysPerWeek: 7,
    expValue: 10,
    description: "Bổ sung nước đều đặn theo nhu cầu cơ thể, hỗ trợ thận bài tiết tự nhiên.",
    descriptionEn: "Drink water steadily according to your body's needs, supporting natural kidney excretion.",
    evidence: "Khuyến cáo Dinh dưỡng Lối sống Y học",
    evidenceEn: "Lifestyle Medicine Nutrition Guidelines",
  },
  {
    id: "habit-antioxidant-nutrition",
    title: "Tăng Cường Rau Quả Chống Oxy Hóa",
    titleEn: "Boost Antioxidant-Rich Greens & Fruits",
    category: "Dinh Dưỡng",
    categoryEn: "Nutrition",
    status: "active",
    target: "1 - 2",
    targetEn: "1 - 2",
    unit: "khẩu phần",
    unitEn: "servings",
    daysPerWeek: 7,
    expValue: 15,
    description: "Bổ sung thực phẩm giàu chất chống oxy hóa tự nhiên giúp hỗ trợ cân bằng chuyển hóa.",
    descriptionEn: "Add natural antioxidant-rich produce to support metabolic balance.",
    evidence: "Dinh dưỡng Dự phòng Y khoa",
    evidenceEn: "Preventive Nutrition Evidence",
  },
  {
    id: "habit-walk-15min",
    title: "Đi Bộ Nhẹ Nhàng 15 Phút Khởi Động Khớp",
    titleEn: "Gentle 15-Minute Joint Mobility Walk",
    category: "Vận Động",
    categoryEn: "Activity",
    status: "active",
    target: "15",
    targetEn: "15",
    unit: "phút",
    unitEn: "mins",
    daysPerWeek: 7,
    expValue: 10,
    description: "Kích thích bài tiết hoạt dịch bôi trơn sụn khớp và duy trì biên độ vận động linh hoạt.",
    descriptionEn: "Stimulates synovial fluid secretion to lubricate cartilage and preserve joint mobility.",
    evidence: "Khuyến nghị Vận động BMJ Clin Evid",
    evidenceEn: "BMJ Clinical Evidence Guidelines",
  },
];

export function getLocalizedGoal(goal: MobileWellnessGoal, locale: string = "vi"): MobileWellnessGoal {
  if (locale !== "en") return goal;
  return {
    ...goal,
    title: goal.titleEn || goal.title,
    category:
      goal.categoryEn ||
      (goal.category === "Dinh Dưỡng"
        ? "Nutrition"
        : goal.category === "Vận Động"
          ? "Activity"
          : goal.category === "Giấc Ngủ"
            ? "Sleep"
            : goal.category === "Tâm Lý"
              ? "Mindfulness"
              : goal.category),
    target: goal.targetEn || goal.target,
    unit:
      goal.unitEn ||
      (goal.unit === "khẩu phần"
        ? "servings"
        : goal.unit === "phút"
          ? "mins"
          : goal.unit === "đều đặn"
            ? "regularly"
            : goal.unit?.trim().toLowerCase() === "hằng ngày"
              ? "daily"
              : goal.unit),
    description: goal.descriptionEn || goal.description,
    evidence: goal.evidenceEn || goal.evidence,
  };
}

export function deduplicateGoals(rawGoals: MobileWellnessGoal[]): MobileWellnessGoal[] {
  const seenTitles = new Set<string>();
  const seenIds = new Set<string>();
  const result: MobileWellnessGoal[] = [];

  for (const g of rawGoals) {
    const normTitle = g.title.trim().toLowerCase();
    const id = g.id;
    if (seenTitles.has(normTitle) || (id && seenIds.has(id))) {
      continue;
    }
    seenTitles.add(normTitle);
    if (id) seenIds.add(id);
    result.push(g);
  }
  return result;
}

export function calculateStars(done: number, total: number): number {
  if (total <= 0) return 0;
  if (done === total) return 5;
  if (done <= 0) return 0;
  return Math.min(4, Math.max(1, Math.round((done / total) * 5)));
}

export function useWorld(isAuthenticated: boolean) {
  const [data, setData] = useState<WorldApiResponse | null>(null);
  const [goals, setGoals] = useState<MobileWellnessGoal[]>(CANONICAL_STARTER_HABITS);
  const goalsRef = useRef<MobileWellnessGoal[]>(goals);
  goalsRef.current = goals;
  const [xpTotal, setXpTotal] = useState<number>(50);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [todayCheckin, setTodayCheckin] = useState<{
    statuses: Record<string, "done" | "not_yet" | "skipped">;
    stars: number;
    note: string;
    mood?: MobileCheckinMood | null;
    restDay?: boolean;
    submitted: boolean;
  }>({
    statuses: {},
    stars: 0,
    note: "",
    mood: null,
    restDay: false,
    submitted: false,
  });
  const [checkinHistory, setCheckinHistory] = useState<MobileCheckinEntry[]>([]);

  const getTodayStr = () => {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  };

  const loadWorld = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const localExp = await getLocalExp();

    try {
      const [result, progress] = await Promise.all([fetchWorld(), fetchMobileProgress()]);
      setData(result);
      const serverXp = Math.max(0, result.xpTotal || 0);
      const resolvedXp = serverXp > 0 ? Math.max(serverXp, localExp) : localExp;
      if (resolvedXp > 0 || serverXp > 0) {
        setXpTotal(resolvedXp);
        await setStoredExp(resolvedXp);
      }
      const dirtyFlag = await AsyncStorage.getItem(LOCAL_GOALS_DIRTY_KEY).catch(() => null);
      let localGoals: MobileWellnessGoal[] = [];
      try {
        const localGoalsRaw = await AsyncStorage.getItem(LOCAL_GOALS_KEY);
        if (localGoalsRaw) {
          const parsed = JSON.parse(localGoalsRaw) as MobileWellnessGoal[];
          if (Array.isArray(parsed)) localGoals = deduplicateGoals(parsed);
        }
      } catch {}

      const serverGoals = progress.goals.length ? progress.goals : result.wellnessPlan?.goals;
      const raw = serverGoals?.length ? (serverGoals as MobileWellnessGoal[]) : CANONICAL_STARTER_HABITS;
      let cleanGoals = deduplicateGoals(raw);
      if (dirtyFlag === "1" && localGoals.length > 0) {
        cleanGoals = deduplicateGoals([...localGoals, ...cleanGoals]);
        void saveMobileGoals(cleanGoals)
          .then(() => AsyncStorage.removeItem(LOCAL_GOALS_DIRTY_KEY))
          .catch(() => {});
      } else {
        await AsyncStorage.setItem(LOCAL_GOALS_KEY, JSON.stringify(cleanGoals)).catch(() => {});
      }
      goalsRef.current = cleanGoals;
      setGoals(cleanGoals);
      if (cleanGoals.length < raw.length) {
        // Automatically persist deduplicated goals to backend
        void saveMobileGoals(cleanGoals);
      }
      let mergedTodayCheckin = progress.todayCheckin ?? { statuses: {}, stars: 0, note: "", mood: null, restDay: false, submitted: false };
      try {
        const today = getTodayStr();
        const cachedRaw = await AsyncStorage.getItem(`healthclues-today-checkin-${today}`);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as MobileCheckinEntry;
          if (cached?.localDate === today && cached.submitted) {
            const combinedStatuses: Record<string, "done" | "not_yet" | "skipped"> = {
              ...(mergedTodayCheckin.statuses ?? {}),
            };
            Object.entries(cached.statuses ?? {}).forEach(([k, v]) => {
              if (v === "done" || !combinedStatuses[k]) {
                combinedStatuses[k] = v;
              }
            });
            mergedTodayCheckin = {
              localDate: today,
              statuses: combinedStatuses,
              stars: Math.max(mergedTodayCheckin.stars ?? 0, cached.stars ?? 0),
              note: mergedTodayCheckin.note || cached.note || "",
              mood: mergedTodayCheckin.mood ?? cached.mood ?? null,
              restDay: mergedTodayCheckin.restDay ?? cached.restDay ?? false,
              submitted: true,
              timestamp: cached.timestamp || new Date().toISOString(),
            };
          }
        }
      } catch {}
      setTodayCheckin(mergedTodayCheckin);
      const list = Array.isArray(progress.checkins)
        ? progress.checkins
        : progress.todayCheckin
          ? [progress.todayCheckin]
          : [];
      setCheckinHistory(list);
    } catch (err: any) {
      if (localExp > 0) {
        setXpTotal(localExp);
      }
      try {
        const localGoalsRaw = await AsyncStorage.getItem(LOCAL_GOALS_KEY);
        if (localGoalsRaw) {
          const parsedGoals = JSON.parse(localGoalsRaw) as MobileWellnessGoal[];
          if (Array.isArray(parsedGoals) && parsedGoals.length > 0) {
            setGoals(deduplicateGoals(parsedGoals));
          }
        }
      } catch {}
      try {
        const today = getTodayStr();
        const cachedRaw = await AsyncStorage.getItem(`healthclues-today-checkin-${today}`);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as MobileCheckinEntry;
          if (cached?.localDate === today && cached.submitted) {
            setTodayCheckin({
              statuses: cached.statuses ?? {},
              stars: cached.stars ?? 0,
              note: cached.note ?? "",
              mood: cached.mood ?? null,
              restDay: cached.restDay ?? false,
              submitted: true,
            });
          }
        }
      } catch {}
      // Offline / demo resilient fallback - do not surface scary session expired errors to the UI
      if (err.message && !err.message.includes("session is invalid")) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWorld();
  }, [loadWorld]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(WORLD_STATE_EVENT, () => {
      loadWorld(true);
    });
    const ecoSub = DeviceEventEmitter.addListener(
      ECONOMY_CHANGED_EVENT,
      (next: { exp?: number }) => {
        if (typeof next?.exp === "number" && Number.isFinite(next.exp)) {
          setXpTotal(Math.max(0, next.exp));
        }
      }
    );
    return () => {
      sub.remove();
      ecoSub.remove();
    };
  }, [loadWorld]);

  const addHabit = async (newHabit: Omit<MobileWellnessGoal, "id" | "status"> & { id?: string }): Promise<MobileWellnessGoal> => {
    const currentGoals = goalsRef.current;
    const targetTitle = newHabit.title.trim().toLowerCase();
    const targetId = newHabit.id;

    // Check if habit already exists in goals
    const existingIndex = currentGoals.findIndex(
      (g: MobileWellnessGoal) => (targetId && g.id === targetId) || g.title.trim().toLowerCase() === targetTitle
    );

    if (existingIndex !== -1) {
      const existing = currentGoals[existingIndex];
      // If it was saved_for_later/archived, reactivate it!
      if (existing.status !== "active") {
        const reactivated: MobileWellnessGoal = { ...existing, status: "active" };
        const updated = [...currentGoals];
        updated[existingIndex] = reactivated;
        goalsRef.current = updated;
        await AsyncStorage.setItem(LOCAL_GOALS_KEY, JSON.stringify(updated)).catch(() => {});
        await AsyncStorage.setItem(LOCAL_GOALS_DIRTY_KEY, "1").catch(() => {});
        setGoals(updated);
        DeviceEventEmitter.emit(WORLD_STATE_EVENT);
        void saveMobileGoals(updated)
          .then(() => AsyncStorage.removeItem(LOCAL_GOALS_DIRTY_KEY))
          .catch(() => {});
        return reactivated;
      }
      // Already active in Journey: return existing without creating duplicates
      return existing;
    }

    const habitToAdd: MobileWellnessGoal = {
      id: newHabit.id || `custom-habit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: newHabit.title,
      category: newHabit.category || "Sống Khỏe",
      status: "active",
      target: newHabit.target || "1",
      unit: newHabit.unit || "lần",
      daysPerWeek: newHabit.daysPerWeek || 7,
      expValue: newHabit.expValue || 15,
      description: newHabit.description || "Thói quen cá nhân hóa cùng Lumi.",
      evidence: newHabit.evidence || "Tự tạo bởi Người Dùng",
    };

    const updatedGoals = deduplicateGoals([...currentGoals, habitToAdd]);
    goalsRef.current = updatedGoals;
    await AsyncStorage.setItem(LOCAL_GOALS_KEY, JSON.stringify(updatedGoals)).catch(() => {});
    await AsyncStorage.setItem(LOCAL_GOALS_DIRTY_KEY, "1").catch(() => {});
    setGoals(updatedGoals);
    DeviceEventEmitter.emit(WORLD_STATE_EVENT);
    await saveMobileGoals(updatedGoals)
      .then(() => AsyncStorage.removeItem(LOCAL_GOALS_DIRTY_KEY))
      .catch(() => {});

    return habitToAdd;
  };

  const removeHabit = async (habitId: string) => {
    const updatedGoals = goalsRef.current.filter((g: MobileWellnessGoal) => g.id !== habitId);
    goalsRef.current = updatedGoals;
    await AsyncStorage.setItem(LOCAL_GOALS_KEY, JSON.stringify(updatedGoals)).catch(() => {});
    await AsyncStorage.setItem(LOCAL_GOALS_DIRTY_KEY, "1").catch(() => {});
    setGoals(updatedGoals);
    DeviceEventEmitter.emit(WORLD_STATE_EVENT);
    await saveMobileGoals(updatedGoals)
      .then(() => AsyncStorage.removeItem(LOCAL_GOALS_DIRTY_KEY))
      .catch(() => {});
  };

  const toggleGoalStatus = async (habitId: string, nextStatus: "active" | "saved_for_later") => {
    const updatedGoals = goalsRef.current.map((g: MobileWellnessGoal) =>
      g.id === habitId ? { ...g, status: nextStatus } : g
    );
    goalsRef.current = updatedGoals;
    await AsyncStorage.setItem(LOCAL_GOALS_KEY, JSON.stringify(updatedGoals)).catch(() => {});
    await AsyncStorage.setItem(LOCAL_GOALS_DIRTY_KEY, "1").catch(() => {});
    setGoals(updatedGoals);
    DeviceEventEmitter.emit(WORLD_STATE_EVENT);
    await saveMobileGoals(updatedGoals)
      .then(() => AsyncStorage.removeItem(LOCAL_GOALS_DIRTY_KEY))
      .catch(() => {});
  };

  const submitHabitCheckin = async (
    statuses: Record<string, "done" | "not_yet" | "skipped">,
    note?: string,
    options?: { mood?: MobileCheckinMood | null; restDay?: boolean }
  ): Promise<{ stars: number; expAwarded: number; newTotalExp: number; alreadySubmitted: boolean }> => {
    const activeGoals = goalsRef.current.filter(g => g.status === "active" || !g.status);
    const prevRewardedIds = new Set<string>(
      todayCheckin.submitted
        ? Object.entries(todayCheckin.statuses ?? {})
            .filter(([, s]) => s === "done")
            .map(([id]) => id)
        : []
    );

    const mergedStatuses: Record<string, "done" | "not_yet" | "skipped"> = { ...statuses };
    prevRewardedIds.forEach((id) => {
      mergedStatuses[id] = "done";
    });

    let doneCount = 0;
    let newlyEarnedExp = 0;
    activeGoals.forEach(g => {
      if (mergedStatuses[g.id] === "done") {
        doneCount++;
        if (!prevRewardedIds.has(g.id)) {
          newlyEarnedExp += g.expValue || 10;
        }
      }
    });

    const alreadySubmitted = !!todayCheckin.submitted && newlyEarnedExp === 0;
    const stars = calculateStars(doneCount, activeGoals.length);
    const expAwarded = newlyEarnedExp;
    const today = getTodayStr();
    const mood = options?.mood !== undefined ? options.mood : (todayCheckin.mood ?? null);
    const restDay = options?.restDay !== undefined ? options.restDay : (todayCheckin.restDay ?? false);
    const checkinRecord: MobileCheckinEntry = {
      localDate: today,
      statuses: mergedStatuses,
      stars,
      note: note ?? "",
      mood,
      restDay,
      submitted: true,
      timestamp: new Date().toISOString(),
    };

    setTodayCheckin(checkinRecord);
    setCheckinHistory(prev => [...prev.filter(item => item.localDate !== today), checkinRecord].slice(-30));
    const currentBaseXp = Math.max(xpTotal || 0, await getLocalExp());
    const newXp = currentBaseXp + expAwarded;
    setXpTotal(newXp);
    await setStoredExp(newXp);

    const cachedCoins = await getStoredCoins().catch(() => 0);
    DeviceEventEmitter.emit(ECONOMY_CHANGED_EVENT, {
      coins: cachedCoins,
      exp: newXp,
      level: calculateLevelFromExp(newXp),
    });

    // Persist to local storage for instant offline & crash resilience
    try {
      await AsyncStorage.setItem(`healthclues-today-checkin-${today}`, JSON.stringify(checkinRecord));
    } catch {}

    // Save to backend with optimistic conflict retry
    let finalXp = newXp;
    try {
      let saved: { checkin: any; xpTotal: number } | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          saved = await saveMobileCheckin({ localDate: today, statuses: mergedStatuses, stars, note, mood, restDay });
          break;
        } catch (postErr: any) {
          if (attempt === 0 && (postErr?.message?.includes("changed") || postErr?.message?.includes("409"))) {
            // Optimistic concurrency conflict - wait briefly and retry
            await new Promise(r => setTimeout(r, 250));
            continue;
          }
          throw postErr;
        }
      }
      if (typeof saved?.xpTotal === "number" && saved.xpTotal > 0) {
        finalXp = Math.max(newXp, saved.xpTotal);
        setXpTotal(finalXp);
        await setStoredExp(finalXp);
        DeviceEventEmitter.emit(ECONOMY_CHANGED_EVENT, {
          coins: cachedCoins,
          exp: finalXp,
          level: calculateLevelFromExp(finalXp),
        });
      }
    } catch (saveErr) {
      console.warn("Backend save checkin non-critical fallback:", saveErr);
    }

    DeviceEventEmitter.emit(WORLD_STATE_EVENT);
    return { stars, expAwarded, newTotalExp: finalXp, alreadySubmitted };
  };

  const activateRestDay = async (targetDate?: string): Promise<void> => {
    const localDate = targetDate || getTodayStr();
    const existing = checkinHistory.find(c => c.localDate === localDate);
    const statuses = existing?.statuses ?? {};
    const record: MobileCheckinEntry = {
      localDate,
      statuses,
      stars: existing?.stars ?? 0,
      note: existing?.note ?? "",
      mood: existing?.mood ?? null,
      restDay: true,
      submitted: true,
      timestamp: new Date().toISOString(),
    };
    if (localDate === getTodayStr()) {
      setTodayCheckin(record);
    }
    setCheckinHistory(prev => [...prev.filter(item => item.localDate !== localDate), record].slice(-30));
    try {
      await saveMobileCheckin({ localDate, statuses, stars: record.stars, note: record.note, mood: record.mood ?? null, restDay: true });
    } catch {}
    DeviceEventEmitter.emit(WORLD_STATE_EVENT);
  };

  const checkin = async (
    usages: CheckinPayload["usages"],
    note?: string
  ): Promise<CheckinResult> => {
    if (!data?.world?.id) {
      throw new Error("Tạo Wellness World trước khi lưu điểm danh.");
    }
    const worldTimezone = data.world.timezone || "Asia/Ho_Chi_Minh";
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: worldTimezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const payload: CheckinPayload = {
      worldId: data.world.id,
      localDate: today,
      timezone: worldTimezone,
      usages,
      note,
    };

    const res = await submitDailyCheckin(payload);
    await loadWorld(true);
    DeviceEventEmitter.emit(WORLD_STATE_EVENT);
    return res;
  };

  const awardExp = async (amount: number): Promise<number> => {
    const delta = Math.max(0, Math.round(amount));
    if (delta <= 0) return xpTotal;
    const baseExp = Math.max(xpTotal || 0, await getLocalExp());
    const optimistic = baseExp + delta;
    setXpTotal(optimistic);
    try {
      const nextExp = await persistAddExp(delta);
      const resolved = Math.max(optimistic, nextExp);
      setXpTotal(resolved);
      await setStoredExp(resolved);
      DeviceEventEmitter.emit(WORLD_STATE_EVENT);
      return resolved;
    } catch {
      await setStoredExp(optimistic);
      DeviceEventEmitter.emit(WORLD_STATE_EVENT);
      return optimistic;
    }
  };

  return {
    worldData: data,
    world: data?.world ?? null,
    entries: data?.entries ?? [],
    checkins: data?.checkins ?? [],
    usage: data?.usage ?? [],
    goals,
    activeGoals: goals.filter(g => g.status === "active" || !g.status),
    savedGoals: goals.filter(g => g.status === "saved_for_later"),
    xpTotal,
    wellnessPlan: data?.wellnessPlan ?? { goals, originalNote: "Kế hoạch Sống Khỏe Khởi Đầu" },
    currencies: data?.knowledgeCurrencies ?? { fragments: 0, keys: 0 },
    loading,
    refreshing,
    error,
    todayCheckin,
    checkinHistory,
    addHabit,
    removeHabit,
    toggleGoalStatus,
    submitHabitCheckin,
    activateRestDay,
    awardExp,
    refreshWorld: () => loadWorld(true),
    checkin,
  };
}
