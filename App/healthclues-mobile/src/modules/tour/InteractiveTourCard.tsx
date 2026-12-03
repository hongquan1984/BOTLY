import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useWindowDimensions,
  Animated,
} from "react-native";
import { Image } from "expo-image";
import { useRouter, usePathname } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Sparkles,
  ArrowRight,
  X,
  Compass,
  Scroll,
  CheckCircle2,
  Home,
  Search,
  Key,
  ChevronDown,
  ChevronUp,
} from "lucide-react-native";
import { MASCOT_SPRITES } from "../mascot/MascotSprout";
import { playDolphinChirp, playDolphinGiggle, playDolphinWhistle } from "../audio/dolphinAudio";
import {
  VillageTourStep,
  setTourStep,
  completeVillageTour,
} from "./villageTourService";
import { isCinematicTourOpen } from "./VillageCinematicTourModal";
import { useLocale } from "@/localization";

interface InteractiveTourCardProps {
  currentStep: VillageTourStep;
  onNavigateToTab?: (tab: string) => void;
  onOpenDetective?: () => void;
}

export function InteractiveTourCard({
  currentStep,
  onNavigateToTab,
  onOpenDetective,
}: InteractiveTourCardProps) {
  const { locale } = useLocale();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [userConcernText, setUserConcernText] = useState(
    locale === "en" ? "Overall Wellness" : "Chăm sóc sức khỏe toàn diện"
  );

  // Pulse animation for spotlight frame & indicator
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [bounceAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.06,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.98,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: -6,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();
    bounceLoop.start();

    return () => {
      pulseLoop.stop();
      bounceLoop.stop();
    };
  }, [pulseAnim, bounceAnim]);

  useEffect(() => {
    AsyncStorage.getItem("healthclues-starter-profile").then((raw) => {
      if (raw) {
        try {
          const data = JSON.parse(raw);
          const p = data.profile;
          if (p?.concernNote && p.concernNote.trim().length > 0) {
            setUserConcernText(p.concernNote.trim());
          } else if (p?.primaryConcernId) {
            const mapVi: Record<string, string> = {
              sleep: "Mất ngủ & Khó ngủ",
              weight: "Cân nặng & Vóc dáng",
              stress: "Tinh thần & Căng thẳng",
              gout: "Gút & Axit Uric",
              blood_pressure: "Huyết áp & Tim mạch",
              digestion: "Tiêu hóa & Dạ dày",
              migraine: "Đau đầu & Đau nửa đầu",
              general: "Chăm sóc sức khỏe toàn diện",
            };
            const mapEn: Record<string, string> = {
              sleep: "Insomnia & Sleep Quality",
              weight: "Weight & Body Shape",
              stress: "Mind & Stress Relief",
              gout: "Gout & Uric Acid",
              blood_pressure: "Blood Pressure & Heart Health",
              digestion: "Digestion & Gut Health",
              migraine: "Headache & Migraine",
              general: "Whole-person Wellness",
            };
            const activeMap = locale === "en" ? mapEn : mapVi;
            setUserConcernText(activeMap[p.primaryConcernId] || (locale === "en" ? "Health & Wellness" : "Chăm sóc sức khỏe"));
            return;
          }
        } catch {}
      }
      setUserConcernText(locale === "en" ? "Whole-person Wellness" : "Chăm sóc sức khỏe toàn diện");
    });
  }, [currentStep, locale]);

  if (!currentStep || isCinematicTourOpen()) return null;

  const handleNext = () => {
    playDolphinChirp(0.35);

    if (currentStep === "welcome") {
      setTourStep("journey_track");
      router.push("/(game)/journey");
    } else if (currentStep === "journey_track" || currentStep === "journey_add" || currentStep === "journey_to_daily" || currentStep === "journey") {
      setTourStep("daily_checkin");
      router.push("/(game)/daily-care");
    } else if (currentStep === "daily_checkin" || currentStep === "daily_to_home" || currentStep === "daily_care") {
      setTourStep("home_chalet_lore");
      router.push("/(game)/home");
    } else if (currentStep === "home_gift" || currentStep === "home_chalet_lore") {
      setTourStep("world_realms");
      router.push("/(game)/world");
    } else if (currentStep === "world_realms") {
      setTourStep("world_detective_lore");
    } else if (currentStep === "world_detective_lore" || currentStep === "home") {
      setTourStep("detective_modal");
    } else if (currentStep === "detective_modal" || currentStep === "detective") {
      playDolphinWhistle(0.4);
      completeVillageTour();
      onOpenDetective?.();
    }
  };

  const handleSkip = () => {
    playDolphinChirp(0.25);
    completeVillageTour();
  };

  // Determine step configuration
  const getStepConfig = () => {
    switch (currentStep) {
      case "welcome":
        return {
          stepNum: "1/6",
          title: locale === "en" ? "Welcome to Wellness Island!" : "Chào mừng đến Đảo Sống Khỏe!",
          mood: "talk" as const,
          body: locale === "en"
            ? `Focus: "${userConcernText}". Tap the courtyard to walk, tap any building to enter, or tap 'Shortcuts' at the bottom for quick access!`
            : `Mình đã ghi nhận: "${userConcernText}". Chạm sân chính để dạo bước, chạm vào từng nhà trên đảo để mở tính năng, hoặc bấm nút 'Lối tắt' bên dưới để truy cập nhanh!`,
          prompt: locale === "en"
            ? "👉 Tap 'Go to Journey' to see your weekly tracker!"
            : "👉 Bấm 'Đến Hành Trình' để xem mục tiêu & tổng kết tuần nhé!",
          btnText: locale === "en" ? "Go to Journey ➔" : "Đến Hành Trình ➔",
          placement: "bottom" as const,
          spotlightType: "shortcut_pill" as const,
        };

      case "journey_track":
      case "journey_add":
      case "journey_to_daily":
      case "journey":
        return {
          stepNum: "2/6",
          title: locale === "en" ? "Journey & Weekly Summary" : "Hành Trình & Tổng Kết Tuần",
          mood: "wave" as const,
          body: locale === "en"
            ? "Track your Weekly Summary, Rest Shields, and tap '+ Add Habit' to build your own daily wellness routine!"
            : "Tại đây bạn xem Tổng Kết Tuần Này, dùng Khiên nghỉ bảo vệ chuỗi ngày, và bấm '+ Thêm Mới' để tự tạo thói quen sống khỏe riêng!",
          prompt: locale === "en"
            ? "👉 Next: Check in daily to earn EXP & Coins!"
            : "👉 Tiếp theo: Xem bảng Điểm Danh Hàng Ngày để nhận EXP & Xu!",
          btnText: locale === "en" ? "Go to Daily Quests ➔" : "Đến Nhiệm Vụ ➔",
          placement: "below_top" as const,
          spotlightType: "journey_summary" as const,
        };

      case "daily_checkin":
      case "daily_to_home":
      case "daily_care":
        return {
          stepNum: "3/6",
          title: locale === "en" ? "1-Tap Check-in for Coins 🪙" : "1 Chạm Điểm Danh Nhận Xu 🪙",
          mood: "laugh" as const,
          body: locale === "en"
            ? "Whenever you finish your habits today, tap the Wax Seal (✓) once to stamp check-in and claim EXP + Gold Coins 🪙!"
            : "Mỗi ngày hoàn thành thói quen, bạn chỉ cần 1 chạm vào Dấu Niêm Phong (✓) để đóng dấu điểm danh nhận ngay EXP và Xu Vàng 🪙!",
          prompt: locale === "en"
            ? "👉 Next: Visit your Herb Garden!"
            : "👉 Tiếp theo: Ghé thăm Khu Vườn Thảo Dược của bạn!",
          btnText: locale === "en" ? "Go to Garden ➔" : "Đến Khu Vườn ➔",
          placement: "bottom" as const,
          spotlightType: "daily_seal" as const,
        };

      case "home_gift":
      case "home_chalet_lore":
        return {
          stepNum: "4/6",
          title: locale === "en" ? "Herb Garden & Tea Crafting" : "Khu Vườn Thảo Dược & Làm Trà",
          mood: "talk" as const,
          body: locale === "en"
            ? "Tap '+ Plant' to sow seeds → Harvest leaves → Open Garden Bag (Materials) to craft 5 leaves into 1 tea bag → Sell in Products for Coins!"
            : "Chạm ô '+ Gieo hạt' để trồng cây → Thu hoạch lá khi chín → Vào Túi làm vườn (Nguyên liệu) đóng gói 5 lá = 1 túi trà → Sang Thành phẩm bán lấy Xu!",
          prompt: locale === "en"
            ? "👉 Next: Explore the relaxing realms on the Island!"
            : "👉 Tiếp theo: Khám phá các khu vực thư giãn trên Đảo!",
          btnText: locale === "en" ? "Explore Island Realms ➔" : "Khám Phá Đảo ➔",
          placement: "below_top" as const,
          spotlightType: "garden_plots" as const,
        };

      case "world_realms":
        return {
          stepNum: "5/6",
          title: locale === "en" ? "Relaxation & Wisdom Realms" : "Các Khu Vực Thư Giãn & Tri Thức",
          mood: "wave" as const,
          body: locale === "en"
            ? "• 🧘 Zen & 🎵 Sound: Guided breathing with bell cues, frequencies & nature audio.\n• 🌿 Herbs: Medicinal plant lore.\n• 📖 Sky Stories: Bedtime audio tales.\n• 🪶 Oracle Gate: Daily message +20 Coins!"
            : "• 🧘 Thiền & 🎵 Âm thanh: Luyện thở theo tiếng chuông, nhạc tần số & âm thanh thiên nhiên.\n• 🌿 Thảo mộc: Tra cứu dược liệu.\n• 📖 Thiên Truyện Các: Truyện nghe thư giãn.\n• 🪶 Thiên Cơ Các: Lời nhắn mới +20 Xu mỗi ngày!",
          prompt: locale === "en"
            ? "👉 Finally: Discover the Detective Hall!"
            : "👉 Cuối cùng: Khám phá Nhà Phá Án ngay trên đảo!",
          btnText: locale === "en" ? "Next: Detective Hall ➔" : "Tiếp Tục: Phá Án ➔",
          placement: "bottom" as const,
          spotlightType: "island_realms" as const,
        };

      case "world_detective_lore":
      case "home":
        return {
          stepNum: "6/6",
          title: locale === "en" ? "Detective Hall · Mystery Village" : "Nhà Phá Án · Làng Không Bác Sĩ",
          mood: "laugh" as const,
          body: locale === "en"
            ? "This village has no doctors! Tap '🔍 Cases' on the island (or in Shortcuts) to investigate 2D scenes with Dr. Luna and earn 100–300 Coins per case!"
            : "Ngôi làng này không có bác sĩ! Hãy chạm vào nhà '🔍 Phá án' ngay trên đảo (hoặc trong Lối tắt) để điều tra hiện trường cùng bác sĩ Luna và nhận 100–300 Xu mỗi vụ án!",
          prompt: locale === "en"
            ? "👉 Tap 'Open Detective Cases' to try a case or finish the guide!"
            : "👉 Bấm 'Mở Phá Án' để xem hồ sơ vụ án hoặc hoàn tất hướng dẫn!",
          btnText: locale === "en" ? "Open Detective Cases ➔" : "Mở Phá Án ➔",
          placement: "bottom" as const,
          spotlightType: "detective_house" as const,
        };

      case "detective_modal":
      case "detective":
        return {
          stepNum: locale === "en" ? "Completed" : "Hoàn Thành",
          title: locale === "en" ? "Body Clue Detective Office" : "Văn Phòng Thám Tử Cơ Thể",
          mood: "laugh" as const,
          body: locale === "en"
            ? "Investigate 2D scenes, gather forensic clues, and deduce with Dr. Luna to solve medical cases. Each case awards 100-300 Coins!"
            : "Khám phá hiện trường 2D, thu thập chứng cứ và suy luận cùng bác sĩ Luna để giải mã các bệnh án. Mỗi vụ án thành công mang về 100 - 300 Xu!",
          prompt: locale === "en"
            ? "✨ You are ready to explore and live well across the village!"
            : "✨ Bạn đã sẵn sàng sống khỏe và khám phá mọi điều tuyệt vời tại làng!",
          btnText: locale === "en" ? "Start Adventure 🎉" : "Bắt Đầu Trải Nghiệm 🎉",
          placement: "bottom" as const,
          spotlightType: "none" as const,
        };
    }
  };

  const config = getStepConfig();
  if (!config) return null;

  // Calculate dynamic punch-through cutout rectangle (100% transparent window, zero dimming on focused element)
  const worldContentWidth = Math.min(width, 430);
  const worldContentLeft = Math.round((width - worldContentWidth) / 2);

  let punchRect: { x: number; y: number; width: number; height: number; radius: number } | null = null;
  switch (config.spotlightType) {
    case "shortcut_pill":
      punchRect = { x: Math.round(width / 2 - 58), y: height - 62, width: 116, height: 54, radius: 14 };
      break;
    case "journey_summary":
      punchRect = { x: 12, y: 126, width: width - 24, height: Math.min(196, Math.round(height * 0.25)), radius: 18 };
      break;
    case "daily_seal":
      punchRect = { x: 12, y: 150, width: width - 24, height: Math.min(185, Math.round(height * 0.23)), radius: 16 };
      break;
    case "garden_plots":
      punchRect = {
        x: Math.max(12, Math.round((width - Math.min(width - 24, 420)) / 2)),
        y: Math.round(height * 0.36),
        width: Math.min(width - 24, 420),
        height: Math.round(height * 0.26),
        radius: 18,
      };
      break;
    case "island_realms":
      punchRect = {
        x: worldContentLeft + Math.max(10, Math.round(worldContentWidth * 0.04)),
        y: Math.round(height * 0.09),
        width: Math.min(worldContentWidth - 20, Math.round(worldContentWidth * 0.92)),
        height: Math.min(Math.round(height * 0.40), Math.max(180, height - 360)),
        radius: 22,
      };
      break;
    case "detective_house":
      punchRect = {
        x: worldContentLeft + Math.round(worldContentWidth * 0.44),
        y: Math.min(Math.round(height * 0.46), Math.max(160, height - 430)),
        width: Math.round(worldContentWidth * 0.50),
        height: Math.min(Math.round(height * 0.19), 150),
        radius: 20,
      };
      break;
    default:
      punchRect = null;
  }

  // No dark backdrop/blur — keep the entire game bright and clear while highlighting the target element
  const renderCutoutBackdrop = () => null;

  // Render spotlight golden frame around the punch-through window
  const renderSpotlightFrame = () => {
    if (!punchRect) return null;

    switch (config.spotlightType) {
      case "shortcut_pill":
        return (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.spotlightFrameTab,
              {
                left: punchRect.x,
                top: punchRect.y,
                width: punchRect.width,
                height: punchRect.height,
                borderRadius: punchRect.radius,
                transform: [{ scale: pulseAnim }],
              },
            ]}
          >
            <View style={styles.spotlightCornerTL} />
            <View style={styles.spotlightCornerTR} />
            <View style={styles.spotlightCornerBL} />
            <View style={styles.spotlightCornerBR} />
          </Animated.View>
        );

      case "journey_summary":
      case "daily_seal":
      case "garden_plots":
      case "island_realms":
      case "detective_house":
        return (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.spotlightFrameCard,
              {
                left: punchRect.x,
                top: punchRect.y,
                width: punchRect.width,
                height: punchRect.height,
                borderRadius: punchRect.radius,
                transform: [{ scale: pulseAnim }],
              },
            ]}
          >
            <View style={styles.spotlightBadgeChip}>
              <Sparkles size={11} color="#fbbf24" />
              <Text style={styles.spotlightBadgeChipText}>
                {config.spotlightType === "journey_summary"
                  ? (locale === "en" ? "WEEKLY SUMMARY & GOALS" : "TỔNG KẾT TUẦN & MỤC TIÊU")
                  : config.spotlightType === "daily_seal"
                  ? (locale === "en" ? "STAMP TO EARN COINS" : "ĐÓNG DẤU NHẬN XU")
                  : config.spotlightType === "garden_plots"
                  ? (locale === "en" ? "HERB GARDEN PLOTS" : "CÁC LUỐNG THẢO DƯỢC")
                  : config.spotlightType === "island_realms"
                  ? (locale === "en" ? "ISLAND REALMS" : "CÁC KHU VỰC TRÊN ĐẢO")
                  : (locale === "en" ? "DETECTIVE HALL" : "NHÀ PHÁ ÁN")}
              </Text>
            </View>
          </Animated.View>
        );

      default:
        return null;
    }
  };

  // Determine balloon positioning
  let balloonPositionStyle: any = { bottom: 84 };
  let showDownArrow = true;
  let showUpArrow = false;

  if (config.spotlightType === "garden_plots" || config.spotlightType === "journey_summary" || config.spotlightType === "daily_seal") {
    balloonPositionStyle = { top: punchRect ? punchRect.y + punchRect.height + 12 : 96 };
    showDownArrow = false;
    showUpArrow = true;
  } else {
    balloonPositionStyle = { bottom: config.spotlightType === "shortcut_pill" ? 84 : 18 };
    showDownArrow = config.spotlightType === "shortcut_pill";
    showUpArrow = config.spotlightType === "island_realms" || config.spotlightType === "detective_house";
  }

  const cardMaxWidth = Math.min(width - 24, 460);

  // Calculate dynamic arrow horizontal center matching the punch-through target
  let arrowLeftPercent = "50%";
  if (punchRect) {
    const cardLeft = (width - cardMaxWidth) / 2;
    const targetCenterX = punchRect.x + punchRect.width / 2;
    const relativeX = targetCenterX - cardLeft;
    const clampedX = Math.max(28, Math.min(cardMaxWidth - 28, relativeX));
    arrowLeftPercent = `${Math.round((clampedX / cardMaxWidth) * 100)}%`;
  }

  const pathname = usePathname();
  const isWorldScreen =
    pathname === "/world" ||
    pathname?.includes("world") ||
    pathname === "/" ||
    pathname === "/(game)/world";
  const isJourneyScreen = pathname?.includes("journey");
  const isDailyScreen = pathname?.includes("daily");
  const isHomeScreen = pathname?.includes("home");

  // Never render when cinematic tour is open
  if (isCinematicTourOpen()) return null;

  // Screen affinity check: only show step guide on its corresponding tab!
  // On World screen, NEVER block the village with Journey/Daily/Home cards!
  if (
    !isWorldScreen &&
    (currentStep === "welcome" ||
      currentStep === "world_realms" ||
      currentStep === "world_detective_lore" ||
      currentStep === "detective_modal" ||
      currentStep === "detective")
  ) {
    return null;
  }
  if (!isJourneyScreen && currentStep?.startsWith("journey")) {
    return null;
  }
  if (!isDailyScreen && currentStep?.startsWith("daily")) {
    return null;
  }
  if (!isHomeScreen && currentStep?.startsWith("home")) {
    return null;
  }

  return (
    <View style={styles.fullScreenScrim} pointerEvents="box-none">
      {/* Background Dimmed Overlay with True Punch-Through Cutout */}
      {renderCutoutBackdrop()}

      {/* Spotlight Frame highlighting the focused element */}
      {renderSpotlightFrame()}

      {/* Contextual Dialogue Balloon */}
      <View
        style={[styles.dialogueWrapper, balloonPositionStyle]}
        pointerEvents="box-none"
      >
        <View style={[styles.dialogueCard, { maxWidth: cardMaxWidth }]}>
          {/* Arrow pointing up if placed below focused element */}
          {showUpArrow && (
            <Animated.View style={[styles.pointerUpWrap, { left: arrowLeftPercent as any, transform: [{ translateY: bounceAnim }] }]}>
              <View style={styles.triangleUp} />
            </Animated.View>
          )}

          {/* Card Header: Integrated Step badge + Title + Skip button */}
          <View style={styles.dialogueHeader}>
            <View style={styles.headerLeftRow}>
              <View style={styles.stepBadge}>
                <Sparkles size={11} color="#fbbf24" />
                <Text style={styles.stepBadgeText}>
                  {currentStep === "detective_modal" || currentStep === "detective"
                    ? (locale === "en" ? "DONE" : "HOÀN TẤT")
                    : `${locale === "en" ? "STEP" : "BƯỚC"} ${config.stepNum}`}
                </Text>
              </View>
              <Text style={styles.dialogueTitle} numberOfLines={1}>
                {config.title}
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleSkip}
              accessibilityRole="button"
              accessibilityLabel={locale === "en" ? "Skip tour" : "Bỏ qua hướng dẫn"}
              style={styles.skipBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.7}
            >
              <Text style={styles.skipBtnText}>{locale === "en" ? "Skip" : "Bỏ qua"}</Text>
              <X size={12} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          {/* Body: Mascot avatar + speech text */}
          <View style={styles.dialogueBody}>
            <View style={styles.mascotThumbWrap}>
              <Image
                source={MASCOT_SPRITES[config.mood]}
                style={styles.mascotThumb}
                contentFit="contain"
              />
              <View style={styles.mascotMiniTag}>
                <Text style={styles.mascotMiniTagText}>Lumi</Text>
              </View>
            </View>

            <View style={styles.textContainer}>
              <Text style={styles.dialogueText}>{config.body}</Text>
              <View style={styles.promptNoticeBox}>
                <Text style={styles.promptNoticeText}>{config.prompt}</Text>
              </View>
            </View>
          </View>

          {/* Action CTA */}
          <View style={styles.dialogueFooter}>
            <TouchableOpacity
              style={styles.ctaButton}
              onPress={handleNext}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={config.btnText}
            >
              <Text style={styles.ctaButtonText}>{config.btnText.replace(/\s*[➔→]+\s*$/, "")}</Text>
              <ArrowRight size={16} color="#042f2e" />
            </TouchableOpacity>
          </View>

          {/* Arrow pointing down if placed above focused element */}
          {showDownArrow && (
            <Animated.View style={[styles.pointerDownWrap, { left: arrowLeftPercent as any, transform: [{ translateY: bounceAnim }] }]}>
              <View style={styles.triangleDown} />
            </Animated.View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreenScrim: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 900,
    justifyContent: "space-between",
  },
  darkBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(3, 10, 8, 0.74)",
    ...(Platform.OS === "web" ? { backdropFilter: "blur(2px)" } as any : {}),
  },
  topHudRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 52 : 36,
    zIndex: 910,
  },
  stepCounterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(10, 38, 30, 0.94)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.5)",
    shadowColor: "#f59e0b",
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  stepCounterText: {
    color: "#fef08a",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  skipPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.3)",
  },
  skipPillText: {
    color: "#94a3b8",
    fontSize: 11,
    fontWeight: "600",
  },

  /* Spotlight Cutouts & Glowing Frames */
  spotlightFrameTab: {
    position: "absolute",
    bottom: 0,
    height: 64,
    borderWidth: 2.5,
    borderColor: "#fbbf24",
    backgroundColor: "rgba(245, 158, 11, 0.22)",
    borderRadius: 14,
    shadowColor: "#fbbf24",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.8,
    shadowRadius: 14,
    elevation: 12,
    zIndex: 905,
  },
  spotlightCornerTL: {
    position: "absolute",
    top: -3,
    left: -3,
    width: 8,
    height: 8,
    borderColor: "#fff",
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  spotlightCornerTR: {
    position: "absolute",
    top: -3,
    right: -3,
    width: 8,
    height: 8,
    borderColor: "#fff",
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  spotlightCornerBL: {
    position: "absolute",
    bottom: -3,
    left: -3,
    width: 8,
    height: 8,
    borderColor: "#fff",
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  spotlightCornerBR: {
    position: "absolute",
    bottom: -3,
    right: -3,
    width: 8,
    height: 8,
    borderColor: "#fff",
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },

  spotlightFrameCard: {
    position: "absolute",
    borderWidth: 2.5,
    borderColor: "#fbbf24",
    borderRadius: 18,
    backgroundColor: "rgba(245, 158, 11, 0.08)",
    shadowColor: "#fbbf24",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 16,
    elevation: 10,
    zIndex: 905,
  },
  spotlightFrameBtn: {
    position: "absolute",
    borderWidth: 2.5,
    borderColor: "#fbbf24",
    borderRadius: 12,
    backgroundColor: "rgba(245, 158, 11, 0.28)",
    shadowColor: "#fbbf24",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 14,
    elevation: 10,
    zIndex: 905,
  },
  spotlightFrameCircle: {
    position: "absolute",
    borderWidth: 3,
    borderColor: "#fbbf24",
    borderRadius: 32,
    backgroundColor: "rgba(245, 158, 11, 0.32)",
    shadowColor: "#fbbf24",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 20,
    elevation: 14,
    zIndex: 905,
  },
  spotlightBadgeChip: {
    position: "absolute",
    top: -12,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#06221c",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fbbf24",
  },
  spotlightBadgeChipText: {
    color: "#fef08a",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  spotlightBadgeChipSmall: {
    position: "absolute",
    top: -10,
    right: 6,
    backgroundColor: "#06221c",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#fbbf24",
  },
  spotlightBadgeChipBtn: {
    position: "absolute",
    top: -10,
    right: -4,
    backgroundColor: "#06221c",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#fbbf24",
  },
  spotlightBadgeChipTextSmall: {
    color: "#fef08a",
    fontSize: 8.5,
    fontWeight: "800",
  },

  /* Contextual Dialogue Balloon */
  dialogueWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    zIndex: 915,
  },
  dialogueCard: {
    width: "100%",
    backgroundColor: "rgba(6, 26, 21, 0.96)",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "rgba(52, 211, 153, 0.7)",
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 12,
    overflow: "visible",
  },
  pointerUpWrap: {
    position: "absolute",
    top: -9,
    marginLeft: -8,
  },
  triangleUp: {
    width: 0,
    height: 0,
    backgroundColor: "transparent",
    borderStyle: "solid",
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 9,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: "rgba(52, 211, 153, 0.9)",
  },
  pointerDownWrap: {
    position: "absolute",
    bottom: -9,
    marginLeft: -8,
  },
  triangleDown: {
    width: 0,
    height: 0,
    backgroundColor: "transparent",
    borderStyle: "solid",
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 9,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "rgba(52, 211, 153, 0.9)",
  },

  dialogueHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(52, 211, 153, 0.15)",
  },
  headerLeftRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    marginRight: 6,
  },
  stepBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(245, 158, 11, 0.16)",
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.45)",
  },
  stepBadgeText: {
    color: "#fef08a",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  dialogueTitle: {
    color: "#6ee7b7",
    fontSize: 12.5,
    fontWeight: "800",
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  skipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 0.8,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  skipBtnText: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "600",
  },

  dialogueBody: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
    alignItems: "center",
  },
  mascotThumbWrap: {
    alignItems: "center",
    width: 58,
  },
  mascotThumb: {
    width: 56,
    height: 56,
  },
  mascotMiniTag: {
    marginTop: 2,
    backgroundColor: "rgba(52, 211, 153, 0.2)",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: "rgba(52, 211, 153, 0.4)",
  },
  mascotMiniTagText: {
    color: "#a7f3d0",
    fontSize: 8.5,
    fontWeight: "700",
  },
  textContainer: {
    flex: 1,
    gap: 4,
  },
  dialogueText: {
    color: "#f8fafc",
    fontSize: 12,
    lineHeight: 16.5,
    fontWeight: "500",
  },
  promptNoticeBox: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderLeftWidth: 2.5,
    borderLeftColor: "#fbbf24",
    marginTop: 2,
  },
  promptNoticeText: {
    color: "#fef08a",
    fontSize: 10.5,
    fontWeight: "700",
    lineHeight: 14,
  },

  dialogueFooter: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 2,
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#34d399",
    paddingVertical: 9,
    borderRadius: 12,
    shadowColor: "#34d399",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  ctaButtonText: {
    color: "#042f2e",
    fontSize: 12.5,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
});
