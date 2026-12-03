import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Asset } from "expo-asset";
import { ResizeMode, Video } from "expo-av";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { Coins, X, Send, Sparkles, Calendar, Clock, User } from "lucide-react-native";
import { useLocale } from "@/localization";
import { ORACLE_TEXT, pickLocale } from "@/localization/worldAndScreens";
import { useEconomy } from "@/modules/economy/useEconomy";
import { setFirstLoopStep, useFirstLoopStep } from "@/modules/tour/firstLoopService";
import { removeStoredSession } from "@/services/api";
import { playSfx } from "@/services/gameAudio";
import { safeImpact, safeNotification } from "@/utils/safeHaptics";
import { ImpactFeedbackStyle, NotificationFeedbackType } from "expo-haptics";
import {
  type DailyFortune,
  type OracleProfile,
  buildLocalBaziFallbackAnswer,
  buildZodiacDailyInsight,
  createLocalOracleProfile,
  getElementDisplay,
  getElementLore,
  synthesizeLocalDailyFortune,
} from "./baziMobileEngine";
import { formatZodiacForLocale } from "./lifetimeChartEngine";
import {
  OracleApiError,
  type OracleEditPolicy,
  askOracleSage,
  claimOracleDailyReward,
  fetchOracleStatus,
  getVnLocalDate,
  unlockOracleDestiny,
} from "./oracleService";
import { LifetimeChartOverlay } from "./LifetimeChartOverlay";

const BG_IMAGE = require("../../../assets/thien-co-cac/background.jpg");
const SAGE_PORTRAIT = require("../../../assets/thien-co-cac/bach_hac_tien_sinh.png");
const DIVINATION_VIDEO = require("../../../assets/thien-co-cac/tien_sinh_bam_don.mp4");
const GUEST_ORACLE_CACHE_KEY = "@healthclues_guest_oracle_v1";

interface ThienCoCacModalProps {
  visible: boolean;
  onClose: () => void;
}

function isOracleAuthError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const anyErr = err as { status?: number; message?: string };
  if (anyErr.status === 401) return true;
  const msg = typeof anyErr.message === "string" ? anyErr.message : "";
  return /401|sign[\s-]?in|expired|unauthorized/i.test(msg);
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function normalizeBirthDateInput(raw: string): { valid: boolean; normalized?: string } {
  const s = raw.trim();
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (!isValidCalendarDate(y, m, d)) return { valid: false };
    return {
      valid: true,
      normalized: `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    };
  }
  const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (!isValidCalendarDate(y, m, d)) return { valid: false };
    return {
      valid: true,
      normalized: `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    };
  }
  return { valid: false };
}

function normalizeBirthTimeInput(raw: string): { valid: boolean; normalized?: string } {
  const s = raw.trim().toLowerCase();
  if (!s) return { valid: true, normalized: undefined };
  const match = s.match(/^(\d{1,2})(?:\s*(?::|h|g|giờ)\s*(\d{0,2}))?(?::\d{2})?(?:\s*(?:p|phút))?$/i);
  if (!match) return { valid: false };
  const h = Number(match[1]);
  const m = match[2] ? Number(match[2]) : 0;
  if (h < 0 || h > 23 || m < 0 || m > 59) return { valid: false };
  return { valid: true, normalized: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
}

function formatSolarDateLabel(dateStr: string | undefined, locale: "vi" | "en"): string {
  const m = (dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const wVi = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][now.getDay()];
    const wEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][now.getDay()];
    return locale === "en"
      ? `📅 Solar Date: ${wEn}, ${yyyy}-${mm}-${dd}`
      : `📅 Dương lịch: ${wVi}, ${dd}/${mm}/${yyyy}`;
  }
  const yyyy = Number(m[1]);
  const mm = m[2];
  const dd = m[3];
  const utc = new Date(`${m[1]}-${mm}-${dd}T12:00:00Z`);
  const dayIdx = utc.getUTCDay();
  const wVi = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][dayIdx];
  const wEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dayIdx];
  return locale === "en"
    ? `📅 Solar Date: ${wEn}, ${yyyy}-${mm}-${dd}`
    : `📅 Dương lịch: ${wVi}, ${dd}/${mm}/${yyyy}`;
}

interface ParsedReadingSection {
  index: number;
  title: string;
  items: Array<{ label?: string; body: string }>;
}

