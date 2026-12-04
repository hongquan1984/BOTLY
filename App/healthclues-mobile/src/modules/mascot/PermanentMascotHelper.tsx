import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Platform,
  useWindowDimensions,
  DeviceEventEmitter,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { usePathname, useRouter } from "expo-router";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import {
  Sparkles,
  RotateCcw,
  X,
  Plus,
  Check,
  AlertTriangle,
  Send,
  Info,
} from "lucide-react-native";
import { MASCOT_SPRITES, SproutMood } from "./MascotSprout";
import { playDolphinChirp, playDolphinGiggle } from "../audio/dolphinAudio";
import { completeVillageTour } from "../tour/villageTourService";
import { resetFirstLoopToQuiz, setFirstLoopStep } from "../tour/firstLoopService";
import { getStoredCoins, spendCoins } from "../economy/economyStorage";
import { isCinematicTourOpen } from "../tour/VillageCinematicTourModal";
import { IntroStoryPlayer } from "../story/IntroStoryPlayer";
import { useLocale } from "@/localization";
import { LUMI_CHAT_TEXT, pickLocale } from "@/localization/worldAndScreens";
import { useAuth } from "@/hooks/useAuth";
import { useWorld } from "@/hooks/useWorld";
import {
  LumiCadenceSlot,
  LumiDailyPromptResponse,
  LumiQuickChip,
  LumiReplyResponse,
  LUMI_MEMORY_UPDATED_EVENT,
  fetchLumiDailyPrompt,
  generateLumiRequestId,
  sanitizeNickname,
  submitLumiReply,
  updateLumiNickname,
} from "@/services/lumiMemory";

interface PermanentMascotHelperProps {
  onOpenDetective?: () => void;
  onOpenHomeShop?: () => void;
}

type LumiModalState = "STATE_NICKNAME" | "STATE_QUESTION_INPUT" | "STATE_FEEDBACK_NUDGE";

