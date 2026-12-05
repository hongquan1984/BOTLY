import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AppState,
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Video, ResizeMode, type AVPlaybackStatus} from 'expo-av';
import {
  createRepository,
  mediaUrl,
  parseCaptions,
  positionFor,
  type Media,
  type Story,
  type Chapter,
  type Transport,
  type Playback,
  type Progress,
  type Preferences,
} from './repository';
import {skyStrings} from './strings';

type Repo = ReturnType<typeof createRepository>;
type Strings = ReturnType<typeof skyStrings>;
type Props = {
  locale: string;
  send: Transport;
  lumi: number;
  previewArtwork?: boolean;
  muted: boolean;
  suspendBgm: () => Promise<() => void>;
  close: () => void;
  openKnowledge: () => void;
  onBeforeOpenChapter?: (chapter: Chapter, story: Story) => Promise<boolean> | boolean;
  insufficientCoinsMessage?: string;
  chapterCostBadge?: string;
};

const artwork = {
  navy: require('./assets/reference/navy.png'),
  active: require('./assets/reference/navyActive.png'),
  paper: require('./assets/reference/paper.png'),
  row: require('./assets/reference/row.png'),
  back: require('./assets/reference/back.png'),
  close: require('./assets/reference/close.png'),
  play: require('./assets/reference/play.png'),
  pause: require('./assets/reference/pause.png'),
  check: require('./assets/reference/check.png'),
  next: require('./assets/reference/next.png'),
  lumi: require('./assets/reference/lumi.png'),
  welcome: require('./assets/reference/welcome-scene.png'),
  maren: require('./assets/reference/maren.png'),
  panelTop: require('./assets/reference/panel-top.png'),
  panelMiddle: require('./assets/reference/panel-middle.png'),
  panelBottom: require('./assets/reference/panel-bottom.png'),
};

type Glyph = 'back' | 'close' | 'play' | 'pause' | 'check' | 'next';

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatChapterLabel(chapter: Chapter, s: Strings): string {
  const title = chapter.title?.trim() || '';
  const lower = title.toLowerCase();
  if (lower.startsWith('chương') || lower.startsWith('chapter')) {
    return title;
  }
  return `${s.chapters} ${chapter.ordinal} · ${title}`;
}

function Skin({source}: {source: number}) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Image source={source} resizeMode="stretch" style={styles.skin} />
    </View>
  );
}

function Action({
  title,
  onPress,
  disabled,
  selected,
  quiet,
  glyph,
  parchment,
  compact,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  quiet?: boolean;
  glyph?: Glyph;
  parchment?: boolean;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{disabled, selected}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        styles.action,
        compact && styles.actionCompact,
        quiet && styles.quiet,
        !quiet && !parchment && styles.navyBtn,
        !quiet && parchment && !selected && styles.parchmentBtn,
        !quiet && selected && styles.selectedBtn,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {glyph && <Image accessible={false} source={artwork[glyph]} resizeMode="contain" style={styles.glyph} />}
      {!quiet && (
        <Text style={[styles.actionText, parchment && !selected && styles.ink]} numberOfLines={1}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

function SeekSlider({value, max, onChange}: {value: number; max: number; onChange: (value: number) => void}) {
  const trackRef = useRef<View>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const trackLeft = useRef(0);
  const trackWidthRef = useRef(0);

  const updateFromPageX = (pageX: number) => {
    let width = trackWidthRef.current;
    let left = trackLeft.current;
    if (typeof window !== 'undefined' && trackRef.current) {
      const node = trackRef.current as unknown as HTMLElement;
      if (typeof node.getBoundingClientRect === 'function') {
        const rect = node.getBoundingClientRect();
        left = rect.left;
        width = rect.width;
        trackWidthRef.current = width;
      }
    }
    if (width <= 0 || max <= 0) return;
    const ratio = Math.max(0, Math.min(1, (pageX - left) / width));
    onChange(Math.round(ratio * max));
  };

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      if (typeof window !== 'undefined') {
        updateFromPageX(event.nativeEvent.pageX);
      } else if (trackRef.current?.measureInWindow) {
        trackRef.current.measureInWindow((x, _y, width) => {
          trackLeft.current = x;
          if (width > 0) trackWidthRef.current = width;
          updateFromPageX(event.nativeEvent.pageX);
        });
      } else {
        updateFromPageX(event.nativeEvent.pageX);
      }
    },
    onPanResponderMove: (event) => updateFromPageX(event.nativeEvent.pageX),
  })).current;

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setTrackWidth(width);
    trackWidthRef.current = width;
  };
  const handleWebClick = (event: any) => {
    if (typeof window === 'undefined') return;
    const native = event?.nativeEvent || event;
    const pageX = Number(native?.pageX ?? event?.pageX);
    if (Number.isFinite(pageX)) {
      updateFromPageX(pageX);
      return;
    }
    const offsetX = Number(native?.offsetX ?? event?.offsetX);
    const rect = (trackRef.current as unknown as HTMLElement | null)?.getBoundingClientRect?.();
    if (rect && Number.isFinite(offsetX)) updateFromPageX(rect.left + offsetX);
  };
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;

  return (
    <View
      ref={trackRef}
      onLayout={handleLayout}
      accessibilityRole="adjustable"
      accessibilityLabel="Tua thời gian phát"
      accessibilityValue={{min: 0, max, now: Math.round(value)}}
      style={[styles.seekTouchArea, typeof window !== 'undefined' ? ({touchAction: 'none', cursor: 'pointer'} as any) : null]}
      {...(typeof window !== 'undefined' ? ({onClick: handleWebClick} as any) : {})}
      {...panResponder.panHandlers}
    >
      <View style={styles.seekTrack}>
        <View style={[styles.seekFill, {width: `${pct}%`}]} />
      </View>
      <View pointerEvents="none" style={[styles.seekThumb, {left: trackWidth > 0 ? Math.max(0, Math.min(trackWidth - 14, (pct / 100) * trackWidth - 7)) : undefined}]} />
    </View>
  );
}

