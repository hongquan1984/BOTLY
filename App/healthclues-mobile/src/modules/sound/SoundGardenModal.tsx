import React, { useState, useEffect, useMemo } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  X,
  Music,
  Volume2,
  Play,
  Pause,
  Clock,
  Bookmark,
  BookmarkCheck,
  SlidersHorizontal,
  Minus,
  Plus,
  Trash2,
} from "lucide-react-native";
import { safeImpact, safeNotification } from "@/utils/safeHaptics";
import {
  soundscape,
  SOUND_TRACKS,
  SoundTrack,
  fetchDynamicSoundTracks,
} from "@/services/soundscapeEngine";
import { toolkitStorage } from "@/services/toolkitStorage";
import { getStoredSession } from "@/services/api";
import { VolumeSlider } from "./VolumeSlider";
import { spacing, radius } from "@/theme";
import { useLocale } from "@/localization";

const LYRA_PORTRAIT = require("../../../assets/images/lyra-sound-fairy.jpg");
const LYRA_WELCOME_KEY_PREFIX = "healthclues:sound_garden_lyra_welcome_seen:";

interface SoundGardenModalProps {
  visible: boolean;
  onClose: () => void;
  onAwardExp?: (amount: number, reason: string) => void;
}

const CATEGORY_ORDER: SoundTrack["category"][] = [
  "nature",
  "ambient_noise",
  "frequency_432",
  "hypnosis",
];

const TIMER_OPTIONS: { minutes: number | null; labelVi: string; labelEn: string }[] = [
  { minutes: 15, labelVi: "15 phút", labelEn: "15 min" },
  { minutes: 30, labelVi: "30 phút", labelEn: "30 min" },
  { minutes: 45, labelVi: "45 phút", labelEn: "45 min" },
  { minutes: 60, labelVi: "1 giờ", labelEn: "1 hour" },
  { minutes: 90, labelVi: "1 giờ 30 phút", labelEn: "1h 30m" },
  { minutes: null, labelVi: "Không hẹn giờ", labelEn: "No timer" },
];

// Prevent repeated +10 EXP farming within the session when toggling save/play
const rewardedSaveTrackIds = new Set<string>();
let rewardedFirstPlayExp = false;