export function PermanentMascotHelper({
  onOpenDetective: _onOpenDetective,
  onOpenHomeShop: _onOpenHomeShop,
}: PermanentMascotHelperProps) {
  const { locale } = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { isAuthenticated } = useAuth();
  const { addHabit } = useWorld(isAuthenticated);

  const [modalVisible, setModalVisible] = useState(false);
  const [showStoryModal, setShowStoryModal] = useState(false);
  const [modalState, setModalState] = useState<LumiModalState>("STATE_QUESTION_INPUT");
  const [mood, setMood] = useState<SproutMood>("talk");
  const [isTourActive, setIsTourActive] = useState(() => isCinematicTourOpen());
  const [shortcutMenuExpanded, setShortcutMenuExpanded] = useState(false);

  // Prompt & Nickname state
  const [promptData, setPromptData] = useState<LumiDailyPromptResponse | null>(null);
  const [nicknameInput, setNicknameInput] = useState("");
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [savingNickname, setSavingNickname] = useState(false);

  // Step 1: Question input state
  const [freeText, setFreeText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const activeRequestIdRef = useRef<string>(generateLumiRequestId());

  // Step 2: Feedback & Nudge state
  const [replyResult, setReplyResult] = useState<LumiReplyResponse | null>(null);
  const [addingGoal, setAddingGoal] = useState(false);
  const [goalAdded, setGoalAdded] = useState(false);

  const autoCheckedRef = useRef(false);

  useEffect(() => {
    const handleVis = (e: any) => {
      setIsTourActive(e?.detail?.active ?? true);
    };
    if (typeof window !== "undefined") {
      window.addEventListener("healthclues-tour-active", handleVis);
    }
    const sub = DeviceEventEmitter.addListener("CINEMATIC_TOUR_VISIBILITY", (visible: boolean) => {
      setIsTourActive(!!visible);
    });
    const startSub = DeviceEventEmitter.addListener("VILLAGE_CINEMATIC_TOUR_START", () => {
      setIsTourActive(true);
    });
    const doneSub = DeviceEventEmitter.addListener("VILLAGE_CINEMATIC_TOUR_DONE", () => {
      setIsTourActive(false);
    });
    const menuSub = DeviceEventEmitter.addListener("WORLD_SHORTCUT_MENU_EXPANDED", (open: boolean) => {
      setShortcutMenuExpanded(!!open);
    });
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("healthclues-tour-active", handleVis);
      }
      sub.remove();
      startSub.remove();
      doneSub.remove();
      menuSub.remove();
    };
  }, []);

  // Gentle breathing animation for floating mascot button
  const breathe = useSharedValue(1);
  const floatY = useSharedValue(0);

  useEffect(() => {
    breathe.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 1200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    floatY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [breathe, floatY]);

  const loadPrompt = useCallback(async () => {
    const res = await fetchLumiDailyPrompt(locale);
    setPromptData(res);
    return res;
  }, [locale]);

  // Listen for nickname/reset updates from Profile screen
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(LUMI_MEMORY_UPDATED_EVENT, () => {
      void loadPrompt();
    });
    return () => sub.remove();
  }, [loadPrompt]);

  // Refresh prompt text when locale changes while modal is open
  useEffect(() => {
    if (modalVisible) {
      void loadPrompt();
    }
  }, [locale, modalVisible, loadPrompt]);

  // Preload Lumi prompt silently on game entry without auto-opening modal spam
  useEffect(() => {
    if (isTourActive || isCinematicTourOpen() || autoCheckedRef.current) return;
    const onGameRoute =
      pathname.includes("world") ||
      pathname.includes("home") ||
      pathname.includes("journey") ||
      pathname.includes("daily-care");
    if (!onGameRoute) return;

    autoCheckedRef.current = true;
    void loadPrompt().catch(() => {});
  }, [pathname, isTourActive, loadPrompt]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathe.value }, { translateY: floatY.value }],
  }));

  const handleOpen = async () => {
    playDolphinGiggle(0.35);
    activeRequestIdRef.current = generateLumiRequestId();
    setFreeText("");
    setReplyResult(null);
    setGoalAdded(false);
    setNicknameError(null);
    setMood("talk");

    const res = await loadPrompt();
    setModalState(res.needsNickname ? "STATE_NICKNAME" : "STATE_QUESTION_INPUT");
    setModalVisible(true);
  };

  const handleDismissSnooze = async () => {
    playDolphinChirp(0.3);
    setModalVisible(false);
    setMood("talk");
    if (modalState === "STATE_QUESTION_INPUT") {
      try {
        await submitLumiReply({
          requestId: generateLumiRequestId(),
          cadenceSlot: "snooze",
          locale,
          replySource: "snooze",
        });
      } catch {}
    }
  };

  const handleCloseDone = () => {
    playDolphinChirp(0.3);
    setModalVisible(false);
    setMood("talk");
  };

  const handleSaveNickname = async () => {
    const clean = sanitizeNickname(nicknameInput);
    if (!clean) {
      setNicknameError(pickLocale(locale, LUMI_CHAT_TEXT.nicknameErrorEmpty));
      return;
    }
    setNicknameError(null);
    setSavingNickname(true);
    try {
      await updateLumiNickname(clean);
      setNicknameInput("");
      await loadPrompt();
      setMood("talk");
      setModalState("STATE_QUESTION_INPUT");
    } catch {
      setNicknameError(pickLocale(locale, LUMI_CHAT_TEXT.nicknameErrorEmpty));
    } finally {
      setSavingNickname(false);
    }
  };

  const handleSendReply = async (chip?: LumiQuickChip) => {
    if (sendingReply) return;
    const trimmed = freeText.trim().slice(0, 140);
    if (!chip && !trimmed) return;

    setSendingReply(true);
    try {
      const slot: LumiCadenceSlot = promptData?.cadenceSlot || "morning";
      const res = await submitLumiReply({
        requestId: activeRequestIdRef.current,
        cadenceSlot: slot,
        locale,
        replySource: chip && trimmed ? "hybrid" : chip ? "chip" : "free_text",
        chipId: chip?.id,
        text: trimmed || chip?.label,
      });
      setReplyResult(res);
      setGoalAdded(false);
      setMood(res.safetyFlag === "urgent_red_flag" ? "sad" : "laugh");
      setModalState("STATE_FEEDBACK_NUDGE");
      if (res.safetyFlag !== "urgent_red_flag") {
        playDolphinGiggle(0.3);
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleAddSuggestedGoal = async () => {
    if (!replyResult?.suggestedGoal || addingGoal || goalAdded) return;
    setAddingGoal(true);
    try {
      const g = replyResult.suggestedGoal;
      await addHabit({
        id: g.id,
        title: g.title,
        titleEn: g.titleEn,
        category: g.category,
        categoryEn: g.categoryEn,
        target: g.target,
        targetEn: g.targetEn,
        unit: g.unit,
        unitEn: g.unitEn,
        daysPerWeek: g.daysPerWeek,
        expValue: g.expValue,
        description: g.description,
        descriptionEn: g.descriptionEn,
        evidence: g.evidence,
        evidenceEn: g.evidenceEn,
      });
      setGoalAdded(true);
      playDolphinGiggle(0.28);
    } finally {
      setAddingGoal(false);
    }
  };

  const handleRestartTour = async () => {
    setModalVisible(false);
    setMood("talk");
    try {
      await completeVillageTour();
      await setFirstLoopStep("world_shortcut");
    } catch {}
    if (!pathname?.includes("world") && pathname !== "/") {
      router.replace("/(game)/world");
    }
  };

  const handleReplayFromQuiz = async () => {
    setModalVisible(false);
    setMood("talk");
    try {
      const current = await getStoredCoins();
      if (current > 0) {
        await spendCoins(current);
      }
    } catch {}
    await resetFirstLoopToQuiz();
    router.replace("/(onboarding)/quiz");
  };

  const isHomeScreen = pathname === "/home" || pathname?.includes("home");
  const isDailyCareScreen = pathname === "/daily-care" || pathname?.includes("daily-care");
  const isWorldScreen = pathname === "/world" || pathname?.includes("world") || pathname === "/";

  if (isTourActive || isCinematicTourOpen() || (isWorldScreen && shortcutMenuExpanded)) return null;

  const displayName =
    promptData?.displayName || (locale === "en" ? "Traveler" : "Lãng Khách");
  const questionText =
    promptData?.promptText ||
    (locale === "en"
      ? `Hello ${displayName}! How are you feeling in Cloud Village today?`
      : `Chào ${displayName}! Hôm nay ở Làng Mây, cơ thể bạn cảm thấy thế nào?`);
  const quickChips: LumiQuickChip[] = promptData?.quickChips || [];

  const suggestedGoal = replyResult?.suggestedGoal || null;
  const suggestedTitle = suggestedGoal
    ? locale === "en"
      ? suggestedGoal.titleEn || suggestedGoal.title
      : suggestedGoal.title
    : "";
  const suggestedDesc = suggestedGoal
    ? locale === "en"
      ? suggestedGoal.descriptionEn || suggestedGoal.description || ""
      : suggestedGoal.description || ""
    : "";

  return (
    <>
      {/* Floating Lumi Mascot Button (existing sprite preserved) */}
      <View
        style={[
          styles.fixedContainer,
          isHomeScreen && styles.fixedContainerHome,
          isDailyCareScreen && styles.fixedContainerDailyCare,
          isWorldScreen && styles.fixedContainerWorld,
          isWorldScreen && width > 460
            ? { left: Math.round((width - Math.min(width, 430)) / 2) + 18 }
            : null,
        ]}
        pointerEvents="box-none"
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOpen}
          accessibilityRole="button"
          accessibilityLabel={locale === "en" ? "Lumi Companion" : "Trợ lý Lumi hướng dẫn"}
          style={[
            styles.mascotButton,
            isWorldScreen && styles.mascotButtonWorld,
            Platform.OS === "web" ? ({ outlineStyle: "none", outline: "none" } as any) : null,
          ]}
        >
          <View style={[styles.glowAura, isWorldScreen && styles.glowAuraWorld]} />
          <Animated.View style={animatedStyle}>
            <Image
              source={MASCOT_SPRITES.talk}
              style={[styles.mascotAvatar, isWorldScreen && styles.mascotAvatarWorld]}
              contentFit="contain"
            />
          </Animated.View>
          <View style={[styles.badgePill, isWorldScreen && styles.badgePillWorld]}>
            <Text numberOfLines={1} style={[styles.badgeText, isWorldScreen && styles.badgeTextWorld]}>Lumi 🌱</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Lumi Daily Memory Modal: Nickname -> Step 1 Question -> Step 2 Feedback & Nudge */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={
          modalState === "STATE_FEEDBACK_NUDGE" ? handleCloseDone : handleDismissSnooze
        }
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.dialogCard, { maxWidth: Math.min(width - 28, 440) }]}>
            {/* Header */}
            <View style={styles.dialogHeader}>
              <View style={styles.headerLeft}>
                <Image
                  source={MASCOT_SPRITES[mood]}
                  style={styles.dialogMascot}
                  contentFit="contain"
                />
                <View>
                  <Text style={styles.headerTitle}>
                    {locale === "en" ? "Companion Lumi" : "Lumi Đồng Hành"}
                  </Text>
                  <Text style={styles.headerSubtitle}>
                    {locale === "en" ? "Wellness Realm Mascot" : "Linh vật Xứ Sở Sức Khỏe"}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={
                  modalState === "STATE_FEEDBACK_NUDGE" ? handleCloseDone : handleDismissSnooze
                }
                accessibilityRole="button"
                accessibilityLabel={locale === "en" ? "Close Lumi" : "Đóng Lumi"}
                style={styles.closeBtn}
              >
                <X size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollBody}>
              {/* STATE 0: ONE-TIME NICKNAME ONBOARDING */}
              {modalState === "STATE_NICKNAME" && (
                <View style={styles.stepSection}>
                  <Text style={styles.questionHeadline}>
                    {pickLocale(locale, LUMI_CHAT_TEXT.nicknameTitle)}
                  </Text>
                  <Text style={styles.storyPromptText}>
                    {pickLocale(locale, LUMI_CHAT_TEXT.nicknamePrompt)}
                  </Text>

                  <TextInput
                    style={styles.textInput}
                    value={nicknameInput}
                    onChangeText={(val) => {
                      setNicknameInput(val);
                      if (nicknameError) setNicknameError(null);
                    }}
                    placeholder={pickLocale(locale, LUMI_CHAT_TEXT.nicknamePlaceholder)}
                    placeholderTextColor="#64748b"
                    maxLength={30}
                    autoFocus={Platform.OS === "web"}
                    accessibilityLabel="lumi-nickname-input"
                  />

                  {nicknameError && <Text style={styles.errorText}>{nicknameError}</Text>}

                  <TouchableOpacity
                    style={[styles.primaryBtn, savingNickname && { opacity: 0.7 }]}
                    onPress={handleSaveNickname}
                    disabled={savingNickname}
                    accessibilityRole="button"
                    accessibilityLabel="lumi-save-nickname-btn"
                  >
                    {savingNickname ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>
                        {pickLocale(locale, LUMI_CHAT_TEXT.nicknameSaveBtn)}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* STATE 1: QUESTION & HYBRID INPUT (NO suggestion card rendered here!) */}
              {modalState === "STATE_QUESTION_INPUT" && (
                <View style={styles.stepSection}>
                  <View style={styles.speechBubbleCard}>
                    <Text style={styles.storyPromptText}>{questionText}</Text>
                  </View>

                  {/* Quick Chips */}
                  <View style={styles.chipsWrap}>
                    {quickChips.map((chip) => (
                      <TouchableOpacity
                        key={chip.id}
                        style={styles.quickChipBtn}
                        onPress={() => handleSendReply(chip)}
                        disabled={sendingReply}
                        accessibilityRole="button"
                        accessibilityLabel={`lumi-chip-${chip.id}`}
                      >
                        <Text style={styles.quickChipText}>{chip.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Single-line Free Text Input (max 140 chars) */}
                  <View style={styles.inputRow}>
                    <TextInput
                      style={[styles.textInput, styles.flexInput]}
                      value={freeText}
                      onChangeText={setFreeText}
                      placeholder={pickLocale(locale, LUMI_CHAT_TEXT.inputPlaceholder)}
                      placeholderTextColor="#64748b"
                      maxLength={140}
                      returnKeyType="send"
                      onSubmitEditing={() => handleSendReply()}
                      accessibilityLabel="lumi-reply-input"
                    />
                    <TouchableOpacity
                      style={[
                        styles.sendBtn,
                        (!freeText.trim() || sendingReply) && { opacity: 0.45 },
                      ]}
                      onPress={() => handleSendReply()}
                      disabled={!freeText.trim() || sendingReply}
                      accessibilityRole="button"
                      accessibilityLabel={pickLocale(locale, LUMI_CHAT_TEXT.sendBtn)}
                    >
                      {sendingReply ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Send size={16} color="#ffffff" />
                      )}
                    </TouchableOpacity>
                  </View>

                  {/* Later / Snooze 2h */}
                  <TouchableOpacity
                    style={styles.laterBtn}
                    onPress={handleDismissSnooze}
                    accessibilityRole="button"
                  >
                    <Text style={styles.laterBtnText}>
                      {pickLocale(locale, LUMI_CHAT_TEXT.laterBtn)}
                    </Text>
                  </TouchableOpacity>

                  {/* Bottom Step-by-Step Tour Link */}
                  <View style={styles.dividerLine} />
                  <TouchableOpacity
                    style={styles.restartBtn}
                    onPress={handleRestartTour}
                    accessibilityRole="button"
                  >
                    <Info size={15} color="#34d399" />
                    <RotateCcw size={14} color="#34d399" />
                    <Text style={styles.restartText}>
                      {pickLocale(locale, LUMI_CHAT_TEXT.restartTourLink)}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.restartBtn, { marginTop: 6 }]}
                    onPress={() => void handleReplayFromQuiz()}
                    accessibilityRole="button"
                    accessibilityLabel="lumi-replay-from-quiz-btn"
                  >
                    <Sparkles size={14} color="#fbbf24" />
                    <Text style={[styles.restartText, { color: "#fde68a" }]}>
                      {locale === "en" ? "Replay from Quiz (New Player)" : "Chơi lại từ màn Quiz (Trải nghiệm mới)"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* STATE 2: LUMI FEEDBACK & TODAY'S SUGGESTION CARD */}
              {modalState === "STATE_FEEDBACK_NUDGE" && replyResult && (
                <View style={styles.stepSection}>
                  <View
                    style={[
                      styles.speechBubbleCard,
                      replyResult.safetyFlag === "urgent_red_flag" && styles.urgentBubbleCard,
                    ]}
                  >
                    {replyResult.safetyFlag === "urgent_red_flag" && (
                      <View style={styles.urgentBadgeRow}>
                        <AlertTriangle size={15} color="#fca5a5" />
                        <Text style={styles.urgentBadgeText}>
                          {pickLocale(locale, LUMI_CHAT_TEXT.urgentBadge)}
                        </Text>
                      </View>
                    )}
                    <Text style={styles.storyPromptText}>{replyResult.lumiMessage}</Text>
                  </View>

                  {/* Suggestion Card (hidden when urgent_red_flag or null) */}
                  {replyResult.safetyFlag !== "urgent_red_flag" && suggestedGoal && (
                    <View style={styles.suggestionCard} accessibilityLabel="lumi-suggestion-card">
                      <View style={styles.suggestionHeader}>
                        <Sparkles size={15} color="#fcd34d" />
                        <Text style={styles.suggestionHeaderText}>
                          {pickLocale(locale, LUMI_CHAT_TEXT.suggestionCardTitle)}
                        </Text>
                      </View>

                      <Text style={styles.suggestionGoalTitle}>{suggestedTitle}</Text>
                      {!!suggestedDesc && (
                        <Text style={styles.suggestionGoalDesc}>{suggestedDesc}</Text>
                      )}

                      <TouchableOpacity
                        style={[
                          styles.addToJourneyBtn,
                          goalAdded && styles.addedToJourneyBtn,
                        ]}
                        onPress={handleAddSuggestedGoal}
                        disabled={addingGoal || goalAdded}
                        accessibilityRole="button"
                        accessibilityLabel="lumi-add-to-journey-btn"
                      >
                        {addingGoal ? (
                          <ActivityIndicator size="small" color="#042f2e" />
                        ) : goalAdded ? (
                          <>
                            <Check size={15} color="#ecfdf5" />
                            <Text style={styles.addedToJourneyText}>
                              {pickLocale(locale, LUMI_CHAT_TEXT.addedToJourneyBtn)}
                            </Text>
                          </>
                        ) : (
                          <>
                            <Plus size={15} color="#042f2e" />
                            <Text style={styles.addToJourneyText}>
                              {pickLocale(locale, LUMI_CHAT_TEXT.addToJourneyBtn)}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={handleCloseDone}
                    accessibilityRole="button"
                    accessibilityLabel="lumi-done-play-btn"
                  >
                    <Text style={styles.primaryBtnText}>
                      {pickLocale(locale, LUMI_CHAT_TEXT.donePlayBtn)}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Replay Opening Cinematic Modal */}
      <Modal
        visible={showStoryModal}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setShowStoryModal(false)}
      >
        <IntroStoryPlayer
          onFinish={() => setShowStoryModal(false)}
          onSkip={() => setShowStoryModal(false)}
        />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fixedContainer: {
    position: "absolute",
    bottom: 84,
    right: 12,
    zIndex: 999,
  },
  fixedContainerHome: {
    bottom: 84,
    left: 12,
    right: undefined,
  },
  fixedContainerDailyCare: {
    bottom: 84,
    right: 12,
  },
  fixedContainerWorld: {
    bottom: 158,
    left: 18,
    right: undefined,
  },
  mascotButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(6, 26, 21, 0.92)",
    borderWidth: 2,
    borderColor: "rgba(52, 211, 153, 0.7)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10b981",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 8,
  },
  mascotButtonWorld: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2.5,
  },
  glowAura: {
    position: "absolute",
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "rgba(52, 211, 153, 0.18)",
  },
  glowAuraWorld: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "rgba(52, 211, 153, 0.24)",
  },
  mascotAvatar: {
    width: 50,
    height: 50,
  },
  mascotAvatarWorld: {
    width: 72,
    height: 72,
  },
  badgePill: {
    position: "absolute",
    bottom: -6,
    minWidth: 54,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    backgroundColor: "#059669",
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#a7f3d0",
  },
  badgePillWorld: {
    bottom: -9,
    minWidth: 66,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 12,
  },
  badgeTextWorld: {
    fontSize: 11,
  },
  badgeText: {
    fontSize: 8.5,
    fontWeight: "700",
    color: "#ffffff",
    letterSpacing: -0.2,
    flexShrink: 0,
    ...(Platform.OS === "web" ? ({ whiteSpace: "nowrap" } as any) : null),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(3, 10, 8, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 14,
  },
  dialogCard: {
    width: "100%",
    maxHeight: "86%",
    backgroundColor: "#061a15",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "rgba(52, 211, 153, 0.5)",
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
    elevation: 12,
    overflow: "hidden",
  },
  dialogHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(52, 211, 153, 0.2)",
    backgroundColor: "rgba(10, 38, 30, 0.95)",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dialogMascot: {
    width: 44,
    height: 44,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ecfdf5",
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: "#6ee7b7",
    fontWeight: "500",
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  scrollBody: {
    padding: 16,
  },
  stepSection: {
    gap: 12,
    paddingBottom: 6,
  },
  questionHeadline: {
    fontSize: 15,
    fontWeight: "800",
    color: "#6ee7b7",
  },
  speechBubbleCard: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.38)",
    borderRadius: 16,
    padding: 14,
  },
  urgentBubbleCard: {
    backgroundColor: "rgba(239, 68, 68, 0.16)",
    borderColor: "rgba(248, 113, 113, 0.65)",
  },
  urgentBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  urgentBadgeText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#fca5a5",
    textTransform: "uppercase",
  },
  storyPromptText: {
    fontSize: 14,
    lineHeight: 21,
    color: "#f8fafc",
    fontWeight: "500",
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quickChipBtn: {
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.45)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quickChipText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#d1fae5",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  textInput: {
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: "#f8fafc",
  },
  flexInput: {
    flex: 1,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    fontSize: 12,
    color: "#fca5a5",
    fontWeight: "600",
  },
  laterBtn: {
    alignSelf: "center",
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  laterBtnText: {
    fontSize: 13,
    color: "#94a3b8",
    fontWeight: "600",
  },
  dividerLine: {
    height: 1,
    backgroundColor: "rgba(52, 211, 153, 0.16)",
  },
  restartBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(52, 211, 153, 0.45)",
    borderRadius: 12,
    backgroundColor: "rgba(52, 211, 153, 0.06)",
  },
  restartText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#34d399",
  },
  suggestionCard: {
    backgroundColor: "rgba(251, 191, 36, 0.09)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.45)",
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  suggestionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  suggestionHeaderText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#fcd34d",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  suggestionGoalTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#fef3c7",
  },
  suggestionGoalDesc: {
    fontSize: 12.5,
    color: "#e2e8f0",
    lineHeight: 18,
  },
  addToJourneyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#34d399",
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 2,
  },
  addedToJourneyBtn: {
    backgroundColor: "#065f46",
    borderWidth: 1,
    borderColor: "#34d399",
  },
  addToJourneyText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#042f2e",
  },
  addedToJourneyText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ecfdf5",
  },
  primaryBtn: {
    backgroundColor: "#059669",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#ffffff",
  },
});
