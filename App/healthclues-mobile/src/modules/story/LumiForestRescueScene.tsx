import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  ImageBackground,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { ResizeMode, Video } from "expo-av";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { ArrowRight, Shuffle, Sparkles } from "lucide-react-native";
import { fonts } from "@/theme";
import { playSfx } from "@/services/gameAudio";
import { playDolphinChirp, playDolphinGiggle } from "../audio/dolphinAudio";

const FOREST_BG = require("../../../assets/game/onboarding/forest-clearing-bg.jpg");
const LUMI_COCOON = require("../../../assets/game/onboarding/lumi-cocoon.png");
const LUMI_WAVE = require("../../../assets/game/characters/healthclues-sprout-rabbit-wave.png");
const INTRO_FALL_VIDEO = require("../../../assets/videos/intro_forest_fall.mp4");
const HATCH_BG_VIDEO = require("../../../assets/videos/lumi_hatch_bg.mp4");
const ASCEND_ISLAND_VIDEO = require("../../../assets/videos/lumi_lead_to_island.mp4");

const RANDOM_NAMES_VI = ["Lumi", "Mầm Xanh", "Bông Cỏ", "Ngọc Thảo", "Tia Nắng"];
const RANDOM_NAMES_EN = ["Lumi", "Sprout", "Clover", "Bramble", "Sunny"];

const SPARKLE_SPECS = [
  { id: "sp1", left: "22%", top: "36%", size: 8, color: "#fde047", delay: 0, dur: 1700 },
  { id: "sp2", left: "74%", top: "34%", size: 6, color: "#6ee7b7", delay: 350, dur: 1900 },
  { id: "sp3", left: "16%", top: "54%", size: 7, color: "#fef08a", delay: 700, dur: 1600 },
  { id: "sp4", left: "80%", top: "52%", size: 9, color: "#34d399", delay: 200, dur: 2100 },
  { id: "sp5", left: "34%", top: "28%", size: 6, color: "#ffffff", delay: 500, dur: 1500 },
  { id: "sp6", left: "64%", top: "27%", size: 7, color: "#fde68a", delay: 900, dur: 1850 },
  { id: "sp7", left: "48%", top: "62%", size: 8, color: "#a7f3d0", delay: 120, dur: 1750 },
  { id: "sp8", left: "28%", top: "64%", size: 5, color: "#fef08a", delay: 620, dur: 2000 },
];

function TwinklingSparkle({
  left,
  top,
  size,
  color,
  delay,
  dur,
}: (typeof SPARKLE_SPECS)[number]) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, {
          toValue: 1,
          duration: dur / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: dur / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim, delay, dur]);

  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.95] });
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1.45] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [6, -10] });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: left as any,
        top: top as any,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
        transform: [{ scale }, { translateY }],
        shadowColor: color,
        shadowOpacity: 0.95,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 0 },
      }}
    />
  );
}

