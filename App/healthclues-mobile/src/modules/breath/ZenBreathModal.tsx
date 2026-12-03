import React, { useState, useEffect, useRef } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Animated,
  Platform,
  DeviceEventEmitter,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Asset } from "expo-asset";
import { ResizeMode, Video } from "expo-av";
import { LinearGradient } from "expo-linear-gradient";
import {
  Sparkles,
  Wind,
  Play,
  RotateCcw,
  Plus,
  BookOpen,
  CheckCircle2,
  Check,
  Volume2,
  Clock,
  Music,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ImpactFeedbackStyle } from "expo-haptics";
import {
  BREATH_EXERCISES,
  BreathExercise,
} from "@/services/breathworkData";
import { toolkitStorage } from "@/services/toolkitStorage";
import { colors, spacing, radius, fonts } from "@/theme";
import { useLocale } from "@/localization";
import {
  AUDIO_STATE_EVENT,
  getAudioSettingsSync,
  loadAudioSettings,
  playMeditationBell,
  setZenFrequencyVolume,
  startZenFrequencyLoop,
  stopZenBreathCue,
  stopZenFrequencyLoop,
  stopZenFrequencyTrack,
  suspendGameBgm,
  updateAudioSettings,
  ZEN_BREATH_FREQUENCIES,
} from "@/services/gameAudio";
import { FREQUENCY_TRACKS, type FrequencyTrack } from "@/services/frequencyCatalog";
import { fetchDynamicSoundTracks, soundscape, SOUND_TRACKS, type SoundTrack } from "@/services/soundscapeEngine";
import { audioEngine } from "@/modules/world25d/audioEngine";
import { useEconomy } from "@/modules/economy/useEconomy";
import { safeImpact, safeNotification } from "@/utils/safeHaptics";

interface ZenBreathModalProps {
  visible: boolean;
  onClose: () => void;
  onAwardExp?: (amount: number, reason: string) => void;
}

const CUSTOM_HABITS_STORAGE_KEY = "healthclues_custom_habits_v1";
const AURA_PORTRAIT = require("../../../assets/breath-pavilion/aura-fairy.png");
const PAVILION_BACKGROUND = require("../../../assets/breath-pavilion/pavilion-background.png");
const BREATH_RING_ASSET = require("../../../assets/breath-pavilion/breath-ring.png");
const BREATH_VIDEO_ASSET = require("../../../assets/breath-pavilion/meditation-loop.mp4");
const BREATH_CLOSE_ASSET = require("./assets/breath-close.png");
const BREATH_PLAY_ASSET = require("./assets/breath-play.png");
const BREATH_PAUSE_ASSET = require("./assets/breath-pause.png");
const BREATH_WAVE_ASSET = require("./assets/breath-wave.svg");
const FREQUENCIES = ZEN_BREATH_FREQUENCIES;

function getEffectivePhases(exercise: BreathExercise) {
  if (exercise.bodyScanSteps && exercise.bodyScanSteps.length > 0) {
    return exercise.bodyScanSteps.map((step) => ({
      name: "inhale" as const,
      label: step.title,
      labelEn: step.titleEn,
      durationSec: step.durationSec || 60,
      instruction: step.desc,
      instructionEn: step.descEn,
    }));
  }
  return exercise.phases;
}

function DraggableVolumeSlider({
  value,
  fillColor,
  onChange,
  onRelease,
}: {
  value: number;
  fillColor: string;
  onChange: (v: number) => void;
  onRelease?: (v: number) => void;
}) {
  const trackRef = useRef<View>(null);
  const rectRef = useRef<{ x: number; width: number }>({ x: 0, width: 140 });

  const computeFromCoords = (pageX?: number, locationX?: number): number => {
    const { x, width } = rectRef.current;
    let ratio = value;
    if (typeof pageX === "number" && width > 0 && x > 0) {
      ratio = (pageX - x) / width;
    } else if (typeof locationX === "number" && width > 0) {
      ratio = locationX / width;
    }
    const clamped = Math.max(0, Math.min(1, ratio));
    return Math.round(clamped * 100) / 100;
  };

  return (
    <View
      ref={trackRef}
      style={styles.sliderTouchArea}
      onLayout={(e) => {
        rectRef.current.width = e.nativeEvent.layout.width;
        trackRef.current?.measureInWindow((x, _y, w) => {
          if (w > 0) rectRef.current = { x, width: w };
        });
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const pageX = e.nativeEvent?.pageX;
        const locationX = e.nativeEvent?.locationX;
        trackRef.current?.measureInWindow((x, _y, w) => {
          if (w > 0) rectRef.current = { x, width: w };
          onChange(computeFromCoords(pageX, locationX));
        });
        onChange(computeFromCoords(pageX, locationX));
      }}
      onResponderMove={(e) => {
        onChange(computeFromCoords(e.nativeEvent?.pageX, e.nativeEvent?.locationX));
      }}
      onResponderRelease={(e) => {
        const finalVal = computeFromCoords(e.nativeEvent?.pageX, e.nativeEvent?.locationX);
        onChange(finalVal);
        onRelease?.(finalVal);
      }}
    >
      <View pointerEvents="none" style={styles.sliderTrackBg}>
        <View style={[styles.sliderTrackFill, { width: `${Math.round(value * 100)}%`, backgroundColor: fillColor }]} />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.sliderThumb,
          {
            left: `${Math.round(value * 100)}%`,
            borderColor: fillColor,
          },
        ]}
      />
    </View>
  );
}

