import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  ImageBackground,
  TextInput,
  DeviceEventEmitter,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { setFirstLoopStep } from "@/modules/tour/firstLoopService";
import { Image } from "expo-image";
import * as ExpoHaptics from "expo-haptics";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
  LogIn,
  Lock,
  Compass,
  Plus,
  RefreshCw,
  ScrollText,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { colors, fonts, spacing, radius } from "@/theme";
import type { MobileWellnessGoal } from "@/hooks/useWorld";
import {
  AUDIO_STATE_EVENT,
  DEFAULT_AUDIO_SETTINGS,
  GameAudioSettings,
  loadAudioSettings,
  playSfx,
  unlockAndStartBgm,
  updateAudioSettings,
} from "@/services/gameAudio";
import {
  AdvisorProviderStatus,
  AiSuggestedGoal,
  FactorOption,
  HEALTH_CONCERNS,
  MobileHealthProfile,
  SPECIAL_FACTOR_CHOICES,
  buildActiveGoalsFromSelection,
  buildDiscoveryProfile,
  buildLocalPersonalizedGoals,
  completeMobileOnboarding,
  fetchAdaptiveStep2Question,
  getAdaptiveStep2Question,
  getFactorsForConcerns,
  requestWellnessAdvisor,
} from "@/services/onboarding";
import { playDolphinChirp, playDolphinGiggle } from "@/modules/audio/dolphinAudio";
import { MascotSprout } from "@/modules/mascot/MascotSprout";
import { LumiForestRescueScene } from "@/modules/story/LumiForestRescueScene";
import { getStoryState } from "@/modules/story/storyState";
import { t, useLocale, setLocale as setGlobalLocale } from "@/localization";

// expo-haptics intentionally has no web implementation; keep interaction feedback native-only
// without producing browser runtime errors during the web/mobile preview.
const Haptics =
  Platform.OS === "web"
    ? { ...ExpoHaptics, impactAsync: async () => undefined, notificationAsync: async () => undefined }
    : ExpoHaptics;

function OnboardingStepTrail({
  activeStep,
  locale,
}: {
  activeStep: 1 | 2;
  locale: "vi" | "en";
}) {
  const steps = [
    { num: 1, label: locale === "vi" ? "1. Khám phá" : "1. Discover" },
    { num: 2, label: locale === "vi" ? "2. Vào Thế Giới" : "2. Enter World" },
  ] as const;

  return (
    <View style={styles.stepTrailBar} accessibilityLabel={`onboarding-step-trail-${activeStep}`}>
      {steps.map((item, idx) => {
        const isDone = item.num < activeStep;
        const isActive = item.num === activeStep;
        return (
          <React.Fragment key={item.num}>
            <View
              style={[
                styles.stepTrailPill,
                isActive && styles.stepTrailPillActive,
                isDone && styles.stepTrailPillDone,
              ]}
            >
              {isDone && <Check size={11} color="#6ee7b7" />}
              <Text
                numberOfLines={1}
                style={[
                  styles.stepTrailText,
                  isActive && styles.stepTrailTextActive,
                  isDone && styles.stepTrailTextDone,
                ]}
              >
                {item.label}
              </Text>
            </View>
            {idx < steps.length - 1 && <View style={styles.stepTrailConnector} />}
          </React.Fragment>
        );
      })}
    </View>
  );
}

type QuizStep = "welcome" | "story_intro" | "quest_choice" | "mascot_welcome" | "discovery" | "plan" | "mascot_ready";
type MascotMood = "idle" | "talk" | "sad" | "wave" | "laugh" | "sulk";

const MASCOT_SPRITES = {
  idle: require("../../assets/game/characters/healthclues-sprout-rabbit-idle.png"),
  talk: require("../../assets/game/characters/healthclues-sprout-rabbit-talk.png"),
  sad: require("../../assets/game/characters/healthclues-sprout-rabbit-sad.png"),
  wave: require("../../assets/game/characters/healthclues-sprout-rabbit-wave.png"),
  laugh: require("../../assets/game/characters/healthclues-sprout-rabbit-laugh.png"),
  sulk: require("../../assets/game/characters/healthclues-sprout-rabbit-sulk.png"),
} as const;

const QUICK_DISCOVERY_CHOICES = [
  { id: "life_change", labelVi: "Thay đổi cuộc sống & Vượt qua trì hoãn", labelEn: "Transform Life & Beat Procrastination", icon: "✨" },
  { id: "energy", labelVi: "Hết uể oải & Nâng năng lượng, tập trung", labelEn: "Boost Energy & Daily Focus", icon: "🔋" },
  { id: "sleep", labelVi: "Ngủ ngon & Hồi phục sâu", labelEn: "Deep Sleep & Recovery", icon: "🌙" },
  { id: "stress", labelVi: "Giảm stress, lo âu & Cân bằng cảm xúc", labelEn: "Relieve Stress & Emotional Balance", icon: "🧘" },
  { id: "self_discovery", labelVi: "Tìm hiểu bản thân & Định hướng nhịp sống", labelEn: "Self-Discovery & Life Rhythm", icon: "🔮" },
  { id: "vitality", labelVi: "Giảm đau mỏi, Giữ dáng & Ăn uống lành", labelEn: "Posture, Fitness & Clean Eating", icon: "💪" },
  { id: "health_metrics", labelVi: "Theo dõi chỉ số & Vấn đề sức khỏe riêng", labelEn: "Track Metrics & Specific Health", icon: "🩺" },
] as const;

function HealthCluesMascot({
  mood,
  onPress,
  accessibilityLabel,
  compact = false,
}: {
  mood: MascotMood;
  onPress?: () => void;
  accessibilityLabel: string;
  compact?: boolean;
}) {
  const floatY = useSharedValue(0);
  const tapScale = useSharedValue(0);
  const breatheScale = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-7, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1300, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [floatY]);

  useEffect(() => {
    breatheScale.value = withRepeat(
      withSequence(withTiming(0.035, { duration: 950, easing: Easing.inOut(Easing.ease) }), withTiming(0, { duration: 950, easing: Easing.inOut(Easing.ease) })),
      -1,
      true
    );
  }, [breatheScale]);

  useEffect(() => {
    tilt.value = withTiming(mood === "sad" ? -2 : mood === "sulk" ? -4 : mood === "laugh" ? 3 : mood === "wave" ? 1.4 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [mood, tilt]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: floatY.value },
      { scale: 1 + tapScale.value + breatheScale.value },
      { rotate: `${tilt.value}deg` },
      { perspective: 700 },
      { rotateY: `${tilt.value * 2.4}deg` },
    ],
  }));

  const handlePress = () => {
    tapScale.value = withSequence(
      withTiming(0.055, { duration: 85 }),
      withTiming(-0.025, { duration: 110 }),
      withTiming(0, { duration: 180 })
    );
    onPress?.();
  };

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.94 : 1}
      onPress={onPress ? handlePress : undefined}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[styles.mascotTouchTarget, compact && styles.mascotTouchTargetCompact]}
    >
      <Animated.View style={[styles.mascotMotionWrap, compact && styles.mascotMotionWrapCompact, animatedStyle]}>
        <Image source={MASCOT_SPRITES[mood]} style={styles.mascotSprite} contentFit="contain" />
      </Animated.View>
    </TouchableOpacity>
  );
}