type Route =
  | {page: 'entry' | 'welcome' | 'library'}
  | {page: 'story'; story: Story}
  | {page: 'player'; story: Story; chapter: Chapter};

function Cover({
  art,
  fallback,
  missing,
  compact,
  preview,
  thumb,
}: {
  art?: Media;
  fallback?: Media;
  missing: string;
  compact?: boolean;
  preview?: {source: number; label: string};
  thumb?: boolean;
}) {
  const first = mediaUrl(art);
  const second = mediaUrl(fallback);
  const [failed, setFailed] = useState<string[]>([]);
  const uri = [first, second].find((url) => url && !failed.includes(url));
  const frame = thumb ? styles.thumbCover : [styles.cover, compact && styles.compactCover];

  if (uri) {
    return (
      <Image
        source={{uri}}
        accessibilityLabel={(uri === first ? art : fallback)?.alt}
        style={frame}
        resizeMode="cover"
        onError={() => setFailed((previous) => [...previous, uri])}
      />
    );
  }
  if (preview) {
    return (
      <View style={[frame, styles.previewCover]}>
        <Image accessible={false} source={preview.source} resizeMode="cover" style={styles.skin} />
      </View>
    );
  }
  return (
    <View style={[frame, styles.missingCover]}>
      <Text style={styles.meta}>{missing}</Text>
    </View>
  );
}