export const ZenBreathModal: React.FC<ZenBreathModalProps> = ({
  visible,
  onClose,
  onAwardExp,
}) => {
  const { locale } = useLocale();
  const { coins, spendCoins } = useEconomy();
  const [coinError, setCoinError] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const detailCompact = windowHeight <= 700;
  const [breathCategory, setBreathCategory] = useState<string>("all");
  const [activeExercise, setActiveExercise] = useState<BreathExercise>(
    BREATH_EXERCISES[0]
  );
  const [isBreathRunning, setIsBreathRunning] = useState<boolean>(false);
  const [isSessionStarted, setIsSessionStarted] = useState<boolean>(false);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [breathPhaseIndex, setBreathPhaseIndex] = useState<number>(0);
  const [breathSecondsLeft, setBreathSecondsLeft] = useState<number>(4);
  const [currentCycle, setCurrentCycle] = useState<number>(1);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [savedBreathIds, setSavedBreathIds] = useState<string[]>([]);
  const rewardedBreathIdsRef = useRef<Set<string>>(new Set());
  const [toolkitLoading, setToolkitLoading] = useState(false);
  const [toolkitError, setToolkitError] = useState<string | null>(null);
  const [selectedFreqTracks, setSelectedFreqTracks] = useState<FrequencyTrack[]>([]);
  const selectedFreqTracksRef = useRef<FrequencyTrack[]>([]);
  const [selectedSoundTracks, setSelectedSoundTracks] = useState<SoundTrack[]>([]);
  const selectedSoundTracksRef = useRef<SoundTrack[]>([]);
  const [soundTracks, setSoundTracks] = useState<SoundTrack[]>(SOUND_TRACKS);
  const [freqVolume, setFreqVolume] = useState<number>(0.55);
  const freqVolumeRef = useRef<number>(0.55);
  const [soundVolume, setSoundVolume] = useState<number>(0.55);
  const soundVolumeRef = useRef<number>(0.55);
  const [bellVolume, setBellVolume] = useState<number>(0.65);
  const bellVolumeRef = useRef<number>(0.65);
  const [freqPickerOpen, setFreqPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<"frequency" | "soundscape">("frequency");
  const [freqGroupFilter, setFreqGroupFilter] = useState<"all" | "brainwave" | "solfeggio">("all");
  const [expandedFreqId, setExpandedFreqId] = useState<string | null>(null);
  const [previewingFreqId, setPreviewingFreqId] = useState<string | null>(null);
  const [sessionDurationMin, setSessionDurationMin] = useState<number>(0); // 0 = Theo bài
  const [sessionSecondsLeft, setSessionSecondsLeft] = useState<number>(0);
  const [customMinutesInput, setCustomMinutesInput] = useState<number>(45);
  const [customTimerOpen, setCustomTimerOpen] = useState<boolean>(false);
  const awardExpRef = useRef(onAwardExp);
  const [audioSettings, setAudioSettings] = useState(getAudioSettingsSync);
  const audioVolumeRef = useRef(audioSettings.sfxVolume);
  const [viewMode, setViewMode] = useState<"list" | "detail">("list");

  const breathAnim = useRef(new Animated.Value(1.0)).current;
  const barAnim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);
  useEffect(() => { awardExpRef.current = onAwardExp; }, [onAwardExp]);
  useEffect(() => { selectedFreqTracksRef.current = selectedFreqTracks; }, [selectedFreqTracks]);
  useEffect(() => { selectedSoundTracksRef.current = selectedSoundTracks; }, [selectedSoundTracks]);
  useEffect(() => { freqVolumeRef.current = freqVolume; }, [freqVolume]);
  useEffect(() => { soundVolumeRef.current = soundVolume; }, [soundVolume]);
  useEffect(() => { bellVolumeRef.current = bellVolume; }, [bellVolume]);
  useEffect(() => { audioVolumeRef.current = audioSettings.sfxVolume; }, [audioSettings.sfxVolume]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    let resumeBgm: (() => void) | undefined;
    const resumeAmbient = audioEngine.suspendAmbient();
    void suspendGameBgm({ restoreOnlyIfPlaying: true, quietGameSfx: true }).then((release) => {
      if (active) resumeBgm = release;
      else release();
    });
    return () => {
      active = false;
      stopZenBreathCue();
      stopZenFrequencyLoop();
      selectedSoundTracksRef.current.forEach((t) => soundscape.stopTrack(t.id));
      resumeAmbient();
      resumeBgm?.();
    };
  }, [visible]);

  useEffect(() => {
    if (visible) {
      let isMounted = true;
      setToolkitLoading(true);
      setToolkitError(null);
      void loadAudioSettings().then((settings) => {
        if (isMounted) setAudioSettings(settings);
      });
      const audioSubscription = DeviceEventEmitter.addListener(
        AUDIO_STATE_EVENT,
        (settings) => {
          if (isMounted && settings) setAudioSettings(settings);
        }
      );
      toolkitStorage.getSavedBreathIds()
        .then((ids) => { if (isMounted) setSavedBreathIds(ids); })
        .catch(() => setToolkitError(locale === "en" ? "Your Bag could not be loaded. Check your connection and try again." : "Không thể tải Túi Đồ. Hãy kiểm tra kết nối rồi thử lại."))
        .finally(() => { if (isMounted) setToolkitLoading(false); });
      fetchDynamicSoundTracks()
        .then((tracks) => { if (isMounted && tracks?.length) setSoundTracks(tracks); })
        .catch(() => {});
      return () => { isMounted = false; audioSubscription.remove(); };
    }
  }, [visible, locale]);

  useEffect(() => {
    if (!visible || !freqPickerOpen) return;
    if (soundTracks.length > SOUND_TRACKS.length) return;
    let active = true;
    fetchDynamicSoundTracks()
      .then((tracks) => { if (active && tracks?.length) setSoundTracks(tracks); })
      .catch(() => {});
    return () => { active = false; };
  }, [visible, freqPickerOpen, soundTracks.length]);

  useEffect(() => {
    if (visible) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const firstExercise = BREATH_EXERCISES[0];
    stopZenFrequencyLoop();
    setFreqPickerOpen(false);
    setPreviewingFreqId(null);
    setIsBreathRunning(false);
    setIsSessionStarted(false);
    setCoinError(null);
    setActiveExercise(firstExercise);
    setBreathPhaseIndex(0);
    setCurrentCycle(1);
    setBreathSecondsLeft(getEffectivePhases(firstExercise)[0]?.durationSec ?? 4);
    setViewMode("list");
    breathAnim.stopAnimation();
    breathAnim.setValue(1.0);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [visible, breathAnim]);

  const handleToggleSaveBreathToBag = async (exercise: BreathExercise) => {
    triggerSuccessHaptic();
    setToolkitError(null);
    let result: { saved: boolean; ids: string[] };
    try {
      result = await toolkitStorage.toggleBreath(exercise.id);
    } catch {
      setToolkitError(locale === "en" ? "Could not update your Bag. Try again." : "Không thể cập nhật Túi Đồ. Hãy thử lại.");
      return;
    }
    const { saved, ids } = result;
    setSavedBreathIds(ids);
    const exerciseName = locale === "en" ? (exercise.nameEn || exercise.name) : exercise.name;
    if (saved) {
      const alreadyRewarded = rewardedBreathIdsRef.current.has(exercise.id);
      if (!alreadyRewarded) rewardedBreathIdsRef.current.add(exercise.id);
      showToast(
        locale === "en"
          ? `Saved "${exerciseName}" to Bag${alreadyRewarded ? "" : " (+10 EXP)"}!`
          : `Đã lưu "${exerciseName}" vào Túi Đồ${alreadyRewarded ? "" : " (+10 EXP)"}!`
      );
      if (onAwardExp && !alreadyRewarded) {
        onAwardExp(
          10,
          locale === "en" ? `Saved ${exerciseName} to Bag` : `Lưu ${exerciseName} vào Túi Đồ`
        );
      }
    } else {
      showToast(
        locale === "en"
          ? `Removed "${exerciseName}" from Bag.`
          : `Đã bỏ "${exerciseName}" khỏi Túi Đồ.`
      );
    }
  };

  const triggerHaptic = () => {
    safeImpact();
  };

  const triggerPhaseHaptic = () => {
    safeImpact(ImpactFeedbackStyle.Medium);
  };

  const triggerSuccessHaptic = () => {
    safeNotification();
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return `${hrs}:${String(remMins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  // Run breath bar & phase animation on phase changes
  useEffect(() => {
    if (!isBreathRunning || !activeExercise) return;

    const phases = getEffectivePhases(activeExercise);
    const phase = phases[breathPhaseIndex];
    if (!phase) return;

    triggerPhaseHaptic();
    const bellVol = bellVolumeRef.current;
    if (phase.name === "inhale") {
      if (bellVol > 0) void playMeditationBell(bellVol, 1.08);
      barAnim.setValue(0);
      Animated.timing(barAnim, {
        toValue: 1,
        duration: phase.durationSec * 1000,
        useNativeDriver: false,
      }).start();
    } else if (phase.name === "exhale") {
      if (bellVol > 0) void playMeditationBell(bellVol, 0.92);
      barAnim.setValue(1);
      Animated.timing(barAnim, {
        toValue: 0,
        duration: phase.durationSec * 1000,
        useNativeDriver: false,
      }).start();
    } else {
      if (bellVol > 0) void playMeditationBell(bellVol * 0.65, 1.0);
      barAnim.setValue(1);
    }
  }, [isBreathRunning, breathPhaseIndex, activeExercise, sessionVersion, barAnim]);

  // Side effects belong to the completed timer tick, not a React state updater.
  useEffect(() => {
    if (!visible || viewMode !== "detail" || !isBreathRunning) return;
    const phases = getEffectivePhases(activeExercise);
    const hasSleepTimer = sessionDurationMin > 0;
    const timer = setTimeout(() => {
      timerRef.current = null;
      if (hasSleepTimer) {
        if (sessionSecondsLeft <= 1) {
          setIsBreathRunning(false);
          setIsSessionStarted(false);
          setSessionSecondsLeft(0);
          setBreathSecondsLeft(0);
          stopZenFrequencyLoop();
          selectedSoundTracksRef.current.forEach((t) => soundscape.stopTrack(t.id));
          if (bellVolumeRef.current > 0) void playMeditationBell(bellVolumeRef.current, 1.0);
          triggerSuccessHaptic();
          const name = locale === "en" ? (activeExercise.nameEn || activeExercise.name) : activeExercise.name;
          awardExpRef.current?.(20, locale === "en" ? `Completed ${name}` : `Hoàn thành bài tập ${name}`);
          showToast(locale === "en" ? `Completed ${sessionDurationMin}m session (+20 EXP)!` : `Hoàn thành phiên ${sessionDurationMin} phút (+20 EXP)!`);
          return;
        }
        setSessionSecondsLeft(sessionSecondsLeft - 1);
      }

      if (breathSecondsLeft > 1) {
        setBreathSecondsLeft(breathSecondsLeft - 1);
        return;
      }
      const nextIndex = (breathPhaseIndex + 1) % phases.length;
      if (nextIndex === 0) {
        if (!hasSleepTimer && currentCycle === activeExercise.cycles) {
          setIsBreathRunning(false);
          setIsSessionStarted(false);
          stopZenFrequencyLoop();
          selectedSoundTracksRef.current.forEach((t) => soundscape.stopTrack(t.id));
          setBreathSecondsLeft(0);
          if (bellVolumeRef.current > 0) void playMeditationBell(bellVolumeRef.current, 1.0);
          triggerSuccessHaptic();
          const name = locale === "en" ? (activeExercise.nameEn || activeExercise.name) : activeExercise.name;
          awardExpRef.current?.(20, locale === "en" ? `Completed ${name}` : `Hoàn thành bài tập ${name}`);
          showToast(locale === "en" ? `Completed ${name} (+20 EXP)!` : `Hoàn thành ${name} (+20 EXP)!`);
          return;
        }
        setCurrentCycle(currentCycle + 1);
      }
      setBreathPhaseIndex(nextIndex);
      setBreathSecondsLeft(phases[nextIndex].durationSec);
    }, 1000);
    timerRef.current = timer;
    return () => {
      clearTimeout(timer);
      if (timerRef.current === timer) timerRef.current = null;
    };
  }, [visible, viewMode, isBreathRunning, breathSecondsLeft, breathPhaseIndex, currentCycle, activeExercise, locale, sessionVersion, sessionDurationMin, sessionSecondsLeft]);

  const startActiveBackgroundAudio = () => {
    selectedFreqTracksRef.current.forEach((track) => {
      void startZenFrequencyLoop(track.id, track.asset, freqVolumeRef.current, true);
    });
    if (selectedSoundTracksRef.current.length > 0) {
      soundscape.setMasterVolume(Math.round(soundVolumeRef.current * 100));
      selectedSoundTracksRef.current.forEach((t) => soundscape.playTrack(t.id));
    }
  };

  const stopActiveBackgroundAudio = () => {
    stopZenFrequencyLoop();
    selectedSoundTracksRef.current.forEach((t) => soundscape.stopTrack(t.id));
  };

  const handleStartExercise = async (exercise: BreathExercise) => {
    if (!isSessionStarted) {
      const ok = await spendCoins(20);
      if (!ok) {
        setCoinError(
          locale === "en"
            ? `You need 20 Coins to start breathwork (current: ${coins} Coins). Visit the Herb Garden to sell tea or Thien Co Cac for daily coins!`
            : `Bạn cần 20 Xu để bắt đầu luyện thở (hiện có ${coins} Xu). Hãy ghé Khu Vườn bán trà hoặc Thiên Cơ Các nhận lời nhắn để kiếm thêm Xu!`
        );
        return;
      }
    }
    setCoinError(null);
    triggerHaptic();
    if (timerRef.current) clearTimeout(timerRef.current);
    const phases = getEffectivePhases(exercise);
    barAnim.stopAnimation();
    barAnim.setValue(0);
    setActiveExercise(exercise);
    setBreathPhaseIndex(0);
    setCurrentCycle(1);
    setBreathSecondsLeft(phases[0]?.durationSec ?? 4);
    if (sessionDurationMin > 0) {
      setSessionSecondsLeft(sessionDurationMin * 60);
    }
    setSessionVersion((version) => version + 1);
    setIsSessionStarted(true);
    setIsBreathRunning(true);
    setPreviewingFreqId(null);
    startActiveBackgroundAudio();
  };

  const handleSelectExercise = (exercise: BreathExercise) => {
    triggerHaptic();
    const phases = getEffectivePhases(exercise);
    setActiveExercise(exercise);
    setBreathPhaseIndex(0);
    setCurrentCycle(1);
    setBreathSecondsLeft(phases[0]?.durationSec ?? 4);
    setIsBreathRunning(false);
    setIsSessionStarted(false);
    setCoinError(null);
    barAnim.setValue(0);
    setViewMode("detail");
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
  };

  const handleStopExercise = () => {
    triggerHaptic();
    if (isBreathRunning) {
      setIsBreathRunning(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      stopZenBreathCue();
      stopActiveBackgroundAudio();
      barAnim.stopAnimation();
    } else if (isSessionStarted) {
      setSessionVersion((version) => version + 1);
      setIsBreathRunning(true);
      startActiveBackgroundAudio();
    }
  };

  const handleResetExercise = () => {
    triggerHaptic();
    if (timerRef.current) clearTimeout(timerRef.current);
    stopZenBreathCue();
    stopActiveBackgroundAudio();
    barAnim.stopAnimation();
    barAnim.setValue(0);
    const phases = getEffectivePhases(activeExercise);
    setIsBreathRunning(false);
    setIsSessionStarted(false);
    setCoinError(null);
    setBreathPhaseIndex(0);
    setCurrentCycle(1);
    setBreathSecondsLeft(phases[0]?.durationSec ?? 4);
    if (sessionDurationMin > 0) {
      setSessionSecondsLeft(sessionDurationMin * 60);
    }
  };

  const handleBackToList = () => {
    handleResetExercise();
    setViewMode("list");
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const handleSelectDurationMin = (minutes: number) => {
    triggerHaptic();
    setSessionDurationMin(minutes);
    setSessionSecondsLeft(minutes * 60);
    setCustomTimerOpen(false);
  };

  const handleTogglePreviewFrequency = (track: FrequencyTrack) => {
    triggerHaptic();
    if (previewingFreqId === track.id) {
      setPreviewingFreqId(null);
      if (!selectedFreqTracksRef.current.some((t) => t.id === track.id)) {
        stopZenFrequencyTrack(track.id);
      }
      return;
    }
    setPreviewingFreqId(track.id);
    void startZenFrequencyLoop(track.id, track.asset, Math.max(0.45, freqVolumeRef.current), true);
  };

  const handleToggleFrequencyTrack = (track: FrequencyTrack) => {
    triggerSuccessHaptic();
    setPreviewingFreqId(null);
    const exists = selectedFreqTracksRef.current.some((t) => t.id === track.id);
    if (exists) {
      const next = selectedFreqTracksRef.current.filter((t) => t.id !== track.id);
      setSelectedFreqTracks(next);
      selectedFreqTracksRef.current = next;
      stopZenFrequencyTrack(track.id);
    } else {
      const next = [...selectedFreqTracksRef.current, track];
      setSelectedFreqTracks(next);
      selectedFreqTracksRef.current = next;
      void startZenFrequencyLoop(track.id, track.asset, freqVolumeRef.current, true);
    }
  };

  const handleClearFrequencies = () => {
    triggerHaptic();
    setPreviewingFreqId(null);
    stopZenFrequencyLoop();
    setSelectedFreqTracks([]);
    selectedFreqTracksRef.current = [];
  };

  const handleToggleSoundTrack = (track: SoundTrack) => {
    triggerSuccessHaptic();
    const exists = selectedSoundTracksRef.current.some((t) => t.id === track.id);
    if (exists) {
      const next = selectedSoundTracksRef.current.filter((t) => t.id !== track.id);
      setSelectedSoundTracks(next);
      selectedSoundTracksRef.current = next;
      soundscape.stopTrack(track.id);
    } else {
      const next = [...selectedSoundTracksRef.current, track];
      setSelectedSoundTracks(next);
      selectedSoundTracksRef.current = next;
      soundscape.setTrackVolume(track.id, 75);
      soundscape.setMasterVolume(Math.round(soundVolumeRef.current * 100));
      soundscape.playTrack(track.id);
    }
  };

  const handleClearSounds = () => {
    triggerHaptic();
    selectedSoundTracksRef.current.forEach((t) => soundscape.stopTrack(t.id));
    setSelectedSoundTracks([]);
    selectedSoundTracksRef.current = [];
  };

  const handleCloseFreqPicker = () => {
    setFreqPickerOpen(false);
    if (previewingFreqId) {
      const pid = previewingFreqId;
      setPreviewingFreqId(null);
      if (!selectedFreqTracksRef.current.some((t) => t.id === pid)) {
        stopZenFrequencyTrack(pid);
      }
    }
  };

  const handleFreqVolumeChange = (volume: number) => {
    setFreqVolume(volume);
    freqVolumeRef.current = volume;
    setZenFrequencyVolume(volume);
  };

  const handleSoundVolumeChange = (volume: number) => {
    setSoundVolume(volume);
    soundVolumeRef.current = volume;
    soundscape.setMasterVolume(Math.round(volume * 100));
  };

  const handleBellVolumeChange = (volume: number) => {
    setBellVolume(volume);
    bellVolumeRef.current = volume;
  };

  const handleBellVolumeRelease = (volume: number) => {
    triggerHaptic();
    if (volume > 0) {
      void playMeditationBell(volume, 1.0);
    }
  };

  const handleAddBreathToJourney = async (exercise: BreathExercise) => {
    triggerSuccessHaptic();
    const exName = locale === "en" ? (exercise.nameEn || exercise.name) : exercise.name;
    try {
      const existing = await AsyncStorage.getItem(CUSTOM_HABITS_STORAGE_KEY);
      const habitsList = existing ? JSON.parse(existing) : [];

      const habitTitle = locale === "en" ? `Practice ${exName}` : `Tập ${exName}`;
      const isAlreadyAdded = habitsList.some((h: any) => h.title === habitTitle);

      if (!isAlreadyAdded) {
        const newHabit = {
          id: `breath_${exercise.id}_${Date.now()}`,
          title: habitTitle,
          category: exercise.category === "sleep" ? (locale === "en" ? "Sleep" : "Giấc Ngủ") : (locale === "en" ? "Relaxation" : "Thư Giãn"),
          target: locale === "en" ? (exercise.totalDurationMinEn || exercise.totalDurationMin) : exercise.totalDurationMin,
          unit: locale === "en" ? "daily" : "mỗi ngày",
          daysPerWeek: 7,
          expValue: 20,
          status: "active",
          source: "zen_sanctuary",
          createdAt: new Date().toISOString(),
        };
        habitsList.unshift(newHabit);
        await AsyncStorage.setItem(
          CUSTOM_HABITS_STORAGE_KEY,
          JSON.stringify(habitsList)
        );
      }

      if (onAwardExp) {
        onAwardExp(
          20,
          locale === "en" ? `Added '${habitTitle}' to Journey` : `Đưa '${habitTitle}' vào Hành Trình`
        );
      }
      showToast(
        locale === "en"
          ? `Added '${habitTitle}' to Journey (+20 EXP)!`
          : `Đã thêm '${habitTitle}' vào Hành Trình (+20 EXP)!`
      );
    } catch {
      showToast(
        locale === "en"
          ? `Saved '${exName}' successfully!`
          : `Đã lưu '${exName}' thành công!`
      );
    }
  };

  const filteredExercises = BREATH_EXERCISES.filter((ex) => {
    if (breathCategory === "all") return true;
    return ex.category === breathCategory;
  });

  const detail = viewMode === "detail";
  const effectivePhases = getEffectivePhases(activeExercise);
  const activePhase = effectivePhases[breathPhaseIndex] ?? effectivePhases[0];
  const isBodyScanExercise = Boolean(activeExercise.bodyScanSteps?.length);
  const activeExerciseName = locale === "en"
    ? (activeExercise.nameEn || activeExercise.name)
    : activeExercise.name;
  const activeExerciseCategory = locale === "en"
    ? (activeExercise.categoryLabelEn || activeExercise.categoryLabel)
    : activeExercise.categoryLabel;
  const webBreathVideoUri = Platform.OS === "web" ? Asset.fromModule(BREATH_VIDEO_ASSET).uri : undefined;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={detail ? handleBackToList : onClose}
    >
      <View style={[styles.modalBackdrop, viewMode === "detail" && styles.modalBackdropDetail]}>
        <View style={[styles.modalCard, viewMode === "detail" && styles.modalCardDetail]}>
          {viewMode === "detail" && (
            <>
              <View style={styles.detailVideoViewport} pointerEvents="none">
                {Platform.OS === "web" ? (
                  React.createElement("video", {
                    src: webBreathVideoUri,
                    style: styles.detailVideoScreen,
                    autoPlay: true,
                    loop: true,
                    muted: true,
                    playsInline: true,
                    "aria-hidden": true,
                  })
                ) : (
                  <Video
                    source={BREATH_VIDEO_ASSET}
                    style={styles.detailVideoScreen}
                    resizeMode={ResizeMode.CONTAIN}
                    isLooping
                    shouldPlay={visible}
                    isMuted
                    useNativeControls={false}
                  />
                )}
              </View>
              <LinearGradient
                colors={["rgba(3, 10, 25, 0.08)", "rgba(3, 10, 25, 0.28)"]}
                style={styles.detailVideoScreenOverlay}
                pointerEvents="none"
              />
            </>
          )}
          <View style={[styles.modalHeader, detail && styles.modalHeaderDetail, detail && {
            paddingTop: insets.top + 3, minHeight: 64 + insets.top,
            paddingLeft: spacing.md + insets.left, paddingRight: spacing.md + insets.right,
          }]}>
            <View style={[styles.headerRule, viewMode === "detail" && styles.headerRuleDetail]} />
            <View style={styles.modalHeaderTitleRow}>
              {viewMode === "detail" && (
                <TouchableOpacity
                  onPress={handleBackToList}
                  style={styles.modalBackBtn}
                  accessibilityRole="button"
                  accessibilityLabel={locale === "en" ? "Back to breath exercises" : "Về danh sách bài thở"}
                >
                  <Text style={styles.modalBackText}>‹</Text>
                </TouchableOpacity>
              )}
              <View style={styles.headerIconRing}>
                <Wind size={18} color="#a78bfa" />
              </View>
              <View>
                <Text style={styles.modalTitle}>
                  {viewMode === "detail"
                    ? (locale === "en" ? "Breath Practice" : "Bài tập thở")
                    : (locale === "en" ? "Zen Breath Pavilion" : "Thiền Đường Hơi Thở")}
                </Text>
                <Text style={styles.modalSub}>
                  {viewMode === "detail"
                    ? (locale === "en" ? "Practice with Aura" : "Luyện cùng Tiên Nữ Khí Tức")
                    : (locale === "en" ? "Choose a calm practice" : "Chọn một nhịp thở an yên")}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.modalCloseBtn}
              accessibilityRole="button"
              accessibilityLabel={locale === "en" ? "Close Zen Breath Pavilion" : "Đóng Thiền Đường"}
            >
              <Image source={BREATH_CLOSE_ASSET} style={styles.closeAsset} contentFit="contain" />
            </TouchableOpacity>
          </View>

          {toastMsg && (
            <View style={styles.toastBox}>
              <Sparkles size={14} color="#fef08a" />
              <Text style={styles.toastText}>{toastMsg}</Text>
            </View>
          )}
          {toolkitLoading && <Text style={styles.toolkitStatusText}>{locale === "en" ? "Loading your Bag…" : "Đang tải Túi Đồ…"}</Text>}
          {toolkitError && <Text style={styles.toolkitErrorText}>{toolkitError}</Text>}

          <ScrollView
            ref={scrollRef}
            style={[styles.modalScroll, viewMode === "detail" && styles.modalScrollDetail]}
            contentContainerStyle={[styles.scrollContent, detail && styles.scrollContentDetail, detail && detailCompact && styles.scrollContentDetailCompact, detail && {
              flexGrow: 1,
              justifyContent: "flex-end",
              gap: 10,
              paddingBottom: Math.max(12, insets.bottom),
              paddingLeft: 12 + insets.left,
              paddingRight: 12 + insets.right,
            }]}
            showsVerticalScrollIndicator={false}
          >
            {!detail && <View style={styles.auraHero}>
              <Image source={PAVILION_BACKGROUND} style={styles.auraSceneBackground} contentFit="cover" />
              <LinearGradient
                colors={["rgba(8, 22, 49, 0.08)", "rgba(5, 12, 29, 0.86)"]}
                style={StyleSheet.absoluteFillObject}
              />
              <View style={styles.auraPortraitFrame}>
                <Image source={AURA_PORTRAIT} style={styles.auraPortrait} contentFit="contain" />
              </View>
              <View style={styles.auraSpeech}>
                <View style={styles.auraTitleRow}>
                  <Sparkles size={14} color="#f9d477" />
                  <Text style={styles.auraName}>
                    {locale === "en" ? "Breath Fairy · Aura" : "Tiên Nữ Khí Tức · Aura"}
                  </Text>
                </View>
                <Text style={styles.auraQuote}>
                  {locale === "en"
                    ? "\"Greetings, traveler! Breathe with me and carry calm into your journey.\""
                    : "\"Chào lữ khách! Hãy luyện thở cùng ta và mang sự an yên vào Hành Trình nhé!\""}
                </Text>
                <View style={styles.auraBenefitPill}>
                  <Text style={styles.auraBenefitText}>
                    {locale === "en" ? "🌿 Calm body · Clear mind" : "🌿 Dịu thân · Sáng tâm"}
                  </Text>
                </View>
              </View>
            </View>}

            <View style={[styles.filterPillsRow, viewMode === "detail" && styles.hidden]}>
              {[
                { id: "all", label: locale === "en" ? `All (${BREATH_EXERCISES.length})` : `Tất Cả (${BREATH_EXERCISES.length})` },
                { id: "sleep", label: locale === "en" ? "Deep Sleep" : "Ru Ngủ Sâu" },
                { id: "stress", label: locale === "en" ? "Stress Relief" : "Xả Stress" },
                { id: "hypnosis", label: locale === "en" ? "Hypnosis" : "Thôi Miên" },
              ].map((pill) => (
                <TouchableOpacity
                  key={pill.id}
                  style={[styles.pillBtn, breathCategory === pill.id && styles.pillBtnActive]}
                  onPress={() => { triggerHaptic(); setBreathCategory(pill.id); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: breathCategory === pill.id }}
                >
                  <Text style={[styles.pillBtnText, breathCategory === pill.id && styles.pillBtnTextActive]}>
                    {pill.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={[styles.breathWidgetCard, viewMode === "list" && styles.hidden, viewMode === "detail" && styles.breathWidgetCardDetail, viewMode === "detail" && detailCompact && styles.breathWidgetCardDetailCompact]}>
              <View testID="breath-detail-title" style={[styles.breathWidgetHeader, detailCompact && styles.breathWidgetHeaderDetailCompact]}>
                <View style={styles.featureTitleBlock}>
                  <View style={[styles.featureIconBox, detailCompact && styles.featureIconBoxDetailCompact]}><Text style={styles.breathEmoji}>{activeExercise.emoji}</Text></View>
                  <View style={styles.featureTitleCopy}>
                    <Text style={styles.itemCategoryBadge}>{activeExerciseCategory}</Text>
                    <Text style={[styles.breathWidgetTitle, detailCompact && styles.breathWidgetTitleDetailCompact]} numberOfLines={2}>{activeExerciseName}</Text>
                  </View>
                </View>
                <View style={styles.cycleBadge}>
                  {sessionDurationMin > 0 ? <Clock size={13} color="#fde047" /> : <RotateCcw size={13} color="#f0b8ff" />}
                  <Text style={styles.breathWidgetCycle}>
                    {sessionDurationMin > 0
                      ? formatCountdown(isSessionStarted ? sessionSecondsLeft : sessionDurationMin * 60)
                      : isBodyScanExercise
                        ? (locale === "en" ? `Step: ${breathPhaseIndex + 1}/${effectivePhases.length}` : `Bước: ${breathPhaseIndex + 1}/${effectivePhases.length}`)
                        : (locale === "en" ? `Cycle: ${currentCycle}/${activeExercise.cycles}` : `Chu kỳ: ${currentCycle}/${activeExercise.cycles}`)}
                  </Text>
                </View>
              </View>

              {/* Session Duration / Sleep Timer Pills */}
              <View style={styles.timerRow}>
                {[
                  { min: 0, vi: "Theo bài", en: "Cycles" },
                  { min: 15, vi: "15p", en: "15m" },
                  { min: 30, vi: "30p", en: "30m" },
                  { min: 60, vi: "1h", en: "1h" },
                  { min: 120, vi: "2h", en: "2h" },
                ].map((opt) => {
                  const active = sessionDurationMin === opt.min && !customTimerOpen;
                  return (
                    <TouchableOpacity
                      key={opt.min}
                      style={[styles.timerPill, active && styles.timerPillActive]}
                      onPress={() => handleSelectDurationMin(opt.min)}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.timerPillText, active && styles.timerPillTextActive]}>
                        {locale === "en" ? opt.en : opt.vi}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  style={[styles.timerPill, customTimerOpen && styles.timerPillActive]}
                  onPress={() => {
                    triggerHaptic();
                    setCustomTimerOpen((prev) => !prev);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={[styles.timerPillText, customTimerOpen && styles.timerPillTextActive]}>
                    {sessionDurationMin > 0 && ![15, 30, 60, 120].includes(sessionDurationMin)
                      ? `${sessionDurationMin}${locale === "en" ? "m" : "p"}`
                      : (locale === "en" ? "Custom" : "Tuỳ chỉnh")}
                  </Text>
                </TouchableOpacity>
              </View>

              {customTimerOpen && (
                <View style={styles.customTimerBar}>
                  <TouchableOpacity
                    style={styles.customStepBtn}
                    onPress={() => setCustomMinutesInput((m) => Math.max(5, m - 15))}
                  >
                    <Text style={styles.customStepText}>{locale === "en" ? "-15m" : "-15p"}</Text>
                  </TouchableOpacity>
                  <Text style={styles.customValueText}>
                    {customMinutesInput >= 60
                      ? `${Math.floor(customMinutesInput / 60)}h ${customMinutesInput % 60 > 0 ? `${customMinutesInput % 60}${locale === "en" ? "m" : "p"}` : ""}`
                      : `${customMinutesInput} ${locale === "en" ? "min" : "phút"}`}
                  </Text>
                  <TouchableOpacity
                    style={styles.customStepBtn}
                    onPress={() => setCustomMinutesInput((m) => Math.min(480, m + 15))}
                  >
                    <Text style={styles.customStepText}>{locale === "en" ? "+15m" : "+15p"}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.customApplyBtn}
                    onPress={() => handleSelectDurationMin(customMinutesInput)}
                  >
                    <Text style={styles.customApplyText}>{locale === "en" ? "Set" : "Đặt"}</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Clean Slide Bar Breath Indicator (no overlapping ring) */}
              <View testID="breath-ring-region" style={styles.slideBreathRegion}>
                <View style={styles.slidePhaseRow}>
                  <Text style={styles.slidePhaseTitle}>
                    {locale === "en" ? (activePhase?.labelEn || activePhase?.label) : activePhase?.label}
                  </Text>
                  <Text style={styles.slideSecondsText}>{breathSecondsLeft}s</Text>
                </View>
                <View style={styles.slideBarTrack}>
                  <Animated.View
                    style={[
                      styles.slideBarFill,
                      {
                        width: barAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: ["6%", "100%"],
                        }),
                      },
                    ]}
                  />
                </View>
                <Text style={styles.slideStatusHint}>
                  {isBreathRunning
                    ? (locale === "en" ? "Follow the bar · Bell rings each cycle" : "Thở theo thanh nhịp · Chuông báo mỗi chu kỳ")
                    : breathSecondsLeft === 0
                      ? (locale === "en" ? "Session complete" : "Hoàn thành")
                      : (locale === "en" ? "Ready" : "Sẵn sàng")}
                </Text>
              </View>

              <Text testID="breath-instruction" style={[styles.breathInstructionText, styles.breathInstructionTextDetail, detailCompact && styles.breathInstructionTextDetailCompact]}>
                {locale === "en" ? (activePhase?.instructionEn || activePhase?.instruction) : activePhase?.instruction}
              </Text>

              {!isSessionStarted ? (
                <View style={{ alignItems: "center", width: "100%" }}>
                  {coinError ? (
                    <View style={styles.coinErrorBanner}>
                      <Text style={styles.coinErrorText}>{coinError}</Text>
                    </View>
                  ) : null}
                  <TouchableOpacity
                    style={[styles.startExerciseBtn, viewMode === "detail" && styles.startExerciseBtnDetail, detailCompact && styles.startExerciseBtnDetailCompact]}
                    onPress={() => void handleStartExercise(activeExercise)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={locale === "en" ? "Practice Breathwork Now (20 Coins)" : "Luyện Thở Ngay (20 Xu)"}
                  >
                    <Image source={BREATH_PLAY_ASSET} style={[styles.ctaPlayAsset, viewMode === "detail" && styles.ctaPlayAssetDetail]} contentFit="contain" />
                    <Text style={[styles.startExerciseBtnText, viewMode === "detail" && styles.startExerciseBtnTextDetail, detailCompact && styles.startExerciseBtnTextDetailCompact]}>
                      {locale === "en" ? "Practice Breathwork Now (20 Coins)" : "Luyện Thở Ngay (20 Xu)"}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View testID="breath-session-actions" style={[styles.breathWidgetActions, styles.breathWidgetActionsDetail, detailCompact && styles.breathWidgetActionsDetailCompact]}>
                  <TouchableOpacity style={[styles.stopBreathBtn, viewMode === "detail" && styles.stopBreathBtnDetail, detailCompact && styles.stopBreathBtnDetailCompact]} onPress={handleStopExercise} accessibilityRole="button">
                    <Image source={isBreathRunning ? BREATH_PAUSE_ASSET : BREATH_PLAY_ASSET} style={styles.actionAsset} contentFit="contain" />
                    <Text style={styles.stopBreathBtnText}>
                      {isBreathRunning ? (locale === "en" ? "Pause" : "Dừng lại") : (locale === "en" ? "Resume" : "Tiếp tục")}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.resetBreathBtn, viewMode === "detail" && styles.resetBreathBtnDetail, detailCompact && styles.resetBreathBtnDetailCompact]} onPress={handleResetExercise} accessibilityRole="button">
                    <RotateCcw size={15} color="#e4c2ff" />
                    <Text style={styles.resetBreathBtnText}>{locale === "en" ? "Start over" : "Làm lại"}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <Text style={[styles.libraryHeading, viewMode === "detail" && styles.hidden]}>{locale === "en" ? "Breathing exercises" : "Bài tập thở"}</Text>
            {filteredExercises.filter((exercise) => viewMode === "list" || exercise.id !== activeExercise.id).map((exercise) => {
              const isSelected = activeExercise?.id === exercise.id;
              const isSaved = savedBreathIds.includes(exercise.id);
              const exName =
                locale === "en" ? (exercise.nameEn || exercise.name) : exercise.name;
              const exCategoryLabel =
                locale === "en"
                  ? (exercise.categoryLabelEn || exercise.categoryLabel)
                  : exercise.categoryLabel;
              const exSummary =
                locale === "en"
                  ? (exercise.summaryEn || exercise.summary)
                  : exercise.summary;
              const exScientificContext =
                locale === "en"
                  ? (exercise.scientificContextEn || exercise.scientificContext)
                  : exercise.scientificContext;

              return (
                <TouchableOpacity
                  key={exercise.id}
                  style={[
                    styles.itemCard,
                    viewMode === "detail" && styles.hidden,
                    isSelected && styles.itemCardSelected,
                  ]}
                  onPress={() => handleSelectExercise(exercise)}
                  activeOpacity={0.92}
                  accessibilityRole="button"
                  accessibilityLabel={`${exName} · ${locale === "en" ? "View practice" : "Xem bài thở"}`}
                >
                  <View style={styles.itemHeaderRow}>
                    <View style={styles.breathEmojiBox}>
                      <Text style={styles.breathEmoji}>{exercise.emoji}</Text>
                    </View>
                    <View style={{ flex: 1, paddingRight: 6 }}>
                      <View style={styles.itemCategoryRow}>
                        <Text style={styles.itemCategoryBadge}>
                          {exCategoryLabel}
                        </Text>
                      </View>
                      <Text style={styles.itemTitle}>{exName}</Text>
                      <Text style={styles.itemSubtitle}>{exSummary}</Text>
                    </View>
                  </View>

                  {/* Scientific Context */}
                  <View style={[styles.scienceBox, viewMode === "list" && styles.hidden]}>
                    <BookOpen size={12} color="#a78bfa" />
                    <Text style={styles.scienceText}>
                      {exScientificContext}
                    </Text>
                  </View>

                  {/* Actions Container: Responsive Two-Row Layout */}
                  <View style={styles.cardActionsContainer}>
                    <TouchableOpacity
                      style={styles.startExerciseBtn}
                      onPress={() => handleSelectExercise(exercise)}
                      activeOpacity={0.8}
                    >
                      <Play size={13} color="#061a15" />
                      <Text style={styles.startExerciseBtnText}>
                        {locale === "en" ? "View practice" : "Xem bài thở"}
                      </Text>
                    </TouchableOpacity>

                    <View style={[styles.secondaryActionsRow, viewMode === "list" && styles.hidden]}>
                      <TouchableOpacity
                        style={[
                          styles.saveToBagBtn,
                          isSaved && styles.saveToBagBtnSaved,
                        ]}
                        onPress={() => handleToggleSaveBreathToBag(exercise)}
                        activeOpacity={0.8}
                        accessibilityLabel={
                          isSaved
                            ? (locale === "en" ? "Saved in Bag" : "Đã có trong túi đồ")
                            : (locale === "en" ? "Save to Bag" : "Lưu vào túi đồ")
                        }
                      >
                        {isSaved ? (
                          <>
                            <CheckCircle2 size={13} color="#34d399" />
                            <Text style={styles.saveToBagBtnTextSaved}>
                              {locale === "en" ? "Saved in Bag ✓" : "Đã Có Trong Túi Đồ ✓"}
                            </Text>
                          </>
                        ) : (
                          <>
                            <Plus size={13} color="#a78bfa" />
                            <Text style={styles.saveToBagBtnText}>
                              {locale === "en" ? "Save to Bag (+10 EXP)" : "Lưu Vào Túi Đồ (+10 EXP)"}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.addToJourneyBtn}
                        onPress={() => handleAddBreathToJourney(exercise)}
                        activeOpacity={0.8}
                      >
                        <Plus size={13} color="#cbd5e1" />
                        <Text style={styles.addToJourneyBtnText}>
                          {locale === "en" ? "Journey" : "Hành Trình"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
            {detail && (
              <View style={styles.detailInlineDock}>
                <View testID="breath-frequency-dock">
                  <View style={styles.frequencyCardSolo}>
                    <View style={styles.twoSideAudioRow}>
                      <TouchableOpacity
                        style={[styles.sideAudioBtn, selectedFreqTracks.length > 0 && styles.sideAudioBtnActive]}
                        onPress={() => {
                          triggerHaptic();
                          setPickerTab("frequency");
                          setFreqPickerOpen(true);
                        }}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel="open-frequency-picker-btn"
                      >
                        <Image source={BREATH_WAVE_ASSET} style={styles.sideAudioIcon} contentFit="contain" />
                        <Text style={styles.sideAudioBtnText} numberOfLines={1}>
                          {locale === "en"
                            ? `Frequencies${selectedFreqTracks.length > 0 ? ` (${selectedFreqTracks.length})` : ""}`
                            : `Nhạc tần số${selectedFreqTracks.length > 0 ? ` (${selectedFreqTracks.length})` : ""}`}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.sideAudioBtn, styles.sideAudioBtnNature, selectedSoundTracks.length > 0 && styles.sideAudioBtnNatureActive]}
                        onPress={() => {
                          triggerHaptic();
                          setPickerTab("soundscape");
                          setFreqPickerOpen(true);
                        }}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel="open-sound-garden-picker-btn"
                      >
                        <Music size={15} color="#a7f3d0" />
                        <Text style={[styles.sideAudioBtnText, { color: "#d1fae5" }]} numberOfLines={1}>
                          {locale === "en"
                            ? `Sound Garden${selectedSoundTracks.length > 0 ? ` (${selectedSoundTracks.length})` : ""}`
                            : `Nhà Âm Thanh${selectedSoundTracks.length > 0 ? ` (${selectedSoundTracks.length})` : ""}`}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.activeAudioStatusRow}>
                      <Text style={styles.activeAudioStatusText} numberOfLines={1}>
                        {selectedFreqTracks.length === 0 && selectedSoundTracks.length === 0
                          ? (locale === "en" ? "Bell signals Inhale & Exhale · Pick audio to mix" : "Chuông báo Hít/Thở · Chọn tần số & âm thanh để mix")
                          : [
                              selectedFreqTracks.length > 0
                                ? `🎵 ${selectedFreqTracks.map((t) => t.hzLabel).join(" + ")}`
                                : "",
                              selectedSoundTracks.length > 0
                                ? selectedSoundTracks.map((t) => `${t.emoji} ${locale === "en" ? (t.nameEn || t.name) : t.name}`).join(" + ")
                                : "",
                            ].filter(Boolean).join("  |  ")}
                      </Text>
                      {(selectedFreqTracks.length > 0 || selectedSoundTracks.length > 0) && (
                        <TouchableOpacity
                          onPress={() => {
                            handleClearFrequencies();
                            handleClearSounds();
                          }}
                          style={styles.clearAudioMiniBtn}
                          accessibilityRole="button"
                        >
                          <Text style={styles.clearAudioMiniText}>{locale === "en" ? "Off all" : "Tắt hết"}</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Triple Independent Draggable Volume Sliders */}
                    <View style={styles.volumeRow}>
                      <TouchableOpacity
                        onPress={() => {
                          triggerHaptic();
                          handleFreqVolumeChange(freqVolume > 0 ? 0 : 0.55);
                        }}
                        accessibilityRole="button"
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Text style={styles.dualVolTag}>🎵 {locale === "en" ? "Freq" : "Tần số"}</Text>
                      </TouchableOpacity>
                      <DraggableVolumeSlider
                        value={freqVolume}
                        fillColor="#a855f7"
                        onChange={handleFreqVolumeChange}
                      />
                      <Text style={styles.volumePercent}>{Math.round(freqVolume * 100)}%</Text>
                    </View>

                    <View style={[styles.volumeRow, { marginTop: 4 }]}>
                      <TouchableOpacity
                        onPress={() => {
                          triggerHaptic();
                          handleSoundVolumeChange(soundVolume > 0 ? 0 : 0.55);
                        }}
                        accessibilityRole="button"
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Text style={[styles.dualVolTag, { color: "#a7f3d0" }]}>🌿 {locale === "en" ? "Sound" : "Âm thanh"}</Text>
                      </TouchableOpacity>
                      <DraggableVolumeSlider
                        value={soundVolume}
                        fillColor="#34d399"
                        onChange={handleSoundVolumeChange}
                      />
                      <Text style={[styles.volumePercent, { color: "#a7f3d0" }]}>{Math.round(soundVolume * 100)}%</Text>
                    </View>

                    <View style={[styles.volumeRow, { marginTop: 4 }]}>
                      <TouchableOpacity
                        onPress={() => {
                          const next = bellVolume > 0 ? 0 : 0.55;
                          handleBellVolumeChange(next);
                          handleBellVolumeRelease(next);
                        }}
                        accessibilityRole="button"
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Text style={[styles.dualVolTag, { color: "#fde68a" }]}>🔔 {locale === "en" ? "Bell" : "Chuông"}</Text>
                      </TouchableOpacity>
                      <DraggableVolumeSlider
                        value={bellVolume}
                        fillColor="#fbbf24"
                        onChange={handleBellVolumeChange}
                        onRelease={handleBellVolumeRelease}
                      />
                      <Text style={[styles.volumePercent, { color: "#fde68a" }]}>{Math.round(bellVolume * 100)}%</Text>
                    </View>
                  </View>
                </View>

                <View testID="breath-toolkit-actions" style={styles.bottomActionsRow}>
                  <TouchableOpacity
                    style={[styles.saveToBagBtn, styles.detailToolkitButton, savedBreathIds.includes(activeExercise.id) && styles.saveToBagBtnSaved]}
                    onPress={() => handleToggleSaveBreathToBag(activeExercise)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={savedBreathIds.includes(activeExercise.id) ? (locale === "en" ? "Saved in Bag" : "Đã có trong túi đồ") : (locale === "en" ? "Save to Bag" : "Lưu vào túi đồ")}
                  >
                    {savedBreathIds.includes(activeExercise.id) ? <CheckCircle2 size={15} color="#7de8bc" /> : <Plus size={15} color="#e4c2ff" />}
                    <Text style={savedBreathIds.includes(activeExercise.id) ? styles.saveToBagBtnTextSaved : styles.saveToBagBtnText}>
                      {savedBreathIds.includes(activeExercise.id) ? (locale === "en" ? "Saved in Bag" : "Đã Có Trong Túi Đồ") : (locale === "en" ? "Save to Bag (+10 EXP)" : "Lưu Vào Túi Đồ (+10 EXP)")}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.addToJourneyBtn, styles.detailToolkitButton]} onPress={() => handleAddBreathToJourney(activeExercise)} activeOpacity={0.8} accessibilityRole="button">
                    <Plus size={15} color="#ffe3a3" />
                    <Text style={styles.addToJourneyBtnText}>{locale === "en" ? "Add to Journey" : "Thêm Hành Trình"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>

      {/* Frequency Library Picker Popup */}
      <Modal visible={freqPickerOpen} transparent animationType="fade" onRequestClose={handleCloseFreqPicker}>
        <View style={styles.freqModalBackdrop}>
          <View style={styles.freqModalCard}>
            <View style={styles.freqModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.freqModalTitle}>
                  {pickerTab === "frequency"
                    ? (locale === "en" ? "Meditation Frequency Library" : "Danh Sách Nhạc Tần Số")
                    : (locale === "en" ? "Sound Garden Library" : "Âm Thanh Nhà Âm Thanh")}
                </Text>
                <Text style={styles.freqModalSub}>
                  {pickerTab === "frequency"
                    ? (locale === "en"
                      ? "Tap a frequency to read its benefits, preview, and listen immediately."
                      : "Chạm để xem công dụng, nghe thử hoặc chọn phát ngay cùng nhịp thở.")
                    : (locale === "en"
                      ? "Tap any nature sound to play it immediately while breathing."
                      : "Chạm để chọn âm thanh thiên nhiên phát nền ngay lập tức.")}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleCloseFreqPicker}
                style={styles.freqModalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="close-frequency-picker-btn"
              >
                <Image source={BREATH_CLOSE_ASSET} style={styles.closeAsset} contentFit="contain" />
              </TouchableOpacity>
            </View>

            {/* Primary Source Switcher: Frequency vs Sound Garden */}
            <View style={styles.pickerSourceRow}>
              <TouchableOpacity
                style={[styles.pickerSourceTab, pickerTab === "frequency" && styles.pickerSourceTabActive]}
                onPress={() => setPickerTab("frequency")}
              >
                <Text style={[styles.pickerSourceText, pickerTab === "frequency" && styles.pickerSourceTextActive]}>
                  {locale === "en" ? "🎵 Frequencies (18)" : "🎵 Nhạc tần số (18)"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pickerSourceTab, pickerTab === "soundscape" && styles.pickerSourceTabNatureActive]}
                onPress={() => setPickerTab("soundscape")}
              >
                <Text style={[styles.pickerSourceText, pickerTab === "soundscape" && styles.pickerSourceTextActive]}>
                  {locale === "en" ? `🌿 Sound Garden (${soundTracks.length})` : `🌿 Nhà Âm Thanh (${soundTracks.length})`}
                </Text>
              </TouchableOpacity>
            </View>

            {pickerTab === "frequency" ? (
              <>
                <View style={styles.freqFilterRow}>
                  {[
                    { id: "all" as const, vi: "Tất cả (18)", en: "All (18)" },
                    { id: "brainwave" as const, vi: "Sóng não (8)", en: "Brainwaves (8)" },
                    { id: "solfeggio" as const, vi: "Solfeggio (10)", en: "Solfeggio (10)" },
                  ].map((tabItem) => {
                    const active = freqGroupFilter === tabItem.id;
                    return (
                      <TouchableOpacity
                        key={tabItem.id}
                        style={[styles.freqFilterTab, active && styles.freqFilterTabActive]}
                        onPress={() => setFreqGroupFilter(tabItem.id)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[styles.freqFilterText, active && styles.freqFilterTextActive]}>
                          {locale === "en" ? tabItem.en : tabItem.vi}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <ScrollView style={styles.freqListScroll} contentContainerStyle={styles.freqListContent} showsVerticalScrollIndicator={false}>
                  {selectedFreqTracks.length > 0 && (
                    <TouchableOpacity
                      style={styles.freqMuteRow}
                      onPress={handleClearFrequencies}
                      accessibilityRole="button"
                    >
                      <Text style={styles.freqMuteText}>
                        {locale === "en" ? `Turn off all frequencies (${selectedFreqTracks.length})` : `Tắt tất cả tần số (${selectedFreqTracks.length})`}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {FREQUENCY_TRACKS.filter((item) => freqGroupFilter === "all" || item.group === freqGroupFilter).map((track) => {
                    const isSelected = selectedFreqTracks.some((t) => t.id === track.id);
                    const isExpanded = expandedFreqId === track.id;
                    const isPreviewing = previewingFreqId === track.id;
                    return (
                      <View key={track.id} style={[styles.freqItemCard, isSelected && styles.freqItemCardSelected]}>
                        <TouchableOpacity
                          style={styles.freqItemHeader}
                          onPress={() => setExpandedFreqId((prev) => (prev === track.id ? null : track.id))}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                        >
                          <View style={{ flex: 1, gap: 2 }}>
                            <View style={styles.freqBadgeRow}>
                              <Text style={styles.freqBadgeText}>{locale === "en" ? track.badgeEn : track.badgeVi}</Text>
                              {track.headphoneRecommended && (
                                <Text style={styles.freqHeadphoneTag}>{locale === "en" ? "🎧 Headphones" : "🎧 Tai nghe"}</Text>
                              )}
                            </View>
                            <Text style={styles.freqItemTitle}>{locale === "en" ? track.titleEn : track.titleVi}</Text>
                            <Text style={styles.freqItemShort}>{locale === "en" ? track.shortEn : track.shortVi}</Text>
                          </View>
                          {isSelected && <CheckCircle2 size={18} color="#34d399" />}
                        </TouchableOpacity>

                        {isExpanded && (
                          <View style={styles.freqDetailBox}>
                            <Text style={styles.freqDetailDesc}>{locale === "en" ? track.detailEn : track.detailVi}</Text>
                            <View style={styles.freqDetailActions}>
                              <TouchableOpacity
                                style={[styles.freqPreviewBtn, isPreviewing && styles.freqPreviewBtnActive]}
                                onPress={() => handleTogglePreviewFrequency(track)}
                                accessibilityRole="button"
                              >
                                <Text style={styles.freqPreviewBtnText}>
                                  {isPreviewing
                                    ? (locale === "en" ? "⏹ Stop preview" : "⏹ Dừng thử")
                                    : (locale === "en" ? "▶ Preview" : "▶ Nghe thử")}
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.freqChooseBtn, isSelected && { backgroundColor: "#b45309", borderColor: "#fbbf24" }]}
                                onPress={() => handleToggleFrequencyTrack(track)}
                                accessibilityRole="button"
                              >
                                <Text style={styles.freqChooseBtnText}>
                                  {isSelected
                                    ? (locale === "en" ? "✕ Remove from mix" : "✕ Bỏ khỏi mix")
                                    : (locale === "en" ? "+ Add & Listen" : "+ Thêm & Nghe luôn")}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
              </>
            ) : (
              <ScrollView style={styles.freqListScroll} contentContainerStyle={styles.freqListContent} showsVerticalScrollIndicator={false}>
                {selectedSoundTracks.length > 0 && (
                  <TouchableOpacity
                    style={styles.freqMuteRow}
                    onPress={handleClearSounds}
                    accessibilityRole="button"
                  >
                    <Text style={styles.freqMuteText}>
                      {locale === "en" ? `Turn off all nature sounds (${selectedSoundTracks.length})` : `Tắt tất cả âm thanh (${selectedSoundTracks.length})`}
                    </Text>
                  </TouchableOpacity>
                )}

                {soundTracks.map((soundTrack) => {
                  const isSelected = selectedSoundTracks.some((t) => t.id === soundTrack.id);
                  return (
                    <TouchableOpacity
                      key={soundTrack.id}
                      style={[styles.freqItemCard, isSelected && styles.freqItemCardSelected]}
                      onPress={() => handleToggleSoundTrack(soundTrack)}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                    >
                      <View style={styles.freqItemHeader}>
                        <Text style={{ fontSize: 22 }}>{soundTrack.emoji}</Text>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.freqItemTitle}>{locale === "en" ? soundTrack.nameEn : soundTrack.name}</Text>
                          <Text style={styles.freqItemShort} numberOfLines={2}>
                            {locale === "en" ? (soundTrack.descriptionEn || soundTrack.description) : soundTrack.description}
                          </Text>
                        </View>
                        {isSelected ? (
                          <CheckCircle2 size={18} color="#34d399" />
                        ) : (
                          <View style={styles.soundPlayMiniPill}>
                            <Text style={styles.soundPlayMiniText}>{locale === "en" ? "+ Mix" : "+ Nghe"}</Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(1, 5, 12, 0.9)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.md,
  },
  modalBackdropDetail: {
    padding: 0,
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "94%",
    backgroundColor: "#071521",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "rgba(247, 207, 116, 0.48)",
    overflow: "hidden",
  },
  modalCardDetail: {
    width: "100%",
    maxWidth: "100%",
    maxHeight: "100%",
    flex: 1,
    borderRadius: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
  },
  detailVideoScreen: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    backgroundColor: "#071221",
  },
  detailVideoViewport: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#071221",
    zIndex: 0,
  },
  detailVideoScreenOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  modalHeader: {
    height: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: 3,
    paddingBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    backgroundColor: "#071e23",
    position: "relative",
    overflow: "hidden",
  },
  modalHeaderDetail: {
    height: undefined,
    backgroundColor: "rgba(7, 20, 34, 0.52)",
    zIndex: 3,
  },
  headerFrameAsset: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.1,
    zIndex: 0,
  },
  headerRule: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(9, 22, 47, 0.96)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(242, 190, 99, 0.55)",
  },
  headerRuleDetail: {
    backgroundColor: "rgba(9, 22, 47, 0.24)",
  },
  modalHeaderTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    zIndex: 2,
  },
  modalBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e7b967",
    backgroundColor: "rgba(10, 24, 50, 0.9)",
  },
  modalBackText: {
    color: "#ffe1a0",
    fontSize: 30,
    lineHeight: 30,
    marginTop: -3,
  },
  headerIconRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(167, 139, 250, 0.15)",
    borderWidth: 1,
    borderColor: "#a78bfa",
    justifyContent: "center",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ffeab0",
  },
  modalSub: {
    fontSize: 11,
    color: "#d9b7ff",
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    padding: 2,
    borderRadius: radius.full,
    backgroundColor: "transparent",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
  },
  closeAsset: {
    width: 20,
    height: 20,
  },
  toolkitStatusText: {
    color: "#94a3b8",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 8,
  },
  toolkitErrorText: {
    color: "#fca5a5",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 8,
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollDetail: {
    zIndex: 2,
  },
  scrollContent: {
    padding: 9,
    paddingBottom: 24,
  },
  scrollContentDetail: {
    padding: 12,
    paddingBottom: 6,
    flexGrow: 1,
  },
  scrollContentDetailCompact: {
    paddingTop: 6,
    paddingBottom: 3,
  },
  toastBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(117, 68, 190, 0.35)",
    borderBottomWidth: 1,
    borderBottomColor: "#d9b7ff",
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  toastText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#e2e8f0",
  },
  auraHero: {
    minHeight: 304,
    flexDirection: "column",
    alignItems: "stretch",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(249, 212, 119, 0.65)",
    overflow: "hidden",
    marginBottom: 8,
    padding: 0,
    position: "relative",
    backgroundColor: "#08152c",
  },
  auraSceneBackground: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  auraPortraitFrame: {
    width: 176,
    height: 220,
    alignSelf: "center",
    marginTop: 12,
    borderRadius: 0,
    borderWidth: 0,
    overflow: "hidden",
    backgroundColor: "transparent",
    justifyContent: "flex-end",
  },
  auraPortrait: {
    width: "100%",
    height: "100%",
    marginLeft: 0,
    marginTop: 0,
  },
  auraRoleBadge: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: "rgba(34, 21, 66, 0.9)",
  },
  auraRoleText: {
    color: "#ffe8a3",
    fontSize: 7.5,
    fontWeight: "800",
  },
  auraSpeech: {
    position: "absolute",
    left: 9,
    right: 9,
    bottom: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "#f8edd6",
    borderWidth: 1,
    borderColor: "#d5a94f",
  },
  auraTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  auraName: {
    color: "#4a2b57",
    fontSize: 12,
    fontWeight: "900",
    flexShrink: 1,
  },
  auraQuote: {
    marginTop: 4,
    color: "#4b3a46",
    fontSize: 10,
    lineHeight: 13,
    fontStyle: "italic",
  },
  auraBenefitPill: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: "#23634f",
    borderWidth: 1,
    borderColor: "rgba(116, 226, 170, 0.4)",
  },
  hidden: {
    display: "none",
  },
  auraBenefitText: {
    color: "#f5f0c4",
    fontSize: 9,
    fontWeight: "700",
  },
  filterPillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginBottom: 8,
  },
  pillBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: "#102b31",
    borderWidth: 1,
    borderColor: "rgba(211, 220, 232, 0.32)",
    minHeight: 44,
    justifyContent: "center",
  },
  pillBtnActive: {
    backgroundColor: "#713fb0",
    borderColor: "#f3ce78",
    shadowColor: "#c889ff",
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 4,
  },
  pillBtnText: {
    fontSize: 10,
    color: "#c5d1dc",
    fontWeight: "700",
  },
  pillBtnTextActive: {
    color: "#fff1c2",
    fontWeight: "900",
  },
  breathWidgetCard: {
    backgroundColor: "#0d1b29",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(195, 145, 236, 0.3)",
    padding: 9,
    paddingTop: 14,
    marginBottom: 8,
    overflow: "hidden",
    position: "relative",
  },
  breathWidgetCardDetail: {
    minHeight: 0,
    marginBottom: 0,
    padding: 7,
    gap: 2,
    backgroundColor: "rgba(7, 18, 35, 0.34)",
    borderColor: "rgba(244, 202, 115, 0.42)",
    zIndex: 2,
  },
  breathWidgetCardDetailCompact: {
    padding: 5,
    gap: 1,
  },
  breathVideoBackground: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.92,
  },
  breathVideoOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  cardFrameAsset: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.035,
    zIndex: 0,
  },
  breathWidgetHeader: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginBottom: 1,
    zIndex: 2,
  },
  breathWidgetHeaderDetailCompact: {
    marginBottom: 0,
  },
  featureTitleBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingRight: 2,
  },
  featureIconBox: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "rgba(133, 85, 197, 0.35)",
    borderWidth: 1,
    borderColor: "#b990e8",
    justifyContent: "center",
    alignItems: "center",
  },
  featureIconBoxDetailCompact: {
    width: 24,
    height: 24,
    borderRadius: 8,
  },
  featureTitleCopy: {
    flex: 1,
    minWidth: 0,
  },
  breathWidgetTitle: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "800",
    color: "#f9f4ff",
    marginTop: 2,
    flexShrink: 1,
  },
  breathWidgetTitleDetailCompact: {
    fontSize: 11,
    lineHeight: 12,
  },
  cycleBadge: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: "#c78cf1",
    backgroundColor: "rgba(79, 41, 125, 0.55)",
    marginTop: 4,
  },
  breathWidgetCycle: {
    fontSize: 9,
    fontWeight: "700",
    color: "#efc9ff",
  },
  breathCircleContainer: {
    width: 128,
    height: 128,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginVertical: 2,
    zIndex: 2,
  },
  breathCircleContainerDetail: {
    width: 112,
    height: 112,
    marginVertical: 0,
  },
  breathCircleContainerDetailCompact: {
    width: 70,
    height: 70,
    marginTop: -5,
  },
  breathCircleOuter: {
    width: 124,
    height: 124,
    borderRadius: 62,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  breathCircleOuterDetail: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  breathCircleOuterDetailCompact: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  breathOrbAsset: {
    ...StyleSheet.absoluteFillObject,
  },
  breathOrbImage: {
    width: "100%",
    height: "100%",
  },
  breathCircleInner: {
    alignItems: "center",
    zIndex: 1,
  },
  breathPhaseLabel: {
    fontSize: 15,
    fontWeight: "900",
    color: "#fffaff",
    letterSpacing: 0.5,
  },
  breathPhaseLabelDetailCompact: {
    fontSize: 10,
    letterSpacing: 0.2,
  },
  breathSecondsText: {
    fontSize: 27,
    fontWeight: "900",
    color: "#d69bff",
    marginTop: 1,
  },
  breathSecondsTextDetailCompact: {
    fontSize: 20,
  },
  breathPhaseHint: {
    fontSize: 8,
    color: "#e5d5fb",
    marginTop: 1,
  },
  breathPhaseHintDetailCompact: {
    fontSize: 6,
  },
  breathInstructionText: {
    fontSize: 10.5,
    color: "#e9e3ee",
    textAlign: "center",
    marginTop: 0,
    marginHorizontal: 6,
    fontStyle: "italic",
    lineHeight: 14,
    zIndex: 2,
  },
  breathInstructionTextDetail: {
    fontSize: 10,
    lineHeight: 13,
    minHeight: 26,
    marginHorizontal: 2,
  },
  breathInstructionTextDetailCompact: {
    fontSize: 8.5,
    lineHeight: 10,
    minHeight: 16,
    marginTop: -4,
  },
  audioControlsRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
  },
  audioControlsStacked: {
    flexDirection: "column",
  },
  detailInlineDock: {
    marginTop: 10,
    gap: 8,
  },
  detailFooter: {
    flexShrink: 0,
    gap: 7,
    paddingTop: 5,
    zIndex: 3,
    backgroundColor: "rgba(7, 18, 35, 0.80)",
  },
  audioCardFullWidth: {
    width: "100%",
    flex: 0,
  },
  bellCard: {
    flex: 0.9,
    minHeight: 106,
    padding: 6,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(226, 190, 111, 0.3)",
    backgroundColor: "#17223a",
    flexDirection: "column",
    alignItems: "stretch",
    justifyContent: "center",
    gap: 0,
    overflow: "hidden",
    position: "relative",
  },
  frequencyCard: {
    flex: 1.1,
    minHeight: 94,
    padding: 6,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(176, 125, 230, 0.35)",
    backgroundColor: "#102b3b",
    overflow: "hidden",
    position: "relative",
  },
  frequencyCardSolo: {
    width: "100%",
    minHeight: 82,
    padding: 6,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(176, 125, 230, 0.52)",
    backgroundColor: "rgba(16, 43, 59, 0.88)",
    overflow: "hidden",
    position: "relative",
  },
  audioCardHeading: {
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    zIndex: 2,
  },
  bellAudioHeading: {
    width: "100%",
    paddingRight: 50,
  },
  audioIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(147, 100, 211, 0.3)",
    borderWidth: 1,
    borderColor: "#b990e8",
    justifyContent: "center",
    alignItems: "center",
  },
  bellAsset: {
    width: 18,
    height: 18,
  },
  audioHeadingCopy: {
    flex: 1,
    minWidth: 0,
  },
  audioCardTitle: {
    fontSize: 11.5,
    lineHeight: 14,
    fontWeight: "900",
    color: "#fff0c8",
    flexShrink: 1,
  },
  audioCardSubtitle: {
    fontSize: 8,
    lineHeight: 10,
    color: "#d0d4df",
    marginTop: 2,
  },
  bellPlayButton: {
    position: "absolute",
    right: 6,
    top: 31,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#ffe597",
    backgroundColor: "rgba(116, 63, 180, 0.84)",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    zIndex: 2,
    shadowColor: "#f6d56e",
    shadowOpacity: 0.55,
    shadowRadius: 6,
    elevation: 4,
  },
  bellPlayButtonActive: {
    backgroundColor: "#9f63d4",
  },
  audioPlayAsset: {
    width: 22,
    height: 22,
  },
  frequencyChoices: {
    flexDirection: "row",
    gap: 3,
    marginTop: 7,
    zIndex: 2,
  },
  frequencyChip: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 3,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: "rgba(214, 225, 239, 0.42)",
    backgroundColor: "rgba(13, 32, 40, 0.82)",
  },
  frequencyChipActive: {
    backgroundColor: "#9358cf",
    borderColor: "#ffe9a0",
  },
  frequencyText: {
    fontSize: 8.5,
    fontWeight: "800",
    color: "#ebeff6",
  },
  frequencyTextActive: {
    color: "#fff6ca",
  },
  volumeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
    zIndex: 2,
  },
  volumeTrack: {
    flex: 1,
    height: 10,
    flexDirection: "row",
    gap: 2,
    alignItems: "center",
  },
  volumeSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#3a3152",
  },
  volumeSegmentActive: {
    backgroundColor: "#c47cf2",
  },
  volumePercent: {
    width: 28,
    textAlign: "right",
    color: "#fff0bf",
    fontSize: 9,
    fontWeight: "800",
  },
  startExerciseBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 9,
    borderRadius: radius.full,
    overflow: "hidden",
    minHeight: 44,
    position: "relative",
    backgroundColor: "#6543a5",
    borderWidth: 1,
    borderColor: "rgba(255, 226, 143, 0.6)",
    paddingHorizontal: 8,
    zIndex: 2,
  },
  startExerciseBtnDetail: {
    marginTop: 6,
    minHeight: 44,
    height: 44,
    width: "100%",
    paddingHorizontal: 12,
  },
  startExerciseBtnDetailCompact: {
    minHeight: 40,
    height: 40,
    marginTop: 4,
    width: "100%",
  },
  ctaFrameAsset: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
    zIndex: 0,
  },
  ctaPlayAsset: {
    width: 22,
    height: 22,
  },
  startExerciseBtnText: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "900",
    color: "#fff6d0",
  },
  startExerciseBtnTextDetail: {
    fontSize: 11,
    lineHeight: 13,
  },
  startExerciseBtnTextDetailCompact: {
    fontSize: 10,
    lineHeight: 11,
  },
  ctaPlayAssetDetail: {
    width: 15,
    height: 15,
  },
  breathWidgetActions: {
    flexDirection: "row",
    gap: 7,
    marginTop: 7,
    zIndex: 2,
  },
  breathWidgetActionsDetail: {
    marginTop: 1,
    gap: 5,
  },
  breathWidgetActionsDetailCompact: {
    marginTop: -3,
    gap: 4,
  },
  stopBreathBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 7,
    borderRadius: radius.full,
    backgroundColor: "rgba(62, 40, 58, 0.72)",
    borderWidth: 1,
    borderColor: "#e0a8b8",
  },
  stopBreathBtnDetail: {
    minHeight: 44,
    height: 44,
    paddingVertical: 6,
  },
  stopBreathBtnDetailCompact: {
    minHeight: 38,
    height: 38,
    paddingVertical: 4,
  },
  stopBreathBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ffd6de",
  },
  resetBreathBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 7,
    borderRadius: radius.full,
    backgroundColor: "rgba(57, 36, 78, 0.72)",
    borderWidth: 1,
    borderColor: "#b990e8",
  },
  resetBreathBtnDetail: {
    minHeight: 44,
    height: 44,
    paddingVertical: 6,
  },
  resetBreathBtnDetailCompact: {
    minHeight: 38,
    height: 38,
    paddingVertical: 4,
  },
  resetBreathBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#e4c2ff",
  },
  actionAsset: {
    width: 20,
    height: 20,
  },
  selectedInfoCard: {
    flexDirection: "row",
    gap: 10,
    padding: 11,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(149, 217, 204, 0.45)",
    backgroundColor: "rgba(10, 40, 43, 0.8)",
    marginBottom: 10,
  },
  selectedInfoIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(48, 71, 104, 0.82)",
  },
  infoEmoji: {
    fontSize: 24,
  },
  selectedInfoCopy: {
    flex: 1,
  },
  selectedInfoTitle: {
    color: "#f9f3ff",
    fontSize: 14,
    fontWeight: "900",
  },
  scienceBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.12)",
  },
  scienceText: {
    flex: 1,
    fontSize: 10,
    color: "#b9c0ce",
    lineHeight: 14,
    fontStyle: "italic",
  },
  bottomActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
  },
  detailToolkitButton: {
    minHeight: 44,
  },
  saveToBagBtn: {
    flex: 1.45,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "#b990e8",
    backgroundColor: "rgba(84, 44, 126, 0.48)",
    paddingHorizontal: 7,
    paddingVertical: 9,
    borderRadius: radius.full,
  },
  saveToBagBtnSaved: {
    backgroundColor: "rgba(25, 112, 90, 0.38)",
    borderColor: "#7de8bc",
  },
  saveToBagBtnText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#e4c2ff",
  },
  saveToBagBtnTextSaved: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#7de8bc",
  },
  addToJourneyBtn: {
    flex: 0.72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: "#dbb86f",
    backgroundColor: "rgba(63, 61, 43, 0.55)",
    paddingHorizontal: 7,
    paddingVertical: 9,
    borderRadius: radius.full,
  },
  addToJourneyBtnText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#ffe3a3",
  },
  libraryHeading: {
    color: "#ffeab0",
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 8,
  },
  itemCard: {
    backgroundColor: "rgba(8, 30, 36, 0.78)",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(174, 207, 215, 0.24)",
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  itemCardSelected: {
    borderColor: "rgba(217, 183, 255, 0.7)",
    backgroundColor: "rgba(32, 28, 57, 0.86)",
  },
  itemHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  breathEmojiBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: "rgba(167, 139, 250, 0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  breathEmoji: {
    fontSize: 22,
  },
  itemCategoryRow: {
    marginBottom: 2,
  },
  itemCategoryBadge: {
    fontSize: 9.5,
    fontWeight: "700",
    color: "#e4c2ff",
    borderWidth: 1,
    borderColor: "rgba(217, 183, 255, 0.55)",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#f8fafc",
  },
  itemSubtitle: {
    fontSize: 11,
    color: "#c3cbd5",
    marginTop: 2,
    lineHeight: 15,
  },
  cardActionsContainer: {
    marginTop: 10,
    gap: 7,
  },
  secondaryActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  freqSelectorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  freqOpenPill: {
    backgroundColor: "#6543a5",
    borderWidth: 1,
    borderColor: "rgba(255, 226, 143, 0.7)",
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  freqOpenPillText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#fff6d0",
  },
  freqModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 18, 0.88)",
    justifyContent: "center",
    alignItems: "center",
    padding: 14,
  },
  freqModalCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "86%",
    backgroundColor: "#0e1b2e",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(212, 168, 79, 0.55)",
    padding: 14,
    gap: 10,
  },
  freqModalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  freqModalTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#fef08a",
  },
  freqModalSub: {
    fontSize: 12,
    color: "#cbd5e1",
    marginTop: 2,
    lineHeight: 17,
  },
  freqModalCloseBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  freqFilterRow: {
    flexDirection: "row",
    gap: 6,
  },
  freqFilterTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(15, 29, 44, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    alignItems: "center",
  },
  freqFilterTabActive: {
    backgroundColor: "rgba(101, 67, 165, 0.55)",
    borderColor: "#c47cf2",
  },
  freqFilterText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#94a3b8",
  },
  freqFilterTextActive: {
    color: "#fff6d0",
  },
  freqListScroll: {
    flexGrow: 0,
  },
  freqListContent: {
    gap: 8,
    paddingBottom: 8,
  },
  freqMuteRow: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(239, 68, 68, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.4)",
    alignItems: "center",
  },
  freqMuteText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#fecaca",
  },
  freqItemCard: {
    backgroundColor: "rgba(15, 29, 44, 0.9)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.22)",
    padding: 11,
  },
  freqItemCardSelected: {
    borderColor: "#34d399",
    backgroundColor: "rgba(15, 118, 87, 0.2)",
  },
  freqItemHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  freqBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  freqBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#e4c2ff",
    backgroundColor: "rgba(167, 139, 250, 0.16)",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  freqHeadphoneTag: {
    fontSize: 10,
    fontWeight: "700",
    color: "#fde047",
  },
  freqItemTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#f8fafc",
  },
  freqItemShort: {
    fontSize: 11.5,
    color: "#cbd5e1",
  },
  freqDetailBox: {
    marginTop: 9,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.2)",
    gap: 8,
  },
  freqDetailDesc: {
    fontSize: 12,
    color: "#e2e8f0",
    lineHeight: 18,
  },
  freqDetailActions: {
    flexDirection: "row",
    gap: 8,
  },
  freqPreviewBtn: {
    flex: 0.9,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "rgba(57, 36, 78, 0.8)",
    borderWidth: 1,
    borderColor: "#b990e8",
    alignItems: "center",
  },
  freqPreviewBtnActive: {
    backgroundColor: "rgba(196, 124, 242, 0.3)",
    borderColor: "#f0b8ff",
  },
  freqPreviewBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#f3e8ff",
  },
  freqChooseBtn: {
    flex: 1.1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "#0f7657",
    borderWidth: 1,
    borderColor: "#34d399",
    alignItems: "center",
  },
  freqChooseBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ffffff",
  },
  timerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 8,
  },
  timerPill: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: "rgba(15, 29, 44, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.28)",
  },
  timerPillActive: {
    backgroundColor: "rgba(101, 67, 165, 0.65)",
    borderColor: "#fde047",
  },
  timerPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#cbd5e1",
  },
  timerPillTextActive: {
    color: "#fef08a",
  },
  customTimerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: "rgba(15, 29, 44, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(212, 168, 79, 0.4)",
  },
  customStepBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "rgba(57, 36, 78, 0.85)",
    borderWidth: 1,
    borderColor: "#b990e8",
  },
  customStepText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#f3e8ff",
  },
  customValueText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#fef08a",
  },
  customApplyBtn: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#0f7657",
    borderWidth: 1,
    borderColor: "#34d399",
  },
  customApplyText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  slideBreathRegion: {
    marginTop: 10,
    marginBottom: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: "rgba(9, 20, 38, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(196, 124, 242, 0.35)",
    gap: 8,
  },
  slidePhaseRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  slidePhaseTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: 0.4,
  },
  slideSecondsText: {
    fontSize: 24,
    fontWeight: "900",
    color: "#e9d5ff",
  },
  slideBarTrack: {
    width: "100%",
    height: 12,
    borderRadius: 999,
    backgroundColor: "rgba(148, 163, 184, 0.2)",
    overflow: "hidden",
  },
  slideBarFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#c084fc",
  },
  slideStatusHint: {
    fontSize: 11.5,
    color: "#cbd5e1",
  },
  twoSideAudioRow: {
    flexDirection: "row",
    gap: 8,
  },
  sideAudioBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: "rgba(101, 67, 165, 0.35)",
    borderWidth: 1,
    borderColor: "rgba(196, 124, 242, 0.55)",
  },
  sideAudioBtnActive: {
    backgroundColor: "rgba(101, 67, 165, 0.72)",
    borderColor: "#fde047",
  },
  sideAudioBtnNature: {
    backgroundColor: "rgba(15, 118, 87, 0.28)",
    borderColor: "rgba(52, 211, 153, 0.5)",
  },
  sideAudioBtnNatureActive: {
    backgroundColor: "rgba(15, 118, 87, 0.65)",
    borderColor: "#34d399",
  },
  sideAudioIcon: {
    width: 16,
    height: 16,
  },
  sideAudioBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#fff6d0",
  },
  activeAudioStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 7,
  },
  activeAudioStatusText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: "700",
    color: "#e2e8f0",
  },
  clearAudioMiniBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: "rgba(239, 68, 68, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.45)",
  },
  clearAudioMiniText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#fecaca",
  },
  pickerSourceRow: {
    flexDirection: "row",
    gap: 8,
  },
  pickerSourceTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: "rgba(15, 29, 44, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    alignItems: "center",
  },
  pickerSourceTabActive: {
    backgroundColor: "rgba(101, 67, 165, 0.55)",
    borderColor: "#c47cf2",
  },
  pickerSourceTabNatureActive: {
    backgroundColor: "rgba(15, 118, 87, 0.5)",
    borderColor: "#34d399",
  },
  pickerSourceText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#94a3b8",
  },
  pickerSourceTextActive: {
    color: "#ffffff",
  },
  soundPlayMiniPill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "#0f7657",
    borderWidth: 1,
    borderColor: "#34d399",
  },
  soundPlayMiniText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#ffffff",
  },
  dualVolTag: {
    width: 68,
    fontSize: 11,
    fontWeight: "800",
    color: "#e9d5ff",
  },
  volumeSegmentNatureActive: {
    backgroundColor: "#34d399",
  },
  volumeSegmentBellActive: {
    backgroundColor: "#fbbf24",
  },
  sliderTouchArea: {
    flex: 1,
    height: 24,
    justifyContent: "center",
    position: "relative",
    ...(Platform.OS === "web" ? ({ touchAction: "none", userSelect: "none", cursor: "pointer" } as any) : null),
  },
  sliderTrackBg: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },
  sliderTrackFill: {
    height: "100%",
    borderRadius: 4,
  },
  sliderThumb: {
    position: "absolute",
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    borderWidth: 2.5,
    marginLeft: -7.5,
    top: 4.5,
  },
  coinErrorBanner: {
    backgroundColor: "rgba(185, 28, 28, 0.9)",
    borderWidth: 1,
    borderColor: "#fca5a5",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
    maxWidth: 420,
    width: "100%",
  },
  coinErrorText: {
    color: "#fef2f2",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 18,
  },
});