export default function OnboardingQuizScreen() {
  const router = useRouter();
  const [step, setStep] = useState<QuizStep>("welcome");
  const [selectedQuest, setSelectedQuest] = useState<string>("healthclues-realm");
  const { locale } = useLocale();
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [mascotMood, setMascotMood] = useState<MascotMood>("talk");
  const [mascotHint, setMascotHint] = useState<string | null>(null);
  const mascotResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mascotTapCount = useRef(0);

  // Two-step Adaptive Health Discovery (1:1 parity with Web HealthCluesGoalFirstDiscovery)
  const [discoveryScreen, setDiscoveryScreen] = useState<1 | 2>(1);
  const [selectedConcerns, setSelectedConcerns] = useState<string[]>([]);
  const [primaryConcernId, setPrimaryConcernId] = useState<string>("");
  const [concernNote, setConcernNote] = useState<string>("");
  const [selectedFactors, setSelectedFactors] = useState<string[]>([]);
  const [factorNote, setFactorNote] = useState<string>("");
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);

  // AI Advisor & Personalized Plan Builder state (1:1 parity with Web WellnessPlanBuilder)
  const [builtProfile, setBuiltProfile] = useState<MobileHealthProfile | null>(null);
  const [requestQuestId, setRequestQuestId] = useState<string>("health-concern");
  const [advisorLoading, setAdvisorLoading] = useState<boolean>(false);
  const [providerStatus, setProviderStatus] = useState<AdvisorProviderStatus>("GEMINI_AI");
  const [providerModel, setProviderModel] = useState<string | null>(null);
  const [aiGoals, setAiGoals] = useState<AiSuggestedGoal[]>([]);
  const [includedMap, setIncludedMap] = useState<Record<string, boolean>>({});
  const [modeMap, setModeMap] = useState<Record<string, "A" | "B" | "custom">>({});
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);

  // Inline custom habit creator during onboarding
  const [showAddCustomHabit, setShowAddCustomHabit] = useState<boolean>(false);
  const [newHabitTitle, setNewHabitTitle] = useState<string>("");
  const [newHabitCategory, setNewHabitCategory] = useState<string>("Vận Động");
  const discoveryScrollRef = useRef<ScrollView>(null);
  const planScrollRef = useRef<ScrollView>(null);
  const advisorRequestIdRef = useRef<number>(0);
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isLandscapeViewport = winWidth > winHeight;

  const [newHabitError, setNewHabitError] = useState<string | null>(null);
  const [extraCustomGoals, setExtraCustomGoals] = useState<MobileWellnessGoal[]>([]);
  const [completing, setCompleting] = useState<boolean>(false);
  const [audioSettings, setAudioSettings] = useState<GameAudioSettings>(DEFAULT_AUDIO_SETTINGS);

  useEffect(() => {
    let active = true;
    loadAudioSettings().then((s) => {
      if (active) setAudioSettings(s);
    });
    const sub = DeviceEventEmitter.addListener(AUDIO_STATE_EVENT, (next: GameAudioSettings) => {
      if (active && next) setAudioSettings(next);
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => () => {
    if (mascotResetTimer.current) clearTimeout(mascotResetTimer.current);
  }, []);

  const handleToggleWelcomeAudio = async () => {
    const nextMuted = !audioSettings.muted;
    const updated = await updateAudioSettings({ muted: nextMuted });
    setAudioSettings(updated);
    if (!nextMuted) {
      await unlockAndStartBgm();
      void playSfx("tap");
    }
  };

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    if (Platform.OS !== "web") {
      void playSfx("tap");
    }
  };

  const discoveryBreath = useSharedValue(0);
  useEffect(() => {
    discoveryBreath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [discoveryBreath]);

  const discoveryLumiBreathStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -4 * discoveryBreath.value },
      { scale: 0.985 + 0.045 * discoveryBreath.value },
    ],
  }));

  const triggerSuccessHaptic = () => {
    if (Platform.OS !== "web") {
      try {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch?.(() => {});
      } catch {}
    }
    void playSfx("seal");
  };

  const handleMascotTap = () => {
    triggerHaptic();
    if (mascotResetTimer.current) clearTimeout(mascotResetTimer.current);
    mascotTapCount.current += 1;
    const isSulking = mascotTapCount.current % 3 === 0;
    const isLaughing = mascotTapCount.current % 3 === 1;
    setMascotMood(isSulking ? "sulk" : isLaughing ? "laugh" : "sad");
    if (isLaughing) {
      playDolphinGiggle(0.38);
    } else {
      playDolphinChirp(0.35);
    }
    void playSfx(isSulking ? "mascotGrumble" : isLaughing ? "mascotGiggle" : "locked");
    setMascotHint(
      isSulking
        ? locale === "vi" ? "Hừm! Chạm nữa là mình hờn đó nha…" : "Hmph! One more tap and I might sulk…"
        : isLaughing
          ? locale === "vi" ? "Hí hí! Cù quá, nhưng mình thích được chào đón!" : "Hee hee! That tickles, but I love the hello!"
          : locale === "vi" ? "Ơ… đừng trêu mình lâu nhé. Mình sẵn sàng đồng hành cùng bạn rồi!" : "Oh… don't tease me for too long. I'm ready to join you!"
    );
    mascotResetTimer.current = setTimeout(() => {
      setMascotMood("talk");
      setMascotHint(null);
    }, 1100);
  };

  const toggleConcern = (id: string) => {
    triggerHaptic();
    setDiscoveryError(null);
    setSelectedConcerns((curr) => {
      const adding = !curr.includes(id);
      const next = adding ? [...curr, id] : curr.filter((x) => x !== id);
      if (!next.includes(primaryConcernId)) {
        setPrimaryConcernId(next[0] || "");
      } else if (!primaryConcernId && next.length > 0) {
        setPrimaryConcernId(next[0]);
      }
      if (id === "other" && adding) {
        setTimeout(() => discoveryScrollRef.current?.scrollToEnd({ animated: true }), 90);
      }
      return next;
    });
  };

  const toggleFactor = (id: string) => {
    triggerHaptic();
    setSelectedFactors((curr) => {
      if (id === "none") {
        return curr.includes("none") ? [] : ["none"];
      }
      const withoutNone = curr.filter((x) => x !== "none");
      return withoutNone.includes(id)
        ? withoutNone.filter((x) => x !== id)
        : [...withoutNone, id];
    });
  };

  const [step2Ai, setStep2Ai] = useState<{ title: string; subtitle: string; options: FactorOption[] } | null>(null);
  const [step2Loading, setStep2Loading] = useState(false);

  const handleDiscoveryNext = async () => {
    setDiscoveryError(null);
    const hasNote = concernNote.trim().length > 0;
    if (selectedConcerns.length === 0 && !hasNote) {
      setDiscoveryError(
        locale === "vi"
          ? "Hãy chọn 1 nhóm bên trên hoặc gõ thẳng điều bạn đang bận tâm vào ô bên dưới nhé."
          : "Choose an option above or type what is on your mind below."
      );
      return;
    }
    const effectiveConcerns = selectedConcerns.length === 0 && hasNote ? ["other"] : selectedConcerns;
    if (selectedConcerns.length === 0 && hasNote) {
      setSelectedConcerns(["other"]);
      setPrimaryConcernId("other");
    }
    triggerSuccessHaptic();
    setStep2Loading(true);
    try {
      const result = await fetchAdaptiveStep2Question(effectiveConcerns, concernNote, locale);
      setStep2Ai({ title: result.title, subtitle: result.subtitle, options: result.options });
    } finally {
      setStep2Loading(false);
    }
    setSelectedFactors([]);
    setDiscoveryScreen(2);
    setTimeout(() => discoveryScrollRef.current?.scrollTo({ y: 0, animated: false }), 40);
  };

  const applySuggestedGoalsToPlan = (
    goals: AiSuggestedGoal[],
    status: AdvisorProviderStatus,
    model: string | null
  ) => {
    setProviderStatus(status);
    setProviderModel(model);
    setAiGoals(goals);

    // Select top 3 suggested habits by default at Option A ("Start Small"), matching Web
    const nextIncluded: Record<string, boolean> = {};
    const nextModes: Record<string, "A" | "B" | "custom"> = {};
    goals.forEach((g, idx) => {
      nextIncluded[g.goalId] = idx < 3;
      nextModes[g.goalId] = "A";
    });
    setIncludedMap(nextIncluded);
    setModeMap(nextModes);
    setEditingGoalId(null);
  };

  const runAdvisorAnalysis = async (profileToUse: MobileHealthProfile, questKey: string) => {
    const reqId = ++advisorRequestIdRef.current;
    setAdvisorLoading(true);
    setStep("plan");
    try {
      const res = await requestWellnessAdvisor(profileToUse, questKey, locale);
      if (advisorRequestIdRef.current !== reqId) return;
      applySuggestedGoalsToPlan(res.goals, res.status, res.model);
    } finally {
      if (advisorRequestIdRef.current === reqId) {
        setAdvisorLoading(false);
      }
    }
  };

  const handleQuickFallbackPlan = () => {
    if (!builtProfile) return;
    advisorRequestIdRef.current += 1;
    triggerSuccessHaptic();
    const localGoals = buildLocalPersonalizedGoals(builtProfile);
    applySuggestedGoalsToPlan(localGoals, "LOCAL_FALLBACK", null);
    setAdvisorLoading(false);
  };

  const handleAnalyzeAndBuildPlan = async () => {
    triggerSuccessHaptic();
    const { profile, requestQuestId: rqId } = buildDiscoveryProfile({
      selectedConcerns,
      primaryConcernId: primaryConcernId || selectedConcerns[0] || "general",
      concernNote,
      selectedFactors,
      factorNote,
      locale,
    });
    setBuiltProfile(profile);
    setRequestQuestId(rqId);
    setCompleting(true);
    try {
      await completeMobileOnboarding({
        quest: selectedQuest,
        profile,
        goals: [],
        providerStatus: "LOCAL_FALLBACK",
      });
    } catch {}
    try {
      await setFirstLoopStep("world_shortcut");
    } catch {}
    setCompleting(false);
    router.replace("/(game)/world");
  };

  const handleToggleAiGoal = (goalId: string) => {
    triggerHaptic();
    setIncludedMap((prev) => ({ ...prev, [goalId]: !prev[goalId] }));
  };

  const handleChooseOption = (goalId: string, opt: "A" | "B") => {
    triggerHaptic();
    setIncludedMap((prev) => ({ ...prev, [goalId]: true }));
    setModeMap((prev) => ({ ...prev, [goalId]: opt }));
    setEditingGoalId(null);
  };

  const handleApplyInlineCustom = (goalId: string) => {
    const note = (customDrafts[goalId] || "").trim();
    if (!note) return;
    triggerSuccessHaptic();
    setIncludedMap((prev) => ({ ...prev, [goalId]: true }));
    setModeMap((prev) => ({ ...prev, [goalId]: "custom" }));
    setEditingGoalId(null);
  };

  const handleAddExtraCustomHabit = () => {
    const trimmed = newHabitTitle.trim();
    if (!trimmed) {
      setNewHabitError(
        locale === "vi" ? "Hãy nhập tên thói quen bạn muốn thực hiện." : "Enter your custom habit title."
      );
      return;
    }
    triggerSuccessHaptic();
    setNewHabitError(null);
    const created: MobileWellnessGoal = {
      id: `user-onboarding-${Date.now()}`,
      title: trimmed,
      category: newHabitCategory,
      status: "active",
      target: locale === "vi" ? "Tự chọn" : "Custom",
      unit: locale === "vi" ? "hằng ngày" : "daily",
      daysPerWeek: 7,
      expValue: 15,
      description:
        locale === "vi"
          ? "Thói quen tự thêm lúc khởi tạo hành trình cùng Lumi."
          : "Self-added starter habit created during onboarding.",
      evidence: locale === "vi" ? "Người dùng tự thêm khi Onboarding" : "User-added during onboarding",
    };
    setExtraCustomGoals((prev) => [...prev, created]);
    setNewHabitTitle("");
    setShowAddCustomHabit(false);
  };

  const handleEnterWorld = async () => {
    if (!builtProfile) return;
    triggerSuccessHaptic();
    setCompleting(true);
    try {
      const selectedGoals = buildActiveGoalsFromSelection({
        aiGoals,
        includedMap,
        modeMap,
        customDrafts,
        extraCustomGoals,
        locale,
      });

      await completeMobileOnboarding({
        quest: selectedQuest,
        profile: builtProfile,
        goals: selectedGoals,
        providerStatus,
      });
    } catch {}
    try {
      await setFirstLoopStep("world_shortcut");
    } catch {}
    setTimeout(() => {
      setCompleting(false);
      router.replace("/(game)/world");
    }, 350);
  };

  const factorChoices = step2Ai?.options ?? getFactorsForConcerns(selectedConcerns, concernNote);
  const allStep2Factors = [...factorChoices, ...SPECIAL_FACTOR_CHOICES];
  const selectedAiCount = aiGoals.filter((g) => includedMap[g.goalId]).length;
  const totalSelectedGoals = selectedAiCount + extraCustomGoals.length;
  const displayFocus =
    builtProfile?.adaptiveDiscovery.concernDetail ||
    builtProfile?.adaptiveDiscovery.focusLabel ||
    (locale === "vi" ? "Sức khỏe tổng thể" : "General wellness");

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      {/* ============================================================== */}
      {/* STEP 1: WELCOME SCREEN (WEB GAME PLAY LANDING PARITY)           */}
      {/* ============================================================== */}
      {step === "welcome" && (
        <ImageBackground
          source={require("../../assets/game/regions/healthclues-world-overworld.webp")}
          style={styles.welcomeBackground}
          resizeMode="cover"
        >
          <View style={styles.welcomeVignette} />

          <View style={styles.welcomeTopBar}>
            <View style={styles.brandBadge}>
              <View style={styles.brandIconCircle}>
                <Compass size={17} color="#fef08a" />
              </View>
              <View style={styles.brandTextWrap}>
                <Text style={styles.brandTitleText} numberOfLines={1}>HEALTHCLUES</Text>
                <Text style={styles.brandSubtitleText} numberOfLines={1}>
                  {locale === "vi" ? "NHẬP VAI SỨC KHỎE" : "WELLNESS RPG"}
                </Text>
              </View>
            </View>

            <View style={styles.welcomeTopActions}>
              <TouchableOpacity
                style={styles.topAudioIconBtn}
                accessibilityRole="button"
                accessibilityLabel="welcome-audio-toggle-btn"
                onPress={handleToggleWelcomeAudio}
                activeOpacity={0.8}
              >
                {audioSettings.muted ? (
                  <VolumeX size={15} color="rgba(255,255,255,0.65)" />
                ) : (
                  <Volume2 size={15} color="#fef08a" />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.topSignInBtn}
                accessibilityRole="button"
                onPress={() => router.push("/(auth)/login")}
                activeOpacity={0.8}
              >
                <LogIn size={13} color="#fef08a" />
                <Text style={styles.topSignInText}>{locale === "vi" ? "Đăng nhập" : "Sign in"}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.welcomeCenterContent} showsVerticalScrollIndicator={false}>
            <View style={styles.welcomeChibiWrapper}>
              <HealthCluesMascot
                mood={mascotMood}
                onPress={handleMascotTap}
                accessibilityLabel="Linh vật Mầm Nhỏ chào đón"
              />
              <View style={styles.welcomeFireflyGlow} />
            </View>

            <View style={styles.cozyEyebrowPill}>
              <Sparkles size={13} color="#fef08a" />
              <Text style={styles.cozyEyebrowText}>
                {locale === "vi" ? "HÀNH TRÌNH SỐNG KHỎE ẤM ÁP" : "A COZY ADVENTURE FOR YOUR WELLNESS"}
              </Text>
            </View>

            <Text style={styles.heroMainTitle}>HEALTHCLUES</Text>
            <Text style={styles.heroSubSerif}>
              {locale === "vi" ? "Hành Trình Sống Khỏe Bắt Đầu Tại Đây" : "Your Wellness Adventure Begins Here"}
            </Text>
            <Text style={styles.heroDescParagraph}>
              {locale === "vi"
                ? "Chọn hoặc nhập vấn đề bạn quan tâm để nhận lộ trình thói quen cá nhân hóa cho riêng bạn."
                : "Share what matters to your wellbeing to receive practical daily habits."}
            </Text>

            <View style={styles.languagePillContainer}>
              <Text style={styles.languageLabel}>{locale === "vi" ? "Chọn ngôn ngữ" : "Choose language"}</Text>
              <View style={styles.langButtonsRow}>
                <TouchableOpacity
                  style={[styles.langBtn, locale === "en" && styles.langBtnActive]}
                  onPress={() => {
                    setGlobalLocale("en");
                  }}
                  accessibilityRole="button"
                >
                  <Text style={[styles.langBtnText, locale === "en" && styles.langBtnTextActive]}>English</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.langBtn, locale === "vi" && styles.langBtnActive]}
                  onPress={() => {
                    setGlobalLocale("vi");
                  }}
                  accessibilityRole="button"
                >
                  <Text style={[styles.langBtnText, locale === "vi" && styles.langBtnTextActive]}>Tiếng Việt</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={styles.startJourneyCtaBtn}
              accessibilityRole="button"
              accessibilityLabel="welcome-start-btn"
              activeOpacity={0.85}
              onPress={async () => {
                triggerSuccessHaptic();
                setSelectedQuest("healthclues-realm");
                setStep("story_intro");
              }}
            >
              <Text style={styles.startJourneyCtaText}>
                {locale === "vi" ? "Bắt Đầu Hành Trình (+50 EXP)" : "Start Journey (+50 EXP)"}
              </Text>
              <ArrowRight size={20} color="#3d2c06" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.alreadyAccountLink}
              accessibilityRole="button"
              onPress={() => router.push("/(auth)/login")}
            >
              <Text style={styles.alreadyAccountText}>
                {locale === "vi" ? "Đã có tài khoản? Đăng nhập để tiếp tục →" : "Already have an account? Sign in →"}
              </Text>
            </TouchableOpacity>

            <Text style={styles.disclaimerText}>
              {locale === "vi"
                ? "Trải nghiệm khám phá lối sống nhẹ nhàng · Không chẩn đoán hay điều trị y khoa"
                : "A gentle wellness discovery experience · not diagnosis or treatment"}
            </Text>

            <View style={styles.bottomWorldNoteRow}>
              <View style={styles.noteLine} />
              <Text style={styles.bottomWorldNoteText}>
                {locale === "vi" ? "THẾ GIỚI CỦA BẠN ĐANG ĐỢI" : "YOUR WORLD IS WAITING"}
              </Text>
              <View style={styles.noteLine} />
            </View>
          </ScrollView>
        </ImageBackground>
      )}

      {/* ============================================================== */}
      {/* MASTER NARRATIVE INTRO: 3-VIDEO STORYBOARD (PORTAL, LUMI, REALM)*/}
      {/* ============================================================== */}
      {step === "story_intro" && (
        <LumiForestRescueScene
          locale={locale}
          onFinish={(_companionName) => {
            triggerSuccessHaptic();
            setSelectedQuest("healthclues-realm");
            setDiscoveryScreen(1);
            setMascotMood("talk");
            setStep("discovery");
          }}
          onSkip={() => {
            triggerSuccessHaptic();
            setSelectedQuest("healthclues-realm");
            setDiscoveryScreen(1);
            setMascotMood("talk");
            setStep("discovery");
          }}
        />
      )}

      {/* ============================================================== */}
      {/* STEP 2: QUEST SELECTION (PARCHMENT RPG REPLICA)                 */}
      {/* ============================================================== */}
      {step === "quest_choice" && (
        <ScrollView style={styles.innerScroll} contentContainerStyle={styles.innerScrollContent}>
          <OnboardingStepTrail activeStep={1} locale={locale} />

          <View style={styles.chapterHeaderCard}>
            <Image
              source={require("../../assets/game/characters/chibi-anna.png")}
              style={styles.chapterAvatar}
              contentFit="contain"
            />
            <View style={styles.chapterInfo}>
              <Text style={styles.chapterKicker}>{t().quizNarrative.questChoiceKicker}</Text>
              <Text style={styles.chapterTitle}>{t().quizNarrative.questChoiceTitle}</Text>
            </View>
          </View>

          <View style={styles.parchmentCard}>
            <Text style={styles.parchmentKicker}>{t().quizNarrative.questChoiceKicker}</Text>
            <Text style={styles.parchmentTitle}>{t().quizNarrative.questChoiceTitle}</Text>
            <Text style={styles.parchmentDesc}>
              {t().quizNarrative.questChoicePrompt}
            </Text>

            {lockNotice && (
              <View style={styles.lockNoticeBanner}>
                <Lock size={14} color="#f59e0b" />
                <Text style={styles.lockNoticeText}>{lockNotice}</Text>
              </View>
            )}

            <View style={styles.questOptionsList}>
              <TouchableOpacity
                style={[
                  styles.questItemCard,
                  selectedQuest === "healthclues-realm" && styles.questItemCardActive,
                ]}
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => {
                  triggerHaptic();
                  setSelectedQuest("healthclues-realm");
                  setLockNotice(null);
                }}
              >
                <ImageBackground
                  source={require("../../assets/game/regions/healthclues-realm-scene-blueprint.webp")}
                  style={styles.questCardBgImage}
                  imageStyle={{ borderRadius: radius.lg }}
                >
                  <View style={styles.questOverlayDark} />
                  <View style={styles.questContentFront}>
                    <View style={styles.questBadgeRow}>
                      <View style={styles.questBadgeActive}>
                        <Sparkles size={10} color="#042f2e" />
                        <Text style={styles.questBadgeActiveText}>{locale === "vi" ? "ĐANG MỞ (CHƠI ĐƯỢC)" : "OPEN (PLAYABLE)"}</Text>
                      </View>
                    </View>
                    <View style={styles.questHeroInfo}>
                      <Text style={styles.questNameMain}>{locale === "vi" ? "Vương Quốc HealthClues" : "HealthClues Realm"}</Text>
                      <View style={styles.companionTag}>
                        <Image
                          source={require("../../assets/game/ui/lumi_fox_clean.png")}
                          style={styles.companionMiniIcon}
                          contentFit="contain"
                        />
                        <Text style={styles.companionTagName}>{locale === "vi" ? "Đồng hành cùng Bé Cáo Lumi" : "Travel with Lumi the Fox"}</Text>
                      </View>
                      <Text style={styles.questSummaryText}>
                        {locale === "vi"
                          ? "Tùy biến theo mọi mối quan tâm (Gút, cân nặng, đường huyết, căng thẳng, giấc ngủ hoặc tự nhập vấn đề riêng)."
                          : "Personalized for your focus, from gout and weight to blood sugar, stress, sleep, or a concern of your own."}
                      </Text>
                    </View>
                  </View>
                </ImageBackground>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.questItemCard, styles.questItemCardLocked]}
                accessibilityRole="button"
                activeOpacity={0.7}
                onPress={() => {
                  triggerHaptic();
                  setLockNotice(
                    locale === "vi"
                      ? "Thung Lũng Giấc Ngủ đang tạm khóa vùng bản đồ. Bạn vẫn có thể chọn/nhập vấn đề giấc ngủ hoặc căng thẳng trong Vương Quốc HealthClues!"
                      : "Sleep Valley is temporarily locked on the map. You can still select or enter sleep or stress concerns inside HealthClues Realm!"
                  );
                }}
              >
                <ImageBackground
                  source={require("../../assets/game/regions/sleep-valley-scene-blueprint.webp")}
                  style={styles.questCardBgImage}
                  imageStyle={{ borderRadius: radius.lg }}
                >
                  <View style={styles.questOverlayDarker} />
                  <View style={styles.questContentFront}>
                    <View style={styles.questBadgeRow}>
                      <View style={styles.questBadgeLocked}>
                        <Lock size={11} color="#fcd34d" />
                        <Text style={styles.questBadgeLockedText}>{locale === "vi" ? "TẠM KHÓA (SẮP MỞ)" : "LOCKED (COMING SOON)"}</Text>
                      </View>
                    </View>
                    <View style={styles.questHeroInfo}>
                      <Text style={[styles.questNameMain, { color: "rgba(255,255,255,0.7)" }]}>{locale === "vi" ? "Thung Lũng Giấc Ngủ" : "Sleep Valley"}</Text>
                      <Text style={styles.companionLocked}>{locale === "vi" ? "Linh vật đồng hành: Bé Cú Luna" : "Companion: Luna the Owl"}</Text>
                      <Text style={styles.questSummaryTextLocked}>
                        {locale === "vi"
                          ? "Đang bảo trì & nâng cấp không gian giấc ngủ sâu. Vùng đất sẽ mở lại ở bản tiếp theo."
                          : "This deep-sleep realm is being upgraded and will return in a future release."}
                      </Text>
                    </View>
                  </View>
                </ImageBackground>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.parchmentContinueBtn}
              accessibilityRole="button"
              accessibilityLabel="quest-choice-continue-btn"
              activeOpacity={0.85}
              onPress={() => {
                triggerSuccessHaptic();
                setDiscoveryScreen(1);
                setMascotMood("talk");
                setMascotHint(null);
                setStep("mascot_welcome");
              }}
            >
              <Text style={styles.parchmentContinueText}>{locale === "vi" ? "Tiếp Tục Khám Phá Vấn Đề" : "Continue Exploring"}</Text>
              <ArrowRight size={18} color="#042f2e" />
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* ============================================================== */}
      {/* HEALTHCLUES COMPANION WELCOME (AFTER REALM SELECTION)          */}
      {/* ============================================================== */}
      {step === "mascot_welcome" && (
        <ImageBackground
          source={require("../../assets/game/regions/healthclues-world-overworld.webp")}
          style={styles.mascotOnboardingBackground}
          resizeMode="cover"
        >
          <View style={styles.mascotOnboardingVignette} />
          <ScrollView contentContainerStyle={styles.mascotOnboardingContent} showsVerticalScrollIndicator={false}>
            <View style={styles.mascotProgressPill} accessibilityLabel="mascot-onboarding-introduction">
              <Sparkles size={13} color="#fef08a" />
              <Text style={styles.mascotProgressText}>{locale === "vi" ? "ĐỒNG HÀNH CÙNG BẠN" : "YOUR COMPANION"}</Text>
            </View>

            <MascotSprout
              mood={mascotMood}
              onPress={handleMascotTap}
              size={110}
              bubbleText={locale === "vi" ? "Chạm vào Lumi nhé!" : "Tap Lumi!"}
              accessibilityLabel="Chạm linh vật Lumi"
            />

            <View style={styles.mascotDialogueCard}>
              <Text style={styles.mascotDialogueName}>Lumi</Text>
              <Text style={styles.mascotDialogueTitle}>
                {locale === "vi"
                  ? "Chào mừng bạn đến với Xứ Sở Sức Khỏe!"
                  : "Welcome to HealthClues Realm!"}
              </Text>
              <Text style={styles.mascotDialogueBody}>
                {t().quizNarrative.discoveryPrompt}
              </Text>
            </View>

            <Text style={styles.mascotTapCaption}>{locale === "vi" ? "Chạm vào Mầm Nhỏ để xem phản ứng của bạn ấy" : "Tap Lumi to see a reaction"}</Text>
            {mascotHint && <Text style={styles.mascotHintText}>{mascotHint}</Text>}

            <TouchableOpacity
              style={styles.mascotPrimaryCta}
              accessibilityRole="button"
              accessibilityLabel="mascot-welcome-continue-btn"
              activeOpacity={0.86}
              onPress={() => {
                triggerSuccessHaptic();
                setMascotMood("talk");
                setStep("discovery");
              }}
            >
              <Text style={styles.mascotPrimaryCtaText}>{locale === "vi" ? "Mình sẵn sàng rồi" : "I’m ready"}</Text>
              <ArrowRight size={19} color="#052e2b" />
            </TouchableOpacity>
          </ScrollView>
        </ImageBackground>
      )}

      {/* ============================================================== */}
      {/* STEP 3: ONE-SCREEN FOCUS DISCOVERY                              */}
      {/* ============================================================== */}
      {step === "discovery" && (
        <View style={styles.stepViewportContainer}>
          {isLandscapeViewport && (
            <Image
              source={require("../../assets/world25d/fantasy-world.png")}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: "100%",
                height: "100%",
                opacity: 0.45,
              }}
              contentFit="cover"
              contentPosition="center"
              blurRadius={16}
            />
          )}
          <Image
            source={require("../../assets/world25d/fantasy-world.png")}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: "100%",
              height: "100%",
            }}
            contentFit={isLandscapeViewport ? "contain" : "cover"}
            contentPosition="center"
          />
          <View
            style={{
              ...StyleSheet.absoluteFillObject,
              backgroundColor: "rgba(4, 18, 14, 0.22)",
            }}
            pointerEvents="none"
          />
          <View style={styles.stepTrailFixedWrap}>
            <OnboardingStepTrail activeStep={1} locale={locale} />
          </View>
          <ScrollView
            ref={discoveryScrollRef}
            style={[styles.innerScroll, { backgroundColor: "transparent" }]}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "flex-end",
              paddingTop: 120,
              paddingBottom: 14,
              paddingHorizontal: 14,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 420,
                alignSelf: "center",
                alignItems: "center",
              }}
            >
              {/* Lumi floating & breathing above the compact glassmorphic card */}
              <Animated.View
                style={[
                  discoveryLumiBreathStyle,
                  {
                    zIndex: 10,
                    marginBottom: -28,
                  },
                ]}
              >
                <MascotSprout
                  mood={mascotMood === "idle" || mascotMood === "wave" ? "talk" : mascotMood}
                  onPress={handleMascotTap}
                  size={98}
                  showBubbleHint={false}
                  accessibilityLabel="Chạm linh vật trong phần khám phá"
                />
              </Animated.View>

              <View
                style={{
                  width: "100%",
                  backgroundColor: "rgba(7, 29, 23, 0.86)",
                  borderRadius: 22,
                  borderWidth: 1.5,
                  borderColor: "rgba(251, 191, 36, 0.6)",
                  paddingTop: 32,
                  paddingHorizontal: 13,
                  paddingBottom: 12,
                  gap: 8,
                  shadowColor: "#000000",
                  shadowOffset: { width: 0, height: 12 },
                  shadowOpacity: 0.45,
                  shadowRadius: 20,
                  elevation: 14,
                }}
              >
                {/* Lumi speech bubble */}
                <View
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.08)",
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "rgba(52, 211, 153, 0.3)",
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    gap: 3,
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 11.5, color: "#fde047" }}>
                      🌱 Lumi ({locale === "vi" ? "Bạn Đồng Hành" : "Companion"})
                    </Text>
                    <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.5, color: "#6ee7b7" }}>
                      {discoveryScreen === 1
                        ? (locale === "vi" ? "BƯỚC 1 / 2" : "STEP 1 / 2")
                        : (locale === "vi" ? "BƯỚC 2 / 2" : "STEP 2 / 2")}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: fonts.uiSemiBold, fontSize: 13, color: "#f8fafc", lineHeight: 18 }}>
                    {mascotHint ||
                      (discoveryScreen === 2
                        ? (locale === "vi"
                          ? "Thêm 1 câu hỏi ngắn nữa thôi để mình hiểu đúng chỗ bạn đang mắc nhé!"
                          : "Just one quick follow-up so I can tailor your plan!")
                        : (locale === "vi"
                          ? "Chào bạn! Chia sẻ với mình điều bạn muốn cải thiện nhất để mình đồng hành cùng bạn nhé."
                          : "Hi! Tell me what you want to improve most so I can guide your journey."))}
                  </Text>
                </View>

                {discoveryScreen === 1 ? (
                  <>
                    <Text style={{ fontFamily: fonts.uiBold, fontSize: 13.5, color: "#fef08a", lineHeight: 18 }}>
                      {t().quizNarrative.discoveryPrompt}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7, justifyContent: "space-between" }}>
                      {QUICK_DISCOVERY_CHOICES.map((item) => {
                        const active = selectedConcerns.includes(item.id);
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={{
                              width: "48.8%",
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                              paddingHorizontal: 9,
                              paddingVertical: 8,
                              borderRadius: 12,
                              borderWidth: 1.5,
                              borderColor: active ? "#fbbf24" : "rgba(52, 211, 153, 0.28)",
                              backgroundColor: active ? "rgba(251, 191, 36, 0.18)" : "rgba(255, 255, 255, 0.05)",
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`quick-focus-${item.id}`}
                            activeOpacity={0.8}
                            onPress={() => {
                              triggerHaptic();
                              setSelectedConcerns([item.id]);
                              setPrimaryConcernId(item.id);
                              setDiscoveryError(null);
                            }}
                          >
                            <Text style={{ fontSize: 14 }}>{item.icon}</Text>
                            <Text
                              style={{
                                flex: 1,
                                fontFamily: active ? fonts.uiBold : fonts.uiSemiBold,
                                fontSize: 11.5,
                                color: active ? "#fef08a" : "#e2e8f0",
                                lineHeight: 15,
                              }}
                            >
                              {locale === "vi" ? item.labelVi : item.labelEn}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <TextInput
                      style={{
                        backgroundColor: "rgba(15, 23, 42, 0.55)",
                        borderWidth: 1,
                        borderColor: "rgba(251, 191, 36, 0.35)",
                        borderRadius: 11,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        fontFamily: fonts.uiMedium,
                        fontSize: 12.5,
                        color: "#ffffff",
                      }}
                      accessibilityLabel="onboarding-custom-concern-input"
                      placeholder={
                        locale === "vi"
                          ? "Hoặc tự nhập điều bạn bận tâm..."
                          : "Or type your own focus..."
                      }
                      placeholderTextColor="rgba(203, 213, 225, 0.6)"
                      maxLength={100}
                      value={concernNote}
                      onChangeText={(val) => {
                        setConcernNote(val);
                        setDiscoveryError(null);
                      }}
                    />

                    {discoveryError && (
                      <View style={styles.discoveryErrorBox}>
                        <Text style={styles.discoveryErrorText}>{discoveryError}</Text>
                      </View>
                    )}
                  </>
                ) : (
                  <>
                    <Text style={{ fontFamily: fonts.uiBold, fontSize: 13.5, color: "#fef08a", lineHeight: 18 }}>
                      {step2Ai?.title ?? getAdaptiveStep2Question(selectedConcerns, concernNote, locale).title}
                    </Text>

                    <View style={{ gap: 6 }}>
                      {allStep2Factors.map((item) => {
                        const active = selectedFactors.includes(item.id);
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={{
                              width: "100%",
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 8,
                              paddingHorizontal: 11,
                              paddingVertical: 8,
                              borderRadius: 12,
                              borderWidth: 1.5,
                              borderColor: active ? "#fbbf24" : "rgba(52, 211, 153, 0.28)",
                              backgroundColor: active ? "rgba(251, 191, 36, 0.18)" : "rgba(255, 255, 255, 0.05)",
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`factor-${item.id}`}
                            activeOpacity={0.8}
                            onPress={() => toggleFactor(item.id)}
                          >
                            <View
                              style={{
                                width: 16,
                                height: 16,
                                borderRadius: 5,
                                borderWidth: 1.5,
                                borderColor: active ? "#fbbf24" : "rgba(203, 213, 225, 0.5)",
                                backgroundColor: active ? "#fbbf24" : "transparent",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {active && <Check size={11} color="#0f172a" strokeWidth={3} />}
                            </View>
                            <Text
                              style={{
                                flex: 1,
                                fontFamily: active ? fonts.uiBold : fonts.uiSemiBold,
                                fontSize: 12,
                                color: active ? "#fef08a" : "#e2e8f0",
                                lineHeight: 16,
                              }}
                            >
                              {locale === "vi" ? item.vi : item.en}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <TextInput
                      style={{
                        backgroundColor: "rgba(15, 23, 42, 0.55)",
                        borderWidth: 1,
                        borderColor: "rgba(251, 191, 36, 0.35)",
                        borderRadius: 11,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        fontFamily: fonts.uiMedium,
                        fontSize: 12.5,
                        color: "#ffffff",
                      }}
                      accessibilityLabel="onboarding-factor-note-input"
                      placeholder={
                        locale === "vi"
                          ? "Ghi chú thêm hoàn cảnh / mong muốn (tùy chọn)..."
                          : "Additional context (optional)..."
                      }
                      placeholderTextColor="rgba(203, 213, 225, 0.6)"
                      maxLength={180}
                      value={factorNote}
                      onChangeText={setFactorNote}
                    />
                  </>
                )}

                {/* Inline Footer Buttons inside the compact glassmorphic card */}
                <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
                  {discoveryScreen === 1 ? (
                    <>
                      <TouchableOpacity
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 11,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: "rgba(255, 255, 255, 0.25)",
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                        onPress={() => setStep("mascot_welcome")}
                      >
                        <ArrowLeft size={15} color="#cbd5e1" />
                        <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: "#cbd5e1" }}>
                          {locale === "vi" ? "Quay lại" : "Back"}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{
                          flex: 1,
                          backgroundColor: "#10b981",
                          borderRadius: 12,
                          borderWidth: 1.5,
                          borderColor: "#fbbf24",
                          paddingVertical: 11,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="discovery-step1-next"
                        disabled={step2Loading}
                        onPress={() => void handleDiscoveryNext()}
                      >
                        <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 13.5, color: "#042f2e" }}>
                          {step2Loading
                            ? (locale === "vi" ? "Lumi đang phân tích..." : "Lumi is analyzing...")
                            : (locale === "vi" ? "Tiếp tục" : "Continue")}
                        </Text>
                        <ArrowRight size={16} color="#042f2e" />
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <TouchableOpacity
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 11,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: "rgba(255, 255, 255, 0.25)",
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                        onPress={() => {
                          setDiscoveryError(null);
                          setDiscoveryScreen(1);
                          setTimeout(() => discoveryScrollRef.current?.scrollTo({ y: 0, animated: false }), 40);
                        }}
                      >
                        <ArrowLeft size={15} color="#cbd5e1" />
                        <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: "#cbd5e1" }}>
                          {locale === "vi" ? "Quay lại" : "Back"}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{
                          flex: 1,
                          backgroundColor: "#fbbf24",
                          borderRadius: 12,
                          paddingVertical: 11,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="discovery-analyze-btn"
                        disabled={completing}
                        onPress={() => void handleAnalyzeAndBuildPlan()}
                      >
                        <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 13, color: "#0f172a" }}>
                          {completing
                            ? (locale === "vi" ? "Đang vào Thế Giới..." : "Entering World...")
                            : (locale === "vi" ? "Vào Thế Giới Cùng Lumi →" : "Enter World with Lumi →")}
                        </Text>
                        <Sparkles size={15} color="#0f172a" />
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      )}

      {/* ============================================================== */}
      {/* STEP 4: AI PERSONALIZED SOLUTIONS & HABIT SELECTION             */}
      {/* ============================================================== */}
      {step === "plan" && (
        <View style={styles.stepViewportContainer}>
          <View style={styles.stepTrailFixedWrap}>
            <OnboardingStepTrail activeStep={2} locale={locale} />
          </View>
          <ScrollView
            ref={planScrollRef}
            style={styles.innerScroll}
            contentContainerStyle={styles.innerScrollContentWithSticky}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.planHeaderBox}>
              <View style={styles.lumiAvatarBox}>
                <Image
                  source={require("../../assets/game/ui/lumi_fox_clean.png")}
                  style={styles.lumiAvatarImg}
                  contentFit="contain"
                />
              </View>
              <View style={styles.planHeaderTag}>
                {advisorLoading || providerStatus === "GEMINI_AI" ? (
                  <Sparkles size={13} color={colors.goldLight} />
                ) : providerStatus === "DETERMINISTIC_DEMO" ? (
                  <ScrollText size={13} color={colors.goldLight} />
                ) : (
                  <Smartphone size={13} color={colors.goldLight} />
                )}
                <Text style={styles.planHeaderTagText} accessibilityLabel="advisor-provider-badge">
                  {advisorLoading
                    ? locale === "vi" ? "ĐANG PHÂN TÍCH HỒ SƠ..." : "ANALYZING YOUR PROFILE..."
                    : providerStatus === "GEMINI_AI"
                      ? `${locale === "vi" ? "PHÂN TÍCH AI GEMINI" : "GEMINI AI ANALYSIS"}${providerModel ? ` · ${providerModel}` : ""}`
                      : providerStatus === "DETERMINISTIC_DEMO"
                        ? locale === "vi" ? "GỢI Ý TỪ HỒ SƠ KHÁM PHÁ" : "SUGGESTIONS FROM YOUR DISCOVERY"
                        : locale === "vi" ? "GỢI Ý CÁ NHÂN HÓA (NGOẠI TUYẾN)" : "PERSONALIZED OFFLINE SUGGESTIONS"}
                </Text>
              </View>
              <Text style={styles.planMainTitle}>{locale === "vi" ? "Kế Hoạch Giải Pháp Dành Cho Bạn" : "Your Wellness Plan"}</Text>
              <Text style={styles.planSubtitle}>
                {locale === "vi" ? "Dựa trên mối quan tâm " : "Based on your focus "}<Text style={{ color: "#fde047", fontWeight: "700" }}>{displayFocus}</Text>{locale === "vi" ? ", hãy chọn mức độ phù hợp hoặc tự thêm thói quen riêng:" : ", choose a level or add your own habit:"}
              </Text>
              {!advisorLoading && (
                <View style={styles.planReassurePill}>
                  <ShieldCheck size={13} color="#6ee7b7" />
                  <Text style={styles.planReassureText}>
                    {locale === "vi" ? "Gợi ý an toàn · Có thể đổi hoặc chỉnh bất cứ lúc nào" : "Safe suggestions · You can change or edit them anytime"}
                  </Text>
                </View>
              )}
            </View>

            {advisorLoading ? (
              <View style={styles.loadingCard} accessibilityLabel="advisor-loading-card">
                <ActivityIndicator size="large" color={colors.emeraldLight} />
                <Text style={styles.loadingCardTitle}>{locale === "vi" ? "Bé Cáo Lumi & AI đang phân tích câu trả lời của bạn..." : "Lumi & AI are analyzing your answers..."}</Text>
                <Text style={styles.loadingCardSub}>
                  {locale === "vi" ? `Đang đối chiếu thói quen an toàn & gợi ý 2 cấp độ Khởi Động / Bứt Phá cho vấn đề "${displayFocus}".` : `Comparing safe habits and two levels of suggestions for "${displayFocus}".`}
                </Text>
                {builtProfile && (
                  <TouchableOpacity
                    style={styles.quickFallbackBtn}
                    accessibilityRole="button"
                    accessibilityLabel="plan-quick-fallback-btn"
                    onPress={handleQuickFallbackPlan}
                  >
                    <Text style={styles.quickFallbackBtnText}>{locale === "vi" ? "Dùng gợi ý nhanh ngay →" : "Use quick suggestions →"}</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <>
                <View style={styles.planCardsList}>
                  {aiGoals.map((goal) => {
                    const included = Boolean(includedMap[goal.goalId]);
                    const activeMode = modeMap[goal.goalId] || "A";
                    const isEditingCustom = editingGoalId === goal.goalId || activeMode === "custom";
                    const customDraft = customDrafts[goal.goalId] || "";
                    return (
                      <View
                        key={goal.goalId}
                        style={[styles.aiGoalCard, !included && styles.aiGoalCardExcluded]}
                        accessibilityLabel={`plan-goal-card-${goal.goalId}`}
                      >
                        {/* Header Row: 44x44 Hitbox Checkbox + Title + EXP */}
                        <View style={styles.aiGoalTopRow}>
                          <TouchableOpacity
                            style={styles.goalToggleHitbox}
                            accessibilityRole="checkbox"
                            accessibilityLabel={`plan-toggle-${goal.goalId}`}
                            onPress={() => handleToggleAiGoal(goal.goalId)}
                          >
                            <View style={[styles.goalToggleSeal, included && styles.goalToggleSealActive]}>
                              {included && <Check size={14} color="#042f2e" />}
                            </View>
                          </TouchableOpacity>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.aiGoalTitle}>
                              {locale === "vi" ? goal.title.vi : goal.title.en}
                            </Text>
                          </View>
                          <Text style={styles.expPill}>+{activeMode === "B" || activeMode === "custom" ? 15 : 10} EXP</Text>
                        </View>

                      {/* AI Relevance Explanation */}
                      <Text style={styles.aiGoalReason}>
                        {locale === "vi" ? goal.relevanceReason.vi : goal.relevanceReason.en}
                      </Text>

                      {/* Option A / B / Custom Choices */}
                      <View style={styles.optionChipsCol}>
                        <TouchableOpacity
                          style={[
                            styles.levelOptionBtn,
                            included && activeMode === "A" && styles.levelOptionBtnActive,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`plan-opt-a-${goal.goalId}`}
                          onPress={() => handleChooseOption(goal.goalId, "A")}
                        >
                          <View style={styles.levelHeaderRow}>
                            <Text style={styles.levelBadgeA}>{locale === "vi" ? "Khởi Động" : "Starter"}</Text>
                            <Text style={styles.levelTitleText}>
                              {locale === "vi" ? goal.optionA.title.vi : goal.optionA.title.en}
                            </Text>
                          </View>
                          <Text style={styles.levelActionText}>
                            {locale === "vi" ? goal.optionA.action.vi : goal.optionA.action.en}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.levelOptionBtn,
                            included && activeMode === "B" && styles.levelOptionBtnActive,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`plan-opt-b-${goal.goalId}`}
                          onPress={() => handleChooseOption(goal.goalId, "B")}
                        >
                          <View style={styles.levelHeaderRow}>
                            <Text style={styles.levelBadgeB}>{locale === "vi" ? "Bứt Phá" : "Breakthrough"}</Text>
                            <Text style={styles.levelTitleText}>
                              {locale === "vi" ? goal.optionB.title.vi : goal.optionB.title.en}
                            </Text>
                          </View>
                          <Text style={styles.levelActionText}>
                            {locale === "vi" ? goal.optionB.action.vi : goal.optionB.action.en}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.levelOptionBtn,
                            included && activeMode === "custom" && styles.levelOptionBtnActive,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`plan-opt-custom-${goal.goalId}`}
                          onPress={() => {
                            triggerHaptic();
                            setEditingGoalId(goal.goalId);
                            setModeMap((prev) => ({ ...prev, [goal.goalId]: "custom" }));
                            setIncludedMap((prev) => ({ ...prev, [goal.goalId]: true }));
                          }}
                        >
                          <View style={styles.levelHeaderRow}>
                            <Text style={styles.levelBadgeCustom}>{locale === "vi" ? "Tự điều chỉnh" : "Customize"}</Text>
                            <Text style={styles.levelTitleText}>
                              {customDraft.trim() ? customDraft : (locale === "vi" ? "Nhập phiên bản của riêng bạn" : "Enter your own version")}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {isEditingCustom && (
                          <View style={styles.inlineCustomRow}>
                            <TextInput
                              style={styles.inlineCustomInput}
                              accessibilityLabel={`plan-custom-input-${goal.goalId}`}
                              placeholder={
                                locale === "vi"
                                  ? "VD: Đi bộ nhẹ 10 phút trước bữa tối..."
                                  : "e.g. Light 10-min walk before dinner..."
                              }
                              placeholderTextColor="rgba(255,255,255,0.45)"
                              maxLength={140}
                              value={customDraft}
                              onChangeText={(txt) =>
                                setCustomDrafts((prev) => ({ ...prev, [goal.goalId]: txt }))
                              }
                            />
                            <TouchableOpacity
                              style={styles.inlineCustomSaveBtn}
                              accessibilityLabel={`plan-custom-save-${goal.goalId}`}
                              onPress={() => handleApplyInlineCustom(goal.goalId)}
                            >
                              <Text style={styles.inlineCustomSaveText}>{locale === "vi" ? "Lưu" : "Save"}</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Extra Custom User Habits Added Right During Onboarding */}
              {extraCustomGoals.length > 0 && (
                <View style={styles.extraCustomSection}>
                  <Text style={styles.extraCustomHeading}>
                    {locale === "vi"
                      ? `Thói quen bạn tự thêm (${extraCustomGoals.length})`
                      : `Your added habits (${extraCustomGoals.length})`}
                  </Text>
                  {extraCustomGoals.map((item) => (
                    <View key={item.id} style={styles.extraCustomItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.extraCustomTitle}>{item.title}</Text>
                        <Text style={styles.extraCustomMeta}>
                          {(locale === "en"
                            ? {
                                "Vận Động": "Exercise",
                                "Dinh Dưỡng": "Nutrition",
                                "Giấc Ngủ": "Sleep",
                                "Thư Giãn": "Relaxation",
                              }[item.category] ?? item.category
                            : item.category)}{" "}
                          · +{item.expValue} EXP
                        </Text>
                      </View>
                      <TouchableOpacity
                        accessibilityLabel={`remove-extra-habit-${item.id}`}
                        onPress={() => setExtraCustomGoals((curr) => curr.filter((g) => g.id !== item.id))}
                        style={{ padding: 6 }}
                      >
                        <Trash2 size={15} color="#f43f5e" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {/* Toggle Add Custom Habit Card */}
              <TouchableOpacity
                style={styles.addCustomToggleBtn}
                accessibilityRole="button"
                accessibilityLabel="onboarding-toggle-custom-habit-btn"
                onPress={() => {
                  triggerHaptic();
                  setShowAddCustomHabit((p) => {
                    const next = !p;
                    if (next) {
                      setTimeout(() => planScrollRef.current?.scrollToEnd({ animated: true }), 90);
                    }
                    return next;
                  });
                  setNewHabitError(null);
                }}
              >
                <Plus size={16} color="#fde047" />
                <Text style={styles.addCustomToggleText}>
                  {showAddCustomHabit
                    ? locale === "vi"
                      ? "Ẩn khung tự thêm thói quen"
                      : "Hide custom habit panel"
                    : locale === "vi"
                      ? "Tự thêm thói quen riêng của bạn"
                      : "Add your own habit"}
                </Text>
              </TouchableOpacity>

              {showAddCustomHabit && (
                <View style={styles.addCustomBox}>
                  <TextInput
                    style={styles.inlineCustomInput}
                    accessibilityLabel="onboarding-custom-habit-input"
                    placeholder={
                      locale === "vi"
                        ? "Nhập thói quen của bạn (VD: Thiền thở 5 phút sáng)..."
                        : "Enter your habit (e.g. 5-min morning breathwork)..."
                    }
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    maxLength={120}
                    value={newHabitTitle}
                    onChangeText={(txt) => {
                      setNewHabitTitle(txt);
                      setNewHabitError(null);
                    }}
                  />
                  <View style={styles.categoryChipsRow}>
                    {[
                      { id: "Vận Động", vi: "Vận Động", en: "Exercise" },
                      { id: "Dinh Dưỡng", vi: "Dinh Dưỡng", en: "Nutrition" },
                      { id: "Giấc Ngủ", vi: "Giấc Ngủ", en: "Sleep" },
                      { id: "Thư Giãn", vi: "Thư Giãn", en: "Relaxation" },
                    ].map((cat) => (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.catChip, newHabitCategory === cat.id && styles.catChipActive]}
                        onPress={() => setNewHabitCategory(cat.id)}
                      >
                        <Text style={[styles.catChipText, newHabitCategory === cat.id && styles.catChipTextActive]}>
                          {locale === "vi" ? cat.vi : cat.en}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {newHabitError && <Text style={styles.newHabitErrorText}>{newHabitError}</Text>}
                  <TouchableOpacity
                    style={styles.confirmCustomHabitBtn}
                    accessibilityRole="button"
                    accessibilityLabel="onboarding-save-custom-habit-btn"
                    onPress={handleAddExtraCustomHabit}
                  >
                    <Text style={styles.confirmCustomHabitBtnText}>
                      {locale === "vi" ? "Thêm vào kế hoạch (+15 EXP/ngày)" : "Add to plan (+15 EXP/day)"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              </>
            )}
          </ScrollView>

          {!advisorLoading && (
            <View style={styles.stickyBottomBarDark}>
              <View style={styles.stickyInnerMaxWidth}>
                <View style={styles.planFooterMetaRow}>
                  <Text style={styles.selectedCountText} accessibilityLabel="onboarding-selected-count">
                    {locale === "vi"
                      ? `Đã chọn ${totalSelectedGoals} thói quen`
                      : `Selected ${totalSelectedGoals} habits`}
                  </Text>
                  <View style={styles.planSecondaryActions}>
                    <TouchableOpacity
                      style={styles.miniOutlineBtn}
                      onPress={() => {
                        setDiscoveryScreen(1);
                        setStep("discovery");
                      }}
                    >
                      <ArrowLeft size={12} color="#cbd5e1" />
                      <Text style={styles.miniOutlineBtnText}>{locale === "vi" ? "Sửa vấn đề" : "Edit focus"}</Text>
                    </TouchableOpacity>
                    {builtProfile && (
                      <TouchableOpacity
                        style={styles.miniOutlineBtn}
                        accessibilityLabel="plan-retry-ai-btn"
                        onPress={() => void runAdvisorAnalysis(builtProfile, requestQuestId)}
                      >
                        <RefreshCw size={12} color="#34d399" />
                        <Text style={[styles.miniOutlineBtnText, { color: "#34d399" }]}>
                          {locale === "vi" ? "Gợi ý lại" : "Retry suggestions"}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.enterRealmBtn}
                  accessibilityRole="button"
                  accessibilityLabel="onboarding-enter-world-btn"
                  activeOpacity={0.85}
                  onPress={() => {
                    triggerSuccessHaptic();
                    setMascotMood("wave");
                    setStep("mascot_ready");
                  }}
                  disabled={completing || !builtProfile}
                >
                  {completing ? (
                    <ActivityIndicator size="small" color="#042f2e" />
                  ) : (
                    <>
                      <Text style={styles.enterRealmBtnText} numberOfLines={1}>
                        {locale === "vi" ? "Bắt Đầu Hành Trình (+50 EXP)" : "Start Journey (+50 EXP)"}
                      </Text>
                      <ArrowRight size={16} color="#042f2e" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* ============================================================== */}
      {/* HEALTHCLUES COMPANION FINALE (BEFORE WORLD ENTRY)              */}
      {/* ============================================================== */}
      {step === "mascot_ready" && (
        <ImageBackground
          source={require("../../assets/game/regions/healthclues-world-overworld.webp")}
          style={styles.mascotOnboardingBackground}
          resizeMode="cover"
        >
          <View style={styles.mascotOnboardingVignette} />
          <View style={styles.mascotFinaleContent}>
            <View style={styles.mascotProgressPill}>
              <Check size={13} color="#d1fae5" />
              <Text style={styles.mascotProgressText}>
                {locale === "vi" ? "SẴN SÀNG LÊN ĐƯỜNG" : "READY TO GO"}
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                playDolphinGiggle(0.35);
                handleMascotTap();
              }}
              accessibilityRole="button"
              accessibilityLabel={locale === "vi" ? "Linh vật Mầm Nhỏ đang vẫy chào" : "Little Sprout mascot waving"}
              style={styles.mascotReadyCircleWrap}
            >
              <View style={styles.mascotReadyGlowRing} />
              <Image
                source={
                  mascotMood === "laugh" || mascotMood === "sad" || mascotMood === "sulk"
                    ? MASCOT_SPRITES[mascotMood]
                    : MASCOT_SPRITES.wave
                }
                style={{ width: 110, height: 110 }}
                contentFit="contain"
                transition={0}
              />
            </TouchableOpacity>
            <View style={styles.mascotDialogueCard}>
              <Text style={styles.mascotDialogueName}>Lumi</Text>
              <Text style={styles.mascotDialogueTitle}>{t().quizNarrative.finaleTitle}</Text>
              <Text style={styles.mascotDialogueBody}>{t().quizNarrative.finaleBody}</Text>
            </View>
            <TouchableOpacity
              style={styles.mascotPrimaryCta}
              accessibilityRole="button"
              accessibilityLabel="mascot-enter-healthclues-realm-btn"
              activeOpacity={0.86}
              onPress={handleEnterWorld}
              disabled={completing}
            >
              {completing ? (
                <ActivityIndicator size="small" color="#052e2b" />
              ) : (
                <>
                  <Text style={styles.mascotPrimaryCtaText}>{t().quizNarrative.enterWorldBtn}</Text>
                  <ArrowRight size={19} color="#052e2b" />
                </>
              )}
            </TouchableOpacity>
          </View>
        </ImageBackground>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#071713" },
  welcomeBackground: { flex: 1, width: "100%", height: "100%" },
  welcomeVignette: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(7, 23, 19, 0.72)" },
  welcomeTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === "android" ? 10 : 6,
    paddingBottom: 8,
    zIndex: 10,
  },
  brandBadge: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1, flexShrink: 1, marginRight: 8 },
  brandTextWrap: { flexShrink: 1 },
  brandIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(230, 205, 136, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(230, 205, 136, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitleText: { fontFamily: fonts.uiExtraBold, fontSize: 13.5, fontWeight: "900", color: "#fef08a", letterSpacing: 0.6 },
  brandSubtitleText: { fontFamily: fonts.uiSemiBold, fontSize: 10.5, fontWeight: "700", color: "rgba(254, 240, 138, 0.78)", letterSpacing: 0.3 },
  welcomeTopActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  topAudioIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(7, 23, 19, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(230, 205, 136, 0.4)",
  },
  topSignInBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: "rgba(7, 23, 19, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(230, 205, 136, 0.4)",
  },
  topSignInText: { fontSize: 12, fontWeight: "700", color: "#fef08a" },
  welcomeCenterContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, alignItems: "center" },
  welcomeChibiWrapper: {
    position: "relative",
    width: 140,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  welcomeChibiImg: { width: 128, height: 128 },
  welcomeFireflyGlow: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(230, 205, 136, 0.12)",
  },
  cozyEyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
    marginBottom: spacing.sm,
  },
  cozyEyebrowText: { fontFamily: fonts.uiBold, fontSize: 11, fontWeight: "800", color: "#fef08a", letterSpacing: 0.5 },
  heroMainTitle: { fontFamily: fonts.displayBold, fontSize: 34, fontWeight: "900", color: "#ffffff", letterSpacing: 1.2, textAlign: "center" },
  heroSubSerif: { fontFamily: fonts.displaySemiBold, fontSize: 19, fontWeight: "700", color: "#e6cd88", textAlign: "center", marginTop: 4, marginBottom: 8 },
  heroDescParagraph: {
    fontFamily: fonts.ui,
    fontSize: 13.5,
    lineHeight: 20,
    color: "rgba(255, 255, 255, 0.86)",
    textAlign: "center",
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  languagePillContainer: { alignItems: "center", marginBottom: spacing.lg },
  languageLabel: { fontSize: 11, fontWeight: "600", color: "rgba(255, 255, 255, 0.6)", marginBottom: 6 },
  langButtonsRow: {
    flexDirection: "row",
    backgroundColor: "rgba(7, 23, 19, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: radius.full,
    padding: 3,
    gap: 4,
  },
  langBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    minHeight: 40,
    justifyContent: "center",
    borderRadius: radius.full,
  },
  langBtnActive: { backgroundColor: "#e6cd88" },
  langBtnText: { fontSize: 12, fontWeight: "700", color: "rgba(255, 255, 255, 0.7)" },
  langBtnTextActive: { color: "#19322c" },
  startJourneyCtaBtn: {
    width: "100%",
    maxWidth: 420,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#e6cd88",
    borderRadius: radius.xl,
    paddingVertical: 16,
    minHeight: 52,
    marginBottom: spacing.sm,
  },
  startJourneyCtaText: { fontFamily: fonts.uiExtraBold, fontSize: 16, fontWeight: "900", color: "#3d2c06" },
  alreadyAccountLink: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: spacing.sm,
  },
  alreadyAccountText: { fontFamily: fonts.uiSemiBold, fontSize: 13, fontWeight: "700", color: "#fef08a", textDecorationLine: "underline" },
  disclaimerText: { fontFamily: fonts.ui, fontSize: 11.5, color: "rgba(255, 255, 255, 0.56)", textAlign: "center", lineHeight: 17, marginBottom: spacing.lg },
  bottomWorldNoteRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: spacing.sm },
  noteLine: { width: 32, height: 1, backgroundColor: "rgba(230, 205, 136, 0.3)" },
  bottomWorldNoteText: { fontFamily: fonts.uiBold, fontSize: 10.5, fontWeight: "800", color: "rgba(230, 205, 136, 0.78)", letterSpacing: 1 },

  mascotOnboardingBackground: { flex: 1, width: "100%", height: "100%" },
  mascotOnboardingVignette: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(4, 28, 22, 0.62)" },
  mascotOnboardingContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  mascotFinaleContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  mascotProgressPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "rgba(4, 43, 33, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(253, 224, 71, 0.6)",
    marginBottom: 6,
  },
  mascotProgressText: { fontFamily: fonts.uiBold, fontSize: 10.5, fontWeight: "800", color: "#fef08a", letterSpacing: 0.7 },
  mascotTouchTarget: { width: "100%", maxWidth: 350, alignItems: "center", minHeight: 258 },
  mascotMotionWrap: { width: 282, height: 282, position: "relative", alignItems: "center", justifyContent: "center" },
  mascotSprite: { ...StyleSheet.absoluteFillObject },
  mascotTouchTargetCompact: { width: 84, minHeight: 84, flexShrink: 0 },
  mascotMotionWrapCompact: { width: 80, height: 80 },
  mascotDialogueCard: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: "rgba(4, 43, 33, 0.94)",
    borderWidth: 1.5,
    borderColor: "rgba(253, 224, 71, 0.58)",
    borderRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  mascotDialogueName: { fontFamily: fonts.uiExtraBold, fontSize: 11, fontWeight: "900", color: "#6ee7b7", letterSpacing: 0.7, textTransform: "uppercase", marginBottom: 4 },
  mascotDialogueTitle: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 28, fontWeight: "900", color: "#fff7cf", textAlign: "center", marginBottom: 7 },
  mascotDialogueBody: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.9)", textAlign: "center" },
  mascotTapCaption: { fontFamily: fonts.uiSemiBold, fontSize: 11.5, fontWeight: "700", color: "rgba(255,255,255,0.76)", textAlign: "center", marginTop: 10 },
  mascotHintText: { fontFamily: fonts.uiSemiBold, fontSize: 12, lineHeight: 17, color: "#fef08a", textAlign: "center", marginTop: 6, maxWidth: 360 },
  mascotPrimaryCta: {
    width: "100%",
    maxWidth: 500,
    minHeight: 54,
    marginTop: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: "#e6cd88",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: spacing.md,
  },
  mascotPrimaryCtaText: { fontFamily: fonts.uiExtraBold, fontSize: 15.5, fontWeight: "900", color: "#052e2b" },

  stepViewportContainer: { flex: 1, backgroundColor: "#071713" },
  stepTrailFixedWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    paddingBottom: 0,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  stepTrailBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
  },
  stepTrailPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: radius.full,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  stepTrailPillActive: {
    backgroundColor: "#fde68a",
    borderColor: "#f59e0b",
  },
  stepTrailPillDone: {
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderColor: "rgba(52, 211, 153, 0.45)",
  },
  stepTrailText: { fontFamily: fonts.uiSemiBold, fontSize: 11.5, fontWeight: "700", color: colors.textSecondary },
  stepTrailTextActive: { color: "#78350f" },
  stepTrailTextDone: { color: "#6ee7b7" },
  stepTrailConnector: { width: 8, height: 1.5, backgroundColor: "rgba(255,255,255,0.16)", marginHorizontal: 3 },

  innerScroll: { flex: 1, backgroundColor: "#071713" },
  innerScrollContent: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, maxWidth: 640, width: "100%", alignSelf: "center" },
  innerScrollContentWithSticky: {
    flexGrow: 1,
    paddingHorizontal: 0,
    paddingTop: 4,
    paddingBottom: 0,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  stickyBottomBar: {
    backgroundColor: "#fbf8f0",
    borderTopWidth: 1,
    borderTopColor: "#e6ddcc",
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 14,
  },
  stickyBottomBarDark: {
    backgroundColor: "#091e18",
    borderTopWidth: 1,
    borderTopColor: "rgba(52, 211, 153, 0.25)",
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 12,
  },
  stickyInnerMaxWidth: { maxWidth: 640, width: "100%", alignSelf: "center" },
  chapterHeaderCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderRadius: radius.xl,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  chapterAvatar: { width: 44, height: 44 },
  chapterInfo: { flex: 1 },
  chapterKicker: { fontFamily: fonts.uiBold, fontSize: 11, fontWeight: "800", color: colors.emeraldLight, letterSpacing: 0.4 },
  chapterTitle: { fontFamily: fonts.uiBold, fontSize: 15, fontWeight: "700", color: "#ffffff", marginTop: 2 },
  parchmentCard: {
    flexGrow: 1,
    flex: 1,
    minHeight: 600,
    backgroundColor: "#fbf8f0",
    borderRadius: radius.xxl,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    justifyContent: "flex-start",
  },
  discoveryMascotRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: "#ecfdf5",
    borderWidth: 1.5,
    borderColor: "#6ee7b7",
    borderRadius: radius.xxl,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
    shadowColor: "#047857",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  discoveryMascotSpeech: { flex: 1, paddingHorizontal: 4 },
  discoveryMascotName: { fontFamily: fonts.uiExtraBold, fontSize: 14, fontWeight: "900", color: "#047857", letterSpacing: 0.35, marginBottom: 4 },
  discoveryMascotCopy: { fontFamily: fonts.uiSemiBold, fontSize: 13, lineHeight: 19, fontWeight: "600", color: "#134e4a" },
  quickChoiceIcon: { fontSize: 16, color: "#8a6820" },
  parchmentKickerRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  parchmentKicker: { fontFamily: fonts.uiExtraBold, fontSize: 11, fontWeight: "900", color: "#047857", letterSpacing: 0.8 },
  parchmentTitle: { fontFamily: fonts.displayBold, fontSize: 19, fontWeight: "900", color: "#132a22", marginTop: 1, marginBottom: 5, lineHeight: 24 },
  parchmentDesc: { fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, color: "#3f594e", marginBottom: 7 },
  lockNoticeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef3c7",
    borderWidth: 1,
    borderColor: "#f59e0b",
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  lockNoticeText: { fontSize: 12, fontWeight: "600", color: "#92400e", flex: 1 },
  questOptionsList: { gap: spacing.md, marginBottom: spacing.lg },
  questItemCard: { borderRadius: radius.xl, overflow: "hidden", borderWidth: 2, borderColor: "transparent" },
  questItemCardActive: { borderColor: "#059669" },
  questItemCardLocked: { opacity: 0.72 },
  questCardBgImage: { width: "100%", minHeight: 135, justifyContent: "flex-end" },
  questOverlayDark: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(10, 25, 20, 0.78)" },
  questOverlayDarker: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15, 15, 25, 0.88)" },
  questContentFront: { padding: spacing.md },
  questBadgeRow: { flexDirection: "row", marginBottom: 6 },
  questBadgeActive: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#10b981", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  questBadgeActiveText: { fontFamily: fonts.uiExtraBold, fontSize: 10.5, fontWeight: "900", color: "#042f2e" },
  questBadgeLocked: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    borderWidth: 1,
    borderColor: "#f59e0b",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  questBadgeLockedText: { fontFamily: fonts.uiBold, fontSize: 10.5, fontWeight: "800", color: "#fcd34d" },
  questHeroInfo: { gap: 4 },
  questNameMain: { fontFamily: fonts.displayBold, fontSize: 19, fontWeight: "900", color: "#ffffff" },
  companionTag: { flexDirection: "row", alignItems: "center", gap: 6 },
  companionMiniIcon: { width: 18, height: 18 },
  companionTagName: { fontSize: 12, fontWeight: "700", color: "#34d399" },
  companionLocked: { fontSize: 11, fontWeight: "600", color: "rgba(255, 255, 255, 0.6)" },
  questSummaryText: { fontSize: 11.5, lineHeight: 16, color: "rgba(255, 255, 255, 0.88)", marginTop: 2 },
  questSummaryTextLocked: { fontSize: 11, lineHeight: 16, color: "rgba(255, 255, 255, 0.5)", marginTop: 2 },
  parchmentContinueBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.emerald,
    borderRadius: radius.xl,
    paddingVertical: 14,
  },
  parchmentContinueText: { fontSize: 15, fontWeight: "800", color: "#042f2e" },

  // Discovery Step Styles
  discoveryTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  stepBadgePill: {
    backgroundColor: "#fffbf0",
    borderWidth: 1,
    borderColor: "#d6c48a",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  stepBadgePillText: { fontSize: 10.5, fontWeight: "800", color: "#856526" },
  concernsGrid: { gap: 10, marginBottom: 14 },
  concernChipCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#ded9c5",
    borderRadius: radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 52,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
  },
  concernChipCardActive: { borderColor: "#9c7b33", backgroundColor: "#fff4d1" },
  concernCheckSquare: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: "#cfc6ab",
    backgroundColor: "#faf8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  concernCheckSquareActive: { backgroundColor: "#8a6820", borderColor: "#8a6820" },
  concernLabelText: { flex: 1, fontSize: 13.5, fontWeight: "700", color: "#2a3c33" },
  concernLabelTextActive: { color: "#132a22" },
  primaryFocusBox: {
    backgroundColor: "#fffaf0",
    borderWidth: 1,
    borderColor: "#dfc982",
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  primaryFocusTitle: { fontSize: 11, fontWeight: "800", color: "#80652f", textTransform: "uppercase", marginBottom: 6 },
  primaryFocusPills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  focusStarPill: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#c8bc94",
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  focusStarPillActive: { backgroundColor: "#1b4a3e", borderColor: "#1b4a3e" },
  focusStarText: { fontSize: 11.5, fontWeight: "700", color: "#294235" },
  focusStarTextActive: { color: "#fff6db" },
  inputFieldBox: { marginTop: 4, marginBottom: 8 },
  parchmentInputLabel: { fontSize: 12, fontWeight: "800", color: "#233d32", marginBottom: 6 },
  parchmentTextInput: {
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#c9be9a",
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: "#132a22",
  },
  discoveryErrorBox: { backgroundColor: "#fee2e2", borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.md },
  discoveryErrorText: { fontSize: 12, fontWeight: "700", color: "#991b1b" },
  safetyParchmentNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#ecfdf5",
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  safetyParchmentText: { flex: 1, fontSize: 11.5, color: "#065f46", lineHeight: 16 },
  discoveryFooterRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 4 },
  parchmentBackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "#b8a674",
    backgroundColor: "#ffffff",
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  parchmentBackBtnText: { fontSize: 13, fontWeight: "700", color: "#354f42" },
  parchmentNextBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#1b4a3e",
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  parchmentNextBtnText: { fontSize: 13.5, fontWeight: "800", color: "#fff6db" },

  // Plan Screen Styles
  planHeaderBox: { alignItems: "center", marginBottom: spacing.md },
  lumiAvatarBox: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderWidth: 2,
    borderColor: colors.emeraldLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  lumiAvatarImg: { width: 54, height: 54 },
  planHeaderTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    borderWidth: 1,
    borderColor: colors.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginBottom: 6,
  },
  planHeaderTagText: { fontFamily: fonts.uiBold, fontSize: 11, fontWeight: "800", color: colors.goldLight, letterSpacing: 0.4 },
  planMainTitle: { fontFamily: fonts.displayBold, fontSize: 20, fontWeight: "800", color: colors.textPrimary, textAlign: "center", marginBottom: 4 },
  planSubtitle: { fontFamily: fonts.ui, fontSize: 13, color: colors.textSecondary, textAlign: "center", lineHeight: 19 },
  planReassurePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(110, 231, 183, 0.28)",
  },
  planReassureText: { fontFamily: fonts.uiSemiBold, fontSize: 11.5, fontWeight: "600", color: "#a7f3d0" },
  loadingCard: {
    backgroundColor: "rgba(10, 26, 21, 0.9)",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderGold,
    padding: spacing.xl,
    alignItems: "center",
    gap: 10,
  },
  loadingCardTitle: { fontSize: 14.5, fontWeight: "800", color: colors.textGold, textAlign: "center" },
  loadingCardSub: { fontSize: 12, color: colors.textSecondary, textAlign: "center", lineHeight: 17 },
  quickFallbackBtn: {
    marginTop: 6,
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.full,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderWidth: 1,
    borderColor: colors.emeraldLight,
  },
  quickFallbackBtnText: { fontSize: 12.5, fontWeight: "800", color: "#6ee7b7" },
  planCardsList: { gap: 10, marginBottom: spacing.md },
  aiGoalCard: {
    backgroundColor: "rgba(10, 26, 21, 0.94)",
    borderWidth: 1.5,
    borderColor: "rgba(52, 211, 153, 0.35)",
    borderRadius: radius.xl,
    padding: 12,
    gap: 8,
  },
  aiGoalCardExcluded: { opacity: 0.55, borderColor: "rgba(255,255,255,0.12)" },
  aiGoalTopRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  goalToggleHitbox: {
    width: 44,
    height: 44,
    marginLeft: -8,
    marginVertical: -6,
    alignItems: "center",
    justifyContent: "center",
  },
  goalToggleSeal: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.emeraldLight,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  goalToggleSealActive: { backgroundColor: colors.emeraldLight },
  aiGoalTitle: { fontFamily: fonts.uiBold, fontSize: 14.5, fontWeight: "800", color: "#ffffff" },
  expPill: {
    fontFamily: fonts.uiBold,
    fontSize: 11,
    fontWeight: "800",
    color: colors.goldLight,
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: radius.sm,
  },
  aiGoalReason: { fontFamily: fonts.ui, fontSize: 12, color: "#a7f3d0", lineHeight: 17 },
  optionChipsCol: { gap: 6 },
  levelOptionBtn: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: radius.md,
    padding: 10,
    minHeight: 44,
    justifyContent: "center",
  },
  levelOptionBtnActive: { backgroundColor: "rgba(16, 185, 129, 0.16)", borderColor: colors.emeraldLight },
  levelHeaderRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  levelBadgeA: {
    fontFamily: fonts.uiBold,
    fontSize: 10.5,
    fontWeight: "800",
    color: "#064e3b",
    backgroundColor: "#6ee7b7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  levelBadgeB: {
    fontFamily: fonts.uiBold,
    fontSize: 10.5,
    fontWeight: "800",
    color: "#451a03",
    backgroundColor: "#fcd34d",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  levelBadgeCustom: {
    fontFamily: fonts.uiBold,
    fontSize: 10.5,
    fontWeight: "800",
    color: "#e0e7ff",
    backgroundColor: "rgba(99, 102, 241, 0.45)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  levelTitleText: { flex: 1, fontSize: 12, fontWeight: "700", color: "#ffffff" },
  levelActionText: { fontSize: 11, color: colors.textSecondary, lineHeight: 15 },
  inlineCustomRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  inlineCustomInput: {
    flex: 1,
    backgroundColor: "#0a1c17",
    borderWidth: 1,
    borderColor: colors.borderGold,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
    color: "#ffffff",
  },
  inlineCustomSaveBtn: {
    backgroundColor: colors.emeraldLight,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  inlineCustomSaveText: { fontSize: 12, fontWeight: "800", color: "#042f2e" },

  extraCustomSection: {
    backgroundColor: "rgba(250, 204, 21, 0.08)",
    borderWidth: 1,
    borderColor: colors.borderGold,
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    gap: 6,
  },
  extraCustomHeading: { fontSize: 11.5, fontWeight: "800", color: colors.textGold },
  extraCustomItem: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(0,0,0,0.25)", borderRadius: radius.md, padding: 8 },
  extraCustomTitle: { fontSize: 13, fontWeight: "700", color: "#ffffff" },
  extraCustomMeta: { fontSize: 11, color: colors.emeraldLight, marginTop: 1 },

  addCustomToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.borderGold,
    borderRadius: radius.lg,
    minHeight: 44,
    paddingVertical: 11,
    marginBottom: spacing.sm,
    backgroundColor: "rgba(250, 204, 21, 0.06)",
  },
  addCustomToggleText: { fontSize: 12.5, fontWeight: "700", color: colors.textGold },
  addCustomBox: {
    backgroundColor: "rgba(10, 26, 21, 0.96)",
    borderWidth: 1,
    borderColor: colors.borderGold,
    borderRadius: radius.lg,
    padding: spacing.sm,
    gap: 8,
    marginBottom: spacing.sm,
  },
  categoryChipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  catChip: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  catChipActive: { borderColor: colors.emeraldLight, backgroundColor: "rgba(16, 185, 129, 0.18)" },
  catChipText: { fontSize: 11.5, fontWeight: "700", color: colors.textSecondary },
  catChipTextActive: { color: colors.emeraldLight },
  newHabitErrorText: { fontSize: 11.5, fontWeight: "700", color: "#fb7185" },
  confirmCustomHabitBtn: {
    backgroundColor: colors.gold,
    borderRadius: radius.md,
    minHeight: 44,
    justifyContent: "center",
    paddingVertical: 11,
    alignItems: "center",
  },
  confirmCustomHabitBtnText: { fontSize: 13, fontWeight: "800", color: "#2d1d04" },

  planFooterMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
    marginTop: 0,
  },
  selectedCountText: { fontSize: 12.5, fontWeight: "800", color: colors.emeraldLight },
  planSecondaryActions: { flexDirection: "row", gap: 8 },
  miniOutlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 38,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  miniOutlineBtnText: { fontSize: 11.5, fontWeight: "700", color: "#cbd5e1" },
  enterRealmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 48,
    backgroundColor: "#10b981",
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: "#fde047",
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginTop: 2,
  },
  enterRealmBtnText: { fontSize: 14, fontWeight: "800", color: "#042f2e" },
  mascotReadyCircleWrap: {
    width: 130,
    height: 130,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  mascotReadyGlowRing: {
    position: "absolute",
    width: 126,
    height: 126,
    borderRadius: 63,
    backgroundColor: "rgba(52, 211, 153, 0.15)",
    borderWidth: 1.5,
    borderColor: "rgba(52, 211, 153, 0.45)",
    shadowColor: "#34d399",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 3,
  },
});