function cleanOracleMarkdown(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\*\*/g, "")
    .replace(/`+/g, "")
    .replace(/^#{1,4}\s*/gm, "")
    .trim();
}

function parseOracleReadingSections(rawText: string): ParsedReadingSection[] {
  const cleaned = cleanOracleMarkdown(rawText);
  if (!cleaned) return [];

  const lines = cleaned
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^BẠCH HẠC TIÊN SINH THẨM ĐỊNH|^WHITE CRANE SAGE/i.test(l));

  const sections: ParsedReadingSection[] = [];
  let current: ParsedReadingSection | null = null;

  for (const line of lines) {
    const headerMatch = line.match(/^([1-3])\.\s*(\[[^\]]+\]:?|.+)$/);
    if (headerMatch && (line.includes("[") || line.length <= 75)) {
      current = {
        index: Number(headerMatch[1]),
        title: `${headerMatch[1]}. ${headerMatch[2].replace(/:$/, "").trim()}`,
        items: [],
      };
      sections.push(current);
      continue;
    }

    if (!current) {
      current = { index: 0, title: "", items: [] };
      sections.push(current);
    }

    const bulletClean = line.replace(/^[•\-\*]\s*/, "").trim();
    if (!bulletClean) continue;
    const colonIdx = bulletClean.indexOf(":");
    if (colonIdx > 0 && colonIdx <= 44) {
      const label = bulletClean.slice(0, colonIdx).trim();
      const body = bulletClean.slice(colonIdx + 1).trim();
      current.items.push(body ? { label, body } : { body: bulletClean });
    } else {
      current.items.push({ body: bulletClean });
    }
  }

  return sections.filter((s) => s.items.length > 0 || s.title);
}

export const ThienCoCacModal: React.FC<ThienCoCacModalProps> = ({ visible, onClose }) => {
  const router = useRouter();
  const { locale } = useLocale();
  const { width, height } = useWindowDimensions();
  const isCompactLandscape = height < 520;
  const { coins: economyCoins, loading: economyLoading, refresh: refreshEconomy, addCoins: addEconomyCoins, spendCoins } = useEconomy();
  const firstLoopStep = useFirstLoopStep();
  const [detailUnlocked, setDetailUnlocked] = useState<boolean>(false);
  const [insufficientDetailPrompt, setInsufficientDetailPrompt] = useState<boolean>(false);
  const [guestPreviewMode, setGuestPreviewMode] = useState<boolean>(false);

  // Persisted State
  const [coins, setCoins] = useState<number>(economyCoins);
  const [profile, setProfile] = useState<OracleProfile | null>(null);
  const [fortune, setFortune] = useState<DailyFortune | null>(null);
  const [dailyClaimed, setDailyClaimed] = useState<boolean>(false);
  const [editingForm, setEditingForm] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"chart" | "daily">("chart");
  const [editPolicy, setEditPolicy] = useState<OracleEditPolicy>({
    editCount: 0,
    freeEditLimit: 2,
    freeEditsRemaining: 2,
    editFee: 50,
  });

  // Onboarding Form State
  const [fullName, setFullName] = useState<string>("");
  const [birthDate, setBirthDate] = useState<string>("1998-09-12");
  const [birthTime, setBirthTime] = useState<string>("09:30");
  const [gender, setGender] = useState<"male" | "female">("male");

  // Q&A State
  const [question, setQuestion] = useState<string>("");
  const [currentQuestion, setCurrentQuestion] = useState<string>("");
  const [latestAnswer, setLatestAnswer] = useState<string | null>(null);

  // Toast / Error Banner
  const [toastMsg, setToastMsg] = useState<{
    text: string;
    isError?: boolean;
    isAuthError?: boolean;
  } | null>(null);

  // Fullscreen Video -> 26%/74% Slide-up Divination Overlay State
  const [divinationActive, setDivinationActive] = useState<boolean>(false);
  const [divinationReady, setDivinationReady] = useState<boolean>(false);
  const [divinationMode, setDivinationMode] = useState<"natal" | "ask">("natal");
  const [divinationResult, setDivinationResult] = useState<string>("");
  const [divinationAiSource, setDivinationAiSource] = useState<string>("");
  const [lifetimeDetailVisible, setLifetimeDetailVisible] = useState<boolean>(false);

  const popupAnim = useRef(new Animated.Value(0)).current;
  const askLockRef = useRef<boolean>(false);

  useEffect(() => {
    if (!economyLoading) {
      setCoins(economyCoins);
    }
  }, [economyCoins, economyLoading]);

  useEffect(() => {
    AsyncStorage.getItem("healthclues-oracle-detail-unlocked-v1")
      .then((v) => {
        if (v === "true") setDetailUnlocked(true);
      })
      .catch(() => {});
  }, []);

  const detailLockRef = useRef<boolean>(false);

  const handleOpenLifetimeDetail = async () => {
    if (detailLockRef.current) return;
    if (detailUnlocked) {
      setInsufficientDetailPrompt(false);
      setLifetimeDetailVisible(true);
      return;
    }
    detailLockRef.current = true;
    try {
      const ok = await spendCoins(20);
      if (!ok) {
        setInsufficientDetailPrompt(true);
        showToast(
          locale === "en"
            ? `Need 20 Coins to unlock chart details (you have ${coins} Coins). Visit the Herb Garden to earn +20 Coins!`
            : `Cần 20 Xu để xem chi tiết lá số (hiện có ${coins} Xu). Hãy qua Vườn Thảo Mộc trồng cây & bán trà lấy +20 Xu nhé!`,
          true
        );
        return;
      }
      setInsufficientDetailPrompt(false);
      setDetailUnlocked(true);
      try {
        await AsyncStorage.setItem("healthclues-oracle-detail-unlocked-v1", "true");
      } catch {}
      setLifetimeDetailVisible(true);
      if (firstLoopStep === "oracle" || firstLoopStep === "oracle_detail") {
        await setFirstLoopStep("done");
        showToast(
          locale === "en"
            ? "Unlocked details (-20 Coins)! Check daily guidance here, or use Coins for Meditation & SkyStory (20 Coins)."
            : "Đã mở chi tiết lá số (-20 Xu)! Tiên Sinh sẽ tiết lộ thiên cơ hằng ngày, và bạn có thể dùng Xu vào Thiền hoặc Nghe Truyện (20 Xu)."
        );
      }
    } finally {
      detailLockRef.current = false;
    }
  };

  const showToast = (text: string, isError = false, isAuthError = false) => {
    setToastMsg({ text, isError, isAuthError });
    if (!isAuthError) {
      setTimeout(() => {
        setToastMsg((prev) => (prev?.text === text ? null : prev));
      }, 3600);
    }
  };

  const handleOracleError = (err: unknown, silentNonAuth = false) => {
    if (err instanceof OracleApiError && err.code === "insufficient_coins_edit") {
      if (typeof err.coins === "number") setCoins(err.coins);
      showToast(
        locale === "en"
          ? `Used all ${editPolicy.freeEditLimit} free edits. Need ${editPolicy.editFee} Coins to unlock a new chart!`
          : `Đã hết ${editPolicy.freeEditLimit} lượt đổi thông tin miễn phí. Cần ${editPolicy.editFee} Xu để đổi lá số mới!`,
        true
      );
      return;
    }
    if (err instanceof OracleApiError && err.code === "insufficient_coins") {
      if (typeof err.coins === "number") setCoins(err.coins);
      showToast(pickLocale(locale, ORACLE_TEXT.errInsufficientCoins), true);
      return;
    }
    if (isOracleAuthError(err)) {
      showToast(pickLocale(locale, ORACLE_TEXT.errAuthRequired), true, true);
      return;
    }
    const isHtmlErr =
      Boolean(err && typeof err === "object" && (err as { code?: string }).code === "html_response") ||
      (err instanceof Error && /<!DOCTYPE/i.test(err.message));
    if (!silentNonAuth || isHtmlErr) {
      const msg = err instanceof Error ? err.message : "Error";
      showToast(
        isHtmlErr && /<!DOCTYPE/i.test(msg)
          ? locale === "en"
            ? "API server unavailable (received HTML instead of JSON). Open http://127.0.0.1:8081 and press Ctrl+F5."
            : "Không kết nối được máy chủ API (nhận trang HTML). Hãy truy cập http://127.0.0.1:8081 và nhấn Ctrl+F5."
          : msg,
        true
      );
    }
  };

  const handleRelogin = async () => {
    await removeStoredSession().catch(() => {});
    onClose();
    router.replace("/(auth)/login");
  };

  // Load persisted Oracle profile + daily cache + wallet balance on open
  useEffect(() => {
    if (!visible) {
      setDivinationActive(false);
      setDivinationReady(false);
      setLifetimeDetailVisible(false);
      popupAnim.setValue(0);
      return;
    }

    let mounted = true;
    void fetchOracleStatus(locale)
      .then((res) => {
        if (!mounted) return;
        setGuestPreviewMode(false);
        setToastMsg(null);
        if (typeof res.coins === "number") setCoins(res.coins);
        if (res.editPolicy) setEditPolicy(res.editPolicy);
        if (res.hasProfile && res.profile) {
          setProfile(res.profile);
          setFullName(res.profile.fullName);
          setBirthDate(res.profile.birthDate);
          if (res.profile.birthTime) setBirthTime(res.profile.birthTime);
          if (res.profile.gender === "female" || res.profile.gender === "male") {
            setGender(res.profile.gender);
          }
          setFortune(res.fortune);
          setDailyClaimed(Boolean(res.dailyRewardClaimed));
          setEditingForm(false);
          setActiveTab(firstLoopStep === "oracle_detail" ? "chart" : "daily");
          if (res.recentConsultations && res.recentConsultations.length > 0) {
            setLatestAnswer(res.recentConsultations[0].answer);
          }
        } else {
          setEditingForm(true);
        }
      })
      .catch(async (err) => {
        if (!mounted) return;
        if (isOracleAuthError(err)) {
          setGuestPreviewMode(true);
          setToastMsg(null);
          try {
            const raw = await AsyncStorage.getItem(GUEST_ORACLE_CACHE_KEY);
            if (!mounted) return;
            if (raw) {
              const cached = JSON.parse(raw) as {
                profile?: OracleProfile;
                fortune?: DailyFortune;
                dailyClaimed?: boolean;
                claimedDate?: string;
              };
              if (cached?.profile) {
                const todayStr = getVnLocalDate();
                const freshFortune =
                  cached.fortune?.date === todayStr
                    ? cached.fortune
                    : synthesizeLocalDailyFortune(cached.profile, todayStr, locale);
                setProfile(cached.profile);
                setFullName(cached.profile.fullName);
                setBirthDate(cached.profile.birthDate);
                if (cached.profile.birthTime) setBirthTime(cached.profile.birthTime);
                if (cached.profile.gender === "female" || cached.profile.gender === "male") {
                  setGender(cached.profile.gender);
                }
                setFortune(freshFortune);
                setDailyClaimed(Boolean(cached.dailyClaimed && cached.claimedDate === todayStr));
                setEditingForm(false);
                setActiveTab("daily");
                return;
              }
            }
          } catch {}
          setEditingForm(true);
          return;
        }
        handleOracleError(err, true);
      });

    return () => {
      mounted = false;
    };
  }, [visible, locale, popupAnim]);

  const openDivinationPopupAnimation = () => {
    popupAnim.setValue(0);
    setDivinationReady(true);
    Animated.timing(popupAnim, {
      toValue: 1,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const closeDivinationOverlay = () => {
    Animated.timing(popupAnim, {
      toValue: 0,
      duration: 280,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setDivinationActive(false);
      setDivinationReady(false);
    });
  };

  // Triggered when user submits birth details ("KHAI MỞ BẢN MỆNH")
  const handleUnlockNatal = async () => {
    if (!fullName.trim()) {
      showToast(pickLocale(locale, ORACLE_TEXT.namePlaceholder), true);
      return;
    }
    const dateCheck = normalizeBirthDateInput(birthDate);
    if (!dateCheck.valid || !dateCheck.normalized) {
      showToast(pickLocale(locale, ORACLE_TEXT.errInvalidDate), true);
      return;
    }
    const normalizedBirthDate = dateCheck.normalized;
    if (normalizedBirthDate !== birthDate.trim()) {
      setBirthDate(normalizedBirthDate);
    }
    const timeCheck = normalizeBirthTimeInput(birthTime);
    if (!timeCheck.valid) {
      showToast(
        locale === "en"
          ? "Please enter birth time like 09:30 or 12h (or leave empty)."
          : "Giờ sinh vui lòng nhập dạng 09:30 hoặc 12h (hoặc để trống).",
        true
      );
      return;
    }
    if (timeCheck.normalized && timeCheck.normalized !== birthTime.trim()) {
      setBirthTime(timeCheck.normalized);
    }

    safeImpact(ImpactFeedbackStyle.Medium);
    void playSfx("tap");

    setDivinationMode("natal");
    setDivinationActive(true);
    setDivinationReady(false);
    popupAnim.setValue(0);

    const startedAt = Date.now();
    try {
      const res = await unlockOracleDestiny({
        fullName: fullName.trim(),
        birthDate: normalizedBirthDate,
        birthTime: timeCheck.normalized,
        gender,
        locale,
      });

      setGuestPreviewMode(false);
      setProfile(res.profile);
      setFortune(res.fortune);
      setDailyClaimed(Boolean(res.dailyRewardClaimed));
      setCoins(res.coins);
      if (res.editPolicy) setEditPolicy(res.editPolicy);
      setDivinationAiSource(res.profile?.lifetimeReading?.aiSource || res.aiSource || "Bát Tự Engine");
      setEditingForm(false);
      setActiveTab("chart");

      const elapsed = Date.now() - startedAt;
      const waitMs = Math.max(0, 1400 - elapsed);
      setTimeout(() => {
        safeNotification(NotificationFeedbackType.Success);
        openDivinationPopupAnimation();
      }, waitMs);
    } catch (err) {
      if (isOracleAuthError(err)) {
        setGuestPreviewMode(true);
        const todayStr = getVnLocalDate();
        const localProfile = createLocalOracleProfile(
          fullName.trim(),
          normalizedBirthDate,
          timeCheck.normalized,
          gender,
          locale
        );
        const localFortune = synthesizeLocalDailyFortune(localProfile, todayStr, locale);
        setProfile(localProfile);
        setFortune(localFortune);
        setDivinationAiSource(locale === "en" ? "Bazi Engine (Preview)" : "Bát Tự Engine (Xem trước)");
        setEditingForm(false);
        setActiveTab("chart");
        void AsyncStorage.setItem(
          GUEST_ORACLE_CACHE_KEY,
          JSON.stringify({
            profile: localProfile,
            fortune: localFortune,
            dailyClaimed,
            claimedDate: dailyClaimed ? todayStr : undefined,
          })
        ).catch(() => {});

        const elapsed = Date.now() - startedAt;
        const waitMs = Math.max(0, 1400 - elapsed);
        setTimeout(() => {
          safeNotification(NotificationFeedbackType.Success);
          openDivinationPopupAnimation();
        }, waitMs);
        return;
      }
      setDivinationActive(false);
      handleOracleError(err);
    }
  };

  // Claim +20 Xu Daily Reward & transition to Daily Tab
  const handleClaimDailyAndProceed = async (closeOverlayAfter = false) => {
    safeImpact(ImpactFeedbackStyle.Light);
    void playSfx("success");

    if (!dailyClaimed) {
      try {
        const res = await claimOracleDailyReward(locale);
        setCoins(res.coins);
        setDailyClaimed(true);
        void refreshEconomy();
        if (firstLoopStep === "oracle") {
          void setFirstLoopStep("garden_demo");
        }
        if (res.claimedNow) {
          showToast(pickLocale(locale, ORACLE_TEXT.toastClaimSuccess));
        } else {
          showToast(pickLocale(locale, ORACLE_TEXT.toastAlreadyClaimed));
        }
      } catch (err) {
        if (isOracleAuthError(err)) {
          setGuestPreviewMode(true);
          const todayStr = getVnLocalDate();
          const nextCoins = await addEconomyCoins(20).catch(() => coins + 20);
          setCoins(nextCoins);
          setDailyClaimed(true);
          void AsyncStorage.setItem(
            GUEST_ORACLE_CACHE_KEY,
            JSON.stringify({
              profile,
              fortune,
              dailyClaimed: true,
              claimedDate: todayStr,
            })
          ).catch(() => {});
          if (firstLoopStep === "oracle") {
            void setFirstLoopStep("garden_demo");
          }
          showToast(pickLocale(locale, ORACLE_TEXT.toastClaimSuccess));
        } else {
          handleOracleError(err);
        }
      }
    } else if (firstLoopStep === "oracle") {
      void setFirstLoopStep("garden_demo");
    }

    setActiveTab("daily");
    if (closeOverlayAfter) {
      closeDivinationOverlay();
    }
  };

  // Ask Bạch Hạc Tiên Sinh (30 Xu atomic deduction)
  const handleAskQuestion = async (presetQ?: string) => {
    if (askLockRef.current) return;
    const finalQ = (presetQ ?? question).trim();
    if (!finalQ) return;

    if (coins < 30) {
      showToast(pickLocale(locale, ORACLE_TEXT.errInsufficientCoins), true);
      return;
    }

    askLockRef.current = true;
    safeImpact(ImpactFeedbackStyle.Medium);
    void playSfx("tap");

    setCurrentQuestion(finalQ);
    setDivinationMode("ask");
    setDivinationResult("");
    setDivinationActive(true);
    setDivinationReady(false);
    popupAnim.setValue(0);

    const startedAt = Date.now();
    try {
      const res = await askOracleSage({
        question: finalQ,
        locale,
        profile,
      });

      setCoins(res.coins);
      void refreshEconomy();
      setDivinationResult(res.answer);
      setLatestAnswer(res.answer);
      setDivinationAiSource(res.aiSource || "Bát Tự Thực Chiến");
      if (!presetQ) setQuestion("");

      const elapsed = Date.now() - startedAt;
      const waitMs = Math.max(0, 1400 - elapsed);
      setTimeout(() => {
        safeNotification(NotificationFeedbackType.Success);
        openDivinationPopupAnimation();
        askLockRef.current = false;
      }, waitMs);
    } catch (err) {
      if (isOracleAuthError(err) && profile) {
        setGuestPreviewMode(true);
        const spentOk = await spendCoins(30);
        if (!spentOk) {
          askLockRef.current = false;
          setDivinationActive(false);
          showToast(pickLocale(locale, ORACLE_TEXT.errInsufficientCoins), true);
          return;
        }
        const localAnswer = buildLocalBaziFallbackAnswer(profile, finalQ, locale);
        setDivinationResult(localAnswer);
        setLatestAnswer(localAnswer);
        setDivinationAiSource(locale === "en" ? "Bazi Engine (Preview)" : "Bát Tự Thực Chiến (Xem trước)");
        if (!presetQ) setQuestion("");

        const elapsed = Date.now() - startedAt;
        const waitMs = Math.max(0, 1400 - elapsed);
        setTimeout(() => {
          safeNotification(NotificationFeedbackType.Success);
          openDivinationPopupAnimation();
          askLockRef.current = false;
        }, waitMs);
        return;
      }
      askLockRef.current = false;
      setDivinationActive(false);
      handleOracleError(err);
    }
  };

  const webVideoUri = Platform.OS === "web" ? Asset.fromModule(DIVINATION_VIDEO).uri : undefined;
  const lore = profile ? getElementLore(profile.element, locale, profile.elementDetail) : null;
  const popupSlideY = popupAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [height * 0.78, 0],
  });

  const maxFrameWidth = width > 500 ? 440 : width;
  const frameHeight = isCompactLandscape ? height * 0.96 : Math.min(height * 0.96, 890);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={
        lifetimeDetailVisible
          ? () => setLifetimeDetailVisible(false)
          : divinationActive
          ? closeDivinationOverlay
          : onClose
      }
    >
      <View style={styles.backdrop}>
        <View
          testID="thien-co-cac-modal-frame"
          accessibilityLabel="thien-co-cac-modal-frame"
          style={[
            styles.phoneFrame,
            {
              width: maxFrameWidth,
              height: frameHeight,
              borderRadius: width > 500 ? 32 : 16,
            },
          ]}
        >
          {/* 1. Background Artwork */}
          <Image source={BG_IMAGE} style={styles.bgImage} resizeMode="cover" />
          <LinearGradient
            colors={["rgba(5,9,18,0.55)", "rgba(7,11,20,0.45)", "rgba(6,11,20,0.96)"]}
            style={StyleSheet.absoluteFillObject}
          />

          {/* 2. Top HUD Bar */}
          <View style={[styles.topHud, isCompactLandscape && styles.topHudCompact]}>
            <View style={styles.avatarRing}>
              <Image source={SAGE_PORTRAIT} style={styles.avatarImg} resizeMode="cover" />
            </View>

            <View
              testID="oracle-coins-badge"
              accessibilityLabel="oracle-coins-badge"
              style={styles.coinPill}
            >
              <Coins size={14} color="#fbbf24" />
              <Text style={styles.coinPillText}>{ORACLE_TEXT.coinsLabel(coins, locale)}</Text>
            </View>

            <TouchableOpacity
              testID="oracle-close-btn"
              accessibilityLabel="oracle-close-btn"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={16} color="#fcd34d" />
            </TouchableOpacity>
          </View>

          {/* Toast Notification */}
          {toastMsg && (
            <View
              testID="oracle-toast"
              accessibilityLabel="oracle-toast"
              style={[styles.toastBox, toastMsg.isError ? styles.toastError : styles.toastSuccess]}
            >
              <Text style={styles.toastText}>{toastMsg.text}</Text>
              {toastMsg.isAuthError && (
                <TouchableOpacity
                  testID="oracle-relogin-btn"
                  accessibilityLabel="oracle-relogin-btn"
                  accessibilityRole="button"
                  onPress={() => void handleRelogin()}
                  style={styles.reloginBtn}
                >
                  <Text style={styles.reloginBtnText}>{pickLocale(locale, ORACLE_TEXT.reloginBtn)}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* 3. Main Scrollable Pavilion Body */}
          <ScrollView
            style={styles.mainScroll}
            contentContainerStyle={styles.mainScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Pavilion Header Title */}
            <View style={styles.titleRow}>
              <View style={styles.titleLine} />
              <Text style={styles.pavilionTitle}>{pickLocale(locale, ORACLE_TEXT.pavilionTitle)}</Text>
              <View style={styles.titleLine} />
            </View>

            {/* Portrait + Speech Bubble */}
            {!isCompactLandscape && (
              <View style={styles.portraitArea}>
                <Image source={SAGE_PORTRAIT} style={styles.heroPortrait} resizeMode="cover" />
              </View>
            )}

            <View style={styles.speechBubble}>
              <Text style={styles.speechText}>
                {profile && !editingForm
                  ? ORACLE_TEXT.speechResult(profile.fullName, locale)
                  : pickLocale(locale, ORACLE_TEXT.speechIdle)}
              </Text>
            </View>

            {/* Antique Navy Content Card */}
            <View style={styles.navyCard}>
              {guestPreviewMode && (
                <View testID="oracle-guest-preview-note" style={styles.guestPreviewBanner}>
                  <Text style={styles.guestPreviewText}>
                    {locale === "en"
                      ? "Preview mode (sign in to save chart)"
                      : "Chế độ xem trước (đăng nhập để lưu lá số)"}
                  </Text>
                </View>
              )}
              {editingForm || !profile ? (
                /* ================= ONBOARDING FORM ================= */
                <View testID="oracle-onboarding-form" style={styles.formWrap}>
                  <Text style={styles.formHeading}>
                    {pickLocale(locale, ORACLE_TEXT.onboardingTitle)}
                  </Text>
                  <Text style={styles.formSub}>
                    {pickLocale(locale, ORACLE_TEXT.onboardingSub)}
                  </Text>

                  {profile && (
                    <View
                      testID="oracle-edit-policy-banner"
                      style={[
                        styles.editPolicyBanner,
                        editPolicy.freeEditsRemaining <= 0 && styles.editPolicyFeeBanner,
                      ]}
                    >
                      <Text
                        style={[
                          styles.editPolicyText,
                          editPolicy.freeEditsRemaining <= 0 && { color: "#fde68a" },
                        ]}
                      >
                        {editPolicy.freeEditsRemaining > 0
                          ? locale === "en"
                            ? `🎁 Free edits left: ${editPolicy.freeEditsRemaining}/${editPolicy.freeEditLimit} (then ${editPolicy.editFee} Coins/edit)`
                            : `🎁 Còn ${editPolicy.freeEditsRemaining}/${editPolicy.freeEditLimit} lượt đổi thông tin miễn phí (từ lần ${editPolicy.freeEditLimit + 1}: ${editPolicy.editFee} Xu/lần)`
                          : locale === "en"
                          ? `🪙 Free edits (${editPolicy.freeEditLimit}/${editPolicy.freeEditLimit}) used · Re-casting chart costs ${editPolicy.editFee} Coins`
                          : `🪙 Đã hết ${editPolicy.freeEditLimit} lượt miễn phí · Phí đổi lại bản mệnh: ${editPolicy.editFee} Xu`}
                      </Text>
                    </View>
                  )}

                  {/* Full Name Input */}
                  <View style={styles.parchmentInputRow}>
                    <User size={16} color="#78350f" />
                    <TextInput
                      testID="oracle-input-name"
                      accessibilityLabel="oracle-input-name"
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder={pickLocale(locale, ORACLE_TEXT.namePlaceholder)}
                      placeholderTextColor="#92400e"
                      style={styles.parchmentInput}
                    />
                  </View>

                  {/* Birth Date Input */}
                  <View style={styles.parchmentInputRow}>
                    <Calendar size={16} color="#78350f" />
                    <TextInput
                      testID="oracle-input-birthdate"
                      accessibilityLabel="oracle-input-birthdate"
                      value={birthDate}
                      onChangeText={setBirthDate}
                      placeholder={pickLocale(locale, ORACLE_TEXT.dateLabel)}
                      placeholderTextColor="#92400e"
                      style={styles.parchmentInput}
                    />
                  </View>

                  {/* Birth Time Input */}
                  <View style={styles.parchmentInputRow}>
                    <Clock size={16} color="#78350f" />
                    <TextInput
                      testID="oracle-input-birthtime"
                      accessibilityLabel="oracle-input-birthtime"
                      value={birthTime}
                      onChangeText={setBirthTime}
                      placeholder={pickLocale(locale, ORACLE_TEXT.timeLabel)}
                      placeholderTextColor="#92400e"
                      style={styles.parchmentInput}
                    />
                  </View>

                  {/* Gender Selector */}
                  <View style={styles.genderRow}>
                    <TouchableOpacity
                      testID="oracle-gender-male"
                      accessibilityLabel="oracle-gender-male"
                      onPress={() => setGender("male")}
                      style={[styles.genderPill, gender === "male" && styles.genderPillActive]}
                    >
                      <Text style={[styles.genderText, gender === "male" && styles.genderTextActive]}>
                        {pickLocale(locale, ORACLE_TEXT.genderMale)}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      testID="oracle-gender-female"
                      accessibilityLabel="oracle-gender-female"
                      onPress={() => setGender("female")}
                      style={[styles.genderPill, gender === "female" && styles.genderPillActive]}
                    >
                      <Text style={[styles.genderText, gender === "female" && styles.genderTextActive]}>
                        {pickLocale(locale, ORACLE_TEXT.genderFemale)}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Gold Unlock CTA */}
                  <TouchableOpacity
                    testID="oracle-unlock-btn"
                    accessibilityLabel="oracle-unlock-btn"
                    accessibilityRole="button"
                    onPress={handleUnlockNatal}
                  >
                    <LinearGradient
                      colors={["#f59e0b", "#d4af37", "#b45309"]}
                      style={styles.goldCtaBtn}
                    >
                      <Text style={styles.goldCtaText}>
                        {profile && editPolicy.freeEditsRemaining <= 0
                          ? locale === "en"
                            ? `RE-CAST DESTINY CHART (🪙 ${editPolicy.editFee} COINS)`
                            : `KHAI MỞ LẠI BẢN MỆNH · 🪙 ${editPolicy.editFee} XU`
                          : pickLocale(locale, ORACLE_TEXT.unlockBtn)}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  {profile && (
                    <TouchableOpacity
                      testID="oracle-cancel-edit-btn"
                      accessibilityLabel="oracle-cancel-edit-btn"
                      onPress={() => {
                        setFullName(profile.fullName);
                        setBirthDate(profile.birthDate);
                        setBirthTime(profile.birthTime || "");
                        if (profile.gender === "female" || profile.gender === "male") {
                          setGender(profile.gender);
                        }
                        setEditingForm(false);
                      }}
                      style={styles.cancelEditBtn}
                    >
                      <Text style={styles.cancelEditText}>
                        {locale === "en" ? "Cancel · Keep saved chart" : "Huỷ · Giữ nguyên lá số đã lưu"}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                /* ================= RESULT VIEW (2 TABS) ================= */
                <View testID="oracle-result-panel" style={styles.resultWrap}>
                  {/* Profile Top Summary & Edit Button */}
                  <View style={styles.profileHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.profileName}>{profile.fullName}</Text>
                      <Text style={styles.profileMeta}>
                        {profile.elementDetail} ({getElementDisplay(profile.element, locale)}) ·{" "}
                        {formatZodiacForLocale(profile.zodiacSign, undefined, locale)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      testID="oracle-edit-info-btn"
                      accessibilityLabel="oracle-edit-info-btn"
                      onPress={() => setEditingForm(true)}
                      style={styles.editInfoBtn}
                    >
                      <Text style={styles.editInfoText}>
                        {pickLocale(locale, ORACLE_TEXT.editInfo)}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Dual Tab Switcher */}
                  <View style={styles.tabRow}>
                    <TouchableOpacity
                      testID="oracle-tab-chart"
                      accessibilityLabel="oracle-tab-chart"
                      onPress={() => setActiveTab("chart")}
                      style={[styles.tabBtn, activeTab === "chart" && styles.tabBtnActive]}
                    >
                      <Text style={[styles.tabText, activeTab === "chart" && styles.tabTextActive]}>
                        {pickLocale(locale, ORACLE_TEXT.tabChart)}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      testID="oracle-tab-daily"
                      accessibilityLabel="oracle-tab-daily"
                      onPress={() => setActiveTab("daily")}
                      style={[styles.tabBtn, activeTab === "daily" && styles.tabBtnActive]}
                    >
                      <Text style={[styles.tabText, activeTab === "daily" && styles.tabTextActive]}>
                        {pickLocale(locale, ORACLE_TEXT.tabDaily)}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {activeTab === "chart" ? (
                    /* ---------- TAB 1: NATAL OVERVIEW ---------- */
                    <View style={styles.tabBody}>
                      <View style={styles.sectionBox}>
                        <View style={styles.sectionHeaderSpread}>
                          <Text style={styles.sectionGoldLabel}>
                            {pickLocale(locale, ORACLE_TEXT.fourPillarsTitle)}
                          </Text>
                          <TouchableOpacity
                            testID="oracle-natal-detail-pill"
                            accessibilityLabel="oracle-natal-detail-pill"
                            accessibilityRole="button"
                            onPress={() => {
                              safeImpact(ImpactFeedbackStyle.Light);
                              void playSfx("tap");
                              void handleOpenLifetimeDetail();
                            }}
                            style={styles.detailPillBtn}
                          >
                            <Text style={styles.detailPillText}>
                              {pickLocale(locale, ORACLE_TEXT.natalDetailPill)}
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <View style={styles.pillarsGrid}>
                          {[
                            { label: pickLocale(locale, ORACLE_TEXT.pillarYear), val: profile.canChiYear },
                            { label: pickLocale(locale, ORACLE_TEXT.pillarMonth), val: profile.canChiMonth },
                            { label: pickLocale(locale, ORACLE_TEXT.pillarDay), val: profile.canChiDay },
                            {
                              label: pickLocale(locale, ORACLE_TEXT.pillarHour),
                              val: profile.canChiHour || "—",
                            },
                          ].map((p) => (
                            <View key={p.label} style={styles.pillarBox}>
                              <Text style={styles.pillarLabel}>{p.label}</Text>
                              <Text style={styles.pillarValue}>{p.val}</Text>
                            </View>
                          ))}
                        </View>
                      </View>

                      {lore && (
                        <>
                          <View style={styles.sectionBox}>
                            <Text style={styles.sectionGoldHeading}>
                              {pickLocale(locale, ORACLE_TEXT.natureTitle)} ({profile.elementDetail})
                            </Text>
                            <Text style={styles.bodyCopy}>{lore.nature}</Text>
                          </View>

                          <View style={styles.twoColRow}>
                            <View style={[styles.halfBox, { borderColor: "rgba(16,185,129,0.35)" }]}>
                              <Text style={[styles.halfTitle, { color: "#6ee7b7" }]}>
                                {pickLocale(locale, ORACLE_TEXT.strengthTitle)}
                              </Text>
                              <Text style={styles.halfCopy}>{lore.strength}</Text>
                            </View>
                            <View style={[styles.halfBox, { borderColor: "rgba(244,63,94,0.35)" }]}>
                              <Text style={[styles.halfTitle, { color: "#fda4af" }]}>
                                {pickLocale(locale, ORACLE_TEXT.cautionTitle)}
                              </Text>
                              <Text style={styles.halfCopy}>{lore.caution}</Text>
                            </View>
                          </View>

                          <View style={[styles.sectionBox, { borderColor: "rgba(6,182,212,0.35)" }]}>
                            <Text style={[styles.sectionGoldHeading, { color: "#67e8f9" }]}>
                              {pickLocale(locale, ORACLE_TEXT.healthTitle)}
                            </Text>
                            <Text style={styles.bodyCopy}>{lore.health}</Text>
                          </View>

                          <View style={styles.detailCtaCard}>
                            <TouchableOpacity
                              testID="oracle-natal-detail-btn"
                              accessibilityLabel="oracle-natal-detail-btn"
                              accessibilityRole="button"
                              onPress={() => {
                                safeImpact(ImpactFeedbackStyle.Medium);
                                void playSfx("tap");
                                void handleOpenLifetimeDetail();
                              }}
                            >
                              <LinearGradient
                                colors={["#fde047", "#f59e0b", "#b45309"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.goldCtaBtn}
                              >
                                <Text style={styles.goldCtaText}>
                                  {pickLocale(locale, ORACLE_TEXT.natalDetailBtn)}
                                  {!detailUnlocked ? (locale === "en" ? " (20 Coins)" : " (20 Xu)") : ""}
                                </Text>
                              </LinearGradient>
                            </TouchableOpacity>
                            {insufficientDetailPrompt && (
                              <View
                                style={{
                                  marginTop: 10,
                                  backgroundColor: "rgba(6, 78, 59, 0.85)",
                                  borderRadius: 12,
                                  borderWidth: 1,
                                  borderColor: "#34d399",
                                  padding: 12,
                                  gap: 8,
                                }}
                              >
                                <Text style={{ color: "#ecfdf5", fontSize: 12.5, lineHeight: 18 }}>
                                  {locale === "en"
                                    ? `Lumi: You have ${coins} Coins (need 20 Coins). Grow & sell tea in the Herb Garden to earn +20 Coins!`
                                    : `Lumi 🌱: Bạn đang có ${coins} Xu (cần 20 Xu). Qua Vườn Thảo Mộc trồng cây & bán trà kiếm +20 Xu rồi quay lại xem chi tiết nhé!`}
                                </Text>
                                <TouchableOpacity
                                  onPress={() => {
                                    void setFirstLoopStep("garden_demo");
                                    onClose();
                                    router.push("/(game)/home");
                                  }}
                                  accessibilityRole="button"
                                  style={{
                                    backgroundColor: "#34d399",
                                    borderRadius: 10,
                                    paddingVertical: 9,
                                    paddingHorizontal: 14,
                                    alignSelf: "flex-start",
                                  }}
                                >
                                  <Text style={{ color: "#022c22", fontWeight: "800", fontSize: 12.5 }}>
                                    {locale === "en" ? "Go to Herb Garden (+20 Coins) →" : "Qua Vườn Thảo Mộc kiếm 20 Xu →"}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            )}
                            <Text style={styles.detailCtaSub}>
                              {pickLocale(locale, ORACLE_TEXT.natalDetailSub)}
                            </Text>
                          </View>
                        </>
                      )}
                    </View>
                  ) : (
                    /* ---------- TAB 2: DAILY FORTUNE & Q&A ---------- */
                    <View style={styles.tabBody}>
                      {fortune && (() => {
                        const [relationTag, relationReason] = fortune.elementRelation.includes(" — ")
                          ? fortune.elementRelation.split(" — ")
                          : [fortune.elementRelation, ""];
                        const zodiacCopy =
                          fortune.zodiacDaily ||
                          (profile
                            ? buildZodiacDailyInsight(profile.zodiacSign, fortune.date, locale)
                            : "");
                        return (
                        <>
                          {/* Daily Energy Score Card */}
                          <View style={styles.dailyHeroCard}>
                            <View style={{ flex: 1 }}>
                              <View style={styles.solarDatePill}>
                                <Text style={styles.solarDateText}>
                                  {formatSolarDateLabel(fortune.date, locale === "en" ? "en" : "vi")}
                                </Text>
                              </View>
                              <Text style={styles.dailyTheme}>{fortune.themeTitle}</Text>
                              <Text style={styles.dailyRelation}>{relationTag}</Text>
                            </View>
                            <View style={styles.scoreBadge}>
                              <Text style={styles.scoreNum}>{fortune.vitalityScore}</Text>
                              <Text style={styles.scoreMax}>/100</Text>
                            </View>
                          </View>

                          {/* Clear Element Breakdown ("Bản mệnh gì · Ngày gì · Bổ sung gì") */}
                          {relationReason ? (
                            <View style={styles.elementWhyBox}>
                              <Text style={styles.elementWhyHeading}>
                                {pickLocale(locale, ORACLE_TEXT.elementWhyHeading)}
                              </Text>
                              <Text style={styles.adviceText}>{relationReason}</Text>
                            </View>
                          ) : null}

                          {/* Claim +20 Xu CTA if unclaimed */}
                          {!dailyClaimed ? (
                            <TouchableOpacity
                              testID="oracle-claim-daily-btn"
                              accessibilityLabel="oracle-claim-daily-btn"
                              onPress={() => void handleClaimDailyAndProceed(false)}
                            >
                              <LinearGradient
                                colors={["#0d9488", "#0f766e"]}
                                style={styles.claimDailyBanner}
                              >
                                <Text style={styles.claimDailyText}>
                                  {pickLocale(locale, ORACLE_TEXT.claimDailyBtn)}
                                </Text>
                              </LinearGradient>
                            </TouchableOpacity>
                          ) : (
                            <>
                              <View
                                testID="oracle-daily-claimed-badge"
                                accessibilityLabel="oracle-daily-claimed-badge"
                                style={styles.claimedPill}
                              >
                                <Text style={styles.claimedPillText}>
                                  {pickLocale(locale, ORACLE_TEXT.claimedDailyBadge)}
                                </Text>
                              </View>
                              {(firstLoopStep === "oracle" || firstLoopStep === "garden_demo") && (
                                <TouchableOpacity
                                  testID="oracle-first-loop-garden-cta"
                                  accessibilityRole="button"
                                  onPress={() => {
                                    void setFirstLoopStep("garden_demo");
                                    onClose();
                                    router.push("/(game)/home");
                                  }}
                                  style={{ marginTop: 10 }}
                                >
                                  <LinearGradient
                                    colors={["#10b981", "#059669"]}
                                    style={styles.claimDailyBanner}
                                  >
                                    <Text style={styles.claimDailyText}>
                                      {locale === "en"
                                        ? "Go to Herb Garden to plant →"
                                        : "Qua Khu Vườn trồng cây thử →"}
                                    </Text>
                                  </LinearGradient>
                                </TouchableOpacity>
                              )}
                            </>
                          )}

                          {/* Fashion */}
                          <View style={styles.adviceRowCard}>
                            <Text style={styles.adviceCardHeading}>
                              {pickLocale(locale, ORACLE_TEXT.fashionLabel)}
                            </Text>
                            <Text style={styles.adviceText}>
                              <Text style={styles.adviceStrong}>
                                {pickLocale(locale, ORACLE_TEXT.fashionLuckyPrefix)}{" "}
                              </Text>
                              {fortune.luckyColor}
                                {fortune.avoidColor ? (
                                <>
                                  {" · "}
                                  <Text style={[styles.adviceStrong, { color: "#fda4af" }]}>
                                    {pickLocale(locale, ORACLE_TEXT.fashionAvoidPrefix)}{" "}
                                  </Text>
                                  {fortune.avoidColor}
                                </>
                              ) : null}
                            </Text>
                            {fortune.fashionAdvice ? (
                              <Text style={[styles.adviceText, { marginTop: 4, color: "#cbd5e1" }]}>
                                {fortune.fashionAdvice}
                              </Text>
                            ) : null}
                          </View>

                          {/* Nutrition */}
                          <View style={styles.adviceRowCard}>
                            <View style={styles.nutritionHeaderRow}>
                              <Text style={[styles.adviceCardHeading, { color: "#6ee7b7", marginBottom: 0 }]}>
                                {pickLocale(locale, ORACLE_TEXT.foodLabel)}
                              </Text>
                              <View style={styles.nutritionNaturePill}>
                                <Text style={styles.nutritionNatureText}>{fortune.nutritionNature}</Text>
                              </View>
                            </View>
                            <Text style={styles.adviceText}>
                              <Text style={{ color: "#e2e8f0", fontWeight: "700" }}>
                                {fortune.universalDishes.join(", ")}
                              </Text>
                              {"\n"}
                              {fortune.nutritionAdvice}
                            </Text>
                          </View>

                          {/* Do & Avoid Today (with explicit "Vì sao:") */}
                          {fortune.shouldDo ? (
                            <View style={[styles.adviceRowCard, styles.shouldDoCard]}>
                              <Text style={[styles.adviceCardHeading, { color: "#6ee7b7" }]}>
                                {pickLocale(locale, ORACLE_TEXT.shouldDoLabel)}
                              </Text>
                              <Text style={styles.adviceText}>{fortune.shouldDo}</Text>
                            </View>
                          ) : null}

                          {fortune.shouldAvoid ? (
                            <View style={[styles.adviceRowCard, styles.shouldAvoidCard]}>
                              <Text style={[styles.adviceCardHeading, { color: "#fda4af" }]}>
                                {pickLocale(locale, ORACLE_TEXT.shouldAvoidLabel)}
                              </Text>
                              <Text style={styles.adviceText}>{fortune.shouldAvoid}</Text>
                            </View>
                          ) : null}

                          {/* Golden Hours */}
                          <View style={styles.adviceRowCard}>
                            <Text style={styles.adviceText}>
                              <Text style={[styles.adviceStrong, { color: "#60a5fa" }]}>
                                {pickLocale(locale, ORACLE_TEXT.goldenHourLabel)}{" "}
                              </Text>
                              {fortune.favorableHours}
                              {"\n"}
                              <Text style={[styles.adviceStrong, { color: "#fda4af" }]}>
                                {pickLocale(locale, ORACLE_TEXT.cautionHourLabel)}{" "}
                              </Text>
                              {fortune.cautionHours}
                            </Text>
                          </View>

                          {/* Zodiac Today Card */}
                          {zodiacCopy && profile ? (
                            <View style={styles.zodiacCard}>
                              <Text style={styles.zodiacCardTitle}>
                                {pickLocale(locale, ORACLE_TEXT.zodiacCardTitle)} ·{" "}
                                {formatZodiacForLocale(profile.zodiacSign, undefined, locale)}
                              </Text>
                              <Text style={styles.adviceText}>{zodiacCopy}</Text>
                            </View>
                          ) : null}

                          <View style={styles.quoteBox}>
                            <Text style={styles.quoteText}>“{fortune.cosmicQuote}”</Text>
                          </View>
                        </>
                        );
                      })()}

                      {/* Ask Sage Section (30 Xu) */}
                      <View style={styles.askContainer}>
                        <View style={styles.askHeaderRow}>
                          <Text style={styles.askTitle}>
                            {pickLocale(locale, ORACLE_TEXT.askHeader)}
                          </Text>
                          <View style={styles.askCostBadge}>
                            <Text style={styles.askCostText}>
                              {pickLocale(locale, ORACLE_TEXT.askCostBadge)}
                            </Text>
                          </View>
                        </View>

                        {/* Quick Question Chips */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            {[
                              pickLocale(locale, ORACLE_TEXT.askChip1),
                              pickLocale(locale, ORACLE_TEXT.askChip2),
                              pickLocale(locale, ORACLE_TEXT.askChip3),
                            ].map((chipText) => (
                              <TouchableOpacity
                                key={chipText}
                                onPress={() => void handleAskQuestion(chipText)}
                                style={styles.quickChip}
                              >
                                <Text style={styles.quickChipText}>{chipText}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </ScrollView>

                        {/* Input + Send Button */}
                        <View style={styles.askInputRow}>
                          <TextInput
                            testID="oracle-ask-input"
                            accessibilityLabel="oracle-ask-input"
                            value={question}
                            onChangeText={setQuestion}
                            placeholder={pickLocale(locale, ORACLE_TEXT.askPlaceholder)}
                            placeholderTextColor="#92400e"
                            style={styles.askInput}
                            onSubmitEditing={() => void handleAskQuestion()}
                          />
                          <TouchableOpacity
                            testID="oracle-ask-submit-btn"
                            accessibilityLabel="oracle-ask-submit-btn"
                            accessibilityRole="button"
                            onPress={() => void handleAskQuestion()}
                            style={styles.askSendBtn}
                          >
                            <Send size={15} color="#0b1320" />
                          </TouchableOpacity>
                        </View>

                        {latestAnswer && (
                          <TouchableOpacity
                            testID="oracle-reopen-latest-btn"
                            onPress={() => {
                              setDivinationMode("ask");
                              setDivinationResult(latestAnswer);
                              setDivinationActive(true);
                              openDivinationPopupAnimation();
                            }}
                            style={styles.latestPreviewBox}
                          >
                            <Text style={styles.latestPreviewLabel}>
                              {pickLocale(locale, ORACLE_TEXT.latestAnswerLabel)}
                            </Text>
                            <Text numberOfLines={2} style={styles.latestPreviewCopy}>
                              {cleanOracleMarkdown(latestAnswer)}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              )}
            </View>
          </ScrollView>

          {/* 4. FULL-SCREEN FINGER-CLICKING VIDEO -> 26%/74% SLIDE-UP POPUP DRAWER */}
          {divinationActive && (
            <View
              testID="oracle-divination-overlay"
              accessibilityLabel="oracle-divination-overlay"
              style={styles.divinationOverlay}
            >
              {/* Top Close */}
              <TouchableOpacity
                testID="oracle-divination-close-btn"
                accessibilityLabel="oracle-divination-close-btn"
                onPress={closeDivinationOverlay}
                style={styles.overlayCloseBtn}
              >
                <X size={16} color="#fde68a" />
              </TouchableOpacity>

              {/* Video Layer: 100% Fullscreen when computing, 26% top strip when popup slides up */}
              <View
                testID="oracle-video-layer"
                accessibilityLabel="oracle-video-layer"
                style={[
                  styles.videoWrapper,
                  { height: divinationReady ? "26%" : "100%" },
                ]}
              >
                {Platform.OS === "web" && webVideoUri ? (
                  React.createElement("video", {
                    src: webVideoUri,
                    autoPlay: true,
                    loop: true,
                    muted: true,
                    playsInline: true,
                    style: {
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    },
                  })
                ) : (
                  <Video
                    source={DIVINATION_VIDEO}
                    style={{ width: "100%", height: "100%" }}
                    resizeMode={ResizeMode.COVER}
                    isLooping
                    shouldPlay
                    isMuted
                    useNativeControls={false}
                  />
                )}
                <LinearGradient
                  colors={["rgba(0,0,0,0.35)", "transparent", "rgba(0,0,0,0.85)"]}
                  style={StyleSheet.absoluteFillObject}
                />

                {!divinationReady && (
                  <View
                    testID="oracle-video-status-banner"
                    accessibilityLabel="oracle-video-status-banner"
                    style={styles.statusBannerWrap}
                  >
                    <View style={styles.statusPill}>
                      <Sparkles size={14} color="#fde68a" />
                      <Text style={styles.statusBannerText}>
                        {divinationMode === "natal"
                          ? pickLocale(locale, ORACLE_TEXT.videoStatusNatal)
                          : pickLocale(locale, ORACLE_TEXT.videoStatusAsk)}
                      </Text>
                    </View>
                    <Text style={styles.statusSubText}>
                      {divinationMode === "natal"
                        ? pickLocale(locale, ORACLE_TEXT.videoSubNatal)
                        : pickLocale(locale, ORACLE_TEXT.videoSubAsk)}
                    </Text>
                  </View>
                )}
              </View>

              {/* Slide-up Bottom Popup Drawer (74% Height, Centered Header, >=12.5px Typography) */}
              {divinationReady && (
                <Animated.View
                  testID="oracle-divination-popup"
                  accessibilityLabel="oracle-divination-popup"
                  style={[
                    styles.popupDrawer,
                    { transform: [{ translateY: popupSlideY }] },
                  ]}
                >
                  <View style={styles.dragHandle} />

                  {/* Refined Centered Header */}
                  <View style={styles.popupHeaderCentered}>
                    <View
                      style={[
                        styles.popupBadge,
                        divinationMode === "natal" ? styles.popupBadgeAmber : styles.popupBadgeEmerald,
                      ]}
                    >
                      <Text
                        style={[
                          styles.popupBadgeText,
                          divinationMode === "natal" ? { color: "#fcd34d" } : { color: "#6ee7b7" },
                        ]}
                      >
                        {divinationMode === "natal"
                          ? pickLocale(locale, ORACLE_TEXT.popupBadgeNatal)
                          : pickLocale(locale, ORACLE_TEXT.popupBadgeAsk)}
                      </Text>
                    </View>

                    <Text style={styles.popupTitle}>
                      📜{" "}
                      {divinationMode === "natal"
                        ? pickLocale(locale, ORACLE_TEXT.popupTitleNatal)
                        : pickLocale(locale, ORACLE_TEXT.popupTitleAsk)}
                    </Text>

                    <Text numberOfLines={2} style={styles.popupSubtitle}>
                      {divinationMode === "natal" && profile
                        ? `${profile.fullName} · ${profile.elementDetail} · ${formatZodiacForLocale(
                            profile.zodiacSign,
                            undefined,
                            locale
                          )}`
                        : currentQuestion}
                    </Text>
                  </View>

                  {/* Scrollable Popup Body */}
                  <ScrollView
                    style={styles.popupScroll}
                    contentContainerStyle={{ paddingBottom: 14, gap: 10 }}
                    showsVerticalScrollIndicator={true}
                  >
                    {divinationMode === "natal" && profile && lore ? (
                      <>
                        {/* Four Pillars Card */}
                        <View style={styles.sectionBox}>
                          <View style={styles.sectionHeaderSpread}>
                            <Text style={styles.sectionGoldLabel}>
                              {pickLocale(locale, ORACLE_TEXT.fourPillarsTitle)}
                            </Text>
                            <Text style={styles.sectionSubLabel}>
                              {pickLocale(locale, ORACLE_TEXT.fourPillarsSub)}
                            </Text>
                          </View>
                          <View style={styles.pillarsGrid}>
                            {[
                              { label: pickLocale(locale, ORACLE_TEXT.pillarYear), val: profile.canChiYear },
                              { label: pickLocale(locale, ORACLE_TEXT.pillarMonth), val: profile.canChiMonth },
                              { label: pickLocale(locale, ORACLE_TEXT.pillarDay), val: profile.canChiDay },
                              {
                                label: pickLocale(locale, ORACLE_TEXT.pillarHour),
                                val: profile.canChiHour || "—",
                              },
                            ].map((p) => (
                              <View key={p.label} style={styles.pillarBox}>
                                <Text style={styles.pillarLabel}>{p.label}</Text>
                                <Text style={styles.pillarValue}>{p.val}</Text>
                              </View>
                            ))}
                          </View>
                        </View>

                        <View style={styles.sectionBox}>
                          <Text style={styles.sectionGoldHeading}>
                            {pickLocale(locale, ORACLE_TEXT.natureTitle)} ({profile.elementDetail})
                          </Text>
                          <Text style={styles.popupBodyCopy}>{lore.nature}</Text>
                        </View>

                        <View style={styles.twoColRow}>
                          <View style={[styles.halfBox, { borderColor: "rgba(16,185,129,0.35)" }]}>
                            <Text style={[styles.halfTitle, { color: "#6ee7b7" }]}>
                              {pickLocale(locale, ORACLE_TEXT.strengthTitle)}
                            </Text>
                            <Text style={styles.popupHalfCopy}>{lore.strength}</Text>
                          </View>
                          <View style={[styles.halfBox, { borderColor: "rgba(244,63,94,0.35)" }]}>
                            <Text style={[styles.halfTitle, { color: "#fda4af" }]}>
                              {pickLocale(locale, ORACLE_TEXT.cautionTitle)}
                            </Text>
                            <Text style={styles.popupHalfCopy}>{lore.caution}</Text>
                          </View>
                        </View>

                        <View style={[styles.sectionBox, { borderColor: "rgba(6,182,212,0.35)" }]}>
                          <Text style={[styles.sectionGoldHeading, { color: "#67e8f9" }]}>
                            {pickLocale(locale, ORACLE_TEXT.healthTitle)}
                          </Text>
                          <Text style={styles.popupBodyCopy}>{lore.health}</Text>
                        </View>
                      </>
                    ) : (
                      <View
                        testID="oracle-popup-reading-text"
                        accessibilityLabel="oracle-popup-reading-text"
                        style={styles.readingWrap}
                      >
                        {divinationAiSource ? (
                          <View style={styles.aiSourceBadge}>
                            <Text style={styles.aiSourceTag}>✦ {divinationAiSource}</Text>
                          </View>
                        ) : null}

                        {parseOracleReadingSections(divinationResult).map((sec, sIdx) => {
                          const accent =
                            sec.index === 1
                              ? { border: "rgba(245,158,11,0.42)", dot: "#fbbf24", title: "#fde68a", icon: "📜" }
                              : sec.index === 2
                              ? { border: "rgba(16,185,129,0.45)", dot: "#34d399", title: "#6ee7b7", icon: "🎯" }
                              : { border: "rgba(56,189,248,0.42)", dot: "#38bdf8", title: "#7dd3fc", icon: "⚡" };
                          return (
                            <View
                              key={`sec-${sec.index}-${sIdx}`}
                              style={[styles.readingCard, { borderColor: accent.border }]}
                            >
                              {sec.title ? (
                                <View style={styles.readingCardHeader}>
                                  <Text style={[styles.readingCardTitle, { color: accent.title }]}>
                                    {accent.icon} {sec.title}
                                  </Text>
                                </View>
                              ) : null}
                              <View style={styles.readingCardItems}>
                                {sec.items.map((item, iIdx) => (
                                  <View key={`item-${iIdx}`} style={styles.readingBulletRow}>
                                    <View style={[styles.readingBulletDot, { backgroundColor: accent.dot }]} />
                                    <Text style={styles.readingBodyText}>
                                      {item.label ? (
                                        <>
                                          <Text style={styles.readingItemLabel}>{item.label}: </Text>
                                          {item.body}
                                        </>
                                      ) : (
                                        item.body
                                      )}
                                    </Text>
                                  </View>
                                ))}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </ScrollView>

                  {/* Popup Footer CTA */}
                  <View style={styles.popupFooter}>
                    {divinationMode === "natal" && firstLoopStep === "done" ? (
                      <TouchableOpacity
                        testID="oracle-popup-proceed-daily-btn"
                        accessibilityLabel="oracle-popup-proceed-daily-btn"
                        onPress={() => void handleClaimDailyAndProceed(true)}
                      >
                        <LinearGradient
                          colors={["#f59e0b", "#d4af37", "#b45309"]}
                          style={styles.goldCtaBtn}
                        >
                          <Text style={styles.goldCtaText}>
                            {dailyClaimed
                              ? pickLocale(locale, ORACLE_TEXT.popupBtnProceedDailyClaimed)
                              : pickLocale(locale, ORACLE_TEXT.popupBtnProceedDaily)}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    ) : divinationMode === "natal" ? (
                      <TouchableOpacity
                        testID="oracle-popup-view-chart-btn"
                        accessibilityLabel="oracle-popup-view-chart-btn"
                        onPress={() => {
                          closeDivinationOverlay();
                          setActiveTab("chart");
                        }}
                      >
                        <LinearGradient
                          colors={["#f59e0b", "#d4af37", "#b45309"]}
                          style={styles.goldCtaBtn}
                        >
                          <Text style={styles.goldCtaText}>
                            {locale === "en" ? "View Birth Chart →" : "Xem Lá Số Tổng Quan →"}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        testID="oracle-popup-understood-btn"
                        accessibilityLabel="oracle-popup-understood-btn"
                        onPress={closeDivinationOverlay}
                      >
                        <LinearGradient
                          colors={["#f59e0b", "#d4af37", "#b45309"]}
                          style={styles.goldCtaBtn}
                        >
                          <Text style={styles.goldCtaText}>
                            {pickLocale(locale, ORACLE_TEXT.popupBtnCloseAsk)}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    )}
                  </View>
                </Animated.View>
              )}
            </View>
          )}

          {/* 5. FULL LIFETIME DESTINY CHART CODEX OVERLAY */}
          {lifetimeDetailVisible && profile && (
            <LifetimeChartOverlay
              profile={profile}
              locale={locale}
              onClose={() => setLifetimeDetailVisible(false)}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 6, 14, 0.88)",
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
  },
  phoneFrame: {
    backgroundColor: "#060b14",
    borderWidth: 2,
    borderColor: "#926633",
    overflow: "hidden",
    position: "relative",
  },
  bgImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  topHud: {
    zIndex: 20,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topHudCompact: {
    paddingTop: 6,
    paddingBottom: 4,
  },
  avatarRing: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: "#d4af37",
    overflow: "hidden",
    backgroundColor: "#0e1626",
  },
  avatarImg: { width: "100%", height: "100%" },
  coinPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(11,19,32,0.92)",
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.65)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  coinPillText: {
    color: "#fde68a",
    fontSize: 12.5,
    fontWeight: "800",
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(11,19,32,0.9)",
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  toastBox: {
    marginHorizontal: 14,
    marginTop: 4,
    marginBottom: 4,
    zIndex: 60,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    gap: 8,
  },
  reloginBtn: {
    backgroundColor: "#fbbf24",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  reloginBtnText: {
    color: "#0b1320",
    fontSize: 12,
    fontWeight: "900",
  },
  toastSuccess: {
    backgroundColor: "rgba(6, 78, 59, 0.96)",
    borderColor: "#34d399",
  },
  toastError: {
    backgroundColor: "rgba(127, 29, 29, 0.96)",
    borderColor: "#f87171",
  },
  toastText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  mainScroll: {
    flex: 1,
    zIndex: 10,
  },
  mainScrollContent: {
    paddingHorizontal: 12,
    paddingBottom: 22,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 8,
  },
  titleLine: {
    width: 38,
    height: 1,
    backgroundColor: "#d4af37",
  },
  pavilionTitle: {
    color: "#fde68a",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 1,
  },
  portraitArea: {
    alignItems: "center",
    marginBottom: -12,
  },
  heroPortrait: {
    width: 152,
    height: 152,
    borderRadius: 76,
    borderWidth: 2,
    borderColor: "rgba(212,175,55,0.7)",
  },
  speechBubble: {
    alignSelf: "center",
    backgroundColor: "#ebe0cc",
    borderWidth: 1,
    borderColor: "#a67c52",
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 6,
    marginBottom: -10,
    zIndex: 15,
  },
  speechText: {
    color: "#4a2e12",
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "center",
  },
  navyCard: {
    backgroundColor: "rgba(11, 20, 35, 0.96)",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(212,175,55,0.55)",
    padding: 14,
    paddingTop: 18,
  },
  formWrap: { gap: 10 },
  formHeading: {
    color: "#f3e5ab",
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  formSub: {
    color: "#cbd5e1",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 4,
  },
  editPolicyBanner: {
    backgroundColor: "rgba(6, 78, 59, 0.35)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.45)",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editPolicyFeeBanner: {
    backgroundColor: "rgba(120, 53, 15, 0.35)",
    borderColor: "rgba(245, 158, 11, 0.55)",
  },
  editPolicyText: {
    color: "#6ee7b7",
    fontSize: 11.5,
    fontWeight: "700",
    textAlign: "center",
  },
  cancelEditBtn: {
    alignItems: "center",
    paddingVertical: 6,
  },
  cancelEditText: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  parchmentInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#f3e8d2",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#b48a54",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  parchmentInput: {
    flex: 1,
    color: "#2d1f11",
    fontSize: 13.5,
    fontWeight: "700",
    padding: 0,
  },
  genderRow: {
    flexDirection: "row",
    gap: 10,
  },
  genderPill: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#334155",
    backgroundColor: "#0e1726",
    paddingVertical: 10,
    alignItems: "center",
  },
  genderPillActive: {
    backgroundColor: "#0d5956",
    borderColor: "#2dd4bf",
  },
  genderText: {
    color: "#94a3b8",
    fontSize: 12.5,
    fontWeight: "700",
  },
  genderTextActive: {
    color: "#ffffff",
  },
  goldCtaBtn: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  goldCtaText: {
    color: "#090d16",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.6,
    textAlign: "center",
  },
  resultWrap: { gap: 10 },
  guestPreviewBanner: {
    backgroundColor: "rgba(30, 58, 95, 0.72)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.35)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
    alignItems: "center",
  },
  guestPreviewText: {
    color: "#fde68a",
    fontSize: 11.5,
    fontWeight: "600",
    textAlign: "center",
  },
  profileHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(59,76,107,0.5)",
    paddingBottom: 8,
    gap: 8,
  },
  profileName: {
    color: "#ecd7a1",
    fontSize: 15,
    fontWeight: "800",
  },
  profileMeta: {
    color: "#94a3b8",
    fontSize: 11.5,
    marginTop: 2,
  },
  editInfoBtn: {
    backgroundColor: "#132238",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  editInfoText: {
    color: "#fcd34d",
    fontSize: 11,
    fontWeight: "700",
  },
  tabRow: {
    flexDirection: "row",
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2a4365",
    backgroundColor: "#0b1626",
    paddingVertical: 8,
    alignItems: "center",
  },
  tabBtnActive: {
    backgroundColor: "#d4af37",
    borderColor: "#fef08a",
  },
  tabText: {
    color: "#cbd5e1",
    fontSize: 12,
    fontWeight: "700",
  },
  tabTextActive: {
    color: "#090d16",
    fontWeight: "900",
  },
  tabBody: { gap: 10 },
  sectionBox: {
    backgroundColor: "rgba(9, 21, 34, 0.92)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1e3a5f",
    padding: 11,
  },
  sectionHeaderSpread: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 6,
  },
  sectionGoldLabel: {
    color: "#d4af37",
    fontSize: 11.5,
    fontWeight: "800",
  },
  sectionSubLabel: {
    color: "#94a3b8",
    fontSize: 10,
  },
  detailPillBtn: {
    backgroundColor: "rgba(212,175,55,0.18)",
    borderWidth: 1,
    borderColor: "rgba(253,224,71,0.55)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
  },
  detailPillText: {
    color: "#fde68a",
    fontSize: 10.5,
    fontWeight: "800",
  },
  detailCtaCard: {
    backgroundColor: "rgba(20, 29, 46, 0.94)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.45)",
    padding: 10,
    gap: 6,
  },
  detailCtaSub: {
    color: "#cbd5e1",
    fontSize: 11,
    textAlign: "center",
    lineHeight: 15.5,
  },
  pillarsGrid: {
    flexDirection: "row",
    gap: 6,
  },
  pillarBox: {
    flex: 1,
    backgroundColor: "#070e1a",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#1e3a5f",
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: "center",
  },
  pillarLabel: { color: "#94a3b8", fontSize: 10 },
  pillarValue: { color: "#fde68a", fontSize: 11.5, fontWeight: "800", marginTop: 2, textAlign: "center" },
  sectionGoldHeading: {
    color: "#fcd34d",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },
  bodyCopy: {
    color: "#e2e8f0",
    fontSize: 12.5,
    lineHeight: 18,
  },
  twoColRow: { flexDirection: "row", gap: 8 },
  halfBox: {
    flex: 1,
    backgroundColor: "rgba(9,21,34,0.92)",
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  halfTitle: { fontSize: 12, fontWeight: "800", marginBottom: 4 },
  halfCopy: { color: "#cbd5e1", fontSize: 11.5, lineHeight: 17 },
  dailyHeroCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0b1320",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2a4365",
    padding: 12,
    gap: 8,
  },
  dailyTheme: { color: "#fcd34d", fontSize: 13, fontWeight: "800" },
  dailyRelation: { color: "#cbd5e1", fontSize: 12, marginTop: 2 },
  solarDatePill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(14, 116, 144, 0.25)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.4)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    marginBottom: 5,
  },
  solarDateText: {
    color: "#7dd3fc",
    fontSize: 11,
    fontWeight: "800",
  },
  scoreBadge: {
    flexDirection: "row",
    alignItems: "baseline",
    backgroundColor: "#132238",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(251,146,60,0.4)",
  },
  scoreNum: { color: "#fb923c", fontSize: 18, fontWeight: "900" },
  scoreMax: { color: "#94a3b8", fontSize: 10.5 },
  claimDailyBanner: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2dd4bf",
  },
  claimDailyText: { color: "#ffffff", fontSize: 12.5, fontWeight: "800" },
  claimedPill: {
    borderRadius: 10,
    backgroundColor: "rgba(6, 78, 59, 0.45)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.4)",
    paddingVertical: 7,
    alignItems: "center",
  },
  claimedPillText: { color: "#6ee7b7", fontSize: 12, fontWeight: "700" },
  adviceRowCard: {
    backgroundColor: "#091522",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#1e3a5f",
    padding: 10,
  },
  adviceCardHeading: {
    color: "#fcd34d",
    fontSize: 12.5,
    fontWeight: "800",
    marginBottom: 4,
  },
  elementWhyBox: {
    backgroundColor: "rgba(15, 31, 56, 0.92)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.35)",
    padding: 10,
  },
  elementWhyHeading: {
    color: "#fde68a",
    fontSize: 12.5,
    fontWeight: "800",
    marginBottom: 4,
  },
  nutritionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4,
    flexWrap: "wrap",
  },
  nutritionNaturePill: {
    backgroundColor: "rgba(6, 78, 59, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.4)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  nutritionNatureText: {
    color: "#6ee7b7",
    fontSize: 10.5,
    fontWeight: "700",
  },
  shouldDoCard: {
    backgroundColor: "rgba(6, 52, 42, 0.55)",
    borderColor: "rgba(52, 211, 153, 0.45)",
  },
  shouldAvoidCard: {
    backgroundColor: "rgba(69, 17, 29, 0.55)",
    borderColor: "rgba(251, 113, 133, 0.42)",
  },
  zodiacCard: {
    backgroundColor: "rgba(37, 34, 88, 0.65)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(129, 140, 248, 0.45)",
    padding: 10,
  },
  zodiacCardTitle: {
    color: "#c7d2fe",
    fontSize: 12.5,
    fontWeight: "800",
    marginBottom: 4,
  },
  adviceText: { color: "#cbd5e1", fontSize: 12.5, lineHeight: 18 },
  adviceStrong: { color: "#fcd34d", fontWeight: "800" },
  quoteBox: {
    backgroundColor: "rgba(23, 37, 59, 0.85)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(184,134,11,0.35)",
    padding: 10,
  },
  quoteText: {
    color: "#fef08a",
    fontSize: 12,
    fontStyle: "italic",
    textAlign: "center",
    lineHeight: 18,
  },
  askContainer: {
    borderTopWidth: 1,
    borderTopColor: "rgba(59,76,107,0.6)",
    paddingTop: 10,
    gap: 8,
  },
  askHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  askTitle: { color: "#fde68a", fontSize: 13.5, fontWeight: "800" },
  askCostBadge: {
    backgroundColor: "rgba(245,158,11,0.2)",
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.5)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  askCostText: { color: "#fde68a", fontSize: 11, fontWeight: "800" },
  quickChip: {
    backgroundColor: "#132238",
    borderWidth: 1,
    borderColor: "#2a4365",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  quickChipText: { color: "#cbd5e1", fontSize: 11.5, fontWeight: "600" },
  askInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f3e8d2",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#b48a54",
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 5,
  },
  askInput: {
    flex: 1,
    color: "#2d1f11",
    fontSize: 12.5,
    fontWeight: "700",
    paddingVertical: 4,
  },
  askSendBtn: {
    backgroundColor: "#d4af37",
    borderRadius: 9,
    padding: 8,
  },
  latestPreviewBox: {
    backgroundColor: "#0b1626",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.4)",
    padding: 10,
  },
  latestPreviewLabel: { color: "#fcd34d", fontSize: 11.5, fontWeight: "800", marginBottom: 2 },
  latestPreviewCopy: { color: "#cbd5e1", fontSize: 12, lineHeight: 17 },

  /* ================= FULLSCREEN VIDEO + 74% POPUP OVERLAY ================= */
  divinationOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 80,
    backgroundColor: "#000000",
  },
  overlayCloseBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 95,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.68)",
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  videoWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 82,
    backgroundColor: "#000000",
    overflow: "hidden",
  },
  statusBannerWrap: {
    position: "absolute",
    bottom: 36,
    left: 16,
    right: 16,
    alignItems: "center",
    gap: 8,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.85)",
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.8)",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  statusBannerText: {
    color: "#fde68a",
    fontSize: 12.5,
    fontWeight: "800",
    textAlign: "center",
    flexShrink: 1,
  },
  statusSubText: {
    color: "rgba(254,243,199,0.8)",
    fontSize: 11.5,
    fontStyle: "italic",
    textAlign: "center",
  },
  popupDrawer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "74%",
    zIndex: 90,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 2,
    borderColor: "#d4af37",
    backgroundColor: "#0b1423",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  dragHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(251,191,36,0.45)",
    alignSelf: "center",
    marginBottom: 8,
  },
  popupHeaderCentered: {
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245,158,11,0.25)",
    paddingBottom: 10,
    marginBottom: 10,
    gap: 5,
  },
  popupBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 3,
    alignSelf: "center",
  },
  popupBadgeAmber: {
    backgroundColor: "#0b1626",
    borderColor: "rgba(245,158,11,0.45)",
  },
  popupBadgeEmerald: {
    backgroundColor: "#061e1a",
    borderColor: "rgba(16,185,129,0.5)",
  },
  popupBadgeText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  popupTitle: {
    color: "#fde68a",
    fontSize: 15.5,
    fontWeight: "900",
    textAlign: "center",
  },
  popupSubtitle: {
    color: "#cbd5e1",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 8,
  },
  popupScroll: {
    flex: 1,
  },
  popupBodyCopy: {
    color: "#e2e8f0",
    fontSize: 12.5,
    lineHeight: 19,
  },
  popupHalfCopy: {
    color: "#cbd5e1",
    fontSize: 12,
    lineHeight: 18,
  },
  readingWrap: {
    gap: 10,
  },
  aiSourceBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(6, 78, 59, 0.45)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.4)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  aiSourceTag: {
    color: "#6ee7b7",
    fontSize: 11,
    fontWeight: "800",
  },
  readingCard: {
    backgroundColor: "rgba(11, 22, 38, 0.94)",
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  readingCardHeader: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.16)",
    paddingBottom: 6,
  },
  readingCardTitle: {
    fontSize: 12.5,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  readingCardItems: {
    gap: 8,
  },
  readingBulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  readingBulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    flexShrink: 0,
  },
  readingItemLabel: {
    color: "#fde68a",
    fontWeight: "800",
  },
  readingBodyText: {
    flex: 1,
    color: "#f1f5f9",
    fontSize: 13,
    lineHeight: 20,
  },
  popupFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(51,65,85,0.6)",
  },
});
