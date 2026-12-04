import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  DeviceEventEmitter,
  Easing,
  Image,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  worldMap,
  NormalizedPoint,
  MapAnchor,
  getRouteTo,
  getAnchorTitle,
  spine,
  worldNodes,
  worldEdges,
  PLAZA_BOUNDS,
  clampToPlaza,
} from './worldMapConfig';
import { GLBCharacter } from './GLBCharacter';
import { FlyingBirds } from './FlyingBirds';
import { WaterRipples } from './WaterRipples';
import { audioEngine } from './audioEngine';
import { FantasyRPGMenu } from './FantasyRPGMenu';
import { useFirstLoopStep, completeFirstLoop } from '@/modules/tour/firstLoopService';
import { useEconomy } from '@/modules/economy/useEconomy';
import { useLocale } from '@/localization';
import {
  AUDIO_STATE_EVENT,
  loadAudioSettings,
  playSfx,
  unlockAndStartBgm,
  updateAudioSettings,
} from '@/services/gameAudio';
import {
  WORLD_25D_LANDMARKS,
  WORLD_25D_UI,
  ORACLE_TEXT,
  pickLocale,
} from '@/localization/worldAndScreens';
import {
  ORACLE_STATE_EVENT,
  readCachedOracleReminder,
} from '@/modules/oracle/oracleService';

const background = require('../../../assets/world25d/fantasy-world.png');
const walkCycle = require('../../../assets/world25d/adventurer-walk-cycle.webp');

const tones: Record<string, string> = {
  gold: '#ffd978',
  violet: '#c7a4ff',
  blue: '#8fb7ff',
  green: '#8fe2ad',
  cyan: '#76f2e6',
  rose: '#ffb1d1',
};

export const landmarkDetails: Record<
  string,
  {
    icon: string;
    subtitle: string;
    description: string;
    toneFreq: number;
    glowColor: string;
  }
> = {
  village: {
    icon: '⛩️',
    subtitle: 'Khu vườn',
    description: 'Lối vào khu vườn riêng của bạn',
    toneFreq: 440.0,
    glowColor: '#ffd978',
  },
  quest: {
    icon: '🔍',
    subtitle: 'Nhà Phá Án',
    description: 'Thu thập manh mối và giải mã các hồ sơ sức khỏe bí ẩn',
    toneFreq: 493.88,
    glowColor: '#c7a4ff',
  },
  knowledge: {
    icon: '📖',
    subtitle: 'Thiên Truyện Các',
    description: 'Thư viện vòm chứa kho tàng tri thức sức khỏe cổ truyền',
    toneFreq: 523.25,
    glowColor: '#8fb7ff',
  },
  herbs: {
    icon: '🌿',
    subtitle: 'Vườn Thảo Mộc',
    description: 'Nhà kính ươm trồng và thu thập dược liệu tự nhiên',
    toneFreq: 587.33,
    glowColor: '#8fe2ad',
  },
  sound: {
    icon: '🔔',
    subtitle: 'Đình Âm Thanh',
    description: 'Thủy đình cộng hưởng âm ba thư giãn tĩnh tâm ngắm trăng',
    toneFreq: 659.25,
    glowColor: '#76f2e6',
  },
  meditation: {
    icon: '🧘',
    subtitle: 'Điện Thiền Định',
    description: 'Đài thiền trên mây giúp cân bằng thân tâm trí',
    toneFreq: 783.99,
    glowColor: '#ffb1d1',
  },
  oracle: {
    icon: '🪶',
    subtitle: 'Cổng Thiên Cơ Các',
    description: 'Cánh cổng linh quang dẫn vào điện Bạch Hạc Tiên Sinh',
    toneFreq: 698.46,
    glowColor: '#fde68a',
  },
};

type ImageFrame = { width: number; height: number; left: number; top: number };

function pointStyle(point: NormalizedPoint, imageFrame: ImageFrame) {
  return {
    left: imageFrame.left + point.x * imageFrame.width,
    top: imageFrame.top + point.y * imageFrame.height,
  };
}

/**
 * 2.5D Isometric Perspective Depth Scaling:
 * Y in [0.16, 0.78]:
 * At foreground bottom (Plaza, Y ~ 0.77): depthFactor = 1.05x (large, close to camera).
 * At midground (Crossroads/Greenhouse/Bridge, Y ~ 0.45 - 0.55): depthFactor ~ 0.70x.
 * At distant background (High mountain peak shrine, Y ~ 0.18): depthFactor = 0.44x (small, far in distance).
 */
function getPerspectiveDepthScale(normalizedY: number, baseScale: number): number {
  const t = Math.max(0, Math.min(1, (normalizedY - 0.16) / (0.78 - 0.16)));
  const depthFactor = 0.44 + 0.61 * Math.pow(t, 0.88);
  return baseScale * depthFactor;
}

const defaultWaypoints = worldMap.waypoints;
type WalkState = 'idle' | 'walking' | 'arrived';

const ISLAND_MYSTERY_GUIDE: {
  id: string;
  icon: string;
  image: any;
  badgeVi: string;
  badgeEn: string;
  titleVi: string;
  titleEn: string;
  loreVi: string;
  loreEn: string;
}[] = [
  {
    id: 'oracle',
    icon: '🪶',
    image: require('../../../assets/world25d/landmarks/oracle.png'),
    badgeVi: 'HUYỀN CƠ & VẬN NHỊP',
    badgeEn: 'COSMIC RHYTHM',
    titleVi: 'Thiên Cơ Các',
    titleEn: 'Oracle Pavilion',
    loreVi:
      'Nơi Bạch Hạc Tiên Sinh ẩn cư — bậc kỳ nhân "trên thông thiên văn, dưới tường địa lý". Bước qua cổng linh quang, Tiên Sinh sẽ soi chiếu Thiên Can – Địa Chi, giải mã nhịp sinh học và tiết lộ những cơ duyên ẩn giấu trong lá số của riêng bạn.',
    loreEn:
      'Home of Master White Crane, sage of astronomy and earth rhythms. Step through the spirit gate to unveil your personal biorhythm and hidden chart insights.',
  },
  {
    id: 'quest',
    icon: '🔍',
    image: require('../../../assets/world25d/landmarks/quest.png'),
    badgeVi: 'HỒ SƠ BÍ ẨN',
    badgeEn: 'MYSTERY ARCHIVE',
    titleVi: 'Nhà Phá Án',
    titleEn: 'Detective House',
    loreVi:
      'Nơi lưu giữ những hồ sơ sức khỏe ly kỳ chưa có lời giải. Bạn sẽ lần theo từng manh mối nhỏ bé trong sinh hoạt hằng ngày để bóc tách căn nguyên ẩn sau mỗi bí ẩn.',
    loreEn:
      'An archive of unsolved wellness mysteries. Gather subtle clues from daily life and uncover the hidden root behind every case.',
  },
  {
    id: 'knowledge',
    icon: '📖',
    image: require('../../../assets/world25d/landmarks/knowledge.png'),
    badgeVi: 'CỔ THƯ DƯỠNG SINH',
    badgeEn: 'ANCIENT LORE',
    titleVi: 'Thiên Truyện Các',
    titleEn: 'Story Pavilion',
    loreVi:
      'Tòa thư viện vòm cổ kính cất giữ những trang kinh nghiệm dưỡng sinh phương Đông và giai thoại ngàn năm, giúp bạn thấu hiểu cơ thể theo góc nhìn sâu sắc mà gần gũi.',
    loreEn:
      'A vaulted sanctuary preserving timeless Eastern wellness lore and stories that illuminate how mind and body resonate.',
  },
  {
    id: 'herbs',
    icon: '🌿',
    image: require('../../../assets/world25d/landmarks/herbs.png'),
    badgeVi: 'LINH THẢO TỰ NHIÊN',
    badgeEn: 'HERBAL SANCTUARY',
    titleVi: 'Vườn Thảo Mộc',
    titleEn: 'Herbal Garden',
    loreVi:
      'Nhà kính ngập tràn hương thảo mộc quý. Mỗi mầm lá bạn vun trồng không chỉ tô điểm cho đảo mà còn ẩn chứa những tri thức thú vị về dược tính tự nhiên.',
    loreEn:
      'A sunlit greenhouse of rare botanicals. Every leaf you nurture reveals traditional knowledge about natural remedies.',
  },
  {
    id: 'sound',
    icon: '🔔',
    image: require('../../../assets/world25d/landmarks/sound.png'),
    badgeVi: 'CỘNG HƯỞNG TĨNH TÂM',
    badgeEn: 'SOUND RESONANCE',
    titleVi: 'Đình Âm Thanh',
    titleEn: 'Sound Pavilion',
    loreVi:
      'Thủy đình soi bóng trăng giữa mặt hồ tĩnh lặng. Những tần số chuông ngân và âm thanh tự nhiên tại đây sẽ gột rửa mệt mỏi, đưa tâm trí trở về trạng thái an yên.',
    loreEn:
      'A moonlit pavilion over calm waters where soothing frequencies wash away tension and restore inner stillness.',
  },
  {
    id: 'meditation',
    icon: '🧘',
    image: require('../../../assets/world25d/landmarks/meditation.png'),
    badgeVi: 'CÂN BẰNG THÂN TÂM',
    badgeEn: 'BREATH & STILLNESS',
    titleVi: 'Điện Thiền Định',
    titleEn: 'Meditation Hall',
    loreVi:
      'Đài mây thanh tịnh trên cao — nơi chỉ vài phút điều hòa hơi thở sâu cũng đủ đánh thức nguồn năng lượng dịu êm bên trong bạn.',
    loreEn:
      'A serene cloud-top terrace where a few mindful breaths awaken calm energy within.',
  },
  {
    id: 'village',
    icon: '⛩️',
    image: require('../../../assets/world25d/landmarks/village.png'),
    badgeVi: 'TỔ ẤM RIÊNG TƯ',
    badgeEn: 'YOUR SANCTUARY',
    titleVi: 'Khu Vườn Riêng',
    titleEn: 'Private Garden',
    loreVi:
      'Mảnh đất bình yên thuộc về riêng bạn. Dùng số Xu kiếm được để trang trí, mở khóa vật phẩm và biến nơi đây thành chốn nghỉ ngơi ấm áp nhất.',
    loreEn:
      'Your own peaceful sanctuary. Spend earned Coins to decorate and shape a cozy haven of your own.',
  },
];