function formatRemainingTime(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return "";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const SoundGardenModal: React.FC<SoundGardenModalProps> = ({
  visible,
  onClose,
  onAwardExp,
}) => {
  const { locale } = useLocale();
  const insets = useSafeAreaInsets();
  const isEn = locale === "en";

  const [activeSoundIds, setActiveSoundIds] = useState<string[]>(() =>
    soundscape.getActiveTrackIds()
  );
  const [selectedSoundIds, setSelectedSoundIds] = useState<string[]>(() =>
    soundscape.getSelectedTrackIds()
  );
  const [allPaused, setAllPaused] = useState<boolean>(() =>
    soundscape.isAllPaused()
  );
  const [masterVolume, setMasterVolume] = useState<number>(() =>
    soundscape.getMasterVolume()
  );
  const [soundVolumes, setSoundVolumes] = useState<Record<string, number>>({});
  const [soundCategory, setSoundCategory] = useState<string>("all");
  const [soundTracks, setSoundTracks] = useState<SoundTrack[]>(SOUND_TRACKS);
  const [sleepTimer, setSleepTimer] = useState<number | null>(() =>
    soundscape.getSleepTimerMinutes()
  );
  const [timerRemainingSec, setTimerRemainingSec] = useState<number | null>(() =>
    soundscape.getSleepTimerRemaining()
  );
  const [savedSoundIds, setSavedSoundIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toolkitError, setToolkitError] = useState<string | null>(null);
  const [showMixer, setShowMixer] = useState(false);
  const [showTimerPicker, setShowTimerPicker] = useState(false);
  const [showWelcomeDialog, setShowWelcomeDialog] = useState(false);
  const [welcomeStorageKey, setWelcomeStorageKey] = useState<string>(
    `${LYRA_WELCOME_KEY_PREFIX}guest`
  );

  const triggerHaptic = () => {
    safeImpact();
  };

  const triggerSuccessHaptic = () => {
    safeNotification();
  };

  const syncFromEngine = () => {
    const selected = soundscape.getSelectedTrackIds();
    const active = soundscape.getActiveTrackIds();
    setSelectedSoundIds(selected);
    setActiveSoundIds(active);
    setAllPaused(soundscape.isAllPaused());
    setMasterVolume(soundscape.getMasterVolume());
    setSleepTimer(soundscape.getSleepTimerMinutes());
    setTimerRemainingSec(soundscape.getSleepTimerRemaining());

    setSoundVolumes((prev) => {
      const next = { ...prev };
      for (const id of selected) {
        next[id] = soundscape.getTrackVolume(id);
      }
      return next;
    });
  };

  useEffect(() => {
    const unsubscribe = soundscape.subscribe(syncFromEngine);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!visible) {
      setShowMixer(false);
      setShowTimerPicker(false);
      setShowWelcomeDialog(false);
      return;
    }

    let isMounted = true;
    syncFromEngine();
    setToolkitError(null);

    (async () => {
      try {
        const session = await getStoredSession();
        const playerId = session?.user?.id || "guest";
        const storageKey = `${LYRA_WELCOME_KEY_PREFIX}${playerId}`;
        if (!isMounted) return;
        setWelcomeStorageKey(storageKey);
        const seenVal = await AsyncStorage.getItem(storageKey);
        if (isMounted && seenVal !== "1") {
          setShowWelcomeDialog(true);
        }
      } catch {
        // Ignore storage read failure; default to list
      }
    })();

    fetchDynamicSoundTracks()
      .then((tracks) => {
        if (isMounted) setSoundTracks(tracks);
      })
      .catch(() => {});

    toolkitStorage
      .getSavedSoundIds()
      .then((ids) => {
        if (!isMounted) return;
        setSavedSoundIds(ids);
        if (ids.length > 0) {
          setShowWelcomeDialog(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setToolkitError(
            isEn
              ? "Your Bag could not be loaded. Check your connection and try again."
              : "Không thể tải Túi Đồ. Hãy kiểm tra kết nối rồi thử lại."
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, [visible, isEn]);

  // Live 1-second countdown while sleep timer is active
  useEffect(() => {
    if (!visible || sleepTimer === null) return;
    setTimerRemainingSec(soundscape.getSleepTimerRemaining());
    const interval = setInterval(() => {
      const rem = soundscape.getSleepTimerRemaining();
      setTimerRemainingSec(rem);
      if (rem === null) {
        syncFromEngine();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, sleepTimer]);

  const availableCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const track of soundTracks) {
      counts[track.category] = (counts[track.category] || 0) + 1;
    }
    const items: { id: string; label: string }[] = [
      {
        id: "all",
        label: isEn
          ? `All (${soundTracks.length})`
          : `Tất cả (${soundTracks.length})`,
      },
    ];
    for (const cat of CATEGORY_ORDER) {
      if (!counts[cat]) continue;
      if (cat === "nature") {
        items.push({ id: cat, label: isEn ? "Nature" : "Thiên nhiên" });
      } else if (cat === "ambient_noise") {
        items.push({
          id: cat,
          label: isEn ? "Background Noise" : "Tiếng ồn nền",
        });
      } else if (cat === "frequency_432") {
        items.push({ id: cat, label: isEn ? "432 Hz Music" : "Nhạc 432 Hz" });
      } else if (cat === "hypnosis") {
        items.push({ id: cat, label: isEn ? "Relaxation" : "Thư giãn" });
      }
    }
    return items;
  }, [soundTracks, isEn]);

  useEffect(() => {
    if (
      soundCategory !== "all" &&
      !availableCategories.some((c) => c.id === soundCategory)
    ) {
      setSoundCategory("all");
    }
  }, [availableCategories, soundCategory]);

  const filteredTracks = useMemo(() => {
    if (soundCategory === "all") return soundTracks;
    return soundTracks.filter((t) => t.category === soundCategory);
  }, [soundTracks, soundCategory]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleToggleTrack = (track: SoundTrack) => {
    triggerHaptic();
    const isPlaying = activeSoundIds.includes(track.id);
    if (isPlaying) {
      soundscape.stopTrack(track.id);
    } else {
      const vol = soundVolumes[track.id] ?? track.defaultVolume ?? 70;
      soundscape.setTrackVolume(track.id, vol);
      soundscape.playTrack(track.id);
      if (onAwardExp && !rewardedFirstPlayExp) {
        rewardedFirstPlayExp = true;
        onAwardExp(
          10,
          isEn ? "Relaxing at Sound Garden" : "Thư giãn cùng Nhà Âm Thanh"
        );
      }
    }
    syncFromEngine();
  };

  const handleToggleSaveToBag = async (track: SoundTrack) => {
    triggerSuccessHaptic();
    setToolkitError(null);
    let result: { saved: boolean; ids: string[] };
    try {
      result = await toolkitStorage.toggleSound(track.id);
    } catch {
      setToolkitError(
        isEn
          ? "Could not update your Bag. Try again."
          : "Không thể cập nhật Túi Đồ. Hãy thử lại."
      );
      return;
    }

    const { saved, ids } = result;
    setSavedSoundIds(ids);
    const trackName = isEn ? track.nameEn || track.name : track.name;

    if (saved) {
      const firstSave = !rewardedSaveTrackIds.has(track.id);
      if (firstSave) {
        rewardedSaveTrackIds.add(track.id);
        if (onAwardExp) {
          onAwardExp(
            10,
            isEn
              ? `Saved ${trackName} to Bag`
              : `Lưu ${trackName} vào Túi Đồ`
          );
        }
        showToast(
          isEn
            ? `Saved "${trackName}" (+10 EXP)`
            : `Đã lưu "${trackName}" (+10 EXP)`
        );
      } else {
        showToast(
          isEn ? `Saved "${trackName}"` : `Đã lưu "${trackName}" vào Túi Đồ`
        );
      }
    } else {
      showToast(
        isEn
          ? `Removed "${trackName}" from Bag`
          : `Đã bỏ "${trackName}" khỏi Túi Đồ`
      );
    }
  };

  const handleTrackVolumeSet = (trackId: string, nextVol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
    setSoundVolumes((prev) => ({ ...prev, [trackId]: clamped }));
    soundscape.setTrackVolume(trackId, clamped);
  };

  const handleTrackVolumeChange = (trackId: string, delta: number) => {
    triggerHaptic();
    const currentVol =
      soundVolumes[trackId] ??
      soundscape.getTrackVolume(trackId) ??
      soundTracks.find((t) => t.id === trackId)?.defaultVolume ??
      70;
    handleTrackVolumeSet(trackId, currentVol + delta);
  };

  const handleMasterVolumeSet = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
    setMasterVolume(clamped);
    soundscape.setMasterVolume(clamped);
  };

  const handleMasterVolumeChange = (delta: number) => {
    triggerHaptic();
    handleMasterVolumeSet(masterVolume + delta);
  };

  const handleTogglePlayPauseAll = () => {
    triggerHaptic();
    if (allPaused) {
      soundscape.resumeAllTracks();
    } else {
      soundscape.pauseAllTracks();
    }
    syncFromEngine();
  };

  const handleSelectTimer = (minutes: number | null) => {
    triggerHaptic();
    soundscape.setSleepTimer(minutes);
    setSleepTimer(minutes);
    setTimerRemainingSec(soundscape.getSleepTimerRemaining());
    setShowTimerPicker(false);
    showToast(
      minutes === null
        ? isEn
          ? "Sleep timer turned off"
          : "Đã tắt hẹn giờ"
        : isEn
        ? `Sleep timer set for ${minutes} min`
        : `Hẹn giờ tắt sau ${minutes} phút`
    );
  };

  const handleDismissWelcome = async () => {
    triggerHaptic();
    setShowWelcomeDialog(false);
    try {
      await AsyncStorage.setItem(welcomeStorageKey, "1");
    } catch {}
  };

  const handleOpenWelcome = () => {
    triggerHaptic();
    setShowMixer(false);
    setShowTimerPicker(false);
    setShowWelcomeDialog(true);
  };

  const handleRemoveFromMix = (trackId: string) => {
    triggerHaptic();
    soundscape.removeTrackFromMix(trackId);
    syncFromEngine();
    if (soundscape.getSelectedTrackIds().length === 0) {
      setShowMixer(false);
    }
  };

  const selectedTracksList = useMemo(() => {
    return selectedSoundIds
      .map((id) => soundTracks.find((t) => t.id === id))
      .filter((t): t is SoundTrack => Boolean(t));
  }, [selectedSoundIds, soundTracks]);

  const singleSelectedTrack =
    selectedTracksList.length === 1 ? selectedTracksList[0] : null;

  const playerBarTitle = singleSelectedTrack
    ? isEn
      ? singleSelectedTrack.nameEn || singleSelectedTrack.name
      : singleSelectedTrack.name
    : allPaused
    ? isEn
      ? `Paused · ${selectedSoundIds.length} sounds`
      : `Tạm dừng · ${selectedSoundIds.length} âm thanh`
    : isEn
    ? `Playing · ${selectedSoundIds.length} sounds`
    : `Đang phát · ${selectedSoundIds.length} âm thanh`;

  const remainingLabel = formatRemainingTime(timerRemainingSec);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          {/* Compact Header */}
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderLeft}>
              <View style={styles.headerIconRing}>
                <Music size={17} color="#7dd3fc" />
              </View>
              <Text style={styles.modalTitle}>
                {isEn ? "Sound Garden" : "Nhà Âm Thanh"}
              </Text>
              <TouchableOpacity
                style={styles.lyraMiniBtn}
                onPress={handleOpenWelcome}
                accessibilityRole="button"
                accessibilityLabel={
                  isEn
                    ? "View Lyra's welcome story"
                    : "Xem lại lời chào của Lyra"
                }
              >
                <Image
                  source={LYRA_PORTRAIT}
                  style={styles.lyraMiniAvatar}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={isEn ? "Close Sound Garden" : "Đóng Nhà Âm Thanh"}
            >
              <X size={18} color="#cbd5e1" />
            </TouchableOpacity>
          </View>

          {/* Compact Lyra Greeting (1 line) */}
          <View style={styles.lyraStrip}>
            <Image
              source={LYRA_PORTRAIT}
              style={styles.lyraStripAvatar}
              resizeMode="cover"
            />
            <View style={styles.lyraTextWrap}>
              <Text style={styles.lyraName}>
                {isEn ? "Lyra · Sound Fairy" : "Tiên Nữ Thanh Âm Lyra"}
              </Text>
              <Text style={styles.lyraSpeech} numberOfLines={1}>
                {isEn
                  ? "Pick a sound for tonight."
                  : "Chọn một âm thanh cho tối nay nhé."}
              </Text>
            </View>
          </View>

          {/* Horizontal Scrollable Category Filter Row */}
          <View style={styles.filterContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScrollContent}
            >
              {availableCategories.map((cat) => {
                const isActive = soundCategory === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.filterPill,
                      isActive && styles.filterPillActive,
                    ]}
                    onPress={() => {
                      triggerHaptic();
                      setSoundCategory(cat.id);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        isActive && styles.filterPillTextActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {toastMsg && (
            <View style={styles.toastBanner}>
              <Text style={styles.toastText}>{toastMsg}</Text>
            </View>
          )}

          {toolkitError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{toolkitError}</Text>
            </View>
          )}

          {/* Track List */}
          <ScrollView
            style={styles.trackScroll}
            contentContainerStyle={[
              styles.trackListContent,
              { paddingBottom: selectedSoundIds.length > 0 ? 104 : 24 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {filteredTracks.map((track) => {
              const isPlaying = activeSoundIds.includes(track.id);
              const isSaved = savedSoundIds.includes(track.id);
              const title = isEn ? track.nameEn || track.name : track.name;
              const rawDesc = isEn
                ? track.descriptionEn || ""
                : track.description || "";
              const cleanDesc =
                rawDesc && !rawDesc.includes(".mp3") && !rawDesc.includes("/")
                  ? rawDesc
                  : "";

              const vol =
                soundVolumes[track.id] ??
                soundscape.getTrackVolume(track.id) ??
                track.defaultVolume ??
                70;

              return (
                <View
                  key={track.id}
                  style={[
                    styles.trackRow,
                    isPlaying && styles.trackRowActive,
                  ]}
                >
                  <View style={styles.trackMainLine}>
                    <View
                      style={[
                        styles.trackEmojiBox,
                        isPlaying && styles.trackEmojiBoxActive,
                      ]}
                    >
                      <Text style={styles.trackEmoji}>{track.emoji}</Text>
                    </View>

                    <View style={styles.trackInfo}>
                      <Text style={styles.trackTitle} numberOfLines={2}>
                        {title}
                      </Text>
                      {cleanDesc.length > 0 && (
                        <Text style={styles.trackDesc} numberOfLines={1}>
                          {cleanDesc}
                        </Text>
                      )}
                      {isSaved && (
                        <Text style={styles.savedInlineBadge}>
                          {isEn ? "Saved" : "Đã lưu"}
                        </Text>
                      )}
                    </View>

                    <View style={styles.trackActions}>
                      <TouchableOpacity
                        style={[
                          styles.saveIconBtn,
                          isSaved && styles.saveIconBtnActive,
                        ]}
                        onPress={() => handleToggleSaveToBag(track)}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isSaved
                            ? isEn
                              ? `Saved ${title}`
                              : `Đã lưu ${title}`
                            : isEn
                            ? `Save ${title} to Bag`
                            : `Lưu ${title} vào Túi Đồ`
                        }
                      >
                        {isSaved ? (
                          <BookmarkCheck size={16} color="#34d399" />
                        ) : (
                          <Bookmark size={16} color="#94a3b8" />
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.playBtn,
                          isPlaying && styles.playBtnActive,
                        ]}
                        onPress={() => handleToggleTrack(track)}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isPlaying
                            ? isEn
                              ? `Pause ${title}`
                              : `Tạm dừng ${title}`
                            : isEn
                            ? `Play ${title}`
                            : `Phát ${title}`
                        }
                      >
                        {isPlaying ? (
                          <Pause size={14} color="#090d1f" fill="#090d1f" />
                        ) : (
                          <Play size={14} color="#7dd3fc" fill="#7dd3fc" />
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>

                  {isPlaying && (
                    <View style={styles.inlineVolBar}>
                      <Volume2 size={13} color="#7dd3fc" />
                      <TouchableOpacity
                        style={styles.inlineVolBtn}
                        onPress={() => handleTrackVolumeChange(track.id, -15)}
                        accessibilityLabel={
                          isEn ? `Decrease ${title} volume` : `Giảm âm lượng ${title}`
                        }
                      >
                        <Minus size={12} color="#e2e8f0" />
                      </TouchableOpacity>
                      <VolumeSlider
                        value={vol}
                        onChange={(v) => handleTrackVolumeSet(track.id, v)}
                        accessibilityLabel={
                          isEn ? `${title} volume` : `Âm lượng ${title}`
                        }
                      />
                      <TouchableOpacity
                        style={styles.inlineVolBtn}
                        onPress={() => handleTrackVolumeChange(track.id, 15)}
                        accessibilityLabel={
                          isEn ? `Increase ${title} volume` : `Tăng âm lượng ${title}`
                        }
                      >
                        <Plus size={12} color="#e2e8f0" />
                      </TouchableOpacity>
                      <Text style={styles.inlineVolPct}>{vol}%</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* Timer Picker Popover */}
          {showTimerPicker && (
            <View style={styles.popoverOverlay}>
              <TouchableOpacity
                style={StyleSheet.absoluteFill}
                activeOpacity={1}
                onPress={() => setShowTimerPicker(false)}
              />
              <View style={styles.timerSheet}>
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>
                    {isEn ? "Sleep Timer" : "Hẹn giờ tắt"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowTimerPicker(false)}
                    accessibilityLabel={isEn ? "Close timer" : "Đóng hẹn giờ"}
                  >
                    <X size={18} color="#94a3b8" />
                  </TouchableOpacity>
                </View>
                <View style={styles.timerGrid}>
                  {TIMER_OPTIONS.map((opt) => {
                    const selected = sleepTimer === opt.minutes;
                    return (
                      <TouchableOpacity
                        key={String(opt.minutes)}
                        accessibilityRole="button"
                        style={[
                          styles.timerOptionBtn,
                          selected && styles.timerOptionBtnActive,
                        ]}
                        onPress={() => handleSelectTimer(opt.minutes)}
                      >
                        <Text
                          style={[
                            styles.timerOptionText,
                            selected && styles.timerOptionTextActive,
                          ]}
                        >
                          {isEn ? opt.labelEn : opt.labelVi}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {/* Mixer Sheet Overlay */}
          {showMixer && selectedSoundIds.length > 0 && (
            <View style={styles.popoverOverlay}>
              <TouchableOpacity
                style={StyleSheet.absoluteFill}
                activeOpacity={1}
                onPress={() => setShowMixer(false)}
              />
              <View style={styles.mixerSheet}>
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>
                    {isEn ? "Sound Mixer" : "Bảng trộn âm thanh"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowMixer(false)}
                    accessibilityLabel={isEn ? "Close mixer" : "Đóng bảng trộn"}
                  >
                    <X size={18} color="#94a3b8" />
                  </TouchableOpacity>
                </View>

                {/* Master Volume */}
                <View style={styles.masterVolCard}>
                  <View style={styles.masterVolRowTop}>
                    <View style={styles.masterVolLabel}>
                      <Volume2 size={16} color="#7dd3fc" />
                      <Text style={styles.masterVolText}>
                        {isEn ? "Master Volume" : "Âm lượng tổng"}
                      </Text>
                    </View>
                    <Text style={styles.volValueText}>{masterVolume}%</Text>
                  </View>
                  <View style={styles.masterVolSliderRow}>
                    <TouchableOpacity
                      style={styles.volStepBtn}
                      onPress={() => handleMasterVolumeChange(-10)}
                      accessibilityLabel={
                        isEn ? "Decrease master volume" : "Giảm âm lượng tổng"
                      }
                    >
                      <Minus size={14} color="#e2e8f0" />
                    </TouchableOpacity>
                    <VolumeSlider
                      value={masterVolume}
                      onChange={handleMasterVolumeSet}
                      accessibilityLabel={
                        isEn ? "Master volume" : "Âm lượng tổng"
                      }
                    />
                    <TouchableOpacity
                      style={styles.volStepBtn}
                      onPress={() => handleMasterVolumeChange(10)}
                      accessibilityLabel={
                        isEn ? "Increase master volume" : "Tăng âm lượng tổng"
                      }
                    >
                      <Plus size={14} color="#e2e8f0" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Selected Tracks List */}
                <ScrollView style={styles.mixerList} showsVerticalScrollIndicator={false}>
                  {selectedTracksList.map((track) => {
                    const isPlaying = activeSoundIds.includes(track.id);
                    const vol =
                      soundVolumes[track.id] ??
                      soundscape.getTrackVolume(track.id) ??
                      track.defaultVolume ??
                      70;
                    const name = isEn ? track.nameEn || track.name : track.name;
                    return (
                      <View key={track.id} style={styles.mixerTrackRow}>
                        <Text style={styles.mixerTrackEmoji}>{track.emoji}</Text>
                        <View style={styles.mixerTrackInfo}>
                          <Text style={styles.mixerTrackName} numberOfLines={1}>
                            {name}
                          </Text>
                          <Text style={styles.mixerTrackStatus}>
                            {isPlaying
                              ? isEn
                                ? "Playing"
                                : "Đang phát"
                              : isEn
                              ? "Paused"
                              : "Tạm dừng"}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={[
                            styles.mixerIconBtn,
                            isPlaying && styles.mixerIconBtnActive,
                          ]}
                          onPress={() => handleToggleTrack(track)}
                          accessibilityLabel={
                            isPlaying
                              ? isEn
                                ? `Pause ${name}`
                                : `Tạm dừng ${name}`
                              : isEn
                              ? `Play ${name}`
                              : `Phát ${name}`
                          }
                        >
                          {isPlaying ? (
                            <Pause size={13} color="#090d1f" fill="#090d1f" />
                          ) : (
                            <Play size={13} color="#e2e8f0" fill="#e2e8f0" />
                          )}
                        </TouchableOpacity>

                        <View style={styles.volStepper}>
                          <TouchableOpacity
                            style={styles.volStepBtn}
                            onPress={() => handleTrackVolumeChange(track.id, -15)}
                            accessibilityLabel={
                              isEn ? `Decrease ${name} volume` : `Giảm âm lượng ${name}`
                            }
                          >
                            <Minus size={13} color="#e2e8f0" />
                          </TouchableOpacity>
                          <Text style={styles.volValueText}>{vol}%</Text>
                          <TouchableOpacity
                            style={styles.volStepBtn}
                            onPress={() => handleTrackVolumeChange(track.id, 15)}
                            accessibilityLabel={
                              isEn ? `Increase ${name} volume` : `Tăng âm lượng ${name}`
                            }
                          >
                            <Plus size={13} color="#e2e8f0" />
                          </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                          style={styles.mixerRemoveBtn}
                          onPress={() => handleRemoveFromMix(track.id)}
                          accessibilityLabel={
                            isEn ? `Remove ${name}` : `Bỏ ${name}`
                          }
                        >
                          <Trash2 size={14} color="#fda4af" />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          )}

          {/* Sticky Bottom Player Bar */}
          {selectedSoundIds.length > 0 && (
            <View
              style={[
                styles.stickyPlayerBar,
                { paddingBottom: Math.max(insets.bottom, 12) },
              ]}
            >
              <TouchableOpacity
                style={styles.playerInfoTouch}
                onPress={() => {
                  triggerHaptic();
                  setShowTimerPicker(false);
                  setShowMixer((prev) => !prev);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  isEn ? "Open sound mixer" : "Mở bảng trộn âm thanh"
                }
              >
                <View style={styles.mixerBadge}>
                  <SlidersHorizontal size={15} color="#7dd3fc" />
                </View>
                <View style={styles.playerTextWrap}>
                  <Text style={styles.playerTitle} numberOfLines={1}>
                    {playerBarTitle}
                  </Text>
                  <Text style={styles.playerSubtitle} numberOfLines={1}>
                    {isEn ? "Tap to mix & adjust volume" : "Chạm để trộn & chỉnh âm lượng"}
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.playerControls}>
                <TouchableOpacity
                  style={[
                    styles.timerPillBtn,
                    sleepTimer !== null && styles.timerPillBtnActive,
                  ]}
                  onPress={() => {
                    triggerHaptic();
                    setShowMixer(false);
                    setShowTimerPicker((prev) => !prev);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={isEn ? "Sleep timer" : "Hẹn giờ tắt"}
                >
                  <Clock
                    size={15}
                    color={sleepTimer !== null ? "#7dd3fc" : "#cbd5e1"}
                  />
                  {remainingLabel ? (
                    <Text style={styles.timerCountdownText}>
                      {remainingLabel}
                    </Text>
                  ) : null}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.masterPlayBtn}
                  onPress={handleTogglePlayPauseAll}
                  accessibilityRole="button"
                  accessibilityLabel={
                    allPaused
                      ? isEn
                        ? "Resume all"
                        : "Phát lại toàn bộ"
                      : isEn
                      ? "Pause all"
                      : "Tạm dừng toàn bộ"
                  }
                >
                  {allPaused ? (
                    <Play size={16} color="#090d1f" fill="#090d1f" />
                  ) : (
                    <Pause size={16} color="#090d1f" fill="#090d1f" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* First-Visit Lyra Welcome Dialog */}
          {showWelcomeDialog && (
            <View style={styles.welcomeOverlay}>
              <View style={styles.welcomeCard}>
                <TouchableOpacity
                  style={styles.welcomeCloseBtn}
                  onPress={handleDismissWelcome}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isEn ? "Close Lyra's greeting" : "Đóng lời chào của Lyra"
                  }
                >
                  <X size={17} color="#cbd5e1" />
                </TouchableOpacity>

                <View style={styles.welcomePortraitRing}>
                  <Image
                    source={LYRA_PORTRAIT}
                    style={styles.welcomePortrait}
                    resizeMode="cover"
                  />
                </View>

                <Text style={styles.welcomeTitle}>
                  {isEn ? "Lyra · Sound Fairy" : "Tiên Nữ Thanh Âm Lyra"}
                </Text>
                <Text style={styles.welcomeSpeech}>
                  {isEn
                    ? "Welcome to the Sound Garden beneath the quiet stars. I weave night rain, soft breeze, and gentle frequencies to soothe your mind—mix any sounds you love for tonight."
                    : "Chào mừng lữ khách ghé thăm Nhà Âm Thanh dưới bầu trời sao tĩnh lặng. Ta dệt nên tiếng mưa đêm, gió nhẹ và những thanh âm êm dịu—hãy phối riêng cho mình một không gian thật bình yên tối nay nhé."}
                </Text>

                <TouchableOpacity
                  style={styles.welcomeCtaBtn}
                  onPress={handleDismissWelcome}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isEn ? "Explore sounds" : "Khám phá âm thanh"
                  }
                >
                  <Text style={styles.welcomeCtaText}>
                    {isEn ? "Explore sounds" : "Khám phá âm thanh"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 8, 22, 0.86)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    height: "92%",
    backgroundColor: "#0c1229",
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: "rgba(129, 140, 248, 0.22)",
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.12)",
  },
  modalHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerIconRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(56, 189, 248, 0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#f8fafc",
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(148, 163, 184, 0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  lyraStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: "rgba(99, 102, 241, 0.08)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.08)",
  },
  lyraAvatar: {
    fontSize: 22,
  },
  lyraMiniBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(125, 211, 252, 0.7)",
  },
  lyraMiniAvatar: {
    width: "100%",
    height: "100%",
  },
  lyraStripAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(165, 180, 252, 0.45)",
  },
  welcomeOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(5, 8, 22, 0.88)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    zIndex: 30,
  },
  welcomeCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#121a38",
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(129, 140, 248, 0.35)",
  },
  welcomeCloseBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  welcomePortraitRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#7dd3fc",
    marginTop: 6,
    marginBottom: 14,
  },
  welcomePortrait: {
    width: "100%",
    height: "100%",
  },
  welcomeTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#a5b4fc",
    marginBottom: 8,
    textAlign: "center",
  },
  welcomeSpeech: {
    fontSize: 13.5,
    lineHeight: 20,
    color: "#e2e8f0",
    textAlign: "center",
    marginBottom: 18,
  },
  welcomeCtaBtn: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: "#38bdf8",
    alignItems: "center",
  },
  welcomeCtaText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#090d1f",
  },
  lyraTextWrap: {
    flex: 1,
  },
  lyraName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#a5b4fc",
    marginBottom: 1,
  },
  lyraSpeech: {
    fontSize: 13,
    color: "#e2e8f0",
  },
  filterContainer: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.08)",
  },
  filterScrollContent: {
    paddingHorizontal: spacing.md,
    gap: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#151d3b",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.16)",
  },
  filterPillActive: {
    backgroundColor: "#38bdf8",
    borderColor: "#38bdf8",
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#cbd5e1",
  },
  filterPillTextActive: {
    color: "#081226",
    fontWeight: "800",
  },
  toastBanner: {
    marginHorizontal: spacing.md,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: "rgba(52, 211, 153, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.35)",
  },
  toastText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#6ee7b7",
    textAlign: "center",
  },
  errorBanner: {
    marginHorizontal: spacing.md,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: "rgba(248, 113, 113, 0.15)",
  },
  errorText: {
    fontSize: 12,
    color: "#fca5a5",
    textAlign: "center",
  },
  trackScroll: {
    flex: 1,
  },
  trackListContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    gap: 8,
  },
  trackRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: "#131b38",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.12)",
    gap: 8,
  },
  trackMainLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  trackRowActive: {
    backgroundColor: "#1a254d",
    borderColor: "rgba(56, 189, 248, 0.55)",
  },
  inlineVolBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.1)",
  },
  inlineVolBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  inlineVolTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    overflow: "hidden",
  },
  inlineVolFill: {
    height: "100%",
    backgroundColor: "#38bdf8",
    borderRadius: 2,
  },
  inlineVolPct: {
    width: 34,
    textAlign: "right",
    fontSize: 11,
    fontWeight: "700",
    color: "#94a3b8",
  },
  trackEmojiBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(148, 163, 184, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  trackEmojiBoxActive: {
    backgroundColor: "rgba(56, 189, 248, 0.2)",
  },
  trackEmoji: {
    fontSize: 20,
  },
  trackInfo: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#f8fafc",
  },
  trackDesc: {
    fontSize: 12,
    color: "#94a3b8",
  },
  savedInlineBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#34d399",
  },
  trackActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  saveIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(148, 163, 184, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  saveIconBtnActive: {
    backgroundColor: "rgba(52, 211, 153, 0.16)",
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(56, 189, 248, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(125, 211, 252, 0.35)",
    justifyContent: "center",
    alignItems: "center",
  },
  playBtnActive: {
    backgroundColor: "#38bdf8",
    borderColor: "#38bdf8",
  },
  stickyPlayerBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    backgroundColor: "#111834",
    borderTopWidth: 1,
    borderTopColor: "rgba(129, 140, 248, 0.28)",
    gap: 10,
  },
  playerInfoTouch: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  mixerBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(56, 189, 248, 0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  playerTextWrap: {
    flex: 1,
  },
  playerTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#f8fafc",
  },
  playerSubtitle: {
    fontSize: 11,
    color: "#94a3b8",
  },
  playerControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timerPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 19,
    backgroundColor: "rgba(148, 163, 184, 0.14)",
  },
  timerPillBtnActive: {
    backgroundColor: "rgba(56, 189, 248, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.45)",
  },
  timerCountdownText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7dd3fc",
  },
  masterPlayBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#38bdf8",
    justifyContent: "center",
    alignItems: "center",
  },
  popoverOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 68,
    backgroundColor: "rgba(5, 8, 22, 0.65)",
    justifyContent: "flex-end",
    padding: spacing.md,
  },
  timerSheet: {
    backgroundColor: "#141d3d",
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(129, 140, 248, 0.25)",
  },
  mixerSheet: {
    backgroundColor: "#141d3d",
    borderRadius: radius.lg,
    padding: spacing.md,
    maxHeight: "78%",
    borderWidth: 1,
    borderColor: "rgba(129, 140, 248, 0.25)",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#f8fafc",
  },
  timerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timerOptionBtn: {
    width: "48%",
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: "#1b264e",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.14)",
  },
  timerOptionBtnActive: {
    backgroundColor: "#38bdf8",
    borderColor: "#38bdf8",
  },
  timerOptionText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#e2e8f0",
  },
  timerOptionTextActive: {
    color: "#090d1f",
  },
  masterVolCard: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: "#1b264e",
    marginBottom: 10,
    gap: 8,
  },
  masterVolRowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  masterVolSliderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  masterVolLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  masterVolText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#f8fafc",
  },
  mixerList: {
    maxHeight: 280,
  },
  mixerTrackRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.1)",
  },
  mixerTrackEmoji: {
    fontSize: 18,
  },
  mixerTrackInfo: {
    flex: 1,
  },
  mixerTrackName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#f8fafc",
  },
  mixerTrackStatus: {
    fontSize: 11,
    color: "#94a3b8",
  },
  mixerIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(148, 163, 184, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  mixerIconBtnActive: {
    backgroundColor: "#38bdf8",
  },
  volStepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  volStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "rgba(148, 163, 184, 0.16)",
    justifyContent: "center",
    alignItems: "center",
  },
  volValueText: {
    width: 36,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: "#e2e8f0",
  },
  mixerRemoveBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(244, 63, 94, 0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
});
