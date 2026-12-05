import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  useWindowDimensions,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import Svg, { Path } from "react-native-svg";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import * as Haptics from "expo-haptics";
import {
  Bell,
  Sparkles,
  Scroll,
  AlertCircle,
  Plus,
  X,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  BookOpen,
  Lightbulb,
  PenLine,
} from "lucide-react-native";
import { colors, fonts, spacing, radius } from "@/theme";
import { t, useLocale } from "@/localization";
import { JOURNEY_SCREEN_TEXT, pickLocale } from "@/localization/worldAndScreens";
import { TopHud } from "@/components/common/TopHud";
import { HabitIconBox } from "@/components/game/HabitIconBox";
import { ExpGain } from "@/components/game/ExpGain";
import { useAuth } from "@/hooks/useAuth";
import { useWorld, getLocalizedGoal } from "@/hooks/useWorld";
import { useFirstLoopStep, setFirstLoopStep } from "@/modules/tour/firstLoopService";
import {
  AiSuggestedGoal,
  buildDiscoveryProfile,
  loadSavedStarterProfile,
  requestWellnessAdvisor,
} from "@/services/onboarding";

const QUICK_HABIT_PRESETS = [
  {
    title: "Uống một cốc nước ấm khi thức dậy",
    category: "Dinh Dưỡng",
    target: "1",
    unit: "cốc ấm",
    daysPerWeek: 7,
    expValue: 10,
    description: "Kích hoạt hệ bài tiết và hỗ trợ đào thải cặn chuyển hóa buổi sáng.",
    evidence: "PubMed PMID: 18174899",
  },
  {
    title: "Thực hành thở sâu 4-7-8 trước khi ngủ",
    category: "Thư Giãn",
    target: "5",
    unit: "phút",
    daysPerWeek: 7,
    expValue: 10,
    description: "Kích hoạt hệ thần kinh phó giao cảm, giảm căng thẳng tim mạch.",
    evidence: "Sleep Med Rev 2021",
  },
  {
    title: "Đi bộ nhẹ 20 phút sau bữa tối",
    category: "Vận Động",
    target: "20",
    unit: "phút",
    daysPerWeek: 7,
    expValue: 15,
    description: "Hạ đỉnh đường huyết sau ăn và tăng chuyển hóa acid uric tự nhiên.",
    evidence: "BMJ Clin Evid 2020",
  },
  {
    title: "Tắt màn hình thiết bị 30 phút trước ngủ",
    category: "Giấc Ngủ",
    target: "30",
    unit: "phút",
    daysPerWeek: 7,
    expValue: 10,
    description: "Ngăn ánh sáng xanh ức chế melatonin, bảo vệ chất lượng pha ngủ sâu.",
    evidence: "Harvard Health 2022",
  },
  {
    title: "Tăng cường rau xanh trong mỗi bữa ăn",
    category: "Dinh Dưỡng",
    target: "2",
    unit: "bữa",
    daysPerWeek: 7,
    expValue: 10,
    description: "Bổ sung chất xơ hòa tan và kiềm hóa môi trường nước tiểu.",
    evidence: "ACR Guideline 2020",
  },
];

const QUICK_HABIT_PRESETS_EN = [
  { title: "Drink warm water after waking", category: "Nutrition", unit: "warm glass" },
  { title: "Practice 4-7-8 breathing before bed", category: "Relaxation", unit: "min" },
  { title: "Take a gentle 20-minute walk after dinner", category: "Movement", unit: "min" },
  { title: "Turn off screens 30 minutes before bed", category: "Sleep", unit: "min" },
  { title: "Add more leafy greens to each meal", category: "Nutrition", unit: "meals" },
] as const;

const TRAIL_WAVE_OFFSETS = [5, -5, 4, -4, 3, -5, 0];

function buildSmoothTrailPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const midX = (a.x + b.x) / 2;
    d += ` C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;
  }
  return d;
}

const HABIT_REMINDER_PRESETS = ["07:00", "08:00", "12:30", "18:00", "20:30", "22:00"] as const;
const HABIT_REMINDERS_KEY = "@healthclues_habit_reminders_v1";

/**
 * Wellness Journey RPG Adventure Scroll: Lumi signboard, 7-day rune trail, guild charters & saved drawer.
 */
export default function JourneyScreen() {
  const { locale, strings } = useLocale();
  const router = useRouter();
  const firstLoopStep = useFirstLoopStep();
  const { height: screenHeight } = useWindowDimensions();
  const isCompactViewport = screenHeight < 480;
  const { isAuthenticated } = useAuth();
  const [habitReminders, setHabitReminders] = useState<Record<string, string>>({});
  const [reminderPickerTarget, setReminderPickerTarget] = useState<{ id: string; title: string } | null>(null);
  const [pickerHour, setPickerHour] = useState<number>(20);
  const [pickerMinute, setPickerMinute] = useState<number>(30);

  useEffect(() => {
    AsyncStorage.getItem(HABIT_REMINDERS_KEY)
      .then((raw) => {
        if (raw) setHabitReminders(JSON.parse(raw) as Record<string, string>);
      })
      .catch(() => {});
  }, []);

  const openReminderPicker = (goalId: string, goalTitle: string) => {
    const existing = habitReminders[goalId];
    if (existing && /^\d{2}:\d{2}$/.test(existing)) {
      const [h, m] = existing.split(":").map(Number);
      setPickerHour(Number.isFinite(h) ? h : 20);
      setPickerMinute(Number.isFinite(m) ? m : 30);
    } else {
      setPickerHour(20);
      setPickerMinute(30);
    }
    setReminderPickerTarget({ id: goalId, title: goalTitle });
  };

  const saveHabitReminder = async (goalId: string, goalTitle: string, timeStr: string | null) => {
    const nextMap = { ...habitReminders };
    if (timeStr) nextMap[goalId] = timeStr;
    else delete nextMap[goalId];
    setHabitReminders(nextMap);
    setReminderPickerTarget(null);
    await AsyncStorage.setItem(HABIT_REMINDERS_KEY, JSON.stringify(nextMap)).catch(() => {});
    if (timeStr && Platform.OS !== "web") {
      try {
        const perm = await Notifications.getPermissionsAsync();
        if (perm.status !== "granted") {
          await Notifications.requestPermissionsAsync();
        }
        const [hourStr, minStr] = timeStr.split(":");
        await Notifications.scheduleNotificationAsync({
          content: {
            title: locale === "en" ? "Lumi Habit Reminder 🌱" : "Lumi nhắc thói quen 🌱",
            body: goalTitle,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: Number(hourStr),
            minute: Number(minStr),
          },
        });
      } catch {}
    }
  };
  const {
    activeGoals,
    savedGoals,
    xpTotal,
    currencies,
    loading,
    refreshing,
    todayCheckin,
    checkinHistory,
    refreshWorld,
    addHabit,
    awardExp,
    toggleGoalStatus,
    activateRestDay,
  } = useWorld(isAuthenticated);

  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState(locale === "en" ? "Nutrition" : "Dinh Dưỡng");
  const [adding, setAdding] = useState(false);
  const [habitFormError, setHabitFormError] = useState<string | null>(null);
  const [habitToast, setHabitToast] = useState<string | null>(null);
  const [expNotice, setExpNotice] = useState<{ visible: boolean; amount: number }>({
    visible: false,
    amount: 20,
  });
  const [expandedLore, setExpandedLore] = useState<Record<string, boolean>>({});
  const [savedExpandedManual, setSavedExpandedManual] = useState(false);
  const [aiPresets, setAiPresets] = useState<AiSuggestedGoal[]>([]);
  const [aiSuggestLoading, setAiSuggestLoading] = useState(false);
  const [aiSuggestFocus, setAiSuggestFocus] = useState<string | null>(null);
  const [introPhase, setIntroPhase] = useState<"pick_lumi" | "add_custom" | "go_checkin">("pick_lumi");
  const [introAiGoals, setIntroAiGoals] = useState<AiSuggestedGoal[]>([]);
  const [introAiLoading, setIntroAiLoading] = useState(false);
  const [introSelectedMap, setIntroSelectedMap] = useState<Record<string, boolean>>({});
  const [introModeMap, setIntroModeMap] = useState<Record<string, "A" | "B">>({});
  const [introSavingSuggestions, setIntroSavingSuggestions] = useState(false);
  const [introSkipWarning, setIntroSkipWarning] = useState<string | null>(null);

  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (firstLoopStep === "journey_intro") {
      setIntroPhase("pick_lumi");
      setIntroSkipWarning(null);
    }
  }, [firstLoopStep]);

  useEffect(() => {
    if (firstLoopStep !== "journey_intro" && firstLoopStep !== "checkin") return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 480, useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 480, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [firstLoopStep, pulseAnim]);

  useEffect(() => {
    if (firstLoopStep !== "journey_intro" || introAiGoals.length > 0) return;
    let cancelled = false;
    setIntroAiLoading(true);
    void (async () => {
      try {
        const saved = await loadSavedStarterProfile();
        const { profile, requestQuestId } = saved
          ? {
              profile: saved.profile,
              requestQuestId:
                saved.profile.adaptiveDiscovery.focusId === "sleep" ? "sleep-better" : "health-concern",
            }
          : buildDiscoveryProfile({
              selectedConcerns: ["general"],
              primaryConcernId: "general",
              concernNote: "",
              selectedFactors: [],
              factorNote: "",
              locale,
            });
        const res = await requestWellnessAdvisor(profile, requestQuestId, locale);
        if (cancelled) return;
        const topGoals = res.goals.slice(0, 3);
        setIntroAiGoals(topGoals);
        const sel: Record<string, boolean> = {};
        const modes: Record<string, "A" | "B"> = {};
        topGoals.forEach((g, idx) => {
          sel[g.goalId] = idx < 2;
          modes[g.goalId] = "A";
        });
        setIntroSelectedMap(sel);
        setIntroModeMap(modes);
      } finally {
        if (!cancelled) setIntroAiLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [firstLoopStep, introAiGoals.length, locale]);

  const pulseBorderColor = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#10b981", "#fde047"],
  });
  const pulseHaloScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.03],
  });
  const pulseHaloOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1],
  });
  const pulseBgColor = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(251, 191, 36, 0.14)", "rgba(251, 191, 36, 0.34)"],
  });
  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.04],
  });

  // Show saved items automatically whenever any item exists in Saved for Later, or when user opens drawer
  const isSavedDrawerOpen = savedGoals.length > 0 || savedExpandedManual;

  // Build 7-day past rune milestone trail from real checkinHistory
  const moodEmojiMap: Record<string, { emoji: string; vi: string; en: string }> = {
    energized: { emoji: "⚡", vi: "Tỉnh táo", en: "Energized" },
    slept_well: { emoji: "😴", vi: "Ngủ ổn", en: "Slept well" },
    okay: { emoji: "😐", vi: "Bình thường", en: "Okay" },
    tired: { emoji: "😮‍💨", vi: "Hơi mệt", en: "Tired" },
  };

  const historyByDate = new Map(checkinHistory.map((item) => [item.localDate, item]));
  const totalActiveCount = Math.max(1, activeGoals.length);

  const timelineDays = Array.from({ length: 7 }, (_, i) => {
    const offset = i - 6;
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const localDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    const dayLabelsVi = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    const dayLabelsEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayLabels = locale === "en" ? dayLabelsEn : dayLabelsVi;
    const isToday = offset === 0;
    const entry = historyByDate.get(localDate) ?? (isToday && todayCheckin?.submitted ? todayCheckin : undefined);
    const restDay = Boolean(entry?.restDay);
    const completed = Boolean(entry?.submitted && !restDay);
    const doneIds = Object.entries(entry?.statuses ?? {})
      .filter(([, st]) => st === "done")
      .map(([id]) => id);
    const pct = restDay
      ? 55
      : completed
        ? Math.max(25, Math.min(100, Math.round((doneIds.length / totalActiveCount) * 100)))
        : 0;
    return {
      key: `day-${offset}`,
      localDate,
      fullDateLabel: `${dayLabels[d.getDay()]} (${d.getDate()}/${d.getMonth() + 1})`,
      label: isToday ? (locale === "en" ? "Today" : "Hôm nay") : dayLabels[d.getDay()],
      dayNum: d.getDate(),
      isToday,
      completed,
      restDay,
      mood: entry?.mood ?? null,
      note: entry?.note ?? "",
      doneIds,
      pct,
      waveY: TRAIL_WAVE_OFFSETS[i] ?? 0,
      svgX: 25 + i * 50,
      svgY: 23 + (TRAIL_WAVE_OFFSETS[i] ?? 0),
    };
  });

  const maintainedDays = timelineDays.filter((d) => d.completed || d.restDay).length;
  const shieldsUsed = timelineDays.filter((d) => d.restDay).length;
  const shieldsLeft = Math.max(0, 1 - shieldsUsed);
  const selectedDay = timelineDays.find((d) => d.localDate === selectedDayDate) ?? null;

  // Compute concise 1-line weekly insight from real history
  const weeklyInsight = (() => {
    const checkinsWithMood = timelineDays.filter((d) => d.completed && d.mood);
    if (maintainedDays < 3) {
      return locale === "en"
        ? `Check in ${Math.max(1, 3 - maintainedDays)} more day(s) so Lumi can spot your weekly pattern.`
        : `Check-in thêm ${Math.max(1, 3 - maintainedDays)} ngày nữa để Lumi tổng kết xu hướng tuần của bạn.`;
    }
    const positiveCountByHabit: Record<string, number> = {};
    checkinsWithMood.forEach((d) => {
      if (d.mood === "energized" || d.mood === "slept_well") {
        d.doneIds.forEach((id) => {
          positiveCountByHabit[id] = (positiveCountByHabit[id] ?? 0) + 1;
        });
      }
    });
    const topHabitEntry = Object.entries(positiveCountByHabit).sort((a, b) => b[1] - a[1])[0];
    if (topHabitEntry) {
      const topGoal = activeGoals.find((g) => g.id === topHabitEntry[0]);
      if (topGoal) {
        return locale === "en"
          ? `On days you did "${topGoal.title}", you felt Energized / Slept well more often.`
          : `Những hôm bạn "${topGoal.title}", tỷ lệ chọn Tỉnh táo / Ngủ ổn cao hơn.`;
      }
    }
    return locale === "en"
      ? `You kept up ${maintainedDays}/7 days this week — steady progress!`
      : `Bạn đã duy trì ${maintainedDays}/7 ngày trong tuần này — rất đều đặn!`;
  })();

  const fullTrailPathD = buildSmoothTrailPath(
    timelineDays.map((d) => ({ x: d.svgX, y: d.svgY }))
  );
  const completedStreakPts = timelineDays
    .filter((d) => d.completed)
    .map((d) => ({ x: d.svgX, y: d.svgY }));
  const completedTrailPathD =
    completedStreakPts.length >= 2 ? buildSmoothTrailPath(completedStreakPts) : "";

  const triggerHaptic = () => {
    try {
      if (Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch?.(() => {});
      }
    } catch {}
  };

  const triggerSuccessHaptic = () => {
    try {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch?.(() => {});
      }
    } catch {}
  };

  const handlePickPreset = (preset: (typeof QUICK_HABIT_PRESETS)[0], index: number) => {
    triggerHaptic();
    const displayPreset = locale === "en" ? QUICK_HABIT_PRESETS_EN[index] : preset;
    setNewTitle(displayPreset.title);
    setNewCategory(displayPreset.category);
    setHabitFormError(null);
  };

  const handleFetchAiSuggestions = async () => {
    triggerHaptic();
    setAiSuggestLoading(true);
    try {
      const saved = await loadSavedStarterProfile();
      const { profile, requestQuestId } = saved
        ? {
            profile: saved.profile,
            requestQuestId:
              saved.profile.adaptiveDiscovery.focusId === "sleep" ? "sleep-better" : "health-concern",
          }
        : buildDiscoveryProfile({
            selectedConcerns: ["general"],
            primaryConcernId: "general",
            concernNote: "",
            selectedFactors: [],
            factorNote: "",
            locale,
          });
      setAiSuggestFocus(profile.adaptiveDiscovery.concernDetail || profile.adaptiveDiscovery.focusLabel);
      const res = await requestWellnessAdvisor(profile, requestQuestId, locale);
      setAiPresets(res.goals);
    } finally {
      setAiSuggestLoading(false);
    }
  };

  const handlePickAiPreset = (goal: AiSuggestedGoal) => {
    triggerHaptic();
    setNewTitle(locale === "en" ? goal.title.en : goal.title.vi);
    const catLower = (goal.category || "").toLowerCase();
    setNewCategory(
      /sleep|ngủ/.test(catLower)
        ? locale === "en" ? "Sleep" : "Giấc Ngủ"
        : /move|walk|vận động/.test(catLower)
          ? locale === "en" ? "Movement" : "Vận Động"
          : /relax|breath|thư giãn/.test(catLower)
            ? locale === "en" ? "Lifestyle" : "Lối Sống"
            : locale === "en" ? "Nutrition" : "Dinh Dưỡng"
    );
    setHabitFormError(null);
  };

  const handleSaveHabit = async () => {
    if (!newTitle.trim()) {
      setHabitFormError(pickLocale(locale, JOURNEY_SCREEN_TEXT.errEmptyTitle));
      return;
    }
    setHabitFormError(null);

    setAdding(true);
    triggerSuccessHaptic();
    try {
      await addHabit({
        title: newTitle.trim(),
        category: newCategory,
        target: pickLocale(locale, JOURNEY_SCREEN_TEXT.defaultTarget),
        unit: pickLocale(locale, JOURNEY_SCREEN_TEXT.defaultUnit),
        daysPerWeek: 7,
        expValue: 20,
        description: JOURNEY_SCREEN_TEXT.defaultDesc(newTitle.trim(), locale),
        evidence: pickLocale(locale, JOURNEY_SCREEN_TEXT.defaultEvidence),
      });

      void awardExp(20);
      setModalVisible(false);
      setNewTitle("");
      setHabitFormError(null);
      setExpNotice({ visible: true, amount: 20 });
      setHabitToast(pickLocale(locale, JOURNEY_SCREEN_TEXT.toastAdded));
      if (firstLoopStep === "journey_intro") {
        setIntroSkipWarning(null);
        setIntroPhase("go_checkin");
        void setFirstLoopStep("checkin").then(() => {
          setTimeout(() => {
            router.replace("/(game)/world");
          }, 120);
        });
      }
      setTimeout(() => setHabitToast(null), 4000);
    } catch (err: any) {
      setHabitFormError(err.message || pickLocale(locale, JOURNEY_SCREEN_TEXT.errSaveFailed));
    } finally {
      setAdding(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <TopHud
        level={Math.max(1, Math.floor(xpTotal / 100) + 1)}
        expTotal={xpTotal}
        keys={currencies.keys}
        fragments={currencies.fragments}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshWorld}
            tintColor={colors.emeraldLight}
          />
        }
      >
        <View style={[styles.pageContainer, isCompactViewport && { gap: 8 }]}>
          {(firstLoopStep === "journey_intro" || firstLoopStep === "checkin") && (
            <View
              style={{
                backgroundColor: "#0f3d30",
                borderRadius: 18,
                borderWidth: 2,
                borderColor: "#fde047",
                padding: 16,
                gap: 12,
                shadowColor: "#fbbf24",
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.6,
                shadowRadius: 12,
                elevation: 8,
              }}
            >
              <Animated.View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: -6,
                  bottom: -6,
                  left: -6,
                  right: -6,
                  borderRadius: 23,
                  borderWidth: 2.5,
                  borderColor: "#fde047",
                  opacity: pulseHaloOpacity,
                  transform: [{ scale: pulseHaloScale }],
                }}
              />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Image
                  source={require("../../assets/game/characters/healthclues-sprout-rabbit-wave.png")}
                  style={{ width: 54, height: 54 }}
                  contentFit="contain"
                  transition={0}
                />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 11.5, color: "#fde047", letterSpacing: 0.7 }}>
                    {firstLoopStep === "checkin" || introPhase === "go_checkin"
                      ? locale === "en"
                        ? "✨ LUMI · STEP 3: TAP 'QUESTS' TO CHECK IN!"
                        : "✨ LUMI · BƯỚC 3: BẤM 'NHIỆM VỤ' ĐỂ CHECK-IN!"
                      : introPhase === "add_custom"
                        ? locale === "en"
                          ? "✨ LUMI · STEP 2: ADD YOUR OWN HABIT (OPTIONAL)"
                          : "✨ LUMI · BƯỚC 2: THÊM THÓI QUEN MỚI (TÙY CHỌN)"
                        : locale === "en"
                          ? "✨ LUMI · STEP 1: PICK LUMI'S SUGGESTIONS"
                          : "✨ LUMI · BƯỚC 1: CHỌN GỢI Ý CỦA LUMI"}
                  </Text>
                  <Text style={{ fontFamily: fonts.uiSemiBold, fontSize: 13.5, color: "#ffffff", lineHeight: 19 }}>
                    {firstLoopStep === "checkin" || introPhase === "go_checkin"
                      ? locale === "en"
                        ? "Awesome! Now tap the glowing 'Quests' tab below (or the button below) to do your first Check-in for +10 Coins!"
                        : "Tuyệt vời! Giờ bấm vào tab 'Nhiệm Vụ' đang nhấp nháy ở thanh dưới (hoặc nút bên dưới) để Check-in nhận +10 Xu nhé!"
                      : introPhase === "add_custom"
                        ? locale === "en"
                          ? "Want to add a custom habit? Tap the glowing '+ Add Habit' button below, or tap Skip!"
                          : "Bạn muốn tự thêm 1 thói quen riêng không? Bấm nút '+ Thêm Mới' đang nhấp nháy bên dưới, hoặc bấm 'Bỏ qua'!"
                        : locale === "en"
                          ? "Tick the habits Lumi suggested for your goal (or tap Skip to add your own):"
                          : "Tick chọn các thói quen Lumi gợi ý theo vấn đề của bạn (hoặc bấm 'Bỏ qua' để tự thêm):"}
                  </Text>
                </View>
              </View>

              {firstLoopStep === "journey_intro" && introPhase === "pick_lumi" && (
                <View style={{ gap: 8 }}>
                  {introAiLoading ? (
                    <View style={{ paddingVertical: 14, alignItems: "center", gap: 6 }}>
                      <ActivityIndicator color="#fde047" />
                      <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: "#cbd5e1" }}>
                        {locale === "en" ? "Lumi is preparing suggestions..." : "Lumi đang chuẩn bị gợi ý cho bạn..."}
                      </Text>
                    </View>
                  ) : (
                    introAiGoals.map((g) => {
                      const isTicked = !!introSelectedMap[g.goalId];
                      const activeMode = introModeMap[g.goalId] ?? "A";
                      const titleText = locale === "en" ? g.title.en : g.title.vi;
                      const optAText = locale === "en" ? g.optionA.title.en : g.optionA.title.vi;
                      const optBText = locale === "en" ? g.optionB.title.en : g.optionB.title.vi;
                      return (
                        <View
                          key={g.goalId}
                          style={{
                            backgroundColor: isTicked ? "rgba(16, 185, 129, 0.16)" : "rgba(15, 23, 42, 0.45)",
                            borderRadius: 12,
                            borderWidth: 1.5,
                            borderColor: isTicked ? "#34d399" : "rgba(148, 163, 184, 0.3)",
                            padding: 10,
                            gap: 8,
                          }}
                        >
                          <TouchableOpacity
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: isTicked }}
                            onPress={() => {
                              triggerHaptic();
                              setIntroSelectedMap((prev) => ({ ...prev, [g.goalId]: !prev[g.goalId] }));
                            }}
                            style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
                          >
                            <Animated.View
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: 7,
                                borderWidth: 2,
                                borderColor: pulseBorderColor,
                                backgroundColor: isTicked ? "#10b981" : pulseBgColor,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {isTicked && <Check size={14} color="#052e16" strokeWidth={3} />}
                            </Animated.View>
                            <Text style={{ flex: 1, fontFamily: fonts.uiBold, fontSize: 13.5, color: "#f8fafc" }}>
                              {titleText}
                            </Text>
                            <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 11, color: "#fde047" }}>+10 EXP</Text>
                          </TouchableOpacity>

                          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingLeft: 34 }}>
                            <TouchableOpacity
                              onPress={() => {
                                triggerHaptic();
                                setIntroSelectedMap((prev) => ({ ...prev, [g.goalId]: true }));
                                setIntroModeMap((prev) => ({ ...prev, [g.goalId]: "A" }));
                              }}
                              style={{
                                paddingHorizontal: 9,
                                paddingVertical: 4,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: activeMode === "A" ? "#34d399" : "rgba(148,163,184,0.3)",
                                backgroundColor: activeMode === "A" ? "rgba(16,185,129,0.22)" : "transparent",
                              }}
                            >
                              <Text style={{ fontFamily: fonts.uiSemiBold, fontSize: 11.5, color: "#d1fae5" }}>
                                {locale === "en" ? `Starter: ${optAText}` : `Khởi Động: ${optAText}`}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => {
                                triggerHaptic();
                                setIntroSelectedMap((prev) => ({ ...prev, [g.goalId]: true }));
                                setIntroModeMap((prev) => ({ ...prev, [g.goalId]: "B" }));
                              }}
                              style={{
                                paddingHorizontal: 9,
                                paddingVertical: 4,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: activeMode === "B" ? "#fbbf24" : "rgba(148,163,184,0.3)",
                                backgroundColor: activeMode === "B" ? "rgba(251,191,36,0.2)" : "transparent",
                              }}
                            >
                              <Text style={{ fontFamily: fonts.uiSemiBold, fontSize: 11.5, color: "#fef08a" }}>
                                {locale === "en" ? `Boost: ${optBText}` : `Bứt Phá: ${optBText}`}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })
                  )}

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="journey-intro-confirm-lumi-btn"
                      disabled={introSavingSuggestions || introAiLoading}
                      onPress={async () => {
                        triggerSuccessHaptic();
                        setIntroSavingSuggestions(true);
                        try {
                          const existingTitles = new Set(activeGoals.map((g) => g.title.trim().toLowerCase()));
                          const chosen = introAiGoals.filter((g) => introSelectedMap[g.goalId]);
                          for (const g of chosen) {
                            const titleText = locale === "en" ? g.title.en : g.title.vi;
                            if (existingTitles.has(titleText.trim().toLowerCase())) continue;
                            const mode = introModeMap[g.goalId] ?? "A";
                            const opt = mode === "B" ? g.optionB : g.optionA;
                            await addHabit({
                              title: titleText,
                              category: g.category || (locale === "en" ? "Lifestyle" : "Lối Sống"),
                              target: locale === "en" ? opt.title.en : opt.title.vi,
                              unit: locale === "en" ? "daily" : "hằng ngày",
                              daysPerWeek: 7,
                              expValue: 10,
                              description: locale === "en" ? g.relevanceReason.en : g.relevanceReason.vi,
                              evidence: "Lumi Onboarding Suggestion",
                            });
                          }
                          setIntroSkipWarning(null);
                          setIntroPhase("add_custom");
                        } finally {
                          setIntroSavingSuggestions(false);
                        }
                      }}
                      style={{
                        backgroundColor: "#fbbf24",
                        borderRadius: 11,
                        paddingVertical: 10,
                        paddingHorizontal: 14,
                      }}
                    >
                      <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 12.5, color: "#0f172a" }}>
                        {introSavingSuggestions
                          ? (locale === "en" ? "Saving..." : "Đang lưu...")
                          : (locale === "en" ? "Confirm Selected →" : "Xác nhận gợi ý đã chọn →")}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="journey-intro-skip-lumi-btn"
                      onPress={() => {
                        triggerHaptic();
                        setIntroSkipWarning(null);
                        setIntroPhase("add_custom");
                      }}
                      style={{
                        backgroundColor: "rgba(255,255,255,0.08)",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.28)",
                        borderRadius: 11,
                        paddingVertical: 10,
                        paddingHorizontal: 14,
                      }}
                    >
                      <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: "#e2e8f0" }}>
                        {locale === "en" ? "Skip" : "Bỏ qua"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {firstLoopStep === "journey_intro" && introPhase === "add_custom" && (
                <View style={{ gap: 8 }}>
                  {introSkipWarning && (
                    <View
                      style={{
                        backgroundColor: "rgba(245, 158, 11, 0.18)",
                        borderWidth: 1,
                        borderColor: "#f59e0b",
                        borderRadius: 10,
                        padding: 10,
                        gap: 6,
                      }}
                    >
                      <Text style={{ fontFamily: fonts.uiSemiBold, fontSize: 12, color: "#fef3c7", lineHeight: 17 }}>
                        {introSkipWarning}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setIntroSkipWarning(null);
                          setIntroPhase("pick_lumi");
                        }}
                      >
                        <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 12, color: "#fde047" }}>
                          {locale === "en" ? "← Back to Lumi's suggestions" : "← Quay lại chọn gợi ý Lumi"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="journey-intro-skip-add-btn"
                      onPress={() => {
                        triggerHaptic();
                        if (activeGoals.length === 0) {
                          setIntroSkipWarning(
                            locale === "en"
                              ? "You need at least 1 habit to Check-in today (you can delete or edit anytime). Tap '+ Add Habit' below or pick 1 Lumi suggestion!"
                              : "Cần ít nhất 1 thói quen để Check-in hôm nay (sau này bạn xóa/bỏ theo dõi lúc nào cũng được). Hãy bấm '+ Thêm Mới' bên dưới hoặc chọn 1 gợi ý của Lumi nhé!"
                          );
                          return;
                        }
                        setIntroSkipWarning(null);
                        setIntroPhase("go_checkin");
                        void setFirstLoopStep("checkin").then(() => {
                          router.replace("/(game)/world");
                        });
                      }}
                      style={{
                        backgroundColor: "rgba(255,255,255,0.1)",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.32)",
                        borderRadius: 11,
                        paddingVertical: 9,
                        paddingHorizontal: 14,
                      }}
                    >
                      <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: "#f8fafc" }}>
                        {locale === "en" ? "Skip & Go to Check-in →" : "Bỏ qua & Sang Check-in →"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {(firstLoopStep === "checkin" || introPhase === "go_checkin") && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="journey-intro-checkin-btn"
                    onPress={() => {
                      void setFirstLoopStep("checkin").then(() => {
                        router.replace("/(game)/world");
                      });
                    }}
                    style={{
                      backgroundColor: "#fbbf24",
                      borderRadius: 11,
                      paddingVertical: 10,
                      paddingHorizontal: 15,
                    }}
                  >
                    <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 13, color: "#0f172a" }}>
                      {locale === "en" ? "Go to Shortcuts → Quests (+10 Coins) →" : "Mở Lối tắt → Nhiệm Vụ Check-in (+10 Xu) →"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
          {/* Wooden-Brass Adventure Signboard Header with Lumi Crest */}
          <View style={[styles.signboardCard, isCompactViewport && { paddingVertical: 7, gap: 10 }]}>
            <View style={[styles.rivet, styles.rivetTL]} />
            <View style={[styles.rivet, styles.rivetTR]} />
            <View style={[styles.rivet, styles.rivetBL]} />
            <View style={[styles.rivet, styles.rivetBR]} />

            <View
              style={[
                styles.lumiPortraitRing,
                isCompactViewport && { width: 42, height: 42, borderRadius: 21 },
              ]}
            >
              <View style={styles.lumiPortraitGlow} />
              <Image
                source={require("../../assets/game/ui/lumi_fox_clean.png")}
                style={isCompactViewport ? { width: 34, height: 34 } : styles.lumiPortraitImg}
                contentFit="contain"
              />
            </View>

            <View style={styles.signboardTextCol}>
              <Text style={[styles.signboardTitle, isCompactViewport && { fontSize: 15 }]}>
                {locale === "en" ? "Wellness Journey" : "Hành Trình Sống Khỏe"}
              </Text>
              <Text style={styles.signboardQuote} numberOfLines={2}>
                {locale === "en"
                  ? "\"Small, steady daily steps with Lumi ~\""
                  : "\"Từng bước nhỏ vững vàng mỗi ngày cùng Lumi ~\""}
              </Text>
            </View>
          </View>

          {habitToast && (
            <View style={styles.toastBanner}>
              <Check size={14} color={colors.emeraldLight} />
              <Text style={styles.toastBannerText}>{habitToast}</Text>
            </View>
          )}

          {/* 7-Day Winding Rune Trail Card removed per user request — Tổng Kết Tuần Này below covers the 7-day view */}

          {/* Compact Weekly Summary Card */}
          <View style={styles.weeklyCard}>
            <View style={styles.weeklyHeaderRow}>
              <Text style={styles.weeklyTitle}>
                {locale === "en" ? "📊 Weekly Summary" : "📊 Tổng Kết Tuần Này"}
              </Text>
              <TouchableOpacity
                style={styles.shieldPill}
                activeOpacity={0.75}
                disabled={shieldsLeft <= 0}
                onPress={() => {
                  const todayKey = timelineDays.find((d) => d.isToday)?.localDate;
                  if (todayKey && shieldsLeft > 0) {
                    triggerHaptic();
                    void activateRestDay(todayKey);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="use-streak-shield-btn"
              >
                <Text style={styles.shieldPillText}>
                  {locale === "en" ? `🛡 Shield: ${shieldsLeft}/1` : `🛡 Khiên nghỉ: ${shieldsLeft}/1`}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.weeklyRateText}>
              {locale === "en" ? `Maintained: ${maintainedDays}/7 days` : `Duy trì: ${maintainedDays}/7 ngày`}
            </Text>

            <View style={styles.miniChartRow}>
              {timelineDays.map((day) => (
                <View key={`bar-${day.key}`} style={styles.miniBarCol}>
                  <View style={styles.miniBarTrack}>
                    <View
                      style={[
                        styles.miniBarFill,
                        day.completed || day.restDay
                          ? { height: `${Math.max(18, day.pct)}%` }
                          : { height: 4 },
                        day.restDay && styles.miniBarRest,
                        !day.completed && !day.restDay && styles.miniBarEmpty,
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.miniBarLabel,
                      day.isToday && styles.miniBarLabelToday,
                    ]}
                    numberOfLines={1}
                  >
                    {day.isToday ? (locale === "en" ? "Today" : "Nay") : day.label}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.insightBox}>
              <Text style={styles.insightText}>💡 {weeklyInsight}</Text>
            </View>
          </View>

          {loading && !refreshing ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.emeraldLight} />
            </View>
          ) : (
            <>
              {/* Active Goals Section Header */}
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <Text style={styles.sectionTitle}>
                    {locale === "en" ? `Active Habits (${activeGoals.length})` : `Đang Theo Dõi (${activeGoals.length})`}
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  {firstLoopStep === "journey_intro" && introPhase === "add_custom" && (
                    <View
                      style={{
                        backgroundColor: "#fbbf24",
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 999,
                      }}
                    >
                      <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 11, color: "#0f172a" }}>
                        {locale === "en" ? "Tap here 👉" : "Bấm đây 👉"}
                      </Text>
                    </View>
                  )}
                  <View style={{ position: "relative" }}>
                    {firstLoopStep === "journey_intro" && introPhase === "add_custom" && (
                      <Animated.View
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          top: -6,
                          bottom: -6,
                          left: -6,
                          right: -6,
                          borderRadius: 16,
                          borderWidth: 2.5,
                          borderColor: "#fde047",
                          opacity: pulseHaloOpacity,
                          transform: [{ scale: pulseHaloScale }],
                        }}
                      />
                    )}
                    <TouchableOpacity
                      style={[
                        styles.addPlaqueBtn,
                        firstLoopStep === "journey_intro" && introPhase === "add_custom" && {
                          borderColor: "#fde047",
                          borderWidth: 2,
                          backgroundColor: "rgba(251, 191, 36, 0.22)",
                          shadowColor: "#fbbf24",
                          shadowOffset: { width: 0, height: 0 },
                          shadowOpacity: 0.85,
                          shadowRadius: 10,
                          elevation: 8,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={locale === "en" ? "Add new habit" : "Thêm mới"}
                      activeOpacity={0.82}
                      onPress={() => {
                        triggerHaptic();
                        setModalVisible(true);
                      }}
                    >
                      <Plus size={13} color="#fef08a" />
                      <Text style={styles.addPlaqueBtnText}>{locale === "en" ? "Add Habit" : "Thêm Mới"}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Active Guild Charter Cards */}
              {activeGoals.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    {locale === "en"
                      ? "No habits currently tracked. Tap '+ Add Habit' or explore presets below!"
                      : "Chưa có mục tiêu nào đang theo dõi. Bấm \"Thêm Mới\" hoặc kích hoạt bên dưới!"}
                  </Text>
                </View>
              ) : (
                <View
                  style={[
                    styles.chartersList,
                    firstLoopStep === "journey_intro" &&
                      introPhase === "add_custom" && { opacity: 0.45 },
                  ]}
                  pointerEvents={
                    firstLoopStep === "journey_intro" && introPhase === "add_custom"
                      ? "none"
                      : "auto"
                  }
                >
                  {activeGoals.map((rawGoal, index) => {
                    const goal = getLocalizedGoal(rawGoal, locale);
                    const isLoreOpen = !!expandedLore[goal.id];
                    return (
                      <View key={goal.id || index} style={styles.charterCard}>
                        <View style={styles.charterRow}>
                          {/* Left Medallion with Floating +EXP Crest */}
                          <View style={styles.charterMedallionWrap}>
                            <View style={styles.charterMedallionRing}>
                              <HabitIconBox category={goal.category} title={goal.title} size={38} />
                            </View>
                            <View style={styles.floatingExpTag}>
                              <Text style={styles.floatingExpText}>+{goal.expValue || 10}</Text>
                            </View>
                          </View>

                          {/* Middle Title + Sub-meta */}
                          <View style={styles.charterTextCol}>
                            <Text style={styles.charterTitle} numberOfLines={2}>
                              {goal.title}
                            </Text>
                            <Text style={styles.charterSub} numberOfLines={2}>
                              {goal.daysPerWeek || 7} {locale === "en" ? "days/wk" : "ngày/tuần"} ·{" "}
                              {(() => {
                                const t = locale === "en" && goal.target === "Hằng ngày" ? "Daily" : goal.target;
                                const u = locale === "en" && goal.unit === "lần/ngày" ? "times/day" : goal.unit;
                                if ((!t || t === "Hằng ngày" || t === "Daily") && (u === "lần/ngày" || u === "times/day")) {
                                  return locale === "en" ? "Daily" : "Hằng ngày";
                                }
                                return `${t || (locale === "en" ? "Daily" : "Đều đặn")} ${u || ""}`.trim();
                              })()}
                            </Text>
                            <TouchableOpacity
                              accessibilityRole="button"
                              accessibilityLabel={`habit-reminder-${goal.id}`}
                              onPress={() => {
                                triggerHaptic();
                                openReminderPicker(goal.id, goal.title);
                              }}
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 4,
                                alignSelf: "flex-start",
                                marginTop: 4,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: 999,
                                backgroundColor: habitReminders[goal.id]
                                  ? "rgba(16, 185, 129, 0.2)"
                                  : "rgba(255, 255, 255, 0.06)",
                                borderWidth: 1,
                                borderColor: habitReminders[goal.id]
                                  ? "rgba(52, 211, 153, 0.65)"
                                  : "rgba(203, 213, 225, 0.25)",
                              }}
                            >
                              <Bell
                                size={11}
                                color={habitReminders[goal.id] ? "#6ee7b7" : colors.textSecondary}
                              />
                              <Text
                                style={{
                                  fontFamily: fonts.uiBold,
                                  fontSize: 10.5,
                                  color: habitReminders[goal.id] ? "#6ee7b7" : colors.textSecondary,
                                }}
                              >
                                {habitReminders[goal.id]
                                  ? (locale === "en" ? `Remind ${habitReminders[goal.id]}` : `Nhắc ${habitReminders[goal.id]}`)
                                  : (locale === "en" ? "Set reminder" : "Đặt giờ nhắc")}
                              </Text>
                            </TouchableOpacity>
                          </View>

                          {/* Compact Right Action Cluster: Info + Bỏ theo dõi */}
                          <View style={styles.charterActionsCol}>
                            <TouchableOpacity
                              style={styles.charterInfoBtn}
                              onPress={() =>
                                setExpandedLore((prev) => ({ ...prev, [goal.id]: !prev[goal.id] }))
                              }
                              accessibilityRole="button"
                              accessibilityLabel={
                                locale === "en" ? `Info ${goal.title}` : `Thông tin ${goal.title}`
                              }
                              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                              <Info
                                size={14}
                                color={isLoreOpen ? colors.emeraldLight : colors.textSecondary}
                              />
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.archivePlaqueBtn}
                              accessibilityRole="button"
                              accessibilityLabel={locale === "en" ? `Unfollow ${goal.title}` : `Bỏ theo dõi ${goal.title}`}
                              activeOpacity={0.78}
                              disabled={firstLoopStep === "journey_intro" && introPhase === "add_custom"}
                              onPress={() => {
                                triggerHaptic();
                                toggleGoalStatus(goal.id, "saved_for_later");
                              }}
                            >
                              <Text style={styles.archivePlaqueText}>{locale === "en" ? "Unfollow" : "Bỏ theo dõi"}</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        {isLoreOpen && (
                          <View style={styles.charterLoreDrawer}>
                            {goal.description && (
                              <Text style={styles.charterLoreDesc}>{goal.description}</Text>
                            )}
                            {goal.evidence && (
                              <View style={styles.charterEvidenceRow}>
                                <BookOpen size={10} color={colors.emeraldLight} />
                                <Text style={styles.charterEvidenceText}>{goal.evidence}</Text>
                              </View>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Bottom Collapsible Wooden Drawer: Đã Lưu Xem Sau */}
              <View style={styles.savedDrawerWrapper}>
                <TouchableOpacity
                  style={styles.savedDrawerHeader}
                  accessibilityRole="button"
                  accessibilityLabel={locale === "en" ? "Unfollowed Habits" : "Đã Bỏ Theo Dõi"}
                  activeOpacity={0.8}
                  onPress={() => setSavedExpandedManual((v) => !v)}
                >
                  <View style={styles.savedHeaderLeft}>
                    <Scroll size={14} color="#d4a84f" />
                    <Text style={styles.savedDrawerTitle}>
                      {locale === "en" ? `Unfollowed Habits (${savedGoals.length})` : `Đã Bỏ Theo Dõi (${savedGoals.length})`}
                    </Text>
                  </View>
                  {isSavedDrawerOpen ? (
                    <ChevronUp size={15} color="#d4a84f" />
                  ) : (
                    <ChevronDown size={15} color="#d4a84f" />
                  )}
                </TouchableOpacity>

                {isSavedDrawerOpen && (
                  <View style={styles.savedDrawerBody}>
                    {savedGoals.length === 0 ? (
                      <Text style={styles.savedEmptyHint}>
                        {locale === "en"
                          ? "Unfollowed habits are kept here so you can reactivate them anytime."
                          : "Các thói quen đã bỏ theo dõi sẽ nằm tại đây để bạn có thể kích hoạt lại bất cứ lúc nào."}
                      </Text>
                    ) : (
                      savedGoals.map((rawGoal, index) => {
                        const goal = getLocalizedGoal(rawGoal, locale);
                        return (
                          <View key={goal.id || index} style={styles.savedGoalRow}>
                            <HabitIconBox category={goal.category} title={goal.title} size={32} />
                            <View style={styles.savedGoalMeta}>
                              <Text style={styles.savedGoalTitle} numberOfLines={1}>
                                {goal.title}
                              </Text>
                              <Text style={styles.savedGoalSub}>
                                {goal.category} · +{goal.expValue || 10} EXP
                              </Text>
                            </View>
                            <TouchableOpacity
                              style={styles.activateGoalBtn}
                              accessibilityRole="button"
                              accessibilityLabel={
                                locale === "en" ? `Activate ${goal.title}` : `Kích hoạt ${goal.title}`
                              }
                              onPress={() => {
                                triggerSuccessHaptic();
                                toggleGoalStatus(goal.id, "active");
                              }}
                            >
                              <Text style={styles.activateGoalBtnText}>
                                {locale === "en" ? "Activate" : "Kích hoạt"}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })
                    )}
                  </View>
                )}
              </View>

              {/* Subtle Safety Disclaimer */}
              <View style={styles.disclaimerFootnote}>
                <AlertCircle size={12} color="#64748b" />
                <Text style={styles.disclaimerFootnoteText}>
                  {locale === "en"
                    ? "Disclaimer: Lifestyle wellness guidance based on ACR & BMJ recommendations; does not substitute clinical physician advice."
                    : "Khuyến cáo: Các mục tiêu mang tính định hướng lối sống dựa trên khuyến cáo ACR & BMJ, không thay thế tư vấn bác sĩ."}
                </Text>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Add Habit Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { width: "100%", maxWidth: 390, alignSelf: "center" }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleRow}>
                <Image
                  source={require("../../assets/game/characters/healthclues-sprout-rabbit-wave.png")}
                  style={styles.modalLumiImg}
                  contentFit="contain"
                />
                <View>
                  <Text style={styles.modalTitle}>{locale === "en" ? "Add New Habit" : "Thêm Thói Quen Mới"}</Text>
                  <Text style={styles.modalSub}>{locale === "en" ? "Set a healthy goal with Lumi" : "Cùng Lumi thiết lập mục tiêu khỏe mạnh"}</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              <View
                style={{
                  backgroundColor: "rgba(16, 185, 129, 0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(52, 211, 153, 0.35)",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: spacing.md,
                }}
              >
                <Text style={{ fontFamily: fonts.uiSemiBold, fontSize: 13, color: "#d1fae5", lineHeight: 19 }}>
                  {locale === "en"
                    ? "Add a personal habit so Lumi can accompany and remind you every day!"
                    : "Bạn có thể thêm mới thói quen để Lumi đồng hành và nhắc nhở cùng bạn mỗi ngày nhé!"}
                </Text>
              </View>

              <Text style={styles.inputLabel}>
                {locale === "en" ? "Enter the habit you want to practice *" : "Nhập thói quen bạn muốn rèn luyện *"}
              </Text>
              <TextInput
                style={[styles.textInput, { minHeight: 48, fontSize: 14 }]}
                placeholder={
                  locale === "en"
                    ? "e.g. Run 5 km daily"
                    : "Ví dụ: Ngày chạy bộ 5 km"
                }
                placeholderTextColor="rgba(255,255,255,0.45)"
                value={newTitle}
                onChangeText={setNewTitle}
                returnKeyType="done"
              />

              <Text style={styles.inputLabel}>{locale === "en" ? "Habit category" : "Nhóm thói quen"}</Text>
              <View style={styles.pillSelectorRow}>
                {(locale === "en"
                  ? ["Nutrition", "Movement", "Sleep", "Lifestyle"]
                  : ["Dinh Dưỡng", "Vận Động", "Giấc Ngủ", "Lối Sống"]
                ).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.choicePill,
                      newCategory === cat && styles.choicePillActive,
                    ]}
                    onPress={() => {
                      triggerHaptic();
                      setNewCategory(cat);
                    }}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        newCategory === cat && styles.choicePillTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {habitFormError && (
                <Text style={styles.habitErrorText}>{habitFormError}</Text>
              )}

              <TouchableOpacity
                style={styles.submitModalBtn}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="save-custom-habit-btn"
                onPress={handleSaveHabit}
                disabled={adding}
              >
                {adding ? (
                  <ActivityIndicator size="small" color="#042f2e" />
                ) : (
                  <>
                    <Check size={18} color="#042f2e" />
                    <Text style={styles.submitModalBtnText}>
                      {pickLocale(locale, JOURNEY_SCREEN_TEXT.saveHabitBtn)}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {firstLoopStep === "journey_intro" && (
                <TouchableOpacity
                  style={{
                    marginTop: 10,
                    paddingVertical: 11,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.28)",
                    alignItems: "center",
                  }}
                  accessibilityRole="button"
                  onPress={() => {
                    if (activeGoals.length === 0) {
                      setHabitFormError(
                        locale === "en"
                          ? "Please add at least 1 habit before Check-in!"
                          : "Bạn cần thêm ít nhất 1 thói quen để có việc Check-in hôm nay!"
                      );
                      return;
                    }
                    setModalVisible(false);
                    setIntroSkipWarning(null);
                    setIntroPhase("go_checkin");
                    void setFirstLoopStep("checkin").then(() => {
                      router.replace("/(game)/world");
                    });
                  }}
                >
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: 13, color: "#e2e8f0" }}>
                    {locale === "en" ? "Skip & Go to Check-in →" : "Bỏ qua & Sang Check-in →"}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ExpGain
        visible={expNotice.visible}
        amount={expNotice.amount}
        onComplete={() => setExpNotice((prev) => ({ ...prev, visible: false }))}
      />

      {/* Per-Habit Reminder Time Picker Modal */}
      <Modal
        visible={!!reminderPickerTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setReminderPickerTarget(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(2, 12, 10, 0.78)",
            justifyContent: "center",
            alignItems: "center",
            padding: 18,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 380,
              backgroundColor: "#0c241d",
              borderRadius: 20,
              borderWidth: 1.5,
              borderColor: "rgba(251, 191, 36, 0.7)",
              padding: 16,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                <Bell size={16} color="#6ee7b7" />
                <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 15, color: "#fef08a" }}>
                  {locale === "en" ? "Set Habit Reminder" : "Chọn Giờ Nhắc Nhở"}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setReminderPickerTarget(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={18} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            {reminderPickerTarget && (
              <Text style={{ fontFamily: fonts.uiSemiBold, fontSize: 13, color: "#e2e8f0" }} numberOfLines={2}>
                {reminderPickerTarget.title}
              </Text>
            )}

            {/* Hour : Minute Steppers */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                backgroundColor: "rgba(6, 20, 16, 0.9)",
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "rgba(52, 211, 153, 0.35)",
                paddingVertical: 12,
              }}
            >
              <View style={{ alignItems: "center", gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setPickerHour((h) => (h + 1) % 24)}
                  style={{ paddingHorizontal: 14, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <ChevronUp size={16} color="#fef08a" />
                </TouchableOpacity>
                <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 28, color: "#ffffff", minWidth: 44, textAlign: "center" }}>
                  {String(pickerHour).padStart(2, "0")}
                </Text>
                <TouchableOpacity
                  onPress={() => setPickerHour((h) => (h + 23) % 24)}
                  style={{ paddingHorizontal: 14, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <ChevronDown size={16} color="#fef08a" />
                </TouchableOpacity>
              </View>

              <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 26, color: "#fbbf24" }}>:</Text>

              <View style={{ alignItems: "center", gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setPickerMinute((m) => (m + 5) % 60)}
                  style={{ paddingHorizontal: 14, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <ChevronUp size={16} color="#fef08a" />
                </TouchableOpacity>
                <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 28, color: "#ffffff", minWidth: 44, textAlign: "center" }}>
                  {String(pickerMinute).padStart(2, "0")}
                </Text>
                <TouchableOpacity
                  onPress={() => setPickerMinute((m) => (m + 55) % 60)}
                  style={{ paddingHorizontal: 14, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <ChevronDown size={16} color="#fef08a" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Presets */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7, justifyContent: "center" }}>
              {HABIT_REMINDER_PRESETS.map((preset) => {
                const formattedCurrent = `${String(pickerHour).padStart(2, "0")}:${String(pickerMinute).padStart(2, "0")}`;
                const active = formattedCurrent === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => {
                      const [h, m] = preset.split(":").map(Number);
                      setPickerHour(h);
                      setPickerMinute(m);
                    }}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? "#fbbf24" : "rgba(52, 211, 153, 0.35)",
                      backgroundColor: active ? "rgba(251, 191, 36, 0.2)" : "rgba(255,255,255,0.05)",
                    }}
                  >
                    <Text style={{ fontFamily: fonts.uiBold, fontSize: 12, color: active ? "#fef08a" : "#cbd5e1" }}>
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Actions */}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
              {reminderPickerTarget && habitReminders[reminderPickerTarget.id] && (
                <TouchableOpacity
                  onPress={() => void saveHabitReminder(reminderPickerTarget.id, reminderPickerTarget.title, null)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 11,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "rgba(248, 113, 113, 0.55)",
                    backgroundColor: "rgba(239, 68, 68, 0.14)",
                  }}
                >
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: "#fca5a5" }}>
                    {locale === "en" ? "Turn off" : "Tắt nhắc"}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  if (!reminderPickerTarget) return;
                  const chosen = `${String(pickerHour).padStart(2, "0")}:${String(pickerMinute).padStart(2, "0")}`;
                  void saveHabitReminder(reminderPickerTarget.id, reminderPickerTarget.title, chosen);
                }}
                style={{
                  flex: 1,
                  backgroundColor: "#10b981",
                  borderRadius: 12,
                  paddingVertical: 11,
                  alignItems: "center",
                }}
              >
                <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 13.5, color: "#042f2e" }}>
                  {locale === "en"
                    ? `Save (${String(pickerHour).padStart(2, "0")}:${String(pickerMinute).padStart(2, "0")})`
                    : `Lưu giờ nhắc (${String(pickerHour).padStart(2, "0")}:${String(pickerMinute).padStart(2, "0")})`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#04120e",
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 110,
    alignItems: "center",
  },
  pageContainer: {
    width: "100%",
    maxWidth: 520,
    gap: 11,
  },
  // Lumi Signboard Header
  signboardCard: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#14211b",
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: "#a37e3c",
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 5,
  },
  rivet: {
    position: "absolute",
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#d4a84f",
    opacity: 0.85,
  },
  rivetTL: { top: 6, left: 6 },
  rivetTR: { top: 6, right: 6 },
  rivetBL: { bottom: 6, left: 6 },
  rivetBR: { bottom: 6, right: 6 },
  lumiPortraitRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#092b20",
    borderWidth: 2,
    borderColor: "#d4a84f",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  lumiPortraitGlow: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(52, 211, 153, 0.2)",
  },
  lumiPortraitImg: {
    width: 44,
    height: 44,
  },
  signboardTextCol: {
    flex: 1,
    gap: 2,
  },
  signboardTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    color: "#fde047",
    letterSpacing: -0.2,
  },
  signboardQuote: {
    fontSize: 11.5,
    color: "#cbd5e1",
    fontStyle: "italic",
    lineHeight: 15,
  },
  toastBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.45)",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  toastBannerText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.emeraldLight,
    flex: 1,
  },
  // 7-Day Winding Rune Trail Card
  trailCard: {
    backgroundColor: "#09241c",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#9c783b",
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 14,
    alignItems: "center",
  },
  trailTitleTag: {
    backgroundColor: "#14352a",
    borderWidth: 1,
    borderColor: "#d4a84f",
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 3,
    marginBottom: 10,
  },
  trailTitleTagText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#fef08a",
    letterSpacing: 0.3,
  },
  trailPathContainer: {
    width: "100%",
    position: "relative",
    paddingVertical: 6,
    justifyContent: "center",
  },
  trailCurveSvg: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 48,
    width: "100%",
  },
  trailNodesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  trailNodeWrap: {
    flex: 1,
    alignItems: "center",
    gap: 5,
  },
  runeStoneOrb: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#15231e",
    borderWidth: 1.5,
    borderColor: "#8c6d37",
    alignItems: "center",
    justifyContent: "center",
  },
  runeStoneOrbDone: {
    backgroundColor: "#0f7657",
    borderColor: "#34d399",
  },
  runeStoneOrbToday: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#34d399",
    borderWidth: 2,
    borderColor: "#fde047",
    shadowColor: "#fde047",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 8,
    elevation: 6,
  },
  runeStoneNum: {
    fontFamily: fonts.uiBold,
    fontSize: 11,
    fontWeight: "800",
    color: "#cbd5e1",
  },
  runeDayLabel: {
    fontFamily: fonts.uiSemiBold,
    fontSize: 10.5,
    fontWeight: "600",
    color: "#94a3b8",
  },
  runeDayLabelDone: {
    color: "#6ee7b7",
    fontWeight: "700",
  },
  runeDayLabelToday: {
    color: "#fde047",
    fontWeight: "900",
  },
  loadingBox: {
    paddingVertical: spacing.xxxl,
    alignItems: "center",
  },
  // Active Goals Header & Add Plaque
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sectionTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#f8fafc",
  },
  addPlaqueBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#3e2e16",
    borderWidth: 1.5,
    borderColor: "#d4a84f",
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 10,
  },
  addPlaqueBtnText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#fef08a",
  },
  emptyCard: {
    backgroundColor: "#0a2019",
    borderRadius: 14,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "#8c6d37",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
  // Guild Charter Cards
  chartersList: {
    gap: 8,
  },
  charterCard: {
    backgroundColor: "#0a2019",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#8c6d37",
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 6,
  },
  charterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  charterMedallionWrap: {
    position: "relative",
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  charterMedallionRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#051410",
    borderWidth: 1.5,
    borderColor: "#d4a84f",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  floatingExpTag: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#422c0c",
    borderWidth: 1,
    borderColor: "#fde047",
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  floatingExpText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 10,
    fontWeight: "900",
    color: "#fef08a",
  },
  charterTextCol: {
    flex: 1,
    gap: 2,
  },
  charterTitle: {
    fontFamily: fonts.uiBold,
    fontSize: 14,
    fontWeight: "700",
    color: "#fefce8",
    lineHeight: 19,
  },
  charterSub: {
    fontFamily: fonts.ui,
    fontSize: 11.5,
    color: "#94a3b8",
    lineHeight: 15.5,
  },
  charterActionsCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  charterInfoBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  archivePlaqueBtn: {
    backgroundColor: "#2d2415",
    borderWidth: 1,
    borderColor: "#a37e3c",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  archivePlaqueText: {
    fontFamily: fonts.uiBold,
    fontSize: 11,
    fontWeight: "700",
    color: "#fef08a",
  },
  charterLoreDrawer: {
    borderTopWidth: 1,
    borderTopColor: "rgba(212, 168, 79, 0.2)",
    paddingTop: 6,
    gap: 3,
  },
  charterLoreDesc: {
    fontFamily: fonts.ui,
    fontSize: 12,
    color: "#cbd5e1",
    lineHeight: 16.5,
  },
  charterEvidenceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  charterEvidenceText: {
    fontFamily: fonts.uiSemiBold,
    fontSize: 11,
    fontWeight: "600",
    color: colors.emeraldLight,
  },
  // Collapsible Bottom Wooden Drawer: Đã Lưu Xem Sau
  savedDrawerWrapper: {
    backgroundColor: "#14201b",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#8c6d37",
    overflow: "hidden",
  },
  savedDrawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  savedHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  savedDrawerTitle: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#fef08a",
  },
  savedDrawerBody: {
    borderTopWidth: 1,
    borderTopColor: "rgba(212, 168, 79, 0.25)",
    padding: 10,
    gap: 8,
    backgroundColor: "#0a1914",
  },
  savedEmptyHint: {
    fontSize: 11,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 16,
  },
  savedGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(16, 42, 34, 0.8)",
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  savedGoalMeta: {
    flex: 1,
  },
  savedGoalTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  savedGoalSub: {
    fontFamily: fonts.ui,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  activateGoalBtn: {
    backgroundColor: "rgba(16, 185, 129, 0.2)",
    borderWidth: 1,
    borderColor: colors.emeraldLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  activateGoalBtnText: {
    fontFamily: fonts.uiBold,
    fontSize: 11,
    fontWeight: "800",
    color: colors.emeraldLight,
  },
  disclaimerFootnote: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 4,
    alignItems: "center",
    marginTop: 2,
  },
  disclaimerFootnoteText: {
    fontFamily: fonts.ui,
    fontSize: 11,
    color: "#64748b",
    lineHeight: 15,
    flex: 1,
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#071f1a",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.md,
    maxHeight: "88%",
    borderWidth: 1,
    borderColor: "#10b981",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  modalHeaderTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  modalLumiImg: {
    width: 36,
    height: 36,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ffffff",
  },
  modalSub: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalScroll: {
    marginTop: 4,
  },
  fieldHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  fieldSectionHeading: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 11.5,
    fontWeight: "800",
    color: "#fef08a",
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  presetsContainer: {
    gap: 6,
  },
  presetPill: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderRadius: radius.md,
    padding: 10,
  },
  presetPillRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  presetTitleText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#ffffff",
    flex: 1,
    marginRight: 8,
  },
  presetExpText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: colors.gold,
  },
  presetCategoryText: {
    fontSize: 10.5,
    color: colors.emeraldLight,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.textSecondary,
    marginBottom: 4,
    marginTop: 6,
  },
  textInput: {
    backgroundColor: "#061814",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.4)",
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#ffffff",
  },
  pillSelectorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 4,
  },
  choicePill: {
    backgroundColor: "#061814",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.full,
  },
  choicePillActive: {
    backgroundColor: "#10b981",
    borderColor: "#fef08a",
  },
  choicePillText: {
    fontSize: 11.5,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  choicePillTextActive: {
    color: "#042f2e",
    fontWeight: "800",
  },
  targetRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  habitErrorText: {
    color: "#fda4af",
    fontSize: 11.5,
    fontWeight: "700",
    marginTop: 8,
  },
  submitModalBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#10b981",
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: "#fef08a",
    paddingVertical: 14,
    marginTop: spacing.md,
    marginBottom: spacing.xxl,
  },
  submitModalBtnText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#042f2e",
    letterSpacing: 0.3,
  },
  aiSuggestTriggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderWidth: 1,
    borderColor: "#34d399",
    borderRadius: radius.md,
    paddingVertical: 9,
    marginBottom: 10,
  },
  aiSuggestTriggerText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#fef08a",
  },
  aiPresetsBox: {
    marginBottom: 10,
  },
  runeStoneOrbRest: {
    backgroundColor: "rgba(234, 179, 8, 0.22)",
    borderColor: "#facc15",
  },
  runeStoneOrbSelected: {
    borderColor: "#ffffff",
    borderWidth: 2.5,
  },
  runeMoodTiny: {
    fontSize: 10.5,
    marginTop: -2,
  },
  dayDetailCard: {
    marginTop: 12,
    backgroundColor: "rgba(11, 22, 34, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.35)",
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  dayDetailTitle: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#fef08a",
    marginBottom: 2,
  },
  dayDetailLine: {
    fontSize: 12,
    color: "#e2e8f0",
    lineHeight: 17,
  },
  dayDetailEmptyWrap: {
    gap: 6,
  },
  useShieldBtn: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(250, 204, 21, 0.16)",
    borderWidth: 1,
    borderColor: "#facc15",
    borderRadius: 9,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  useShieldBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#fef08a",
  },
  weeklyCard: {
    backgroundColor: "rgba(15, 32, 28, 0.92)",
    borderWidth: 1.5,
    borderColor: "rgba(212, 168, 79, 0.45)",
    borderRadius: 16,
    padding: 13,
    marginBottom: 12,
    gap: 8,
  },
  weeklyHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  weeklyTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#fef08a",
  },
  shieldPill: {
    backgroundColor: "rgba(250, 204, 21, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(250, 204, 21, 0.45)",
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  shieldPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#fde047",
  },
  weeklyRateText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#a7f3d0",
  },
  miniChartRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 60,
    paddingHorizontal: 6,
    gap: 8,
  },
  miniBarCol: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
  },
  miniBarTrack: {
    width: 14,
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    backgroundColor: "rgba(148, 163, 184, 0.06)",
    borderRadius: 999,
    overflow: "hidden",
  },
  miniBarFill: {
    width: "100%",
    backgroundColor: "#34d399",
    borderRadius: 999,
  },
  miniBarRest: {
    backgroundColor: "#facc15",
  },
  miniBarEmpty: {
    backgroundColor: "rgba(148, 163, 184, 0.35)",
  },
  miniBarLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#94a3b8",
  },
  miniBarLabelToday: {
    color: "#fde047",
    fontWeight: "800",
  },
  insightBox: {
    backgroundColor: "rgba(11, 22, 34, 0.72)",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  insightText: {
    fontSize: 12,
    color: "#e2e8f0",
    lineHeight: 17,
  },
});