export interface World25DCanvasProps {
  onOpenHerbalGarden?: () => void;
  exp?: number;
  level?: number;
  onOpenSoundGarden?: () => void;
  onOpenZenBreath?: () => void;
  onOpenBodyScience?: () => void;
  onOpenRoadmap?: () => void;
  onOpenDetective?: () => void;
  onOpenOracle?: () => void;
  onNavigateInventory?: () => void;
  onNavigateJourney?: () => void;
  onNavigateQuest?: () => void;
  onNavigateProfile?: () => void;
  onNavigateHome?: () => void;
}

export function World25DCanvas({
  exp: expProp,
  level: levelProp,
  onOpenHerbalGarden,
  onOpenSoundGarden,
  onOpenZenBreath,
  onOpenBodyScience,
  onOpenRoadmap,
  onOpenDetective,
  onOpenOracle,
  onNavigateInventory,
  onNavigateJourney,
  onNavigateQuest,
  onNavigateProfile,
  onNavigateHome,
}: World25DCanvasProps) {
  const { locale } = useLocale();
  const firstLoopStep = useFirstLoopStep();
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const { coins, exp, level } = useEconomy();
  const playerLevel = levelProp ?? level ?? 1;
  const playerExp = expProp ?? exp ?? 50;
  const playerCoins = coins ?? 100;
  const [showWaypoints, setShowWaypoints] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<string>('plaza');
  const currentLocationRef = useRef<string>('plaza');
  const [selectedAnchor, setSelectedAnchor] = useState<string>('sound');
  const [walkState, setWalkState] = useState<WalkState>('idle');
  const walkStateRef = useRef<WalkState>('idle');
  const [notice, setNotice] = useState('');
  const [position, setPosition] = useState<NormalizedPoint>(defaultWaypoints[0]);
  const [facingAngle, setFacingAngle] = useState<number>(0);
  const [activeRoute, setActiveRoute] = useState<NormalizedPoint[]>([]);
  const [clickTarget, setClickTarget] = useState<NormalizedPoint | null>(null);
  const [menuExpanded, setMenuExpanded] = useState(false);
  const [oracleClaimedToday, setOracleClaimedToday] = useState(false);

  useEffect(() => {
    let active = true;
    void readCachedOracleReminder().then((res) => {
      if (active) setOracleClaimedToday(Boolean(res.dailyRewardClaimed));
    });
    const oracleSub = DeviceEventEmitter.addListener(
      ORACLE_STATE_EVENT,
      (payload: { dailyRewardClaimed?: boolean }) => {
        if (active && typeof payload?.dailyRewardClaimed === 'boolean') {
          setOracleClaimedToday(payload.dailyRewardClaimed);
        }
      }
    );
    return () => {
      active = false;
      oracleSub.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const syncAudioState = (next: { muted: boolean }) => {
      if (!active) return;
      setMuted(next.muted);
      audioEngine.setMuted(next.muted);
    };
    void loadAudioSettings().then(syncAudioState);
    const subscription = DeviceEventEmitter.addListener(AUDIO_STATE_EVENT, syncAudioState);
    return () => {
      active = false;
      subscription.remove();
      audioEngine.stopFootsteps();
    };
  }, []);

  const progress = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const portalSpinAnim = useRef(new Animated.Value(0)).current;
  const reticleAnim = useRef(new Animated.Value(0)).current;
  const lumiBreathAnim = useRef(new Animated.Value(0)).current;
  const mysteryScrollX = useRef(new Animated.Value(0)).current;
  const mysteryCarouselRef = useRef<ScrollView>(null);
  const { width: windowWidth } = useWindowDimensions();
  const [mysterySlideIndex, setMysterySlideIndex] = useState(0);
  const [mysteryViewportWidth, setMysteryViewportWidth] = useState(() =>
    Math.min(440, Math.max(280, windowWidth - 24))
  );

  useEffect(() => {
    if (firstLoopStep === 'oracle') {
      setMenuExpanded(false);
    }
  }, [firstLoopStep]);

  useEffect(() => {
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(lumiBreathAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(lumiBreathAnim, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    breathLoop.start();
    return () => breathLoop.stop();
  }, [lumiBreathAnim]);

  const goToMysterySlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(ISLAND_MYSTERY_GUIDE.length - 1, nextIdx));
    setMysterySlideIndex(clamped);
    const cardW = Math.max(240, mysteryViewportWidth - 28);
    const stepW = cardW + 12;
    (mysteryCarouselRef.current as any)?.scrollTo?.({ x: clamped * stepW, animated: true });
  };

  const moving = walkState === 'walking';
  const getLandmarkMeta = (id: string) => {
    const base = landmarkDetails[id];
    const localized = WORLD_25D_LANDMARKS[id];
    if (!base) return null;
    return {
      ...base,
      subtitle: localized ? pickLocale(locale, localized.subtitle) : base.subtitle,
      description: localized ? pickLocale(locale, localized.description) : base.description,
    };
  };
  const selectedMeta = getLandmarkMeta(selectedAnchor);

  const message =
    notice ||
    (moving
      ? selectedMeta
        ? WORLD_25D_UI.walkingToLandmark(selectedMeta.subtitle, locale)
        : pickLocale(locale, WORLD_25D_UI.walkingToPlaza)
      : walkState === 'arrived'
      ? selectedMeta && currentLocation === selectedAnchor
        ? WORLD_25D_UI.arrivedLandmark(selectedMeta.subtitle, locale)
        : currentLocation === 'plaza' && !selectedAnchor
        ? pickLocale(locale, WORLD_25D_UI.arrivedPlaza)
        : pickLocale(locale, WORLD_25D_UI.defaultHint)
      : pickLocale(locale, WORLD_25D_UI.defaultHint));

  // Pulsing animation for active pin aura
  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );
    pulseLoop.start();
    const spinLoop = Animated.loop(
      Animated.timing(portalSpinAnim, {
        toValue: 1,
        duration: 5200,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    spinLoop.start();
    return () => {
      pulseLoop.stop();
      spinLoop.stop();
    };
  }, [pulseAnim, portalSpinAnim]);

  const imageFrame = useMemo(() => {
    if (stage.width === 0 || stage.height === 0) {
      return { width: 0, height: 0, left: 0, top: 0 };
    }
    // Mobile full-bleed cover scale: artwork fills 100% of the mobile frame with ZERO black voids!
    const scale = Math.max(stage.width / 768, stage.height / 1365);
    const width = 768 * scale;
    const height = 1365 * scale;
    return {
      width,
      height,
      left: (stage.width - width) / 2,
      top: (stage.height - height) / 2,
    };
  }, [stage]);

  const onStageLayout = ({
    nativeEvent: {
      layout: { width, height },
    },
  }: LayoutChangeEvent) => {
    setStage((current) =>
      current.width === width && current.height === height ? current : { width, height }
    );
  };

  const handleToggleSound = async () => {
    const isNowMuted = !muted;
    audioEngine.setMuted(isNowMuted);
    setMuted(isNowMuted);
    await updateAudioSettings({ muted: isNowMuted });
    if (!isNowMuted) {
      await unlockAndStartBgm();
      await playSfx('tap');
      audioEngine.playClick(600);
      audioEngine.startAmbient();
    }
  };

  const openLandmarkModal = (landmarkId: string) => {
    try {
      audioEngine.playClick(659);
    } catch (_) {}
    if (landmarkId === 'herbs' && onOpenHerbalGarden) {
      onOpenHerbalGarden();
    } else if (landmarkId === 'sound' && onOpenSoundGarden) {
      onOpenSoundGarden();
    } else if (landmarkId === 'meditation' && onOpenZenBreath) {
      onOpenZenBreath();
    } else if (landmarkId === 'knowledge' && onOpenBodyScience) {
      onOpenBodyScience();
    } else if (landmarkId === 'quest' && onOpenDetective) {
      onOpenDetective();
    } else if (landmarkId === 'quest' && onNavigateQuest) {
      onNavigateQuest();
    } else if (landmarkId === 'oracle' && onOpenOracle) {
      onOpenOracle();
    } else if (landmarkId === 'village') {
      if (onNavigateHome) onNavigateHome();
      else if (onOpenRoadmap) onOpenRoadmap();
    }
  };

  // Unified movement engine along any sequence of points
  const walkAlongPoints = (
    points: NormalizedPoint[],
    targetLocationId: string,
    arrivalNotice?: string,
    autoOpenAfterArrival?: boolean
  ) => {
    if (walkStateRef.current === 'walking') return;
    if (!points || points.length < 2) return;

    walkStateRef.current = 'walking';
    setWalkState('walking');
    setNotice('');
    setActiveRoute(points);

    // Precalculate segments & distances
    const segments = points.slice(1).map((to, i) => {
      const from = points[i];
      return {
        from,
        to,
        length: Math.hypot((to.x - from.x) * 768, (to.y - from.y) * 1365),
        dx: to.x - from.x,
        dy: to.y - from.y,
      };
    });
    const totalLength = segments.reduce((sum, s) => sum + s.length, 0);
    const duration = Math.max(1200, Math.min(4800, totalLength * 7.5));

    audioEngine.startFootsteps(260);

    progress.setValue(0);
    const listenerId = progress.addListener(({ value }) => {
      let remaining = Math.max(0, Math.min(1, value)) * totalLength;
      for (const { from, to, length, dx, dy } of segments) {
        if (remaining <= length) {
          const ratio = length === 0 ? 1 : remaining / length;
          setPosition({
            x: from.x + (to.x - from.x) * ratio,
            y: from.y + (to.y - from.y) * ratio,
          });
          if (Math.hypot(dx, dy) > 0.0001) {
            setFacingAngle(Math.atan2(dx, dy));
          }
          return;
        }
        remaining -= length;
      }
      const last = points[points.length - 1];
      setPosition(last);
    });

    Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.linear,
      useNativeDriver: false,
      isInteraction: false,
    }).start(({ finished }) => {
      progress.removeListener(listenerId);
      audioEngine.stopFootsteps();
      if (!finished) return;

      const last = points[points.length - 1];
      setPosition(last);
      setFacingAngle(0); // Face player with relaxed arms upon arrival
      currentLocationRef.current = targetLocationId;
      setCurrentLocation(targetLocationId);
      walkStateRef.current = 'arrived';
      setWalkState('arrived');
      if (arrivalNotice) {
        setNotice(arrivalNotice);
      }
      setClickTarget(null);
      audioEngine.playArrival();

      if (autoOpenAfterArrival) {
        setTimeout(() => openLandmarkModal(targetLocationId), 400);
      }
    });
  };

  // Walk along stone path from current location to selected destination
  const walkToDestination = (targetId: string, autoOpen?: boolean) => {
    if (walkStateRef.current === 'walking') return;
    const fromId = currentLocationRef.current;
    if (fromId === targetId && fromId !== 'plaza') {
      // Already there! Directly open modal
      openLandmarkModal(targetId);
      return;
    }

    setSelectedAnchor(targetId);
    audioEngine.playClick(landmarkDetails[targetId]?.toneFreq || 520);

    const points = getRouteTo(fromId, targetId, position);
    if (!points || points.length < 2) return;

    walkAlongPoints(points, targetId, undefined, autoOpen);
  };

  const handleMenuGoHome = () => {
    if (walkStateRef.current === 'walking') return;
    walkToFreePlazaPoint(defaultWaypoints[0]);
    setNotice(pickLocale(locale, WORLD_25D_UI.returningPlaza));
  };

  const handleMenuGoQuest = () => {
    if (walkStateRef.current === 'walking') return;
    walkToDestination('quest', true);
  };

  // Free movement on the lower plaza: click anywhere within the designated courtyard area
  const walkToFreePlazaPoint = (targetPoint: NormalizedPoint) => {
    if (walkStateRef.current === 'walking') return;

    setSelectedAnchor('');
    audioEngine.playClick(620);
    setClickTarget(targetPoint);

    // Reticle pulse animation
    reticleAnim.setValue(0);
    Animated.timing(reticleAnim, {
      toValue: 1,
      duration: 600,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();

    const fromId = currentLocationRef.current;
    let points: NormalizedPoint[];
    if (fromId === 'plaza') {
      points = [position, targetPoint];
    } else {
      const routeToPlaza = getRouteTo(fromId, 'plaza', position, targetPoint);
      points = routeToPlaza.length >= 2 ? routeToPlaza : [position, spine[0], targetPoint];
    }

    walkAlongPoints(
      points,
      'plaza',
      pickLocale(locale, WORLD_25D_UI.arrivedPlaza)
    );
  };

  const onSelectAnchor = (anchor: MapAnchor) => {
    const isAlreadySelected = selectedAnchor === anchor.id;
    const isAlreadyThere = currentLocation === anchor.id;
    setSelectedAnchor(anchor.id);
    const info = landmarkDetails[anchor.id];
    audioEngine.playClick(info ? info.toneFreq : 520);

    // If already there, open modal immediately!
    if (isAlreadyThere) {
      openLandmarkModal(anchor.id);
      return;
    }

    // If already selected or clicked, walk there!
    if (isAlreadySelected && walkState !== 'walking') {
      walkToDestination(anchor.id);
    }
  };

  const baseActorScale = Math.max(0.68, Math.min(1.05, imageFrame.height / 540));
  const currentActorScale = getPerspectiveDepthScale(position.y, baseActorScale);

  const glowInterpolation = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });

  const portalScale = Math.max(0.75, Math.min(1.22, imageFrame.width / 475));
  const portalPoint = pointStyle({ x: 0.517, y: 0.218 }, imageFrame);
  const portalHaloScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.15],
  });
  const portalHaloOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0.92],
  });
  const portalRotate = portalSpinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.root}>
      <View style={styles.mobileContainer}>
        {/* Full-Bleed 100% Mobile Game Canvas */}
        <View testID="world-stage" style={styles.stage} onLayout={onStageLayout}>
          {imageFrame.width > 0 && (
            <>
              <Image
                testID="world-artwork"
                source={background}
                style={[styles.background, imageFrame]}
                resizeMode="cover"
              />

              {/* Distant ambient birds soaring over upper mountains */}
              <FlyingBirds imageFrame={imageFrame} />

              {/* Animated Lake Water Ripples, Lantern Reflections & Surface Sparkles */}
              <WaterRipples imageFrame={imageFrame} />

              {/* Celestial Oval Portal: Cổng Thiên Cơ Các in misty mountain gap */}
              {onOpenOracle && (
                <View
                  pointerEvents="box-none"
                  style={[
                    styles.oraclePortalAnchor,
                    { left: portalPoint.left, top: portalPoint.top },
                  ]}
                >
                  <Pressable
                    testID="oracle-world-portal"
                    accessibilityRole="button"
                    accessibilityLabel={
                      locale === 'en' ? 'Oracle Pavilion Gate' : 'Cổng Thiên Cơ Các'
                    }
                    onPress={() => {
                      if (currentLocationRef.current === 'oracle') {
                        openLandmarkModal('oracle');
                      } else if (walkStateRef.current !== 'walking') {
                        walkToDestination('oracle', true);
                      }
                    }}
                    style={styles.oraclePortalPressable}
                  >
                    {/* Title pill perched right above the glowing oval portal */}
                    <View
                      style={[
                        styles.oraclePortalTitleChip,
                        selectedAnchor === 'oracle' && styles.oraclePortalTitleChipActive,
                      ]}
                    >
                      <Text numberOfLines={1} style={styles.oraclePortalTitleText}>
                        ✨ {locale === 'en' ? 'Oracle Pavilion Gate' : 'Cổng Thiên Cơ Các'}
                      </Text>
                    </View>

                    {/* Mystical Glowing Oval Vortex */}
                    <View
                      style={[
                        styles.oraclePortalOvalWrap,
                        {
                          width: 50 * portalScale,
                          height: 82 * portalScale,
                        },
                      ]}
                    >
                      {/* Outer breathing halo */}
                      <Animated.View
                        pointerEvents="none"
                        style={[
                          styles.oraclePortalOuterGlow,
                          {
                            opacity: portalHaloOpacity,
                            transform: [{ scale: portalHaloScale }],
                          },
                        ]}
                      />

                      {/* Radiant oval vortex body */}
                      <LinearGradient
                        colors={[
                          'rgba(253, 230, 138, 0.58)',
                          'rgba(56, 189, 248, 0.34)',
                          'rgba(245, 158, 11, 0.62)',
                        ]}
                        start={{ x: 0.2, y: 0 }}
                        end={{ x: 0.8, y: 1 }}
                        style={styles.oraclePortalVortex}
                      >
                        {/* Inner breathing celestial light ring */}
                        <Animated.View
                          pointerEvents="none"
                          style={[
                            styles.oraclePortalInnerRing,
                            {
                              opacity: portalHaloOpacity,
                              transform: [{ scale: portalHaloScale }],
                            },
                          ]}
                        />

                        {/* Rotating luminous starlight aura at portal center */}
                        <Animated.View
                          pointerEvents="none"
                          style={[
                            styles.oraclePortalCoreAura,
                            {
                              opacity: portalHaloOpacity,
                              transform: [{ rotate: portalRotate }],
                            },
                          ]}
                        >
                          <Text style={styles.oraclePortalCoreStar}>✦</Text>
                        </Animated.View>
                      </LinearGradient>
                    </View>
                  </Pressable>
                </View>
              )}

              {/* Path & Waypoints Overlay: shows stone trail and all route nodes if enabled */}
              {showWaypoints && (
                <RouteWaypointsOverlay
                  imageFrame={imageFrame}
                  activeRoute={activeRoute}
                  selectedAnchor={selectedAnchor}
                />
              )}

              {/* Designated Walkable Plaza Area: allows free clicking & moving anywhere on the courtyard */}
              <Pressable
                testID="plaza-walkable-zone"
                style={[
                  styles.plazaInteractiveArea,
                  {
                    left:
                      imageFrame.left +
                      (PLAZA_BOUNDS.centerX - PLAZA_BOUNDS.radiusX) * imageFrame.width,
                    top:
                      imageFrame.top +
                      (PLAZA_BOUNDS.centerY - PLAZA_BOUNDS.radiusY) * imageFrame.height,
                    width: PLAZA_BOUNDS.radiusX * 2 * imageFrame.width,
                    height: PLAZA_BOUNDS.radiusY * 2 * imageFrame.height,
                  },
                ]}
                onPress={(e) => {
                  if (walkState === 'walking') return;
                  const native = e.nativeEvent as any;
                  const target = e.currentTarget as any;
                  const rect = target?.getBoundingClientRect ? target.getBoundingClientRect() : null;
                  const clientX =
                    native?.clientX ?? (native?.touches && native.touches[0]?.clientX);
                  const clientY =
                    native?.clientY ?? (native?.touches && native.touches[0]?.clientY);

                  let normX = PLAZA_BOUNDS.centerX;
                  let normY = PLAZA_BOUNDS.centerY;

                  if (rect && clientX != null && clientY != null) {
                    const clickX = clientX - rect.left;
                    const clickY = clientY - rect.top;
                    normX =
                      PLAZA_BOUNDS.centerX -
                      PLAZA_BOUNDS.radiusX +
                      (clickX / rect.width) * (PLAZA_BOUNDS.radiusX * 2);
                    normY =
                      PLAZA_BOUNDS.centerY -
                      PLAZA_BOUNDS.radiusY +
                      (clickY / rect.height) * (PLAZA_BOUNDS.radiusY * 2);
                  } else if (native?.locationX != null && native?.locationY != null) {
                    const zoneW = PLAZA_BOUNDS.radiusX * 2 * imageFrame.width;
                    const zoneH = PLAZA_BOUNDS.radiusY * 2 * imageFrame.height;
                    normX =
                      PLAZA_BOUNDS.centerX -
                      PLAZA_BOUNDS.radiusX +
                      (native.locationX / zoneW) * (PLAZA_BOUNDS.radiusX * 2);
                    normY =
                      PLAZA_BOUNDS.centerY -
                      PLAZA_BOUNDS.radiusY +
                      (native.locationY / zoneH) * (PLAZA_BOUNDS.radiusY * 2);
                  }

                  const clamped = clampToPlaza({ x: normX, y: normY });
                  walkToFreePlazaPoint(clamped);
                }}
              >
                {/* Elegant glowing dashed outline showing designated walkable area */}
                <View style={styles.plazaOutline} pointerEvents="none">
                  <View style={styles.plazaPillBadge}>
                    <Text style={styles.plazaPillText}>
                      {pickLocale(locale, WORLD_25D_UI.plazaPill)}
                    </Text>
                  </View>
                </View>
              </Pressable>

              {/* Click Target Reticle: sparkles at clicked point on plaza */}
              {clickTarget && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.clickReticle,
                    {
                      left: imageFrame.left + clickTarget.x * imageFrame.width - 16,
                      top: imageFrame.top + clickTarget.y * imageFrame.height - 16,
                    },
                  ]}
                >
                  <View style={styles.reticleRing} />
                  <View style={styles.reticleDot} />
                </View>
              )}

              {/* Floating RPG Landmark Pins: Floating ABOVE roofs so architectures are 100% visible */}
              {worldMap.anchors.map((anchor) => {
                const point = pointStyle(anchor, imageFrame);
                const isSelected = selectedAnchor === anchor.id;
                const info = landmarkDetails[anchor.id];
                const glowColor = info?.glowColor || tones[anchor.tone] || '#ffd978';

                return (
                  <View
                    key={'pin-wrapper-' + anchor.id}
                    pointerEvents="box-none"
                    style={[
                      styles.pinContainer,
                      { left: point.left, top: point.top },
                    ]}
                  >
                    {/* Subtle pulsing aura ring */}
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.pinAuraRing,
                        {
                          borderColor: glowColor,
                          opacity: isSelected ? glowInterpolation : 0.4,
                          transform: [{ scale: isSelected ? 1.25 : 1 }],
                        },
                      ]}
                    />

                    {/* Interactive Pin Badge */}
                    <Pressable
                      testID={'anchor-' + anchor.id}
                      accessibilityRole="button"
                      accessibilityLabel={getAnchorTitle(anchor.id, locale, anchor.title)}
                      style={[
                        styles.pinBadge,
                        {
                          borderColor: glowColor,
                          shadowColor: glowColor,
                          shadowOpacity: isSelected ? 0.9 : 0.35,
                        },
                        isSelected && styles.pinBadgeActive,
                      ]}
                      onPress={() => onSelectAnchor(anchor)}
                    >
                      <Text style={styles.pinIcon}>{info?.icon || '📍'}</Text>
                    </Pressable>

                    {/* Tiny neat chip label under the pin */}
                    <View
                      style={[
                        styles.pinLabelChip,
                        isSelected && {
                          borderColor: glowColor,
                          backgroundColor: 'rgba(16, 26, 44, 0.94)',
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.pinLabelText,
                          { color: isSelected ? glowColor : '#e2e8f0' },
                        ]}
                      >
                        {getAnchorTitle(anchor.id, locale, anchor.title)}
                      </Text>
                    </View>

                    {/* Indicator line pointing toward the building */}
                    <View style={[styles.pinIndicator, { backgroundColor: glowColor }]} />
                  </View>
                );
              })}

              {/* Character Marker: 3D Rogue with 2.5D Depth Perspective & Soles at Y = 0 */}
              <View
                testID="character-foot"
                pointerEvents="none"
                style={[styles.character, pointStyle(position, imageFrame)]}
              >
                {/* Ground Shadow anchored firmly to feet */}
                <View
                  style={[
                    styles.shadow,
                    {
                      width: 32 * currentActorScale,
                      height: 9 * currentActorScale,
                      left: -16 * currentActorScale,
                      bottom: -4 * currentActorScale,
                    },
                  ]}
                />

                {/* Character Model */}
                <View
                  style={[
                    styles.characterVisual,
                    {
                      width: 96 * currentActorScale,
                      height: 120 * currentActorScale,
                      left: -48 * currentActorScale,
                      bottom: 0,
                    },
                  ]}
                >
                  <GLBCharacter
                    moving={moving}
                    facingAngle={facingAngle}
                    fallback={<Sprite moving={moving} scale={currentActorScale} />}
                  />
                </View>
              </View>
            </>
          )}
        </View>

        {/* Floating RPG Top Bar HUD: Level, EXP, Xu & Audio */}
        <View style={styles.topBar}>
          <View style={styles.topHudPillGroup}>
            <View style={styles.levelBadgePill}>
              <Text style={styles.levelBadgeText}>👑 Lv.{playerLevel}</Text>
            </View>
            <View style={styles.expBadgePill}>
              <Text style={styles.expBadgeText}>⚡ {playerExp} EXP</Text>
            </View>
            <View style={styles.coinsBadgePill}>
              <Text style={styles.coinsBadgeText}>
                🪙 {playerCoins} {locale === 'en' ? 'Coins' : 'Xu'}
              </Text>
            </View>
          </View>

          <View style={styles.topBarRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={pickLocale(locale, WORLD_25D_UI.soundToggleA11y)}
              style={styles.soundButton}
              onPress={handleToggleSound}
            >
              <Text style={styles.soundText}>
                {muted
                  ? pickLocale(locale, WORLD_25D_UI.soundMuted)
                  : pickLocale(locale, WORLD_25D_UI.soundOn)}
              </Text>
            </Pressable>

            {process.env.EXPO_PUBLIC_SHOW_DEBUG_PATHS === '1' && (
              <Pressable
                accessibilityRole="button"
                style={styles.debugButton}
                onPress={() => setShowWaypoints((value) => !value)}
              >
                <Text style={styles.debugText}>
                  {showWaypoints
                    ? pickLocale(locale, WORLD_25D_UI.pathOn)
                    : pickLocale(locale, WORLD_25D_UI.pathOff)}
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Daily Oracle Reminder Pill (Thiên Cơ Các · Nhắc Nhở Hàng Ngày) */}
        {onOpenOracle && (
          <Pressable
            testID="oracle-daily-reminder-pill"
            accessibilityRole="button"
            accessibilityLabel="oracle-daily-reminder-pill"
            onPress={() => {
              void playSfx('tap');
              onOpenOracle();
            }}
            style={[
              styles.oracleReminderPill,
              !oracleClaimedToday && styles.oracleReminderPillHighlight,
            ]}
          >
            <Text style={styles.oracleReminderIcon}>🪶</Text>
            <Text style={styles.oracleReminderTitle}>
              {pickLocale(locale, ORACLE_TEXT.worldReminderTitle)}
            </Text>
            <View
              style={[
                styles.oracleReminderBadge,
                !oracleClaimedToday && styles.oracleReminderBadgeNew,
              ]}
            >
              <Text
                style={[
                  styles.oracleReminderBadgeText,
                  !oracleClaimedToday && styles.oracleReminderBadgeTextNew,
                ]}
              >
                {oracleClaimedToday
                  ? pickLocale(locale, ORACLE_TEXT.worldReminderDone)
                  : pickLocale(locale, ORACLE_TEXT.worldReminderNew)}
              </Text>
            </View>
          </Pressable>
        )}

        {/* Single Unified Bottom Status & Landmark Box (hidden during Vòng 1 shortcut/checkin spotlight or when Lối tắt drawer is open) */}
        {!menuExpanded && !(firstLoopStep === 'world_shortcut' || firstLoopStep === 'checkin') && (
        <View
          testID={selectedAnchor && selectedMeta ? 'active-landmark-card' : 'unified-status-card'}
          style={[
            styles.unifiedBottomCard,
            {
              bottom: menuExpanded ? 318 : 68,
              borderColor: selectedMeta ? `${selectedMeta.glowColor}AA` : 'rgba(118, 242, 230, 0.55)',
            },
          ]}
        >
          {selectedAnchor && selectedMeta ? (
            <View style={styles.activeCardHeader}>
              <Text style={styles.activeCardIcon}>{selectedMeta.icon}</Text>
              <View style={styles.activeCardTitleBlock}>
                <Text style={styles.activeCardTitle} numberOfLines={1}>
                  {selectedMeta.subtitle}
                </Text>
                <Text testID="walk-status" style={styles.activeCardDesc} numberOfLines={2}>
                  {moving ? message : selectedMeta.description}
                </Text>
              </View>
              {currentLocation === selectedAnchor ? (
                <Pressable
                  testID="btn-open-landmark-modal"
                  style={[styles.cardActionBtn, { backgroundColor: selectedMeta.glowColor }]}
                  onPress={() => openLandmarkModal(selectedAnchor)}
                >
                  <Text style={styles.cardActionBtnText}>
                    {pickLocale(locale, WORLD_25D_UI.exploreBtn)}
                  </Text>
                </Pressable>
              ) : moving ? (
                <View style={styles.walkingPill}>
                  <Text style={styles.walkingPillText}>
                    {pickLocale(locale, WORLD_25D_UI.walkingBtn)}
                  </Text>
                </View>
              ) : (
                <Pressable
                  testID="btn-walk-to-landmark"
                  style={[styles.cardActionBtn, { backgroundColor: selectedMeta.glowColor }]}
                  onPress={() => walkToDestination(selectedAnchor)}
                >
                  <Text style={styles.cardActionBtnText}>
                    {pickLocale(locale, WORLD_25D_UI.walkHereBtn)}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : (
            <Text testID="walk-status" accessibilityLiveRegion="polite" style={styles.unifiedStatusText} numberOfLines={2}>
              {message}
            </Text>
          )}
        </View>
        )}

        {(firstLoopStep === 'world_shortcut' || firstLoopStep === 'checkin') && (
          <>
            <Pressable
              style={[StyleSheet.absoluteFillObject, { zIndex: 48 }]}
              onPress={() => {}}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="skip-world-tour-btn"
              onPress={() => void completeFirstLoop()}
              style={{
                position: 'absolute',
                bottom: menuExpanded ? 332 : 18,
                right: 12,
                zIndex: 60,
                backgroundColor: 'rgba(10, 32, 26, 0.94)',
                borderWidth: 1.5,
                borderColor: 'rgba(251, 191, 36, 0.8)',
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 7,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.45,
                shadowRadius: 6,
                elevation: 8,
              }}
            >
              <Text style={{ color: '#fef08a', fontSize: 12, fontWeight: '800' }}>
                {locale === 'en' ? 'Skip guide ⏭' : 'Bỏ qua hướng dẫn ⏭'}
              </Text>
            </Pressable>
          </>
        )}

        {/* Fantasy RPG Bottom Drawer Menu (Hidden by default, slides up when clicking chevron) */}
        <FantasyRPGMenu
          onToggleExpand={setMenuExpanded}
          onNavigateInventory={onNavigateInventory}
          onNavigateJourney={onNavigateJourney}
          onNavigateQuest={onNavigateQuest}
          onOpenDetective={onOpenDetective}
          onNavigateProfile={onNavigateProfile}
          onNavigateHome={onNavigateHome || handleMenuGoHome}
          onSelectAction={(itemId) => {
            if (itemId !== 'home' && itemId !== 'quest') {
              setNotice(WORLD_25D_UI.openingItem(itemId, locale));
              setTimeout(() => setNotice(''), 3000);
            }
          }}
        />

        {/* Post-Check-in Island Mystery 3D Slide Carousel Modal */}
        <Modal
          visible={firstLoopStep === 'oracle'}
          transparent
          animationType="fade"
          onRequestClose={() => void completeFirstLoop()}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(2, 12, 10, 0.8)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 12,
            }}
          >
            <View
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                if (w > 220 && Math.abs(w - mysteryViewportWidth) > 2) {
                  setMysteryViewportWidth(w);
                }
              }}
              style={{
                width: '100%',
                maxWidth: 440,
                maxHeight: '92%',
                backgroundColor: '#09241d',
                borderRadius: 24,
                borderWidth: 2,
                borderColor: 'rgba(251, 191, 36, 0.85)',
                paddingTop: 14,
                paddingBottom: 14,
                gap: 10,
                shadowColor: '#fbbf24',
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.4,
                shadowRadius: 20,
                elevation: 16,
                overflow: 'hidden',
              }}
            >
              {/* Top: Breathing Lumi + Intro */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
                <Animated.View
                  style={{
                    transform: [
                      {
                        translateY: lumiBreathAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -4],
                        }),
                      },
                      {
                        scale: lumiBreathAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.97, 1.045],
                        }),
                      },
                    ],
                  }}
                >
                  <Image
                    source={require('../../../assets/game/characters/healthclues-sprout-rabbit-wave.png')}
                    style={{ width: 64, height: 64 }}
                    resizeMode="contain"
                  />
                </Animated.View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#fde047', fontSize: 12, fontWeight: '800', letterSpacing: 0.7 }}>
                      {locale === 'en' ? '✨ LUMI · YOUR COMPANION' : '✨ LUMI · NGƯỜI ĐỒNG HÀNH'}
                    </Text>
                    <View
                      style={{
                        backgroundColor: 'rgba(251, 191, 36, 0.16)',
                        borderWidth: 1,
                        borderColor: 'rgba(251, 191, 36, 0.5)',
                        borderRadius: 999,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Text style={{ color: '#fde68a', fontSize: 11, fontWeight: '800' }}>
                        {mysterySlideIndex + 1} / {ISLAND_MYSTERY_GUIDE.length}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: '#f8fafc', fontSize: 13.5, fontWeight: '600', lineHeight: 19 }}>
                    {locale === 'en'
                      ? 'Swipe to preview each sanctuary on Cloud Island:'
                      : 'Vuốt ngang để khám phá từng kỳ quan trên Đảo Mây nhé:'}
                  </Text>
                </View>
              </View>

              {/* 3D Swipe Carousel */}
              {(() => {
                const cardW = Math.max(240, mysteryViewportWidth - 28);
                const gapW = 12;
                const stepW = cardW + gapW;
                const sidePad = Math.max(10, (mysteryViewportWidth - cardW) / 2);

                return (
                  <Animated.ScrollView
                    ref={mysteryCarouselRef as any}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={stepW}
                    decelerationRate="fast"
                    contentContainerStyle={{
                      paddingHorizontal: sidePad,
                      alignItems: 'stretch',
                    }}
                    scrollEventThrottle={16}
                    onScroll={Animated.event(
                      [{ nativeEvent: { contentOffset: { x: mysteryScrollX } } }],
                      {
                        useNativeDriver: true,
                        listener: (ev: any) => {
                          const x = ev?.nativeEvent?.contentOffset?.x ?? 0;
                          const idx = Math.round(x / stepW);
                          if (idx >= 0 && idx < ISLAND_MYSTERY_GUIDE.length && idx !== mysterySlideIndex) {
                            setMysterySlideIndex(idx);
                          }
                        },
                      }
                    )}
                  >
                    {ISLAND_MYSTERY_GUIDE.map((item, idx) => {
                      const inputRange = [(idx - 1) * stepW, idx * stepW, (idx + 1) * stepW];
                      const cardScale = mysteryScrollX.interpolate({
                        inputRange,
                        outputRange: [0.91, 1, 0.91],
                        extrapolate: 'clamp',
                      });
                      const cardRotateY = mysteryScrollX.interpolate({
                        inputRange,
                        outputRange: ['14deg', '0deg', '-14deg'],
                        extrapolate: 'clamp',
                      });
                      const cardOpacity = mysteryScrollX.interpolate({
                        inputRange,
                        outputRange: [0.6, 1, 0.6],
                        extrapolate: 'clamp',
                      });

                      return (
                        <Animated.View
                          key={item.id}
                          style={{
                            width: cardW,
                            marginRight: idx === ISLAND_MYSTERY_GUIDE.length - 1 ? 0 : gapW,
                            backgroundColor: 'rgba(6, 26, 21, 0.96)',
                            borderRadius: 18,
                            borderWidth: 1.5,
                            borderColor: 'rgba(251, 191, 36, 0.5)',
                            overflow: 'hidden',
                            opacity: cardOpacity,
                            transform: [
                              { perspective: 900 },
                              { scale: cardScale },
                              { rotateY: cardRotateY },
                            ],
                          }}
                        >
                          {/* Top Building Avatar */}
                          <View style={{ width: '100%', height: 180, backgroundColor: '#04140f', position: 'relative' }}>
                            <Image
                              source={item.image}
                              style={{ width: '100%', height: '100%' }}
                              resizeMode="cover"
                            />
                            <LinearGradient
                              colors={['transparent', 'rgba(6, 26, 21, 0.92)']}
                              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 64 }}
                            />
                            <View
                              style={{
                                position: 'absolute',
                                left: 12,
                                bottom: 10,
                                backgroundColor: 'rgba(4, 20, 15, 0.85)',
                                borderWidth: 1,
                                borderColor: 'rgba(52, 211, 153, 0.5)',
                                borderRadius: 999,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ color: '#34d399', fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }}>
                                {item.icon} {locale === 'en' ? item.badgeEn : item.badgeVi}
                              </Text>
                            </View>
                          </View>

                          {/* Bottom Title + Larger Lore Text + Action */}
                          <View style={{ padding: 14, gap: 8, flex: 1, justifyContent: 'space-between' }}>
                            <View style={{ gap: 5 }}>
                              <Text style={{ color: '#fef08a', fontSize: 18.5, fontWeight: '900' }}>
                                {locale === 'en' ? item.titleEn : item.titleVi}
                              </Text>
                              <Text style={{ color: '#f1f5f9', fontSize: 14.5, lineHeight: 21 }}>
                                {locale === 'en' ? item.loreEn : item.loreVi}
                              </Text>
                            </View>

                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`explore-${item.id}-btn`}
                              onPress={() => {
                                setMenuExpanded(false);
                                void completeFirstLoop();
                                setTimeout(() => {
                                  walkToDestination(item.id, true);
                                }, 120);
                              }}
                              style={{
                                backgroundColor: '#fbbf24',
                                borderRadius: 12,
                                paddingVertical: 11,
                                alignItems: 'center',
                                marginTop: 4,
                              }}
                            >
                              <Text style={{ color: '#0f172a', fontSize: 14, fontWeight: '900' }}>
                                {locale === 'en' ? 'Explore Sanctuary →' : 'Tìm hiểu →'}
                              </Text>
                            </Pressable>
                          </View>
                        </Animated.View>
                      );
                    })}
                  </Animated.ScrollView>
                );
              })()}

              {/* Arrow Controls & Pagination Dots */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 12,
                  paddingHorizontal: 14,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  onPress={() => goToMysterySlide(mysterySlideIndex - 1)}
                  disabled={mysterySlideIndex === 0}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderWidth: 1,
                    borderColor: 'rgba(251, 191, 36, 0.35)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: mysterySlideIndex === 0 ? 0.35 : 1,
                  }}
                >
                  <Text style={{ color: '#fde047', fontSize: 18, fontWeight: '800', marginTop: -2 }}>‹</Text>
                </Pressable>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {ISLAND_MYSTERY_GUIDE.map((item, idx) => {
                    const active = idx === mysterySlideIndex;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        onPress={() => goToMysterySlide(idx)}
                        style={{
                          width: active ? 20 : 7,
                          height: 7,
                          borderRadius: 999,
                          backgroundColor: active ? '#fbbf24' : 'rgba(255, 255, 255, 0.25)',
                        }}
                      />
                    );
                  })}
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => goToMysterySlide(mysterySlideIndex + 1)}
                  disabled={mysterySlideIndex === ISLAND_MYSTERY_GUIDE.length - 1}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderWidth: 1,
                    borderColor: 'rgba(251, 191, 36, 0.35)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: mysterySlideIndex === ISLAND_MYSTERY_GUIDE.length - 1 ? 0.35 : 1,
                  }}
                >
                  <Text style={{ color: '#fde047', fontSize: 18, fontWeight: '800', marginTop: -2 }}>›</Text>
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => void completeFirstLoop()}
                style={{
                  marginHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.22)',
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#cbd5e1', fontSize: 13, fontWeight: '700' }}>
                  {locale === 'en' ? 'Explore Island Freely' : 'Tự do dạo đảo'}
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
}

