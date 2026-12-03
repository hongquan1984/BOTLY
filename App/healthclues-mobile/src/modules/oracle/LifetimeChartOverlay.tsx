import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  Briefcase,
  Coins,
  Compass,
  Crown,
  Flame,
  Heart,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react-native";
import type { Locale } from "@/localization";
import { ORACLE_TEXT, pickLocale } from "@/localization/worldAndScreens";
import type { OracleProfile } from "./baziMobileEngine";
import { buildLifetimeChartAnalysis, formatZodiacForLocale } from "./lifetimeChartEngine";

interface LifetimeChartOverlayProps {
  profile: OracleProfile;
  locale: Locale;
  onClose: () => void;
}

export const LifetimeChartOverlay: React.FC<LifetimeChartOverlayProps> = ({
  profile,
  locale,
  onClose,
}) => {
  const analysis = useMemo(() => buildLifetimeChartAnalysis(profile, locale), [profile, locale]);
  const isEn = locale === "en";

  return (
    <View
      testID="oracle-lifetime-overlay"
      accessibilityLabel="oracle-lifetime-overlay"
      style={styles.overlayRoot}
    >
      <LinearGradient
        colors={["#07101f", "#0b182c", "#081220"]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Sticky Top Header */}
      <View style={styles.headerWrap}>
        <View style={styles.headerTopRow}>
          <View style={styles.badgePill}>
            <Sparkles size={11} color="#fde68a" />
            <Text style={styles.badgeText}>{pickLocale(locale, ORACLE_TEXT.lifetimeBadge)}</Text>
          </View>
          <TouchableOpacity
            testID="oracle-lifetime-close-btn"
            accessibilityLabel="oracle-lifetime-close-btn"
            accessibilityRole="button"
            onPress={onClose}
            style={styles.closeBtn}
          >
            <X size={16} color="#fde68a" />
          </TouchableOpacity>
        </View>

        <Text style={[styles.codexNameTitle, { color: "#fef3c7" }]}>{profile.fullName}</Text>
        <Text style={[styles.codexSubLine, { color: "#fcd34d" }]}>
          {analysis.napAmTitle} · {formatZodiacForLocale(profile.zodiacSign, profile.zodiacElement, locale)}
        </Text>
        <Text style={[styles.codexBirthLine, { color: "#cbd5e1" }]}>
          {isEn ? "Birth" : "Sinh"}: {profile.birthDate}
          {profile.birthTime ? ` · ${profile.birthTime}` : ""} ·{" "}
          {profile.gender === "female"
            ? isEn
              ? "Female (Yin)"
              : "Nữ (Âm)"
            : isEn
            ? "Male (Yang)"
            : "Nam (Dương)"}
        </Text>
        <View style={styles.dbSavedPill}>
          <Text style={styles.dbSavedText}>
            {analysis.savedInDb
              ? isEn
                ? `💾 Saved in DB · ${analysis.aiSource}`
                : `💾 Đã lưu cố định DB · ${analysis.aiSource}`
              : isEn
              ? `✦ ${analysis.aiSource}`
              : `✦ ${analysis.aiSource}`}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollBody}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
      >
        {/* I. NHẬT CHỦ & DỤNG THẦN */}
        <View style={[styles.card, styles.goldCard]}>
          <View style={styles.cardTitleRow}>
            <Crown size={15} color="#fde68a" />
            <Text style={styles.cardGoldTitle}>
              {isEn ? "I. CORE ARCHETYPE & FIVE-ELEMENT AXIS" : "I. NHẬT CHỦ & TRỤC DỤNG THẦN"}
            </Text>
          </View>
          <Text style={styles.highlightStatement}>{analysis.dayMasterTitle}</Text>
          <Text style={styles.strengthBadgeText}>{analysis.strengthLabel}</Text>
          <Text style={styles.bodyCopy}>{analysis.strengthNote}</Text>

          <View style={styles.chipsRow}>
            <View style={[styles.tagChip, styles.tagChipEmerald]}>
              <Text style={styles.tagChipLabel}>
                {isEn ? "Core Boost Element" : "Dụng Thần"}
              </Text>
              <Text style={[styles.tagChipVal, { color: "#6ee7b7" }]}>
                {analysis.usefulElementsLabel}
              </Text>
            </View>
            <View style={[styles.tagChip, styles.tagChipAmber]}>
              <Text style={styles.tagChipLabel}>
                {isEn ? "Ally Element" : "Hỷ Thần"}
              </Text>
              <Text style={[styles.tagChipVal, { color: "#fde68a" }]}>
                {analysis.joyElementLabel}
              </Text>
            </View>
            <View style={[styles.tagChip, styles.tagChipRose]}>
              <Text style={styles.tagChipLabel}>
                {isEn ? "Balance Carefully" : "Kỵ Thần"}
              </Text>
              <Text style={[styles.tagChipVal, { color: "#fda4af" }]}>
                {analysis.avoidElementLabel}
              </Text>
            </View>
          </View>
        </View>

        {/* II. BẢNG MỆNH BÀN TỨ TRỤ & THẬP THẦN */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Sparkles size={15} color="#fcd34d" />
            <Text style={styles.cardGoldTitle}>
              {isEn ? "II. FOUR-PILLAR ARCHETYPE MATRIX" : "II. BẢNG TỨ TRỤ & THẬP THẦN CHI TIẾT"}
            </Text>
          </View>

          <View style={styles.pillarsTable}>
            {analysis.pillars.map((p) => (
              <View
                key={p.key}
                style={[styles.pillarDetailBox, p.isDayMaster && styles.pillarDayMasterBox]}
              >
                <Text style={[styles.pillarHead, p.isDayMaster && { color: "#fde68a" }]}>
                  {p.pillarLabel}
                </Text>
                <View style={styles.pillarStemsRow}>
                  <View style={styles.stemPill}>
                    <Text style={styles.stemCanText}>{p.stem}</Text>
                    <Text style={styles.stemSubText}>{p.stemElement}</Text>
                  </View>
                  <View style={styles.stemPill}>
                    <Text style={styles.stemChiText}>{p.branch}</Text>
                    <Text style={styles.stemSubText}>{p.branchElement}</Text>
                  </View>
                </View>
                <View style={styles.tenGodBanner}>
                  <Text style={styles.tenGodText}>{p.tenGod}</Text>
                </View>
                <Text style={styles.pillarMeaning}>{p.roleMeaning}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* III. BIỂU ĐỒ NGŨ HÀNH BẢN MỆNH */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Flame size={15} color="#38bdf8" />
            <Text style={[styles.cardGoldTitle, { color: "#7dd3fc" }]}>
              {isEn ? "III. FIVE ELEMENTS CHART BALANCE" : "III. CÂN BẰNG NGŨ HÀNH BẢN MỆNH"}
            </Text>
          </View>

          <View style={styles.barsWrap}>
            {analysis.elementBalance.map((row) => (
              <View key={row.element} style={styles.barRow}>
                <View style={styles.barLabelCol}>
                  <View style={[styles.elDot, { backgroundColor: row.color }]} />
                  <Text style={styles.barLabelText}>{row.label}</Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${row.percent}%`, backgroundColor: row.color },
                    ]}
                  />
                </View>
                <View style={styles.barStatCol}>
                  <Text style={styles.barPctText}>{row.percent}%</Text>
                  <Text
                    style={[
                      styles.barStatusText,
                      row.status === "strong"
                        ? { color: "#fde68a" }
                        : row.status === "weak"
                        ? { color: "#fda4af" }
                        : { color: "#6ee7b7" },
                    ]}
                  >
                    {row.statusLabel}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={styles.insightNote}>{analysis.dominantElementSummary}</Text>
        </View>

        {/* IV. NẠP ÂM & GIAO THOA CUNG HOÀNG ĐẠO */}
        <View style={[styles.card, { borderColor: "rgba(245,158,11,0.45)" }]}>
          <View style={styles.cardTitleRow}>
            <ShieldCheck size={15} color="#fbbf24" />
            <Text style={styles.cardGoldTitle}>
              {isEn
                ? `IV. ARCHETYPE ESSENCE & ZODIAC FUSION · ${analysis.napAmTitle}`
                : `IV. CỐT CÁCH NẠP ÂM & CUNG HOÀNG ĐẠO · ${analysis.napAmTitle}`}
            </Text>
          </View>
          <Text style={styles.imageryQuote}>“{analysis.napAmImagery}”</Text>
          <Text style={styles.bodyCopy}>{analysis.napAmEssence}</Text>

          <View style={styles.subHighlightBox}>
            <Text style={styles.subBoxLabel}>
              {isEn ? "✨ East-West Temperament Fusion" : "✨ Giao Thoa Bát Tự & Hoàng Đạo"}
            </Text>
            <Text style={styles.bodyCopy}>{analysis.zodiacFusion}</Text>
          </View>

          <View style={[styles.subHighlightBox, { borderColor: "rgba(244,63,94,0.35)" }]}>
            <Text style={[styles.subBoxLabel, { color: "#fda4af" }]}>
              {isEn ? "🧭 Core Life Lesson" : "🧭 Bài Học Tu Thân Trọn Đời"}
            </Text>
            <Text style={styles.bodyCopy}>{analysis.napAmLesson}</Text>
          </View>
        </View>

        {/* V. SỰ NGHIỆP, TÀI LỘC & TÌNH DUYÊN TRỌN ĐỜI */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Briefcase size={15} color="#6ee7b7" />
            <Text style={[styles.cardGoldTitle, { color: "#6ee7b7" }]}>
              {isEn ? "V. CAREER, WEALTH & RELATIONSHIPS" : "V. SỰ NGHIỆP · TÀI LỘC · TÌNH DUYÊN TRỌN ĐỜI"}
            </Text>
          </View>

          <View style={styles.pillarTopicCard}>
            <View style={styles.topicHeader}>
              <Briefcase size={13} color="#fcd34d" />
              <Text style={styles.topicTitle}>
                {isEn ? "Career & Natural Calling" : "Công Danh & Sự Nghiệp"}
              </Text>
            </View>
            <Text style={styles.bodyCopy}>{analysis.careerAdvice}</Text>
          </View>

          <View style={styles.pillarTopicCard}>
            <View style={styles.topicHeader}>
              <Coins size={13} color="#fbbf24" />
              <Text style={styles.topicTitle}>
                {isEn ? "Wealth Accumulation Pattern" : "Tài Vận & Giữ Của"}
              </Text>
            </View>
            <Text style={styles.bodyCopy}>{analysis.wealthAdvice}</Text>
          </View>

          <View style={styles.pillarTopicCard}>
            <View style={styles.topicHeader}>
              <Heart size={13} color="#fb7185" />
              <Text style={[styles.topicTitle, { color: "#fda4af" }]}>
                {isEn ? "Love & Family Harmony" : "Gia Đạo & Tình Duyên"}
              </Text>
            </View>
            <Text style={styles.bodyCopy}>{analysis.loveAdvice}</Text>
          </View>

          <View style={[styles.pillarTopicCard, { borderColor: "rgba(16,185,129,0.32)" }]}>
            <View style={styles.topicHeader}>
              <ShieldCheck size={13} color="#34d399" />
              <Text style={[styles.topicTitle, { color: "#6ee7b7" }]}>
                {isEn ? "Lifelong Health & Constitution" : "Sức Khỏe & Tạng Phủ Trọn Đời"}
              </Text>
            </View>
            <Text style={styles.bodyCopy}>{analysis.healthAdvice}</Text>
          </View>

          <View style={[styles.pillarTopicCard, { borderColor: "rgba(244,63,94,0.4)", backgroundColor: "rgba(69,10,26,0.22)" }]}>
            <View style={styles.topicHeader}>
              <Flame size={13} color="#fda4af" />
              <Text style={[styles.topicTitle, { color: "#fda4af" }]}>
                {isEn ? "Lifelong Warnings & Turning Points" : "Vận Hạn & Điều Cần Đề Phòng Trọn Đời"}
              </Text>
            </View>
            <Text style={styles.bodyCopy}>{analysis.vanHanCanLuuY}</Text>
          </View>

          <View style={[styles.pillarTopicCard, { borderColor: "rgba(245,158,11,0.38)" }]}>
            <View style={styles.topicHeader}>
              <Crown size={13} color="#fde68a" />
              <Text style={styles.topicTitle}>
                {isEn ? "Sage's Lifelong Counsel" : "Lời Dặn Tu Thân Cốt Lõi"}
              </Text>
            </View>
            <Text style={[styles.bodyCopy, { fontStyle: "italic", color: "#fef3c7" }]}>
              “{analysis.loiKhuyenTuThan}”
            </Text>
          </View>

          {/* Tam Hop / Luc Hop / Xung */}
          <View style={styles.affinityBox}>
            <Text style={styles.affinityMeta}>{analysis.animalSummary}</Text>
            <View style={styles.affinityRow}>
              <View style={styles.affinityCell}>
                <Text style={styles.affinityLabel}>
                  {isEn ? "Chinese Zodiac Triad" : "Tam Hợp Quý Nhân"}
                </Text>
                <Text style={[styles.affinityVal, { color: "#6ee7b7" }]}>
                  {analysis.tamHopLabel}
                </Text>
              </View>
              <View style={styles.affinityCell}>
                <Text style={styles.affinityLabel}>
                  {isEn ? "Closest Animal Ally" : "Lục Hợp Tri Kỷ"}
                </Text>
                <Text style={[styles.affinityVal, { color: "#fde68a" }]}>
                  {analysis.lucHopLabel}
                </Text>
              </View>
              <View style={styles.affinityCell}>
                <Text style={styles.affinityLabel}>
                  {isEn ? "Keep Mindful Space" : "Tuổi Cần Hòa Giải"}
                </Text>
                <Text style={[styles.affinityVal, { color: "#fda4af" }]}>
                  {analysis.xungLabel}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* VI. CHU KỲ ĐẠI VẬN 10 NĂM TRỌN ĐỜI */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <TrendingUp size={15} color="#fde68a" />
            <Text style={styles.cardGoldTitle}>
              {isEn ? "VI. 10-YEAR LIFE CHAPTERS" : "VI. BIỂU ĐỒ ĐẠI VẬN 10 NĂM TRỌN ĐỜI"}
            </Text>
          </View>

          <View style={styles.decadesList}>
            {analysis.decades.map((d) => (
              <View
                key={d.index}
                style={[
                  styles.decadeItem,
                  d.isCurrent && styles.decadeCurrentItem,
                ]}
              >
                <View style={styles.decadeTopRow}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.decadeTitleLine}>
                      <Text style={styles.decadeCanChi}>
                        {d.index}. {d.canChi}
                      </Text>
                      <Text style={styles.decadeElement}>({d.element})</Text>
                      {d.isCurrent && (
                        <View style={styles.currentBadge}>
                          <Text style={styles.currentBadgeText}>
                            {isEn ? "CURRENT" : "ĐANG VẬN NÀY"}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.decadeAgeYear}>
                      {d.ageRange} · {d.yearRange}
                    </Text>
                    {d.stageTitle ? (
                      <Text style={styles.decadeStageTitle}>{d.stageTitle}</Text>
                    ) : null}
                  </View>

                  <View
                    style={[
                      styles.decadeToneBadge,
                      d.tone === "auspicious"
                        ? styles.toneAuspicious
                        : d.tone === "tempering"
                        ? styles.toneTempering
                        : styles.toneSteady,
                    ]}
                  >
                    <Text
                      style={[
                        styles.decadeToneText,
                        d.tone === "auspicious"
                          ? { color: "#6ee7b7" }
                          : d.tone === "tempering"
                          ? { color: "#fda4af" }
                          : { color: "#fde68a" },
                      ]}
                    >
                      {d.ratingLabel}
                    </Text>
                  </View>
                </View>

                <Text style={styles.decadeSummary}>{d.summary}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* VII. CẨM NANG PHONG THỦY & DƯỠNG SINH HỘ MỆNH */}
        <View style={[styles.card, { borderColor: "rgba(6,182,212,0.45)" }]}>
          <View style={styles.cardTitleRow}>
            <Compass size={15} color="#67e8f9" />
            <Text style={[styles.cardGoldTitle, { color: "#67e8f9" }]}>
              {isEn ? "VII. LIFELONG FENG SHUI & WELLNESS" : "VII. CẨM NANG HỘ MỆNH & DƯỠNG SINH TRỌN ĐỜI"}
            </Text>
          </View>

          <View style={styles.fengGrid}>
            <View style={styles.fengItem}>
              <Text style={styles.fengLabel}>
                {isEn ? "🧭 Favorable Directions" : "🧭 Phương hướng vượng khí"}
              </Text>
              <Text style={styles.fengVal}>{analysis.fengShui.directions}</Text>
            </View>
            <View style={styles.fengItem}>
              <Text style={styles.fengLabel}>
                {isEn ? "🔢 Lucky Numbers" : "🔢 Con số may mắn"}
              </Text>
              <Text style={styles.fengVal}>{analysis.fengShui.numbers}</Text>
            </View>
          </View>

          <View style={styles.fengFullRow}>
            <Text style={styles.fengLabel}>
              {isEn ? "🎨 Guardian Colors vs. Colors to Moderate" : "🎨 Màu sắc hộ mệnh & Màu nên tiết chế"}
            </Text>
            <Text style={styles.bodyCopy}>
              {isEn ? "Favor: " : "Hợp mệnh: "}
              <Text style={{ color: "#6ee7b7", fontWeight: "700" }}>
                {analysis.fengShui.colors}
              </Text>
              {"  |  "}
              {isEn ? "Moderate: " : "Tiết chế: "}
              <Text style={{ color: "#fda4af", fontWeight: "700" }}>
                {analysis.fengShui.avoidColors}
              </Text>
            </Text>
          </View>

          <View style={styles.fengFullRow}>
            <Text style={styles.fengLabel}>
              {isEn ? "🪷 Supportive Materials & Workspace Anchors" : "🪷 Chất liệu & Vật phẩm đồng hành"}
            </Text>
            <Text style={styles.bodyCopy}>{analysis.fengShui.items}</Text>
          </View>

          <View style={styles.fengFullRow}>
            <Text style={[styles.fengLabel, { color: "#6ee7b7" }]}>
              {isEn ? "🌿 Lifelong Constitutional Habit" : "🌿 Thói quen Dưỡng Sinh suốt đời"}
            </Text>
            <Text style={styles.bodyCopy}>{analysis.fengShui.organHabit}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Sticky Close Button */}
      <View style={styles.footerWrap}>
        <TouchableOpacity
          testID="oracle-lifetime-return-btn"
          accessibilityLabel="oracle-lifetime-return-btn"
          accessibilityRole="button"
          onPress={onClose}
        >
          <LinearGradient
            colors={["#fde047", "#f59e0b", "#d97706"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.returnBtn}
          >
            <Text style={styles.returnBtnText}>
              {pickLocale(locale, ORACLE_TEXT.lifetimeCloseBtn)}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 85,
    backgroundColor: "#07101f",
  },
  headerWrap: {
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(212,175,55,0.45)",
    backgroundColor: "#091323",
    zIndex: 5,
    gap: 4,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(245,158,11,0.16)",
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.5)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: {
    color: "#fde68a",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  codexNameTitle: {
    color: "#fef3c7",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 2,
  },
  codexSubLine: {
    color: "#fcd34d",
    fontSize: 12.5,
    fontWeight: "700",
  },
  codexBirthLine: {
    color: "#cbd5e1",
    fontSize: 11.5,
  },
  dbSavedPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(6, 78, 59, 0.38)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.45)",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    marginTop: 2,
  },
  dbSavedText: {
    color: "#6ee7b7",
    fontSize: 10.5,
    fontWeight: "800",
  },
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    padding: 12,
    paddingBottom: 20,
    gap: 12,
  },
  card: {
    backgroundColor: "rgba(11, 22, 38, 0.94)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1e3a5f",
    padding: 12,
    gap: 8,
  },
  goldCard: {
    borderColor: "rgba(212,175,55,0.55)",
    backgroundColor: "rgba(15, 27, 46, 0.96)",
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148,163,184,0.16)",
    paddingBottom: 6,
  },
  cardGoldTitle: {
    color: "#fde68a",
    fontSize: 12.5,
    fontWeight: "900",
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  highlightStatement: {
    color: "#fef08a",
    fontSize: 13.5,
    fontWeight: "800",
  },
  strengthBadgeText: {
    color: "#6ee7b7",
    fontSize: 12,
    fontWeight: "800",
  },
  bodyCopy: {
    color: "#e2e8f0",
    fontSize: 12.5,
    lineHeight: 18.5,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 2,
  },
  tagChip: {
    flexGrow: 1,
    minWidth: "29%",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 2,
  },
  tagChipEmerald: {
    backgroundColor: "rgba(6,78,59,0.35)",
    borderColor: "rgba(16,185,129,0.45)",
  },
  tagChipAmber: {
    backgroundColor: "rgba(120,53,15,0.32)",
    borderColor: "rgba(245,158,11,0.45)",
  },
  tagChipRose: {
    backgroundColor: "rgba(136,19,55,0.28)",
    borderColor: "rgba(244,63,94,0.45)",
  },
  tagChipLabel: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "700",
  },
  tagChipVal: {
    fontSize: 12.5,
    fontWeight: "900",
  },
  pillarsTable: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pillarDetailBox: {
    width: "48.5%",
    flexGrow: 1,
    backgroundColor: "#081221",
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#1e3a5f",
    padding: 9,
    gap: 6,
  },
  pillarDayMasterBox: {
    borderColor: "#d4af37",
    backgroundColor: "rgba(38, 28, 12, 0.55)",
  },
  pillarHead: {
    color: "#94a3b8",
    fontSize: 10.5,
    fontWeight: "800",
    textAlign: "center",
  },
  pillarStemsRow: {
    flexDirection: "row",
    gap: 6,
  },
  stemPill: {
    flex: 1,
    backgroundColor: "#0f2036",
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 4,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.18)",
  },
  stemCanText: {
    color: "#fde68a",
    fontSize: 14,
    fontWeight: "900",
  },
  stemChiText: {
    color: "#bae6fd",
    fontSize: 14,
    fontWeight: "900",
  },
  stemSubText: {
    color: "#94a3b8",
    fontSize: 9.5,
    marginTop: 1,
    textAlign: "center",
  },
  tenGodBanner: {
    backgroundColor: "rgba(212,175,55,0.14)",
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  tenGodText: {
    color: "#fcd34d",
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },
  pillarMeaning: {
    color: "#cbd5e1",
    fontSize: 10.5,
    lineHeight: 14.5,
    textAlign: "center",
  },
  barsWrap: {
    gap: 8,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  barLabelCol: {
    width: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  elDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  barLabelText: {
    color: "#f1f5f9",
    fontSize: 12,
    fontWeight: "800",
  },
  barTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    backgroundColor: "#0a1423",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.2)",
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 999,
  },
  barStatCol: {
    width: 88,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },
  barPctText: {
    color: "#e2e8f0",
    fontSize: 11.5,
    fontWeight: "800",
  },
  barStatusText: {
    fontSize: 10.5,
    fontWeight: "800",
  },
  insightNote: {
    color: "#bae6fd",
    fontSize: 12,
    lineHeight: 17.5,
    backgroundColor: "rgba(14,116,144,0.16)",
    borderRadius: 8,
    padding: 8,
  },
  imageryQuote: {
    color: "#fef08a",
    fontSize: 12.5,
    fontStyle: "italic",
    fontWeight: "700",
    lineHeight: 18.5,
    backgroundColor: "rgba(120,53,15,0.24)",
    borderLeftWidth: 3,
    borderLeftColor: "#f59e0b",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
  },
  subHighlightBox: {
    backgroundColor: "#091525",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.3)",
    padding: 9,
    gap: 4,
  },
  subBoxLabel: {
    color: "#7dd3fc",
    fontSize: 11.5,
    fontWeight: "800",
  },
  pillarTopicCard: {
    backgroundColor: "#081322",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.18)",
    padding: 10,
    gap: 4,
  },
  topicHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  topicTitle: {
    color: "#fde68a",
    fontSize: 12.5,
    fontWeight: "800",
  },
  affinityBox: {
    backgroundColor: "#0a1728",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.3)",
    padding: 9,
    gap: 7,
  },
  affinityMeta: {
    color: "#cbd5e1",
    fontSize: 11.5,
    fontWeight: "700",
  },
  affinityRow: {
    flexDirection: "row",
    gap: 6,
  },
  affinityCell: {
    flex: 1,
    backgroundColor: "#06101d",
    borderRadius: 8,
    padding: 7,
    gap: 2,
  },
  affinityLabel: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "700",
  },
  affinityVal: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  decadeStageTitle: {
    color: "#fcd34d",
    fontSize: 11.5,
    fontWeight: "800",
    marginTop: 3,
  },
  decadesList: {
    gap: 8,
  },
  decadeItem: {
    backgroundColor: "#081221",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#1e3a5f",
    padding: 9,
    gap: 5,
  },
  decadeCurrentItem: {
    borderColor: "#fbbf24",
    backgroundColor: "rgba(120, 53, 15, 0.28)",
  },
  decadeTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  decadeTitleLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  decadeCanChi: {
    color: "#fde68a",
    fontSize: 13.5,
    fontWeight: "900",
  },
  decadeElement: {
    color: "#94a3b8",
    fontSize: 11.5,
    fontWeight: "700",
  },
  currentBadge: {
    backgroundColor: "#f59e0b",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  currentBadgeText: {
    color: "#090d16",
    fontSize: 9.5,
    fontWeight: "900",
  },
  decadeAgeYear: {
    color: "#bae6fd",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 1,
  },
  decadeToneBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  toneAuspicious: {
    backgroundColor: "rgba(6,78,59,0.4)",
    borderColor: "rgba(16,185,129,0.45)",
  },
  toneSteady: {
    backgroundColor: "rgba(120,53,15,0.35)",
    borderColor: "rgba(245,158,11,0.45)",
  },
  toneTempering: {
    backgroundColor: "rgba(136,19,55,0.32)",
    borderColor: "rgba(244,63,94,0.4)",
  },
  decadeToneText: {
    fontSize: 10,
    fontWeight: "800",
  },
  decadeSummary: {
    color: "#e2e8f0",
    fontSize: 12,
    lineHeight: 17,
  },
  fengGrid: {
    flexDirection: "row",
    gap: 8,
  },
  fengItem: {
    flex: 1,
    backgroundColor: "#081423",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(6,182,212,0.28)",
    padding: 9,
    gap: 3,
  },
  fengFullRow: {
    backgroundColor: "#081423",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(6,182,212,0.22)",
    padding: 9,
    gap: 3,
  },
  fengLabel: {
    color: "#67e8f9",
    fontSize: 11.5,
    fontWeight: "800",
  },
  fengVal: {
    color: "#f8fafc",
    fontSize: 12.5,
    fontWeight: "800",
  },
  footerWrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(212,175,55,0.3)",
    backgroundColor: "rgba(8,17,31,0.98)",
  },
  returnBtn: {
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  returnBtnText: {
    color: "#090d16",
    fontSize: 12.5,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
});