export function LumiForestRescueScene({
  locale,
  onFinish,
  onSkip,
}: {
  locale: "vi" | "en";
  onFinish: (companionName: string) => void;
  onSkip: () => void;
}) {
  const [showIntroVideo, setShowIntroVideo] = useState(true);
  const [tapCount, setTapCount] = useState(0);
  const [rescued, setRescued] = useState(false);
  const [hatchVideoDone, setHatchVideoDone] = useState(false);
  const [showAscendVideo, setShowAscendVideo] = useState(false);
  const [typedCount, setTypedCount] = useState(0);
  const [companionName, setCompanionName] = useState("Lumi");

  const storyText =
    locale === "en"
      ? "Hello! I was trapped inside this cocoon for many years. The Oracle foretold that someone from another world would arrive by fate to rescue me — and from today I will walk beside you and guide you to Cloud Island, a place full of wonders for the soul, health, and ancient mysteries!"
      : "Xin chào! Mình đã mắc kẹt trong chiếc kén này suốt nhiều năm... Nhà tiên tri từng nói sẽ có một người từ thế giới khác mang duyên lành tới giải cứu mình — và từ nay mình sẽ đồng hành, dẫn bạn đến Đảo Mây, nơi ẩn chứa biết bao điều kỳ diệu cho tâm hồn, sức khỏe và những bí ẩn cổ xưa!";

  useEffect(() => {
    if (!rescued || showAscendVideo) return;
    setTypedCount(0);
    const timer = setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= storyText.length) {
          clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 22);
    return () => clearInterval(timer);
  }, [rescued, showAscendVideo, storyText]);

  const floatAnim = useRef(new Animated.Value(0)).current;
  const auraAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const flashAnim = useRef(new Animated.Value(0)).current;
  const lumiPopAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -9,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 2,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const auraLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(auraAnim, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(auraAnim, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();
    auraLoop.start();
    return () => {
      floatLoop.stop();
      auraLoop.stop();
    };
  }, [auraAnim, floatAnim]);

  const triggerShake = (intensity: number) => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: intensity, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -intensity, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: intensity * 0.7, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -intensity * 0.7, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const handleTapCocoon = () => {
    if (rescued) return;
    if (Platform.OS !== "web") {
      try {
        void Haptics.impactAsync(
          tapCount >= 1 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium
        ).catch?.(() => {});
      } catch {}
    }

    const next = tapCount + 1;
    setTapCount(next);

    if (next < 3) {
      playDolphinChirp(0.32);
      void playSfx("tap");
      triggerShake(next === 1 ? 8 : 13);
      flashAnim.setValue(0.45);
      Animated.timing(flashAnim, { toValue: 0, duration: 320, useNativeDriver: true }).start();
    } else {
      playDolphinGiggle(0.42);
      void playSfx("success");
      if (Platform.OS !== "web") {
        try {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch?.(() => {});
        } catch {}
      }
      triggerShake(16);
      flashAnim.setValue(0.95);
      Animated.timing(flashAnim, { toValue: 0, duration: 550, useNativeDriver: true }).start();
      setRescued(true);
      lumiPopAnim.setValue(0.3);
      Animated.spring(lumiPopAnim, {
        toValue: 1,
        friction: 5,
        tension: 75,
        useNativeDriver: true,
      }).start();
    }
  };

  const handleRandomName = () => {
    const pool = locale === "en" ? RANDOM_NAMES_EN : RANDOM_NAMES_VI;
    const other = pool.filter((n) => n !== companionName);
    const pick = other[Math.floor(Math.random() * other.length)] || "Lumi";
    setCompanionName(pick);
    void playSfx("tap");
  };

  const auraScale = auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.14 + tapCount * 0.06] });
  const auraOpacity = auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.78] });
  const shakeRotate = shakeAnim.interpolate({ inputRange: [-16, 16], outputRange: ["-7deg", "7deg"] });
  const lumiSwayRotate = auraAnim.interpolate({ inputRange: [0, 1], outputRange: ["-1.8deg", "1.8deg"] });
  const lumiBreatheScale = auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1.025] });

  return (
    <ImageBackground source={FOREST_BG} style={styles.bg} resizeMode="cover">
      {showIntroVideo && (
        <View
          style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: "#000000",
            zIndex: 50,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Video
            source={INTRO_FALL_VIDEO}
            style={{ width: "100%", height: "100%" }}
            videoStyle={{ width: "100%", height: "100%", objectFit: "cover" } as any}
            resizeMode={ResizeMode.COVER}
            shouldPlay
            isLooping={false}
            onPlaybackStatusUpdate={(status) => {
              if (status.isLoaded && status.didJustFinish) {
                setShowIntroVideo(false);
              }
            }}
            onError={() => setShowIntroVideo(false)}
          />
          <SafeAreaView
            edges={["top"]}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              left: 0,
              alignItems: "flex-end",
              paddingHorizontal: 16,
              paddingTop: 12,
            }}
            pointerEvents="box-none"
          >
            <TouchableOpacity
              onPress={() => setShowIntroVideo(false)}
              style={styles.skipBtn}
              accessibilityRole="button"
              accessibilityLabel="skip-intro-video-btn"
            >
              <Text style={styles.skipBtnText}>
                {locale === "en" ? "Skip ⏭" : "Bỏ qua ⏭"}
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      )}
      {showAscendVideo && (
        <View
          style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: "#000000",
            zIndex: 60,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Video
            source={ASCEND_ISLAND_VIDEO}
            style={{ width: "100%", height: "100%" }}
            videoStyle={{ width: "100%", height: "100%", objectFit: "cover" } as any}
            resizeMode={ResizeMode.COVER}
            shouldPlay
            isLooping={false}
            onPlaybackStatusUpdate={(status) => {
              if (status.isLoaded && status.didJustFinish) {
                setShowAscendVideo(false);
                onFinish("Lumi");
              }
            }}
            onError={() => {
              setShowAscendVideo(false);
              onFinish("Lumi");
            }}
          />
          <SafeAreaView
            edges={["top"]}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              left: 0,
              alignItems: "flex-end",
              paddingHorizontal: 16,
              paddingTop: 12,
            }}
            pointerEvents="box-none"
          >
            <TouchableOpacity
              onPress={() => {
                setShowAscendVideo(false);
                onFinish("Lumi");
              }}
              style={styles.skipBtn}
              accessibilityRole="button"
              accessibilityLabel="skip-ascend-video-btn"
            >
              <Text style={styles.skipBtnText}>
                {locale === "en" ? "Skip ⏭" : "Bỏ qua ⏭"}
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      )}
      {rescued && !hatchVideoDone && !showAscendVideo && (
        <Video
          source={HATCH_BG_VIDEO}
          style={{ ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" }}
          videoStyle={{ width: "100%", height: "100%", objectFit: "cover" } as any}
          resizeMode={ResizeMode.COVER}
          shouldPlay
          isLooping={false}
          onPlaybackStatusUpdate={(status) => {
            if (status.isLoaded && status.didJustFinish) {
              setHatchVideoDone(true);
            }
          }}
          onError={() => setHatchVideoDone(true)}
        />
      )}
      <View style={styles.topGradientTint} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.topBar}>
          <View style={styles.chapterPill}>
            <Sparkles size={13} color="#fde047" />
            <Text style={styles.chapterPillText}>
              {rescued
                ? (locale === "en" ? "COMPANION RESCUED!" : "ĐÃ GIẢI CỨU LUMI!")
                : (locale === "en" ? "LOST IN THE FOREST" : "LẠC GIỮA RỪNG SƯƠNG")}
            </Text>
          </View>
          <TouchableOpacity onPress={onSkip} style={styles.skipBtn} accessibilityRole="button">
            <Text style={styles.skipBtnText}>{locale === "en" ? "Skip" : "Bỏ qua"}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.stageCenter}>
          {SPARKLE_SPECS.map((sp) => (
            <TwinklingSparkle key={sp.id} {...sp} />
          ))}

          {/* Glowing radial aura behind cocoon / Lumi */}
          {(!rescued || hatchVideoDone) && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.auraHalo,
                {
                  opacity: auraOpacity,
                  transform: [{ scale: auraScale }],
                  backgroundColor: rescued ? "rgba(253, 224, 71, 0.28)" : "rgba(52, 211, 153, 0.28)",
                },
              ]}
            />
          )}

          {!rescued ? (
            <Pressable
              onPress={handleTapCocoon}
              accessibilityRole="button"
              accessibilityLabel="rescue-cocoon-btn"
              style={styles.cocoonPressable}
            >
              <Animated.View
                style={{
                  transform: [
                    { translateY: floatAnim },
                    { translateX: shakeAnim },
                    { rotate: shakeRotate },
                    { scale: 1 + tapCount * 0.04 },
                  ],
                }}
              >
                <Image source={LUMI_COCOON} style={styles.cocoonImg} contentFit="contain" transition={0} />
              </Animated.View>
            </Pressable>
          ) : hatchVideoDone ? (
            <Animated.View
              style={{
                alignItems: "center",
                transform: [
                  { translateY: floatAnim },
                  { rotate: lumiSwayRotate },
                  { scale: lumiBreatheScale },
                ],
              }}
            >
              <Image source={LUMI_WAVE} style={styles.lumiImg} contentFit="contain" transition={0} />
            </Animated.View>
          ) : null}
        </View>

        <View style={styles.bottomCard}>
          {!rescued ? (
            <>
              <Text style={styles.cardTitle}>
                {tapCount === 0
                  ? (locale === "en"
                    ? "You spotted a glowing crystal cocoon!"
                    : "Bạn bắt gặp một kén pha lê phát sáng!")
                  : tapCount === 1
                    ? (locale === "en"
                      ? "Something inside is waking up..."
                      : "Kén pha lê đang rung động! Chạm tiếp...")
                    : (locale === "en"
                      ? "Almost open! One more tap to rescue!"
                      : "Sắp vỡ rồi! Chạm mạnh thêm 1 lần để giải cứu!")}
              </Text>
              <Text style={styles.cardSub}>
                {locale === "en"
                  ? `Tap the crystal cocoon (${3 - tapCount} taps left)`
                  : `Chạm vào kén pha lê để đánh thức sinh linh bên trong (${tapCount}/3)`}
              </Text>
              <TouchableOpacity
                style={styles.rescueBtn}
                onPress={handleTapCocoon}
                accessibilityRole="button"
              >
                <Sparkles size={16} color="#042f2e" />
                <Text style={styles.rescueBtnText}>
                  {locale === "en" ? "Tap to Rescue" : `Chạm Giải Cứu (${tapCount}/3)`}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.cardTitle}>
                {locale === "en"
                  ? "✨ LUMI · YOUR COMPANION"
                  : "✨ LUMI · NGƯỜI BẠN ĐỒNG HÀNH"}
              </Text>
              <Pressable onPress={() => setTypedCount(storyText.length)}>
                <Text style={[styles.cardSub, { textAlign: "left", lineHeight: 20 }]}>
                  {storyText.slice(0, typedCount)}
                  {typedCount < storyText.length ? "▍" : ""}
                </Text>
              </Pressable>
              {typedCount >= storyText.length && (
                <TouchableOpacity
                  style={styles.rescueBtn}
                  onPress={() => setShowAscendVideo(true)}
                  accessibilityRole="button"
                  accessibilityLabel="enter-sky-island-btn"
                >
                  <Text style={styles.rescueBtnText}>
                    {locale === "en" ? "Follow Lumi to Cloud Island" : "Theo Lumi lên Đảo Mây"}
                  </Text>
                  <ArrowRight size={16} color="#042f2e" />
                </TouchableOpacity>
              )}
            </>
          )}
        </View>

        {/* Burst flash overlay */}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFillObject, { backgroundColor: "#fef08a", opacity: flashAnim }]}
        />
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: "100%", height: "100%" },
  topGradientTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 16, 12, 0.14)",
  },
  safe: { flex: 1, justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 14 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
  },
  chapterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(6, 26, 21, 0.82)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.55)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chapterPillText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: "#fde68a",
  },
  skipBtn: {
    backgroundColor: "rgba(10, 32, 26, 0.92)",
    borderWidth: 1.5,
    borderColor: "rgba(251, 191, 36, 0.78)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 6,
  },
  skipBtnText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12.5,
    color: "#fef08a",
  },
  stageCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginTop: 24,
  },
  auraHalo: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    ...(Platform.OS === "web" ? ({ filter: "blur(24px)" } as any) : {}),
  },
  cocoonPressable: {
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  cocoonImg: {
    width: 205,
    height: 265,
  },
  lumiImg: {
    width: 220,
    height: 220,
  },
  bottomCard: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    backgroundColor: "rgba(7, 23, 19, 0.9)",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(52, 211, 153, 0.5)",
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontFamily: fonts.uiBold,
    fontSize: 16,
    color: "#ffffff",
    textAlign: "center",
  },
  cardSub: {
    fontFamily: fonts.ui,
    fontSize: 13,
    color: "#cbd5e1",
    textAlign: "center",
    lineHeight: 19,
  },
  nameRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  nameInput: {
    flex: 1,
    backgroundColor: "rgba(15, 42, 34, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.55)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: "#ffffff",
    fontFamily: fonts.uiSemiBold,
    fontSize: 14,
  },
  shuffleBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "rgba(245, 158, 11, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  rescueBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#34d399",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  rescueBtnText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 14.5,
    color: "#042f2e",
  },
});