function Sprite({ moving, scale }: { moving: boolean; scale: number }) {
  const frame = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!moving) {
      frame.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(frame, {
        toValue: 4,
        duration: 480,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [frame, moving]);

  const frameWidth = 50 * scale;
  const frameHeight = 68 * scale;
  const frameShift = frame.interpolate({
    inputRange: [0, 0.999, 1, 1.999, 2, 2.999, 3, 4],
    outputRange: [
      0,
      0,
      -frameWidth,
      -frameWidth,
      -2 * frameWidth,
      -2 * frameWidth,
      -3 * frameWidth,
      -3 * frameWidth,
    ],
  });

  return (
    <View
      testID="character-sprite"
      style={[styles.spriteViewport, { width: frameWidth, height: frameHeight }]}
    >
      <Animated.Image
        source={walkCycle}
        resizeMode="contain"
        style={{
          width: frameWidth * 4,
          height: frameHeight,
          transform: [{ translateX: frameShift }],
        }}
      />
    </View>
  );
}

/**
 * Route & Waypoint Network Overlay
 */
function RouteWaypointsOverlay({
  imageFrame,
  activeRoute,
  selectedAnchor,
}: {
  imageFrame: ImageFrame;
  activeRoute: NormalizedPoint[];
  selectedAnchor: string;
}) {
  const activeSegments =
    activeRoute.length >= 2
      ? activeRoute.slice(1).map((to, i) => ({ from: activeRoute[i], to, id: `active-${i}` }))
      : [];

  const renderLine = (
    from: NormalizedPoint,
    to: NormalizedPoint,
    key: string,
    color: string,
    height: number,
    opacity = 0.85
  ) => {
    const start = pointStyle(from, imageFrame);
    const end = pointStyle(to, imageFrame);
    const dx = end.left - start.left;
    const dy = end.top - start.top;
    const width = Math.hypot(dx, dy);
    return (
      <View
        key={key}
        style={[
          styles.waypointLine,
          {
            backgroundColor: color,
            height,
            opacity,
            width,
            left: (start.left + end.left - width) / 2,
            top: (start.top + end.top) / 2 - height / 2,
            transform: [{ rotate: Math.atan2(dy, dx) + 'rad' }],
          },
        ]}
      />
    );
  };

  return (
    <View testID="route-debug" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* 1. All base stone trail network lines */}
      {worldEdges.map(([u, v]) => {
        const from = worldNodes[u];
        const to = worldNodes[v];
        if (!from || !to) return null;
        const isStair = from.type === 'stair' || to.type === 'stair';
        const color = isStair ? 'rgba(255, 177, 209, 0.55)' : 'rgba(255, 217, 120, 0.40)';
        return renderLine(from, to, `edge-${u}-${v}`, color, isStair ? 2 : 1.8);
      })}

      {/* 2. Active highlighted route in vivid cyan glow */}
      {activeSegments.map(({ from, to, id }) =>
        renderLine(from, to, id, '#76f2e6', 3.5, 1)
      )}

      {/* 3. Numbered Spine Waypoint Nodes (P1 .. P7) */}
      {Object.values(worldNodes)
        .filter((n) => n.type === 'spine')
        .map((node) => {
          const style = pointStyle(node, imageFrame);
          return (
            <View
              key={`node-${node.id}`}
              testID={node.id === 'p1' ? 'wp-01' : node.id}
              style={[styles.spineNodeBadge, { left: style.left - 10, top: style.top - 10 }]}
            >
              <Text style={styles.spineNodeText}>{node.label}</Text>
            </View>
          );
        })}

      {/* 4. Mountain Staircase Nodes (T1 .. T9) */}
      {Object.values(worldNodes)
        .filter((n) => n.type === 'stair')
        .map((node) => {
          const style = pointStyle(node, imageFrame);
          return (
            <View
              key={`node-${node.id}`}
              style={[styles.stairNodeBadge, { left: style.left - 9, top: style.top - 9 }]}
            >
              <Text style={styles.stairNodeText}>{node.label}</Text>
            </View>
          );
        })}

      {/* 5. Water Bridge Node (C1) */}
      {Object.values(worldNodes)
        .filter((n) => n.type === 'bridge')
        .map((node) => {
          const style = pointStyle(node, imageFrame);
          return (
            <View
              key={`node-${node.id}`}
              style={[styles.bridgeNodeBadge, { left: style.left - 8, top: style.top - 8 }]}
            >
              <Text style={styles.bridgeNodeText}>{node.label}</Text>
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050c14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileContainer: {
    width: '100%',
    height: '100%',
    maxWidth: 440,
    maxHeight: 932,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#050c14',
  },
  stage: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  background: {
    position: 'absolute',
  },

  // Floating RPG Top Bar HUD
  topBar: {
    position: 'absolute',
    top: 12,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 30,
    pointerEvents: 'box-none' as any,
  },
  topHudPillGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  levelBadgePill: {
    backgroundColor: 'rgba(7, 18, 30, 0.88)',
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.65)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelBadgeText: {
    color: '#fbbf24',
    fontWeight: '900',
    fontSize: 10,
  },
  expBadgePill: {
    backgroundColor: 'rgba(7, 18, 30, 0.88)',
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.6)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  expBadgeText: {
    color: '#c4b5fd',
    fontWeight: '800',
    fontSize: 10,
  },
  coinsBadgePill: {
    backgroundColor: 'rgba(7, 18, 30, 0.88)',
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(253, 224, 71, 0.6)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  coinsBadgeText: {
    color: '#fde047',
    fontWeight: '800',
    fontSize: 10,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  soundButton: {
    backgroundColor: 'rgba(8, 22, 34, 0.88)',
    borderRadius: 14,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(118, 242, 230, 0.4)',
  },
  soundText: { color: '#76f2e6', fontSize: 10, fontWeight: '700' },
  debugButton: {
    backgroundColor: 'rgba(8, 22, 34, 0.88)',
    borderRadius: 14,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  debugText: { color: '#cbd5e1', fontSize: 10, fontWeight: '600' },

  oracleReminderPill: {
    position: 'absolute',
    top: 46,
    left: 8,
    zIndex: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(11, 20, 35, 0.92)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.5)',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as any } : {}),
  },
  oracleReminderPillHighlight: {
    borderColor: '#f59e0b',
    backgroundColor: 'rgba(17, 29, 49, 0.96)',
  },
  oracleReminderIcon: { fontSize: 12 },
  oracleReminderTitle: {
    color: '#fde68a',
    fontSize: 10.5,
    fontWeight: '800',
  },
  oracleReminderBadge: {
    backgroundColor: 'rgba(30, 58, 95, 0.8)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  oracleReminderBadgeNew: {
    backgroundColor: 'rgba(245, 158, 11, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.65)',
  },
  oracleReminderBadgeText: {
    color: '#cbd5e1',
    fontSize: 9.5,
    fontWeight: '700',
  },
  oracleReminderBadgeTextNew: {
    color: '#fcd34d',
    fontWeight: '900',
  },

  // Walkable Plaza Interactive Courtyard
  plazaInteractiveArea: {
    position: 'absolute',
    borderRadius: 999,
    zIndex: 4,
    justifyContent: 'center',
    alignItems: 'center',
    cursor: 'pointer' as any,
  },
  plazaOutline: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(118, 242, 230, 0.4)',
    backgroundColor: 'rgba(118, 242, 230, 0.04)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 8,
  },
  plazaPillBadge: {
    backgroundColor: 'rgba(13, 24, 41, 0.88)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(118, 242, 230, 0.5)',
  },
  plazaPillText: {
    color: '#76f2e6',
    fontSize: 10,
    fontWeight: '700',
  },

  // Click Target Reticle
  clickReticle: {
    position: 'absolute',
    width: 32,
    height: 32,
    zIndex: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleRing: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#ffd978',
    backgroundColor: 'rgba(255, 217, 120, 0.25)',
  },
  reticleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
  },

  // Waypoints and Trails Overlay
  waypointLine: {
    position: 'absolute',
    borderRadius: 2,
  },
  spineNodeBadge: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0d1829',
    borderWidth: 1.5,
    borderColor: '#ffd978',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ffd978',
    shadowOpacity: 0.6,
    shadowRadius: 4,
    elevation: 4,
  },
  spineNodeText: {
    color: '#ffd978',
    fontSize: 8.5,
    fontWeight: '800',
  },
  stairNodeBadge: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#1b1226',
    borderWidth: 1.5,
    borderColor: '#ffb1d1',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ffb1d1',
    shadowOpacity: 0.7,
    shadowRadius: 4,
    elevation: 4,
  },
  stairNodeText: {
    color: '#ffb1d1',
    fontSize: 8,
    fontWeight: '800',
  },
  bridgeNodeBadge: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#0a1e28',
    borderWidth: 1,
    borderColor: '#76f2e6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#76f2e6',
    shadowOpacity: 0.5,
    shadowRadius: 3,
    elevation: 3,
  },
  bridgeNodeText: {
    color: '#76f2e6',
    fontSize: 7.5,
    fontWeight: '800',
  },

  // Floating RPG Landmark Pins (Zero occlusion of buildings)
  pinContainer: {
    position: 'absolute',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
  },
  pinAuraRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  pinBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0d1829',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 6,
    cursor: 'pointer' as any,
  },
  pinBadgeActive: {
    transform: [{ scale: 1.18 }],
    backgroundColor: '#162842',
    borderColor: '#fff',
  },
  pinIcon: { fontSize: 18 },
  pinLabelChip: {
    marginTop: 3,
    backgroundColor: 'rgba(10, 18, 30, 0.82)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  pinLabelText: { fontSize: 10, fontWeight: '700' },
  pinIndicator: {
    width: 2,
    height: 6,
    marginTop: 1,
    borderRadius: 1,
    opacity: 0.8,
  },

  // Active Tooltip Card
  unifiedBottomCard: {
    position: 'absolute',
    left: 14,
    right: 14,
    maxWidth: 400,
    alignSelf: 'center',
    backgroundColor: '#091422',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(118, 242, 230, 0.55)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 20,
  },
  unifiedStatusText: {
    color: '#e2e8f0',
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  activeCard: {
    position: 'absolute',
    width: 330,
    backgroundColor: 'rgba(10, 18, 30, 0.94)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(118, 242, 230, 0.65)',
    padding: 12,
    shadowColor: '#76f2e6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 20,
  },
  activeCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  activeCardIcon: { fontSize: 28 },
  activeCardTitleBlock: { flex: 1 },
  activeCardTitle: { color: '#fff', fontSize: 13, fontWeight: '800' },
  activeCardDesc: { color: '#a0aec0', fontSize: 10.5, marginTop: 2 },
  cardActionBtn: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    cursor: 'pointer' as any,
  },
  cardActionBtnText: { color: '#08101d', fontSize: 11, fontWeight: '800' },
  herePill: {
    backgroundColor: 'rgba(142, 226, 173, 0.2)',
    borderColor: '#8fe2ad',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  herePillText: { color: '#8fe2ad', fontSize: 10.5, fontWeight: '700' },
  walkingPill: {
    backgroundColor: 'rgba(118, 242, 230, 0.2)',
    borderColor: '#76f2e6',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  walkingPillText: { color: '#76f2e6', fontSize: 10.5, fontWeight: '700' },

  // Character
  character: { position: 'absolute', width: 0, height: 0, zIndex: 8 },
  characterVisual: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
  shadow: {
    position: 'absolute',
    borderRadius: 20,
    backgroundColor: 'rgba(4, 11, 18, 0.65)',
  },
  spriteViewport: { overflow: 'hidden', alignItems: 'flex-start', justifyContent: 'flex-end' },

  // Bottom Notice
  message: {
    position: 'absolute',
    alignSelf: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    zIndex: 25,
    pointerEvents: 'none' as any,
  },
  messageText: {
    color: '#fff',
    backgroundColor: '#111d30',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
    overflow: 'hidden',
    fontSize: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },

  // Celestial Oval Portal: Cổng Thiên Cơ Các
  oraclePortalAnchor: {
    position: 'absolute',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 7,
  },
  oraclePortalPressable: {
    alignItems: 'center',
    transform: [{ translateY: -44 }],
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as any } : {}),
  },
  oraclePortalTitleChip: {
    backgroundColor: 'rgba(11, 19, 34, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.72)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    marginBottom: 4,
    shadowColor: '#fbbf24',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  oraclePortalTitleChipActive: {
    borderColor: '#fde68a',
    backgroundColor: 'rgba(17, 29, 52, 0.96)',
  },
  oraclePortalTitleText: {
    color: '#fde68a',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  oraclePortalOvalWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  oraclePortalOuterGlow: {
    position: 'absolute',
    top: -6,
    bottom: -6,
    left: -6,
    right: -6,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(253, 230, 138, 0.7)',
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    shadowColor: '#fcd34d',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 16,
    elevation: 10,
  },
  oraclePortalVortex: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#fef08a',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 12,
  },
  oraclePortalInnerRing: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    right: 4,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(224, 242, 254, 0.8)',
  },
  oraclePortalCoreAura: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(253, 224, 71, 0.22)',
    shadowColor: '#fef08a',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 12,
  },
  oraclePortalCoreStar: {
    color: '#fffbeb',
    fontSize: 17,
    fontWeight: '900',
    textShadowColor: '#fde047',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
});