export function SkyStory({
  locale,
  send,
  previewArtwork = false,
  muted,
  suspendBgm,
  close,
  openKnowledge,
  onBeforeOpenChapter,
  insufficientCoinsMessage,
  chapterCostBadge,
}: Props) {
  const {width, height} = useWindowDimensions();
  const wide = width > height && width >= 640;
  const api = useMemo(() => createRepository(send, locale), [send, locale]);
  const s = skyStrings(locale);
  const [route, setRoute] = useState<Route>({page: 'entry'});
  const scroll = useRef<ScrollView>(null);
  const libraryScrollY = useRef(0);

  useEffect(() => {
    if (route.page === 'library') {
      requestAnimationFrame(() => {
        scroll.current?.scrollTo({y: libraryScrollY.current, animated: false});
      });
    } else {
      scroll.current?.scrollTo({y: 0, animated: false});
    }
  }, [route.page]);

  const [prefs, setPrefs] = useState<Preferences>();
  const [catalog, setCatalog] = useState<Story[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [resumeByStory, setResumeByStory] = useState<Record<string, Chapter | undefined>>({});
  const [autoplayNext, setAutoplayNext] = useState(false);
  const [problem, setProblem] = useState(false);
  const [pendingWelcome, setPendingWelcome] = useState<Preferences>();
  const [loading, setLoading] = useState(false);
  const [chapterGateError, setChapterGateError] = useState<string | null>(null);
  const [openingChapter, setOpeningChapter] = useState(false);
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, [api]);

  async function request<T>(run: () => Promise<T>, apply: (data: T) => void) {
    const version = ++generation.current;
    setProblem(false);
    setLoading(true);
    try {
      const value = await run();
      if (generation.current === version) apply(value);
    } catch {
      if (generation.current === version) setProblem(true);
    } finally {
      if (generation.current === version) setLoading(false);
    }
  }

  function library(more?: string) {
    setRoute({page: 'library'});
    if (!more) {
      setCatalog([]);
      setCursor(undefined);
    }
    void request(
      () => api.catalog(more),
      (value) => {
        setCatalog((previous) => (more ? [...previous, ...value.items] : value.items));
        setCursor(value.nextCursor);
      }
    );
  }

  function enter() {
    void request(api.preferences, (value) => {
      setPrefs(value);
      if (value.welcomeVersion > value.welcomeVersionSeen) setRoute({page: 'welcome'});
      else library();
    });
  }

  async function markSeen(value: Preferences) {
    try {
      await api.seen(value);
      setPendingWelcome(undefined);
    } catch {
      setPendingWelcome(value);
    }
  }

  function detail(story: Story) {
    setChapters([]);
    setRoute({page: 'story', story});
    void request(
      () => api.story(story.slug),
      (value) => {
        setChapters(value.chapters);
        setRoute({page: 'story', story: value.story});
        const version = generation.current;
        void Promise.allSettled(
          value.chapters.map(async (chapter) => [chapter.chapterId, await api.progress(chapter.chapterId)] as const)
        ).then((results) => {
          if (generation.current !== version) return;
          const readback = Object.fromEntries(results.flatMap((item) => (item.status === 'fulfilled' ? [item.value] : [])));
          setProgress((previous) => ({...previous, ...readback}));
          const resumable = value.chapters.find((chapter) => {
            const saved = readback[chapter.chapterId];
            return saved?.timelineRevision === chapter.timelineRevision && !saved.completedAt && saved.positionMs > 0;
          });
          setResumeByStory((previous) => ({...previous, [value.story.storyId]: resumable}));
        });
      }
    );
  }

  function back() {
    generation.current++;
    setLoading(false);
    setProblem(false);
    setChapterGateError(null);
    if (route.page === 'entry') close();
    else if (route.page === 'player') detail(route.story);
    else if (route.page === 'story') library();
    else setRoute({page: 'entry'});
  }

  async function openChapterPlayer(story: Story, chapter: Chapter) {
    if (openingChapter) return;
    setChapterGateError(null);
    if (onBeforeOpenChapter) {
      setOpeningChapter(true);
      try {
        const allowed = await onBeforeOpenChapter(chapter, story);
        if (!allowed) {
          setChapterGateError(
            insufficientCoinsMessage ||
              (locale.startsWith('en')
                ? 'You need 20 Coins to listen to this chapter. Visit the Herb Garden to sell tea or Thien Co Cac for daily coins!'
                : 'Bạn cần 20 Xu để nghe chương này. Hãy ghé Khu Vườn bán trà hoặc Thiên Cơ Các nhận lời nhắn để kiếm thêm Xu!')
          );
          return;
        }
      } finally {
        setOpeningChapter(false);
      }
    }
    setRoute({page: 'player', story, chapter});
  }

  function retry() {
    if (route.page === 'entry') enter();
    else if (route.page === 'library') library(catalog.length ? cursor : undefined);
    else if (route.page === 'story') detail(route.story);
  }

  const handleChapterEnded = (finishedChapter: Chapter) => {
    setProgress((prev) => ({
      ...prev,
      [finishedChapter.chapterId]: {
        timelineRevision: finishedChapter.timelineRevision,
        positionMs: finishedChapter.durationMs,
        completedAt: new Date().toISOString(),
        revision: (prev[finishedChapter.chapterId]?.revision ?? 0) + 1,
      },
    }));
    if (!autoplayNext || route.page !== 'player') return;
    const idx = chapters.findIndex((c) => c.chapterId === finishedChapter.chapterId);
    if (idx >= 0 && idx + 1 < chapters.length) {
      void openChapterPlayer(route.story, chapters[idx + 1]);
    }
  };

  const activeStory = route.page === 'story' || route.page === 'player' ? route.story : undefined;
  const activeChapter =
    route.page === 'player'
      ? route.chapter
      : activeStory
      ? resumeByStory[activeStory.storyId] ?? chapters[0]
      : undefined;

  return (
    <Modal visible animationType="slide" onRequestClose={back}>
      <SafeAreaView style={styles.shell}>
        {/* Top Navy & Gold Masthead */}
        <View style={styles.masthead}>
          <View pointerEvents="none" style={styles.mastArt}>
            <Skin source={artwork.active} />
          </View>
          {route.page !== 'entry' ? (
            <Action quiet glyph="back" title={s.back} onPress={back} />
          ) : (
            <View style={{width: 46}} />
          )}
          <Text accessibilityRole="header" style={[styles.title, styles.mastTitle]} numberOfLines={1}>
            {route.page === 'entry' ? s.choose : `✦ ${s.title} ✦`}
          </Text>
          <Action quiet glyph="close" title={s.close} onPress={close} />
        </View>

        <ScrollView
          ref={scroll}
          style={styles.scrollRoot}
          contentContainerStyle={[styles.content, wide && styles.contentWide]}
          onScroll={(e) => {
            if (route.page === 'library') {
              libraryScrollY.current = e.nativeEvent.contentOffset.y;
            }
          }}
          scrollEventThrottle={100}
        >
          {loading && (
            <Text accessibilityLiveRegion="polite" style={styles.statusText}>
              {s.loading}
            </Text>
          )}
          {problem && (
            <View style={styles.errorBox}>
              <Text style={styles.statusText}>{s.error}</Text>
              <Action title={s.retry} onPress={retry} />
            </View>
          )}

          {/* ROUTE 0: ENTRY CHOOSER */}
          {route.page === 'entry' && (
            <View style={styles.parchmentCard}>
              <Text accessibilityRole="header" style={[styles.paperTitle, styles.centered]}>
                {s.choose}
              </Text>
              <View style={styles.entryActions}>
                <Action glyph="play" title={s.title} disabled={loading} onPress={enter} />
                <Action parchment title={s.knowledge} onPress={openKnowledge} />
              </View>
            </View>
          )}

          {/* ROUTE 1: LUMI WELCOME */}
          {route.page === 'welcome' && (
            <View style={[styles.welcomeStage, wide && styles.split]}>
              <View style={[styles.welcomeScene, wide && styles.column]}>
                <Image source={artwork.welcome} resizeMode="cover" style={styles.skin} />
                {!wide && <Image source={artwork.lumi} resizeMode="contain" style={styles.lumiOverlap} />}
              </View>

              <View style={[styles.parchmentCard, wide ? styles.column : styles.welcomeOverlapCard]}>
                {wide && <Image source={artwork.lumi} resizeMode="contain" style={styles.lumiInline} />}
                <Text accessibilityRole="header" style={[styles.paperTitle, styles.centered]}>
                  {s.welcomeTitle}
                </Text>
                <Text style={[styles.welcomeText, styles.centered]}>{s.welcome}</Text>
                <View style={styles.ctaWrap}>
                  <Action
                    glyph="play"
                    title={s.library}
                    onPress={() => {
                      if (prefs) void markSeen(prefs);
                      library();
                    }}
                  />
                </View>
              </View>
            </View>
          )}

          {/* ROUTE 2: MAREN LIBRARY */}
          {route.page === 'library' && (
            <View style={styles.libraryWrap}>
              <View style={styles.hero}>
                <Image source={artwork.maren} resizeMode="cover" style={styles.heroImage} />
                <View style={styles.heroParchment}>
                  <Text accessibilityRole="header" style={[styles.paperTitle, styles.centered]}>
                    {s.libraryTitle}
                  </Text>
                  <Text style={[styles.heroSub, styles.centered]}>{s.libraryPrompt}</Text>
                </View>
              </View>

              {pendingWelcome && (
                <View style={styles.errorBox}>
                  <Text style={styles.statusText}>{s.progressError}</Text>
                  <Action title={s.retry} onPress={() => void markSeen(pendingWelcome)} />
                </View>
              )}

              {!loading && !problem && !catalog.length && <Text style={styles.statusText}>{s.empty}</Text>}

              <View style={styles.storyList}>
                {catalog.map((story, idx) => {
                  const hasResume = Boolean(resumeByStory[story.storyId]);
                  return (
                    <Pressable
                      key={story.storyId}
                      accessibilityRole="button"
                      accessibilityLabel={`${story.title} · ${s.openStory}`}
                      onPress={() => detail(story)}
                      style={({pressed}) => [styles.storyRowCard, pressed && styles.pressed]}
                    >
                      <Cover
                        thumb
                        preview={previewArtwork ? {source: idx % 2 === 0 ? artwork.welcome : artwork.maren, label: s.previewArtwork} : undefined}
                        missing={s.noArtwork}
                        art={story.cover}
                      />
                      <View style={styles.storyRowBody}>
                        <Text accessibilityRole="header" style={styles.storyRowTitle} numberOfLines={2}>
                          {story.title}
                        </Text>
                        <View style={styles.storyRowMetaLine}>
                          <Text style={styles.paperMeta}>
                            {story.chapterCount} {s.chaptersUnit}
                          </Text>
                          {hasResume && (
                            <View style={styles.resumeBadge}>
                              <Text style={styles.resumeBadgeText}>{s.resume}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <Image accessible={false} source={artwork.next} resizeMode="contain" style={styles.chevronGlyph} />
                    </Pressable>
                  );
                })}
              </View>

              {cursor && !problem && <Action disabled={loading} title={s.more} onPress={() => library(cursor)} />}
            </View>
          )}

          {/* ROUTE 3 & 4: STORY DETAIL & AUDIO PLAYER */}
          {(route.page === 'story' || route.page === 'player') && (
            <View style={[styles.parchmentCard, wide && styles.splitWide]}>
              <View style={[styles.storyCol, wide && styles.column]}>
                {route.page === 'player' ? (
                  <Player
                    key={route.chapter.chapterId}
                    api={api}
                    story={route.story}
                    chapter={route.chapter}
                    previewArtwork={previewArtwork}
                    locale={locale}
                    s={s}
                    muted={muted}
                    suspendBgm={suspendBgm}
                    onEnded={() => handleChapterEnded(route.chapter)}
                  />
                ) : (
                  <View style={styles.stageWrap}>
                    <Cover
                      compact={wide}
                      preview={previewArtwork ? {source: artwork.welcome, label: s.previewArtwork} : undefined}
                      missing={s.noArtwork}
                      art={chapters[0]?.poster}
                      fallback={route.story.cover}
                    />
                    {!!activeChapter && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={resumeByStory[route.story.storyId] ? s.resume : s.play}
                        onPress={() => void openChapterPlayer(route.story, activeChapter)}
                        style={styles.stagePlayOverlay}
                      >
                        <View style={styles.stagePlayCircle}>
                          <Image accessible={false} source={artwork.play} resizeMode="contain" style={styles.stagePlayGlyph} />
                        </View>
                      </Pressable>
                    )}
                    {!!activeChapter && (
                      <View style={styles.scrubberBar}>
                        <Text style={styles.scrubberTime}>00:00</Text>
                        <View style={styles.scrubberTrack}>
                          <View style={[styles.scrubberFill, {width: '0%'}]} />
                        </View>
                        <Text style={styles.scrubberTime}>{formatMs(activeChapter.durationMs)}</Text>
                      </View>
                    )}
                  </View>
                )}

                <Text accessibilityRole="header" style={[styles.paperTitle, styles.centered, {marginTop: 10}]}>
                  {route.story.title}
                </Text>
                <View style={styles.narratorDivider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.narratorCredit}>
                    {locale.startsWith('en')
                      ? `${s.narratedBy} ${route.story.narratorCredit}`
                      : `${route.story.narratorCredit} ${s.narratedBy}`}
                  </Text>
                  <View style={styles.dividerLine} />
                </View>

                {route.page === 'story' && !!activeChapter && (
                  <View style={styles.ctaWrap}>
                    <Action
                      glyph="play"
                      title={
                        (resumeByStory[route.story.storyId] ? s.resume : s.play) +
                        ` · ${formatMs(activeChapter.durationMs)}` +
                        (chapterCostBadge ? ` (${chapterCostBadge})` : '')
                      }
                      onPress={() => void openChapterPlayer(route.story, activeChapter)}
                    />
                  </View>
                )}
                {!!chapterGateError && (
                  <View style={styles.gateErrorBanner}>
                    <Text style={styles.gateErrorText}>{chapterGateError}</Text>
                  </View>
                )}
              </View>

              <View style={[styles.storyCol, wide && styles.column]}>
                {!!chapterGateError && (
                  <View style={styles.gateErrorBanner}>
                    <Text style={styles.gateErrorText}>{chapterGateError}</Text>
                  </View>
                )}
                {!loading && !problem && !chapters.length && <Text style={styles.paperMeta}>{s.empty}</Text>}
                <View style={styles.chapterList}>
                  {chapters.map((chapter) => {
                    const saved = progress[chapter.chapterId];
                    const matches = saved?.timelineRevision === chapter.timelineRevision;
                    const isCompleted = Boolean(matches && saved?.completedAt);
                    const isResume = Boolean(matches && !saved?.completedAt && (saved?.positionMs ?? 0) > 0);
                    const selected = route.page === 'player' && route.chapter.chapterId === chapter.chapterId;
                    const pct = isResume ? Math.min(100, ((saved?.positionMs ?? 0) / Math.max(1, chapter.durationMs)) * 100) : 0;

                    return (
                      <Pressable
                        key={chapter.chapterId}
                        accessibilityRole="button"
                        accessibilityLabel={formatChapterLabel(chapter, s)}
                        accessibilityState={{selected}}
                        onPress={() => void openChapterPlayer(route.story, chapter)}
                        style={({pressed}) => [
                          styles.chapterRow,
                          (selected || isResume) && styles.chapterRowActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.chapterRowMain}>
                          <Text
                            style={[styles.chapterRowTitle, (selected || isResume) && styles.chapterRowTitleActive]}
                            numberOfLines={1}
                          >
                            {formatChapterLabel(chapter, s)}
                          </Text>
                          {isCompleted ? (
                            <View style={styles.checkBadge}>
                              <Image accessible={false} source={artwork.check} resizeMode="contain" style={styles.smallGlyph} />
                            </View>
                          ) : (
                            <View style={[styles.circleGlyphBtn, (selected || isResume) && styles.circleGlyphBtnActive]}>
                              <Image
                                accessible={false}
                                source={selected ? artwork.pause : artwork.play}
                                resizeMode="contain"
                                style={styles.tinyGlyph}
                              />
                            </View>
                          )}
                        </View>
                        {(isResume || selected) && (
                          <View accessibilityElementsHidden style={styles.progressTrack}>
                            <View style={[styles.progressFill, {width: `${selected && pct === 0 ? 18 : pct}%`}]} />
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>

                {chapters.length > 0 && (
                  <View style={styles.autoplayRow}>
                    <Text style={styles.autoplayLabel}>{s.autoplayNext}</Text>
                    <Switch
                      value={autoplayNext}
                      onValueChange={setAutoplayNext}
                      trackColor={{false: '#C9B79C', true: '#7E57C2'}}
                      thumbColor="#FFF9EC"
                      accessibilityLabel={s.autoplayNext}
                    />
                  </View>
                )}
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

type Active = {playback: Playback; progress: Progress; start: number; uri: string};
const writeId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) =>
    ((Math.random() * 16) | 0 & (c === 'y' ? 3 : 15) | (c === 'y' ? 8 : 0)).toString(16)
  );

function Player({
  api,
  story,
  chapter,
  previewArtwork,
  locale,
  s,
  muted,
  suspendBgm,
  onEnded,
}: {
  api: Repo;
  story: Story;
  chapter: Chapter;
  previewArtwork: boolean;
  locale: string;
  s: Strings;
  muted: boolean;
  suspendBgm: Props['suspendBgm'];
  onEnded: () => void;
}) {
  const {width, height} = useWindowDimensions();
  const compact = width > height && width >= 640;
  const video = useRef<Video>(null);
  const [active, setActive] = useState<Active>();
  const [caption, setCaption] = useState<string>();
  const [cues, setCues] = useState<ReturnType<typeof parseCaptions>>([]);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [captionFailed, setCaptionFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const alive = useRef(false);
  const playhead = useRef(0);
  const checkpoint = useRef(0);
  const token = useRef<(() => void) | undefined>(undefined);
  const current = useRef<Active | undefined>(undefined);
  const queue = useRef(Promise.resolve());
  const refreshed = useRef(false);
  const started = useRef(false);
  const statusBefore = useRef(false);
  const conflicts = useRef(new Set<Active>());
  const seekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function save(event: string) {
    const snapshot = current.current;
    if (!snapshot || !started.current) return;
    const positionMs = Math.min(snapshot.playback.durationMs, Math.max(0, Math.round(playhead.current)));
    queue.current = queue.current.then(async () => {
      if (conflicts.current.has(snapshot)) return;
      try {
        snapshot.progress = await api.save(chapter.chapterId, {
          timelineRevision: snapshot.playback.timelineRevision,
          positionMs,
          event,
          baseRevision: snapshot.progress.revision,
          writeId: writeId(),
          progressTicket: snapshot.playback.progressTicket,
        });
        if (alive.current) setSyncFailed(false);
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'status' in error && error.status === 409) {
          conflicts.current.add(snapshot);
        }
        if (alive.current) setSyncFailed(true);
      }
    });
  }

  useEffect(() => {
    alive.current = true;
    void load(undefined, false);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        void video.current?.pauseAsync().catch(() => {});
        save('background');
      }
    });
    return () => {
      alive.current = false;
      if (seekTimer.current) clearTimeout(seekTimer.current);
      save('exit');
      subscription.remove();
      token.current?.();
      token.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (sleepMinutes === null || !playing) return;
    const timer = setTimeout(() => {
      void video.current?.pauseAsync().catch(() => {});
      setPlaying(false);
      setSleepMinutes(null);
      save('pause');
    }, sleepMinutes * 60 * 1000);
    return () => clearTimeout(timer);
  }, [sleepMinutes, playing]);

  async function load(audio?: string, keepPosition = false) {
    setBusy(true);
    setFailed(false);
    try {
      if (!token.current) {
        const release = await suspendBgm();
        if (!alive.current) {
          release();
          return;
        }
        token.current = release;
      }
      if (keepPosition) {
        await video.current?.pauseAsync();
        save('pause');
        await queue.current;
      }
      const [playback, progress] = await Promise.all([
        api.playback(chapter.chapterId, story.releaseId, audio ?? locale),
        api.progress(chapter.chapterId),
      ]);
      if (!alive.current) return;
      const uri = mediaUrl(playback.video);
      if (!uri || progress.timelineRevision !== playback.timelineRevision || playback.timelineRevision !== chapter.timelineRevision) {
        throw new Error();
      }
      const start = keepPosition ? playhead.current : positionFor(progress, playback);
      playhead.current = start;
      checkpoint.current = start;
      statusBefore.current = false;
      const next = {playback, progress, start, uri};
      current.current = next;
      setActive(next);
      if (!keepPosition) {
        setCaption([locale, locale.split('-')[0], 'en', 'vi'].find((item) => playback.subtitles.some((track) => track.locale === item)));
      }
      setSyncFailed(false);
    } catch {
      if (alive.current) setFailed(true);
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setCues([]);
    setCaptionFailed(false);
    const url = mediaUrl(active?.playback.subtitles.find((track) => track.locale === caption));
    if (url) {
      void fetch(url, {signal: controller.signal})
        .then((response) => {
          if (!response.ok) throw new Error();
          return response.text();
        })
        .then((text) => {
          if (!controller.signal.aborted) setCues(parseCaptions(text));
        })
        .catch(() => {
          if (!controller.signal.aborted) setCaptionFailed(true);
        });
    }
    return () => controller.abort();
  }, [active, caption]);

  function onStatus(status: AVPlaybackStatus) {
    if (!status.isLoaded) return;
    const previous = playhead.current;
    playhead.current = status.positionMillis;
    setPosition(status.positionMillis);
    setPlaying(status.isPlaying);
    if (status.isPlaying) started.current = true;
    if (status.didJustFinish) {
      save('ended');
      onEnded();
    } else if (statusBefore.current && !status.isPlaying && !status.isBuffering) save('pause');
    else if (Math.abs(status.positionMillis - previous) > 2000) save('seek');
    else if (status.isPlaying && Math.abs(status.positionMillis - checkpoint.current) >= 10000) {
      checkpoint.current = status.positionMillis;
      save('checkpoint');
    }
    statusBefore.current = status.isPlaying;
  }

  const totalMs = active?.playback.durationMs ?? chapter.durationMs ?? 0;
  const seekTo = (nextMs: number) => {
    if (!active || totalMs <= 0) return;
    const next = Math.max(0, Math.min(totalMs, Math.round(nextMs)));
    playhead.current = next;
    setPosition(next);
    void video.current?.setPositionAsync(next).catch(() => setSyncFailed(true));
    if (seekTimer.current) clearTimeout(seekTimer.current);
    seekTimer.current = setTimeout(() => save('seek'), 300);
  };

  return (
    <View style={styles.playerBox}>
      <View style={styles.stageWrap}>
        {(!active || failed) && (
          <Cover
            compact={compact}
            preview={previewArtwork ? {source: artwork.welcome, label: s.previewArtwork} : undefined}
            missing={s.noArtwork}
            art={chapter.poster}
            fallback={story.cover}
          />
        )}

        {active && !failed && (
          <Video
            key={active.uri}
            ref={video}
            style={[styles.cover, compact && styles.compactCover]}
            source={{uri: active.uri}}
            shouldPlay
            rate={rate}
            isMuted={muted}
            resizeMode={ResizeMode.CONTAIN}
            positionMillis={active.start}
            progressUpdateIntervalMillis={500}
            usePoster={!!mediaUrl(active.playback.poster ?? chapter.poster ?? story.cover)}
            posterSource={{uri: mediaUrl(active.playback.poster ?? chapter.poster ?? story.cover)}}
            onPlaybackStatusUpdate={onStatus}
            onError={() => {
              if (!refreshed.current) {
                refreshed.current = true;
                void load(undefined, true);
              } else {
                setFailed(true);
              }
            }}
          />
        )}

        {(!active || failed) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={failed ? s.retry : s.play}
            disabled={busy}
            onPress={() => {
              refreshed.current = false;
              void load(undefined, !!active);
            }}
            style={styles.stagePlayOverlay}
          >
            <View style={styles.stagePlayCircle}>
              <Image accessible={false} source={artwork.play} resizeMode="contain" style={styles.stagePlayGlyph} />
            </View>
          </Pressable>
        )}

        <View style={styles.scrubberBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={active ? (playing ? s.pause : s.play) : s.play}
            onPress={() => {
              if (!active || failed) {
                refreshed.current = false;
                void load(undefined, !!active);
              } else {
                const pending = statusBefore.current ? video.current?.pauseAsync() : video.current?.playAsync();
                void pending?.catch(() => {});
              }
            }}
            style={styles.scrubberPlayBtn}
          >
            <Image
              accessible={false}
              source={playing ? artwork.pause : artwork.play}
              resizeMode="contain"
              style={styles.tinyGlyph}
            />
          </Pressable>
          <Text style={styles.scrubberTime}>{formatMs(position)}</Text>
          <SeekSlider value={position} max={totalMs} onChange={seekTo} />
          <Text style={styles.scrubberTime}>{formatMs(totalMs)}</Text>
        </View>
      </View>

      {busy && <Text style={styles.playerInfoText}>{s.loading}</Text>}
      {failed && (
        <View style={styles.playerErrorRow}>
          <Text style={styles.playerErrorText}>{s.error}</Text>
        </View>
      )}

      {!!active && !failed && (
        <View style={styles.playerControlsWrap}>
          <Text style={styles.playerChapterTitle}>{formatChapterLabel(chapter, s)}</Text>
          {cues.find((cue) => cue.start <= position && cue.end > position)?.text ? (
            <Text style={styles.captionText}>
              {cues.find((cue) => cue.start <= position && cue.end > position)?.text}
            </Text>
          ) : null}

          <View style={styles.playerToolRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${rate}x`}
              onPress={() => setRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 0.85 : 1))}
              style={styles.toolChip}
            >
              <Text style={styles.toolChipText}>{rate}x</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s.sleepTimer}
              onPress={() => setSleepMinutes((m) => (m === null ? 15 : m === 15 ? 30 : null))}
              style={[styles.toolChip, sleepMinutes !== null && styles.toolChipActive]}
            >
              <Text style={[styles.toolChipText, sleepMinutes !== null && styles.toolChipTextActive]}>
                {sleepMinutes !== null ? `${s.sleepTimer}: ${sleepMinutes}m` : s.sleepTimer}
              </Text>
            </Pressable>
            {active.playback.subtitles.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={s.captions}
                onPress={() =>
                  setCaption((c) => (c ? undefined : active.playback.subtitles[0]?.locale))
                }
                style={[styles.toolChip, !!caption && styles.toolChipActive]}
              >
                <Text style={[styles.toolChipText, !!caption && styles.toolChipTextActive]}>
                  {caption ? `${s.captions}: ${caption.toUpperCase()}` : `${s.captions}: ${s.off}`}
                </Text>
              </Pressable>
            )}
          </View>

          {captionFailed && <Text style={styles.playerErrorText}>{s.error}</Text>}
          {syncFailed && (
            <View style={styles.playerErrorRow}>
              <Text style={styles.playerErrorText}>{s.progressError}</Text>
              <Action
                compact
                title={s.retry}
                disabled={busy}
                onPress={() => {
                  if (current.current && conflicts.current.has(current.current)) void load(undefined, false);
                  else save('checkpoint');
                }}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const navy = '#111C3A';
const deep = '#0B142B';
const gold = '#D4A959';
const light = '#F5DB96';
const cream = '#FFF0D2';
const parchmentBg = '#FBF1DC';
const ink = '#2E1B31';
const sepia = '#6E503B';

const styles = StyleSheet.create({
  shell: {flex: 1, backgroundColor: deep},
  masthead: {
    overflow: 'hidden',
    minHeight: 58,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 2,
    borderBottomColor: gold,
    backgroundColor: navy,
  },
  mastArt: {position: 'absolute', top: 0, bottom: 0, left: 48, right: 48},
  mastTitle: {flex: 1, textAlign: 'center', fontSize: 20},
  scrollRoot: {flex: 1, width: '100%'},
  content: {
    padding: 12,
    paddingBottom: 28,
    gap: 12,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  contentWide: {
    maxWidth: 860,
  },
  title: {color: light, fontSize: 21, fontFamily: 'Spectral-Bold'},
  statusText: {color: cream, fontSize: 14, lineHeight: 20, fontFamily: 'BeVietnamPro-Regular', textAlign: 'center'},
  meta: {color: light, fontSize: 13, lineHeight: 18},
  errorBox: {gap: 8, alignItems: 'center'},

  action: {
    flexDirection: 'row',
    gap: 8,
    minWidth: 46,
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  actionCompact: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  navyBtn: {
    backgroundColor: navy,
    borderWidth: 1.5,
    borderColor: gold,
  },
  parchmentBtn: {
    backgroundColor: '#F3E3C3',
    borderWidth: 1.5,
    borderColor: gold,
  },
  selectedBtn: {
    backgroundColor: '#253563',
    borderWidth: 1.5,
    borderColor: light,
  },
  quiet: {paddingHorizontal: 8, borderRadius: 12},
  pressed: {opacity: 0.78},
  disabled: {opacity: 0.55},
  actionText: {color: cream, fontFamily: 'BeVietnamPro-SemiBold', fontSize: 14, textAlign: 'center'},
  ink: {color: ink},

  parchmentCard: {
    width: '100%',
    backgroundColor: parchmentBg,
    borderWidth: 2,
    borderColor: gold,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 18,
    gap: 12,
    position: 'relative',
  },
  centered: {textAlign: 'center'},
  entryActions: {gap: 10, marginTop: 4},
  paperTitle: {color: ink, fontSize: 21, fontFamily: 'Spectral-Bold'},
  paperMeta: {color: sepia, fontSize: 13, fontFamily: 'BeVietnamPro-Regular'},
  welcomeText: {color: '#4A3122', fontSize: 15, lineHeight: 22, fontFamily: 'BeVietnamPro-Regular'},
  ctaWrap: {marginTop: 4},

  welcomeStage: {width: '100%', gap: 0},
  welcomeScene: {
    width: '100%',
    height: 250,
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: gold,
    backgroundColor: navy,
  },
  welcomeOverlapCard: {
    marginTop: -22,
    paddingTop: 24,
  },
  lumiOverlap: {height: 112, width: 128, position: 'absolute', bottom: 8, left: 6},
  lumiInline: {height: 110, width: 120, alignSelf: 'center'},
  cardCloseBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFE0C1',
    borderWidth: 1,
    borderColor: gold,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },

  libraryWrap: {width: '100%', gap: 12},
  hero: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: gold,
    backgroundColor: parchmentBg,
  },
  heroImage: {width: '100%', height: 195},
  heroParchment: {
    backgroundColor: parchmentBg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
    borderTopWidth: 1.5,
    borderTopColor: gold,
  },
  heroSub: {color: sepia, fontSize: 14, fontFamily: 'BeVietnamPro-Regular'},

  storyList: {gap: 10},
  storyRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: parchmentBg,
    borderWidth: 1.5,
    borderColor: gold,
    borderRadius: 14,
    padding: 10,
  },
  thumbCover: {
    width: 86,
    height: 62,
    borderRadius: 8,
    backgroundColor: '#162541',
    borderWidth: 1,
    borderColor: '#9B784D',
    overflow: 'hidden',
  },
  storyRowBody: {flex: 1, minWidth: 0, gap: 4},
  storyRowTitle: {color: ink, fontSize: 15.5, fontFamily: 'Spectral-Bold', lineHeight: 20},
  storyRowMetaLine: {flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  resumeBadge: {
    backgroundColor: navy,
    borderWidth: 1,
    borderColor: gold,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  resumeBadgeText: {color: cream, fontSize: 11.5, fontFamily: 'BeVietnamPro-SemiBold'},
  chevronGlyph: {width: 16, height: 18, tintColor: '#7B5832'},

  split: {flexDirection: 'row', alignItems: 'flex-start', gap: 12},
  splitWide: {flexDirection: 'row', alignItems: 'flex-start', gap: 16},
  column: {flex: 1, minWidth: 0},
  storyCol: {width: '100%', gap: 10},

  stageWrap: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: gold,
    backgroundColor: deep,
    position: 'relative',
  },
  cover: {width: '100%', aspectRatio: 16 / 9, backgroundColor: '#162541'},
  compactCover: {height: 130, aspectRatio: undefined},
  missingCover: {alignItems: 'center', justifyContent: 'center', padding: 8},
  previewCover: {overflow: 'hidden'},
  stagePlayOverlay: {
    ...StyleSheet.absoluteFillObject,
    bottom: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stagePlayCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(17, 28, 58, 0.78)',
    borderWidth: 1.5,
    borderColor: gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stagePlayGlyph: {width: 20, height: 22, marginLeft: 2},
  scrubberBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(11, 20, 43, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  scrubberPlayBtn: {width: 24, height: 24, alignItems: 'center', justifyContent: 'center'},
  scrubberTime: {color: cream, fontSize: 11, fontFamily: 'BeVietnamPro-Regular'},
  scrubberTrack: {flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden'},
  scrubberFill: {height: '100%', backgroundColor: gold},
  seekTouchArea: {flex: 1, height: 24, justifyContent: 'center', position: 'relative'},
  seekTrack: {height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden'},
  seekFill: {height: '100%', backgroundColor: gold, borderRadius: 2},
  seekThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: cream,
    borderWidth: 2,
    borderColor: navy,
    shadowColor: gold,
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 3,
  },

  narratorDivider: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16},
  dividerLine: {flex: 1, height: 1, backgroundColor: '#CBB189'},
  narratorCredit: {color: sepia, fontSize: 13.5, fontFamily: 'BeVietnamPro-Regular'},

  chapterList: {gap: 8},
  chapterRow: {
    backgroundColor: '#F6E8CC',
    borderWidth: 1,
    borderColor: '#D4B483',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  chapterRowActive: {
    backgroundColor: '#ECE2F8',
    borderColor: '#9D7CC9',
  },
  chapterRowMain: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  chapterRowTitle: {flex: 1, color: ink, fontSize: 14.5, fontFamily: 'BeVietnamPro-SemiBold'},
  chapterRowTitleActive: {color: '#3D1E5A'},
  checkBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#2E7D32',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleGlyphBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EFE0C1',
    borderWidth: 1,
    borderColor: '#C59B52',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleGlyphBtnActive: {
    backgroundColor: '#673AB7',
    borderColor: '#673AB7',
  },
  progressTrack: {height: 5, borderRadius: 3, backgroundColor: '#D6C6EB', overflow: 'hidden'},
  progressFill: {height: '100%', backgroundColor: '#7E57C2'},

  autoplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3E3C3',
    borderWidth: 1,
    borderColor: '#D4B483',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
  },
  autoplayLabel: {color: ink, fontSize: 14, fontFamily: 'BeVietnamPro-SemiBold'},

  playerBox: {width: '100%', gap: 8},
  playerInfoText: {color: sepia, fontSize: 13, textAlign: 'center', fontFamily: 'BeVietnamPro-Regular'},
  playerErrorRow: {gap: 8, alignItems: 'center', paddingVertical: 4},
  playerErrorText: {color: '#B91C1C', fontSize: 13, textAlign: 'center', fontFamily: 'BeVietnamPro-SemiBold'},
  playerControlsWrap: {gap: 8},
  playerChapterTitle: {color: ink, fontSize: 15, fontFamily: 'Spectral-Bold', textAlign: 'center'},
  captionText: {
    color: ink,
    fontSize: 14,
    textAlign: 'center',
    backgroundColor: '#F3E3C3',
    padding: 8,
    borderRadius: 8,
    fontFamily: 'BeVietnamPro-Regular',
  },
  playerToolRow: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8},
  toolChip: {
    backgroundColor: '#EFE0C1',
    borderWidth: 1,
    borderColor: gold,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  toolChipActive: {backgroundColor: navy, borderColor: gold},
  toolChipText: {color: ink, fontSize: 12, fontFamily: 'BeVietnamPro-SemiBold'},
  toolChipTextActive: {color: cream},

  skin: {width: '100%', height: '100%'},
  glyph: {width: 18, height: 20},
  smallGlyph: {width: 14, height: 14},
  tinyGlyph: {width: 12, height: 12},
  gateErrorBanner: {
    marginTop: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#DC2626',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  gateErrorText: {
    color: '#991B1B',
    fontSize: 13,
    textAlign: 'center',
    fontFamily: 'BeVietnamPro-SemiBold',
    lineHeight: 18,
  },
});
