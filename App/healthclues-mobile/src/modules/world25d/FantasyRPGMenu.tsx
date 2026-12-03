import React, { useState, useRef, useEffect } from 'react';
import {
  Animated,
  DeviceEventEmitter,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { audioEngine } from './audioEngine';
import { useFirstLoopStep, setFirstLoopStep } from '../tour/firstLoopService';
import { useLocale } from '@/localization';
import {
  RPG_MENU_TEXT,
  RPG_MENU_UI,
  pickLocale,
} from '@/localization/worldAndScreens';

const iconBag = require('../../../assets/world25d/menu/bag.png');
const iconJourney = require('../../../assets/world25d/menu/journey.png');
const iconQuest = require('../../../assets/world25d/menu/quest.png');
const iconDetective = require('../../../assets/world25d/menu/detective.png');
const iconAccount = require('../../../assets/world25d/menu/account.png');
const iconHome = require('../../../assets/world25d/menu/home.png');

export interface MenuItemData {
  id: string;
  label: string;
  icon: any;
  infoTitle: string;
  infoDesc: string;
  badge?: string;
}

export const MENU_ITEMS: MenuItemData[] = [
  {
    id: 'bag',
    label: 'Túi đồ',
    icon: iconBag,
    infoTitle: '🎒 Túi Đồ Thám Hiểm',
    infoDesc: 'Đang chứa vật phẩm khám phá (Bình thảo dược, Thạch anh xanh, Cuộn bí kíp...).',
    badge: '8',
  },
  {
    id: 'journey',
    label: 'Hành trình',
    icon: iconJourney,
    infoTitle: '📖 Nhật Ký Hành Trình',
    infoDesc: 'Khám phá tiến độ các mục tiêu và lộ trình chăm sóc sức khỏe.',
  },
  {
    id: 'quest',
    label: 'Nhiệm vụ',
    icon: iconQuest,
    infoTitle: '📜 Bảng Nhiệm Vụ',
    infoDesc: 'Nhiệm vụ thám hiểm rèn luyện sức khỏe mỗi ngày.',
    badge: '3',
  },
  {
    id: 'detective',
    label: 'Phá án',
    icon: iconDetective,
    infoTitle: '🔍 Hồ Sơ Phá Án',
    infoDesc: 'Thu thập manh mối từ các cảnh giới để giải mã ca bệnh lâm sàng.',
  },
  {
    id: 'account',
    label: 'Tài khoản',
    icon: iconAccount,
    infoTitle: '👑 Hồ Sơ Thám Hiểm Giả',
    infoDesc: 'Xem thông tin cá nhân, huy hiệu danh dự và cấp độ thám hiểm.',
  },
  {
    id: 'home',
    label: 'Khu Vườn',
    icon: iconHome,
    infoTitle: '🏡 Về Khu Vườn',
    infoDesc: 'Đưa nhân vật quay về Khu Vườn thảo mộc của bạn.',
  },
];

interface FantasyRPGMenuProps {
  onSelectAction?: (itemId: string) => void;
  onNavigateInventory?: () => void;
  onNavigateJourney?: () => void;
  onNavigateQuest?: () => void;
  onOpenDetective?: () => void;
  onNavigateProfile?: () => void;
  onNavigateHome?: () => void;
  onToggleExpand?: (expanded: boolean) => void;
}

export function FantasyRPGMenu({
  onSelectAction,
  onNavigateInventory,
  onNavigateJourney,
  onNavigateQuest,
  onOpenDetective,
  onNavigateProfile,
  onNavigateHome,
  onToggleExpand,
}: FantasyRPGMenuProps) {
  const { locale } = useLocale();
  const firstLoopStep = useFirstLoopStep();
  const guidedTargetId =
    firstLoopStep === 'world_shortcut'
      ? 'journey'
      : firstLoopStep === 'checkin'
      ? 'quest'
      : null;
  const isGuidedShortcut = guidedTargetId !== null;
  // By default, the menu is 100% hidden so the entire screen is the game canvas!
  const [expanded, setExpanded] = useState(false);
  const [activeItem, setActiveItem] = useState<MenuItemData | null>(null);
  const [drawerHeight, setDrawerHeight] = useState(320);

  useEffect(() => {
    if (firstLoopStep === 'world_shortcut' || firstLoopStep === 'checkin' || firstLoopStep === 'oracle') {
      setExpanded(false);
    }
  }, [firstLoopStep]);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!isGuidedShortcut) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.12,
          duration: 750,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isGuidedShortcut, pulseAnim]);

  const getLocalizedItem = (item: MenuItemData): MenuItemData => {
    const entry = RPG_MENU_TEXT[item.id];
    if (!entry) return item;
    return {
      ...item,
      label: pickLocale(locale, entry.label),
      infoTitle: pickLocale(locale, entry.infoTitle),
      infoDesc: pickLocale(locale, entry.infoDesc),
    };
  };

  // Animated translateY for slide up/down:
  // 0 = fully expanded
  // drawerHeight = collapsed down (drawerFrame is 100% hidden off-screen, only the chevron handle pill is visible at the bottom)
  const animTranslateY = useRef(new Animated.Value(320)).current;

  useEffect(() => {
    Animated.timing(animTranslateY, {
      toValue: expanded ? 0 : drawerHeight,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    if (onToggleExpand) {
      onToggleExpand(expanded);
    }
    DeviceEventEmitter.emit('WORLD_SHORTCUT_MENU_EXPANDED', expanded);
  }, [expanded, drawerHeight, animTranslateY, onToggleExpand]);

  const toggleExpand = () => {
    try {
      audioEngine.playChime(expanded ? 440 : 587);
    } catch (_) {}
    setExpanded((prev) => !prev);
  };

  const handlePressItem = (item: MenuItemData) => {
    if (isGuidedShortcut && item.id !== guidedTargetId) {
      return;
    }
    try {
      audioEngine.playChime(659);
    } catch (_) {}
    setActiveItem(item);
    setExpanded(false);
    if (onSelectAction) onSelectAction(item.id);

    if (item.id === 'bag' && onNavigateInventory) {
      onNavigateInventory();
    } else if (item.id === 'journey' && onNavigateJourney) {
      if (isGuidedShortcut) {
        void setFirstLoopStep('journey_intro');
      }
      onNavigateJourney();
    } else if (item.id === 'quest' && onNavigateQuest) {
      onNavigateQuest();
    } else if (item.id === 'detective' && onOpenDetective) {
      onOpenDetective();
    } else if (item.id === 'account' && onNavigateProfile) {
      onNavigateProfile();
    } else if (item.id === 'home' && onNavigateHome) {
      onNavigateHome();
    }
  };

  return (
    <Animated.View
      testID="fantasy-rpg-menu"
      style={[
        styles.container,
        {
          transform: [{ translateY: animTranslateY }],
        },
      ]}
    >
      {isGuidedShortcut && !expanded && (
        <View
          pointerEvents="none"
          style={{
            backgroundColor: 'rgba(7, 23, 19, 0.94)',
            borderColor: '#fbbf24',
            borderWidth: 1.5,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 6,
            marginBottom: 8,
          }}
        >
          <Text style={{ color: '#fef08a', fontSize: 12.5, fontWeight: '800' }}>
            {locale === 'en' ? '👆 Tap Shortcuts to open!' : '👆 Chạm vào Lối tắt để mở!'}
          </Text>
        </View>
      )}
      {isGuidedShortcut && expanded && (
        <View
          pointerEvents="none"
          style={{
            backgroundColor: 'rgba(7, 23, 19, 0.94)',
            borderColor: '#fbbf24',
            borderWidth: 1.5,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 6,
            marginBottom: 6,
          }}
        >
          <Text style={{ color: '#fef08a', fontSize: 12.5, fontWeight: '800' }}>
            {guidedTargetId === 'quest'
              ? locale === 'en'
                ? '👆 Tap Quests to Check-in (+10 Coins)!'
                : '👆 Chạm vào Nhiệm Vụ để Check-in (+10 Xu)!'
              : locale === 'en'
              ? '👆 Tap Journey to begin!'
              : '👆 Chạm vào Hành Trình để bắt đầu!'}
          </Text>
        </View>
      )}

      {/* Floating Shortcut Label above the arrow so it is never clipped */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          expanded
            ? pickLocale(locale, RPG_MENU_UI.collapseA11y)
            : pickLocale(locale, RPG_MENU_UI.expandA11y)
        }
        onPress={toggleExpand}
        style={({ pressed }) => [
          styles.shortcutFloatBadge,
          isGuidedShortcut && !expanded && {
            borderColor: '#fde047',
            borderWidth: 2,
            shadowColor: '#fbbf24',
            shadowOpacity: 0.95,
            shadowRadius: 12,
          },
          pressed && styles.chevronPillPressed,
        ]}
      >
        {isGuidedShortcut && !expanded && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              inset: -8,
              borderRadius: 20,
              borderWidth: 2.5,
              borderColor: '#fde047',
              transform: [{ scale: pulseAnim }],
            }}
          />
        )}
        <Text style={styles.shortcutFloatText}>
          {expanded
            ? locale === 'en'
              ? 'Hide'
              : 'Thu gọn'
            : locale === 'en'
            ? 'Shortcuts'
            : 'Lối tắt'}
        </Text>
      </Pressable>

      {/* Top Header Arched Bar with Filigree and Chevron Button */}
      <View style={styles.topHeaderWrapper}>
        {/* Left Decorative Gold Wing */}
        <View style={styles.filigreeWingLeft}>
          <Text style={styles.filigreeText}>ᯓ ✦</Text>
          <View style={styles.filigreeLine} />
        </View>

        {/* Center Toggle Button Pill */}
        <Pressable
          testID="menu-toggle-button"
          accessibilityRole="button"
          accessibilityLabel={
            expanded
              ? pickLocale(locale, RPG_MENU_UI.collapseA11y)
              : pickLocale(locale, RPG_MENU_UI.expandA11y)
          }
          style={({ pressed }) => [
            styles.chevronPill,
            pressed && styles.chevronPillPressed,
          ]}
          onPress={toggleExpand}
        >
          <View style={styles.chevronPillInner}>
            <Text style={styles.chevronIcon}>{expanded ? 'ᐯ' : 'ᐱ'}</Text>
          </View>
        </Pressable>

        {/* Right Decorative Gold Wing */}
        <View style={styles.filigreeWingRight}>
          <View style={styles.filigreeLine} />
          <Text style={styles.filigreeText}>✦ ᯓ</Text>
        </View>
      </View>

      {/* Main Drawer Frame with Golden Arch Border */}
      <View
        style={styles.drawerFrame}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 100 && Math.abs(h - drawerHeight) > 2) {
            if (!expanded) {
              animTranslateY.setValue(h);
            }
            setDrawerHeight(h);
          }
        }}
      >
        {/* Inner Gold Inset Border */}
        <View style={styles.innerBorderTrim} pointerEvents="none" />

        {/* 6 Menu Items Grid (2 Rows x 3 Cols) */}
        <View style={styles.gridContainer}>
          {MENU_ITEMS.map((rawItem) => {
            const item = getLocalizedItem(rawItem);
            const isSelected = activeItem?.id === item.id;
            const isGuidedTarget = isGuidedShortcut && expanded && item.id === guidedTargetId;
            const isGuidedDimmed = isGuidedShortcut && expanded && item.id !== guidedTargetId;
            return (
              <Pressable
                key={item.id}
                testID={`menu-item-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [
                  styles.cardWrapper,
                  pressed && styles.cardPressed,
                  isSelected && styles.cardActive,
                  isGuidedDimmed && { opacity: 0.38 },
                  isGuidedTarget && {
                    borderColor: '#fde047',
                    borderWidth: 2.5,
                    shadowColor: '#fbbf24',
                    shadowOpacity: 0.95,
                    shadowRadius: 12,
                  },
                ]}
                onPress={() => handlePressItem(item)}
              >
                {isGuidedTarget && (
                  <Animated.View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      inset: -6,
                      borderRadius: 16,
                      borderWidth: 2.5,
                      borderColor: '#fde047',
                      transform: [{ scale: pulseAnim }],
                      zIndex: 20,
                    }}
                  />
                )}
                {/* Card Corner Chamfers / Decorative Notches */}
                <View style={[styles.cornerNotch, styles.cornerTL]} />
                <View style={[styles.cornerNotch, styles.cornerTR]} />
                <View style={[styles.cornerNotch, styles.cornerBL]} />
                <View style={[styles.cornerNotch, styles.cornerBR]} />

                {/* Optional notification badge */}
                {item.badge && (
                  <View style={styles.badgePill}>
                    <Text style={styles.badgeText}>{item.badge}</Text>
                  </View>
                )}

                {/* Extracted Icon */}
                <View style={styles.iconContainer}>
                  <Image
                    source={item.icon}
                    style={styles.iconImage}
                    resizeMode="contain"
                  />
                </View>

                {/* Gold Typography Label */}
                <Text numberOfLines={1} style={styles.cardLabel}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Bottom Filigree Star Ornament */}
        <View style={styles.bottomOrnament}>
          <View style={styles.ornamentLine} />
          <Text style={styles.ornamentStar}>✧ ✦ ✧</Text>
          <View style={styles.ornamentLine} />
        </View>
      </View>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 50,
    pointerEvents: 'box-none' as any,
  },
  topHeaderWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -8,
    zIndex: 52,
    width: '100%',
    maxWidth: 420,
    paddingHorizontal: 20,
  },
  filigreeWingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    paddingRight: 6,
  },
  filigreeWingRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 6,
    paddingLeft: 6,
  },
  filigreeText: {
    color: '#d4af37',
    fontSize: 11,
    opacity: 0.85,
    textShadowColor: 'rgba(212, 175, 55, 0.4)',
    textShadowRadius: 3,
  },
  filigreeLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#8d702d',
    opacity: 0.7,
  },
  chevronPill: {
    backgroundColor: '#0a232c',
    borderWidth: 1.5,
    borderColor: '#d2ab4e',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 4,
    shadowColor: '#d2ab4e',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 5,
    elevation: 6,
    cursor: 'pointer' as any,
  },
  chevronPillPressed: {
    backgroundColor: '#133a46',
    transform: [{ scale: 0.95 }],
  },
  shortcutFloatBadge: {
    backgroundColor: 'rgba(10, 35, 44, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(210, 171, 78, 0.75)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 2,
    marginBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 5,
    cursor: 'pointer' as any,
  },
  shortcutFloatText: {
    color: '#f8e6a0',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  chevronPillInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronIcon: {
    color: '#76f2e6',
    fontSize: 13,
    fontWeight: '900',
    marginTop: -1,
  },

  drawerFrame: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#071d24',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 2,
    borderColor: '#9d7c38',
    borderBottomWidth: 0,
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  innerBorderTrim: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.25)',
    borderBottomWidth: 0,
  },

  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    columnGap: 8,
    paddingTop: 4,
  },
  cardWrapper: {
    width: '31.5%',
    aspectRatio: 1.05,
    backgroundColor: '#0c2730',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#6b5428',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    position: 'relative',
    cursor: 'pointer' as any,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 3,
  },
  cardPressed: {
    transform: [{ scale: 0.94 }],
    backgroundColor: '#143845',
    borderColor: '#ffd978',
  },
  cardActive: {
    borderColor: '#e8c262',
    backgroundColor: '#10323d',
    shadowColor: '#ffd978',
    shadowOpacity: 0.5,
    shadowRadius: 6,
  },

  cornerNotch: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderColor: '#9d7c38',
  },
  cornerTL: { top: 2, left: 2, borderTopWidth: 1, borderLeftWidth: 1 },
  cornerTR: { top: 2, right: 2, borderTopWidth: 1, borderRightWidth: 1 },
  cornerBL: { bottom: 2, left: 2, borderBottomWidth: 1, borderLeftWidth: 1 },
  cornerBR: { bottom: 2, right: 2, borderBottomWidth: 1, borderRightWidth: 1 },

  badgePill: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#e63946',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: '#fff',
    zIndex: 2,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },

  iconContainer: {
    width: '100%',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconImage: {
    width: '82%',
    height: '82%',
  },
  cardLabel: {
    color: '#f0e5d0',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },

  bottomOrnament: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    gap: 8,
  },
  ornamentLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(212, 175, 55, 0.3)',
  },
  ornamentStar: {
    color: '#d4af37',
    fontSize: 11,
    letterSpacing: 2,
    opacity: 0.8,
  },

  infoToast: {
    position: 'absolute',
    top: -72,
    left: 16,
    right: 16,
    maxWidth: 400,
    alignSelf: 'center',
    backgroundColor: 'rgba(8, 26, 33, 0.96)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#d2ab4e',
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#ffd978',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 60,
  },
  infoToastContent: {
    flex: 1,
    paddingRight: 8,
  },
  infoToastTitle: {
    color: '#ffd978',
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  infoToastDesc: {
    color: '#e2e8f0',
    fontSize: 11,
    lineHeight: 15,
  },
  infoCloseBtn: {
    padding: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  infoCloseText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
});
