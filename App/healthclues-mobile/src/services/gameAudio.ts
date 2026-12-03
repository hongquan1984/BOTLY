import { DeviceEventEmitter, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Asset } from "expo-asset";
import { Audio } from "expo-av";

export const AUDIO_STORAGE_KEY = "healthclues-audio-settings";
export const AUDIO_STATE_EVENT = "healthclues-audio-changed";

export type BgmTrackId = "forest" | "alpine" | "night" | "off";
export type SfxSoundType = "tap" | "tab" | "seal" | "success" | "locked" | "mascotGiggle" | "mascotGrumble";
export type BreathCue = "inhale" | "hold" | "exhale" | "cycle";
export const ZEN_BREATH_FREQUENCIES = [396, 432, 528] as const;
export type ZenBreathFrequency = (typeof ZEN_BREATH_FREQUENCIES)[number];

export interface BgmTrackOption {
  id: BgmTrackId;
  emoji: string;
  label: string;
  desc: string;
}

export const BGM_TRACK_OPTIONS: BgmTrackOption[] = [
  {
    id: "forest",
    emoji: "🌲",
    label: "Rừng Ngọc Lục Bảo",
    desc: "Giai điệu hạc ngũ cung dịu nhẹ, thư thái",
  },
  {
    id: "alpine",
    emoji: "🏔️",
    label: "Thung Lũng Thụy Sĩ",
    desc: "Âm sắc chuông mộc & đàn harp trong trẻo",
  },
  {
    id: "night",
    emoji: "🌙",
    label: "Đêm Bình Yên",
    desc: "Nhịp điệu chậm ấm áp, êm dịu cuối ngày",
  },
  {
    id: "off",
    emoji: "🔇",
    label: "Tắt nhạc nền",
    desc: "Chỉ giữ hiệu ứng nút bấm hoặc im lặng",
  },
];

export interface GameAudioSettings {
  bgmTrack: BgmTrackId;
  sfxEnabled: boolean;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export const DEFAULT_AUDIO_SETTINGS: GameAudioSettings = {
  bgmTrack: "forest",
  sfxEnabled: true,
  muted: false,
  musicVolume: 0.28,
  sfxVolume: 0.52,
};

const SFX_ASSETS: Record<SfxSoundType, number> = {
  tap: require("../../assets/audio/sfx-tap.wav"),
  tab: require("../../assets/audio/sfx-tab.wav"),
  seal: require("../../assets/audio/sfx-seal.wav"),
  success: require("../../assets/audio/sfx-success.wav"),
  locked: require("../../assets/audio/sfx-locked.wav"),
  mascotGiggle: require("../../assets/audio/mascot-giggle.mp3"),
  mascotGrumble: require("../../assets/audio/mascot-grumble.mp3"),
};

const BGM_ASSETS: Record<Exclude<BgmTrackId, "off">, number> = {
  forest: require("../../assets/audio/bgm-forest.wav"),
  alpine: require("../../assets/audio/bgm-alpine.wav"),
  night: require("../../assets/audio/bgm-night.wav"),
};

const ZEN_BREATH_ASSETS: Record<ZenBreathFrequency, number> = {
  396: require("../../assets/breath-pavilion/breath-bell-396.wav"),
  432: require("../../assets/breath-pavilion/breath-bell-432.wav"),
  528: require("../../assets/breath-pavilion/breath-bell-528.wav"),
};
const CHUONG_THIEN_ASSET: number = require("../../assets/thiendinh/chuong_thien.wav");

let currentSettings: GameAudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
let settingsLoaded = false;

// Web Audio API handles
let webAudioCtx: AudioContext | null = null;
const webBuffers = new Map<string, AudioBuffer>();
let webBgmSource: AudioBufferSourceNode | null = null;
let webBgmGain: GainNode | null = null;
let activeWebTrack: BgmTrackId = "off";
let webBgmGeneration = 0;

// Native Expo AV handles
let nativeModeReady = false;
let nativeBgmSound: Audio.Sound | null = null;
let activeNativeTrack: BgmTrackId = "off";
let nativeSyncGeneration = 0;
const nativeSfxPool = new Map<SfxSoundType, Audio.Sound>();

function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  if (!webAudioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      try {
        webAudioCtx = new Ctor();
      } catch {
        return null;
      }
    }
  }
  return webAudioCtx;
}

async function loadWebBuffer(key: string, moduleRef: number): Promise<AudioBuffer | null> {
  const ctx = getWebAudioContext();
  if (!ctx) return null;
  const cached = webBuffers.get(key);
  if (cached) return cached;

  try {
    const asset = Asset.fromModule(moduleRef);
    const uri = asset.uri || asset.localUri;
    if (!uri) return null;
    const response = await fetch(uri);
    const arrayBuf = await response.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf);
    webBuffers.set(key, decoded);
    return decoded;
  } catch {
    return null;
  }
}

function playWebFallbackTone(type: SfxSoundType): void {
  const ctx = getWebAudioContext();
  if (!ctx || ctx.state !== "running") return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freqMap: Record<SfxSoundType, number> = {
      tap: 640,
      tab: 720,
      seal: 1046,
      success: 880,
      locked: 170,
      mascotGiggle: 980,
      mascotGrumble: 210,
    };
    osc.type = type === "locked" || type === "mascotGrumble" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freqMap[type], now);
    gain.gain.setValueAtTime(0.08 * currentSettings.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (type === "success" || type === "mascotGiggle" ? 0.28 : 0.08));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (type === "success" || type === "mascotGiggle" ? 0.3 : 0.09));
  } catch {}
}

function stopWebBgm(): void {
  try {
    webBgmSource?.stop();
    webBgmSource?.disconnect();
  } catch {}
  webBgmSource = null;
  activeWebTrack = "off";
}

const bgmHolds = new Set<symbol>();
const gameSfxHolds = new Set<symbol>();
let resumeAfterBgmHolds = false;

export async function suspendGameBgm({ restoreOnlyIfPlaying = false, quietGameSfx = false } = {}): Promise<() => void> {
  const hold = Symbol();
  const playing = Platform.OS === "web"
    ? !!webBgmSource && webAudioCtx?.state === "running"
    : !!nativeBgmSound;
  resumeAfterBgmHolds ||= playing || !restoreOnlyIfPlaying;
  bgmHolds.add(hold);
  if (quietGameSfx) gameSfxHolds.add(hold);
  await (Platform.OS === 'web' ? syncWebBgm() : syncNativeBgm());
  return () => {
    gameSfxHolds.delete(hold);
    if (!bgmHolds.delete(hold) || bgmHolds.size) return;
    const resume = resumeAfterBgmHolds;
    resumeAfterBgmHolds = false;
    if (resume) void (Platform.OS === 'web' ? syncWebBgm() : syncNativeBgm());
  };
}

async function syncWebBgm(): Promise<void> {
  const generation = ++webBgmGeneration;
  const ctx = getWebAudioContext();
  if (!ctx) return;

  const targetTrack: BgmTrackId = currentSettings.muted || bgmHolds.size ? "off" : currentSettings.bgmTrack;
  if (targetTrack === "off") {
    stopWebBgm();
    return;
  }

  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  if (ctx.state !== "running" || generation !== webBgmGeneration) return;

  if (activeWebTrack === targetTrack && webBgmSource && webBgmGain) {
    webBgmGain.gain.setValueAtTime(currentSettings.musicVolume, ctx.currentTime);
    return;
  }

  stopWebBgm();
  const buffer = await loadWebBuffer(`bgm-${targetTrack}`, BGM_ASSETS[targetTrack]);
  if (!buffer) return;

  // Guard if settings changed while decoding
  if (generation !== webBgmGeneration || bgmHolds.size || currentSettings.muted || currentSettings.bgmTrack !== targetTrack) return;

  try {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(currentSettings.musicVolume, ctx.currentTime);

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);

    webBgmSource = src;
    webBgmGain = gain;
    activeWebTrack = targetTrack;
  } catch {}
}

async function syncNativeBgm(): Promise<void> {
  if (Platform.OS === "web") return;
  const syncGeneration = ++nativeSyncGeneration;
  if (!nativeModeReady) {
    nativeModeReady = true;
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });
    } catch {}
  }

  const targetTrack: BgmTrackId = currentSettings.muted || bgmHolds.size ? "off" : currentSettings.bgmTrack;
  if (syncGeneration !== nativeSyncGeneration) return;
  if (targetTrack === "off") {
    const previous = nativeBgmSound;
    nativeBgmSound = null;
    activeNativeTrack = "off";
    if (previous) {
      try {
        await previous.stopAsync();
        await previous.unloadAsync();
      } catch {}
    }
    return;
  }

  if (activeNativeTrack === targetTrack && nativeBgmSound) {
    try {
      await nativeBgmSound.setVolumeAsync(currentSettings.musicVolume);
    } catch {}
    return;
  }

  if (nativeBgmSound) {
    const previous = nativeBgmSound;
    nativeBgmSound = null;
    activeNativeTrack = "off";
    try {
      await previous.stopAsync();
      await previous.unloadAsync();
    } catch {}
    if (syncGeneration !== nativeSyncGeneration) return;
  }

  try {
    const { sound } = await Audio.Sound.createAsync(BGM_ASSETS[targetTrack], {
      isLooping: true,
      shouldPlay: false,
      volume: currentSettings.musicVolume,
    });
    // A mute/toggle may have happened while the asset was loading. Do not
    // attach a stale sound after the newer sync has already stopped audio.
    if (
      syncGeneration !== nativeSyncGeneration ||
      bgmHolds.size ||
      currentSettings.muted ||
      currentSettings.bgmTrack !== targetTrack
    ) {
      try {
        await sound.stopAsync();
        await sound.unloadAsync();
      } catch {}
      return;
    }
    nativeBgmSound = sound;
    activeNativeTrack = targetTrack;
    try {
      await sound.playAsync();
    } catch {
      if (nativeBgmSound === sound) {
        nativeBgmSound = null;
        activeNativeTrack = "off";
        await sound.unloadAsync().catch(() => {});
      }
    }
  } catch {}
}

/**
 * Loads saved game audio settings from AsyncStorage once.
 */
export async function loadAudioSettings(): Promise<GameAudioSettings> {
  if (!settingsLoaded) {
    settingsLoaded = true;
    try {
      const raw = await AsyncStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) {
        currentSettings = {
          ...DEFAULT_AUDIO_SETTINGS,
          ...(JSON.parse(raw) as Partial<GameAudioSettings>),
        };
      }
    } catch {}
  }
  return { ...currentSettings };
}

/**
 * Returns latest in-memory audio settings synchronously.
 */
export function getAudioSettingsSync(): GameAudioSettings {
  return { ...currentSettings };
}

/**
 * Updates audio preferences, persists locally, emits AUDIO_STATE_EVENT, and updates BGM playback.
 */
export async function updateAudioSettings(
  patch: Partial<GameAudioSettings>
): Promise<GameAudioSettings> {
  await loadAudioSettings();
  currentSettings = { ...currentSettings, ...patch };
  if (!canPlayZenBreathCue()) stopZenBreathCue();
  try {
    await AsyncStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(currentSettings));
  } catch {}
  DeviceEventEmitter.emit(AUDIO_STATE_EVENT, currentSettings);

  if (Platform.OS === "web") {
    await syncWebBgm();
  } else {
    await syncNativeBgm();
  }

  return { ...currentSettings };
}

/**
 * Unlocks browser audio playback on the first user gesture and starts BGM if enabled.
 */
export async function unlockAndStartBgm(): Promise<void> {
  await loadAudioSettings();
  if (Platform.OS === "web") {
    const ctx = getWebAudioContext();
    if (ctx && ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {}
    }
    void syncWebBgm();
    (Object.entries(SFX_ASSETS) as Array<[SfxSoundType, number]>).forEach(([k, ref]) => {
      void loadWebBuffer(`sfx-${k}`, ref);
    });
  } else {
    void syncNativeBgm();
  }
}

/**
 * Plays a game UI/action sound effect if SFX is enabled and global sound is unmuted.
 */
export async function playSfx(type: SfxSoundType = "tap"): Promise<void> {
  if (!settingsLoaded) {
    await loadAudioSettings();
  }
  if (gameSfxHolds.size || currentSettings.muted || !currentSettings.sfxEnabled) return;

  if (Platform.OS === "web") {
    const ctx = getWebAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {}
    }
    if (gameSfxHolds.size || currentSettings.muted || !currentSettings.sfxEnabled) return;
    const existing = webBuffers.get(`sfx-${type}`);
    if (existing && ctx.state === "running") {
      try {
        const src = ctx.createBufferSource();
        src.buffer = existing;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(currentSettings.sfxVolume, ctx.currentTime);
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
      } catch {}
    } else {
      playWebFallbackTone(type);
      void loadWebBuffer(`sfx-${type}`, SFX_ASSETS[type]);
    }
    if (activeWebTrack === "off" && currentSettings.bgmTrack !== "off") {
      void syncWebBgm();
    }
    return;
  }

  try {
    let sound = nativeSfxPool.get(type);
    if (!sound) {
      const created = await Audio.Sound.createAsync(SFX_ASSETS[type], {
        volume: currentSettings.sfxVolume,
      });
      sound = created.sound;
      nativeSfxPool.set(type, sound);
    }
    if (gameSfxHolds.size || currentSettings.muted || !currentSettings.sfxEnabled) return;
    await sound.setVolumeAsync(currentSettings.sfxVolume);
    await sound.replayAsync();
  } catch {}
}

/**
 * Gives the breathing exercise a quiet frequency cue for each phase and a
 * distinct chime at the end of a cycle. Web uses synthesized tones so no
 * extra media file is required; native falls back to the bundled UI sounds.
 */
export async function playBreathCue(cue: BreathCue): Promise<void> {
  await loadAudioSettings();
  if (currentSettings.muted || !currentSettings.sfxEnabled) return;

  if (cue === "cycle") {
    await playSfx("seal");
    return;
  }

  if (Platform.OS !== "web") {
    await playSfx("tab");
    return;
  }

  const ctx = getWebAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    try { await ctx.resume(); } catch { return; }
  }
  if (ctx.state !== "running") return;

  const frequency = cue === "inhale" ? 432 : cue === "hold" ? 528 : 396;
  const now = ctx.currentTime;
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045 * currentSettings.sfxVolume, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.45);
  } catch {}
}

let zenCueGeneration = 0;
let zenWebSource: AudioBufferSourceNode | undefined;
let zenNativeSound: Audio.Sound | undefined;
let zenNativeQueue = Promise.resolve();
let zenWebOscillators: OscillatorNode[] = [];

function canPlayZenBreathCue(forcePreview = false): boolean {
  if (forcePreview) return true;
  return !currentSettings.muted && currentSettings.sfxVolume > 0;
}

export function stopZenBreathCue(): void {
  zenCueGeneration++;
  if (zenWebSource) {
    try { zenWebSource.stop(); } catch {}
    zenWebSource = undefined;
  }
  if (zenWebOscillators.length > 0) {
    zenWebOscillators.forEach((osc) => {
      try { osc.stop(); osc.disconnect(); } catch {}
    });
    zenWebOscillators = [];
  }
  const previous = zenNativeSound;
  if (previous) {
    zenNativeSound = undefined;
    previous.setOnPlaybackStatusUpdate(null);
    zenNativeQueue = zenNativeQueue.then(() => previous.unloadAsync().then(() => {}, () => {}));
  }
}

function playSynthesizedZenBell(ctx: AudioContext, frequency: number, volume: number): void {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(Math.max(0.08, Math.min(0.65, volume * 0.55)), now + 0.025);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
  master.connect(ctx.destination);

  const fundamental = ctx.createOscillator();
  fundamental.type = "sine";
  fundamental.frequency.setValueAtTime(frequency, now);
  fundamental.connect(master);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.22, now);
  overtoneGain.connect(master);

  const harmonic = ctx.createOscillator();
  harmonic.type = "sine";
  harmonic.frequency.setValueAtTime(frequency * 2, now);
  harmonic.connect(overtoneGain);

  zenWebOscillators = [fundamental, harmonic];
  fundamental.onended = () => {
    try {
      fundamental.disconnect();
      harmonic.disconnect();
      overtoneGain.disconnect();
      master.disconnect();
    } catch {}
    zenWebOscillators = [];
  };
  fundamental.start(now);
  harmonic.start(now);
  fundamental.stop(now + 2.25);
  harmonic.stop(now + 2.25);
}

/** One local bell strike at a time. A new cue replaces a still-ringing cue. */
export async function playZenBreathCue(
  frequency: ZenBreathFrequency,
  options?: { forcePreview?: boolean }
): Promise<void> {
  const forcePreview = options?.forcePreview === true;
  stopZenBreathCue();
  const generation = zenCueGeneration;
  const valid = () => generation === zenCueGeneration && canPlayZenBreathCue(forcePreview);
  try {
    if (Platform.OS === "web") {
      if (!canPlayZenBreathCue(forcePreview)) return;
      const ctx = getWebAudioContext();
      if (!ctx) return;
      if (ctx.state === "suspended") await ctx.resume();
      await loadAudioSettings();
      if (!valid() || ctx.state !== "running") return;
      const effectiveVolume = forcePreview ? Math.max(0.45, currentSettings.sfxVolume) : Math.max(0.35, currentSettings.sfxVolume);
      playSynthesizedZenBell(ctx, frequency, effectiveVolume);
      return;
    }

    zenNativeQueue = zenNativeQueue.then(async () => {
      await loadAudioSettings();
      if (!valid()) return;
      const effectiveVolume = forcePreview ? Math.max(0.4, currentSettings.sfxVolume) : currentSettings.sfxVolume;
      const { sound } = await Audio.Sound.createAsync(ZEN_BREATH_ASSETS[frequency], { volume: effectiveVolume });
      if (!valid()) { await sound.unloadAsync(); return; }
      zenNativeSound = sound;
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish && zenNativeSound === sound) stopZenBreathCue();
      });
      try { await sound.playAsync(); }
      catch {
        if (zenNativeSound === sound) stopZenBreathCue();
      }
    }).catch(() => {});
    await zenNativeQueue;
  } catch {}
}

/** Play the user's real meditation singing bowl (chuong_thien.wav) with optional playbackRate for inhale/exhale distinction. */
export async function playMeditationBell(volumeOverride?: number, playbackRate = 1.0): Promise<void> {
  stopZenBreathCue();
  const generation = zenCueGeneration;
  const rawVol = volumeOverride !== undefined ? Math.max(0, Math.min(1, volumeOverride)) : Math.max(0.45, currentSettings.sfxVolume);
  // chuong_thien.wav is full-scale mastered; apply gentle curve + ceiling so it balances with background audio
  const vol = rawVol <= 0 ? 0 : Math.pow(rawVol, 1.3) * 0.55;
  const rate = Math.max(0.75, Math.min(1.35, playbackRate));
  const valid = () => generation === zenCueGeneration && !currentSettings.muted && rawVol > 0;
  try {
    if (Platform.OS === "web") {
      if (currentSettings.muted || rawVol <= 0) return;
      const ctx = getWebAudioContext();
      if (!ctx) return;
      if (ctx.state === "suspended") await ctx.resume();
      await loadAudioSettings();
      if (!valid() || ctx.state !== "running") return;
      const buffer = await loadWebBuffer("chuong-thien-bell", CHUONG_THIEN_ASSET);
      if (!valid()) return;
      if (!buffer) {
        playSynthesizedZenBell(ctx, Math.round(432 * rate), vol);
        return;
      }
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      gain.gain.value = Math.min(1, vol);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.onended = () => {
        if (zenWebSource === source) zenWebSource = undefined;
        source.disconnect();
        gain.disconnect();
      };
      zenWebSource = source;
      source.start();
      return;
    }

    zenNativeQueue = zenNativeQueue.then(async () => {
      await loadAudioSettings();
      if (!valid()) return;
      const { sound } = await Audio.Sound.createAsync(CHUONG_THIEN_ASSET, {
        volume: Math.min(1, vol),
        rate,
        shouldCorrectPitch: false,
      });
      if (!valid()) { await sound.unloadAsync(); return; }
      zenNativeSound = sound;
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish && zenNativeSound === sound) stopZenBreathCue();
      });
      try { await sound.playAsync(); }
      catch {
        if (zenNativeSound === sound) stopZenBreathCue();
      }
    }).catch(() => {});
    await zenNativeQueue;
  } catch {}
}

// Multi-track seamless background frequency loops
let freqMasterVolume = 0.55;
const freqWebMap = new Map<
  string,
  { stop: () => void; gain: GainNode; generation: number }
>();
const freqNativeMap = new Map<string, { sound: Audio.Sound; generation: number }>();
let freqGlobalGen = 0;

function parseFreqSpecFromId(trackId: string): {
  kind: "binaural" | "isochronic" | "solfeggio";
  frequencyHz: number;
  carrierHz: number;
} {
  if (trackId === "binaural_delta_2hz") return { kind: "binaural", frequencyHz: 2, carrierHz: 174 };
  if (trackId === "isochronic_delta_2hz") return { kind: "isochronic", frequencyHz: 2, carrierHz: 174 };
  if (trackId === "binaural_theta_5hz") return { kind: "binaural", frequencyHz: 5, carrierHz: 285 };
  if (trackId === "isochronic_theta_5hz") return { kind: "isochronic", frequencyHz: 5, carrierHz: 285 };
  if (trackId === "binaural_alpha_10hz") return { kind: "binaural", frequencyHz: 10, carrierHz: 432 };
  if (trackId === "isochronic_alpha_10hz") return { kind: "isochronic", frequencyHz: 10, carrierHz: 432 };
  if (trackId === "binaural_beta_16hz") return { kind: "binaural", frequencyHz: 16, carrierHz: 256 };
  if (trackId === "binaural_gamma_40hz") return { kind: "binaural", frequencyHz: 40, carrierHz: 256 };
  const match = trackId.match(/(\d+)hz/i);
  const hz = match ? Number(match[1]) : 432;
  return { kind: "solfeggio", frequencyHz: hz || 432, carrierHz: hz || 432 };
}

function startWebSynthesizedFrequency(
  ctx: AudioContext,
  trackId: string,
  volume: number,
  generation: number
): void {
  const spec = parseFreqSpecFromId(trackId);
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.0001, volume * 0.38), ctx.currentTime);
  master.connect(ctx.destination);

  const nodesToStop: OscillatorNode[] = [];
  const nodesToDisconnect: AudioNode[] = [master];

  if (spec.kind === "binaural") {
    const merger = ctx.createChannelMerger(2);
    merger.connect(master);
    const oscL = ctx.createOscillator();
    const oscR = ctx.createOscillator();
    oscL.type = "sine";
    oscR.type = "sine";
    oscL.frequency.setValueAtTime(spec.carrierHz, ctx.currentTime);
    oscR.frequency.setValueAtTime(spec.carrierHz + spec.frequencyHz, ctx.currentTime);
    oscL.connect(merger, 0, 0);
    oscR.connect(merger, 0, 1);
    oscL.start();
    oscR.start();
    nodesToStop.push(oscL, oscR);
    nodesToDisconnect.push(merger, oscL, oscR);
  } else if (spec.kind === "isochronic") {
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(0.5, ctx.currentTime);
    modGain.connect(master);
    const lfo = ctx.createOscillator();
    const lfoAmp = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(spec.frequencyHz, ctx.currentTime);
    lfoAmp.gain.setValueAtTime(0.5, ctx.currentTime);
    lfo.connect(lfoAmp);
    lfoAmp.connect(modGain.gain);

    const carrier = ctx.createOscillator();
    carrier.type = "sine";
    carrier.frequency.setValueAtTime(spec.carrierHz, ctx.currentTime);
    carrier.connect(modGain);
    lfo.start();
    carrier.start();
    nodesToStop.push(carrier, lfo);
    nodesToDisconnect.push(carrier, lfo, lfoAmp, modGain);
  } else {
    const oscMain = ctx.createOscillator();
    oscMain.type = "sine";
    oscMain.frequency.setValueAtTime(spec.frequencyHz, ctx.currentTime);
    const gMain = ctx.createGain();
    gMain.gain.setValueAtTime(0.88, ctx.currentTime);
    oscMain.connect(gMain);
    gMain.connect(master);

    const oscHarm = ctx.createOscillator();
    oscHarm.type = "sine";
    oscHarm.frequency.setValueAtTime(spec.frequencyHz * 2, ctx.currentTime);
    const gHarm = ctx.createGain();
    gHarm.gain.setValueAtTime(0.08, ctx.currentTime);
    oscHarm.connect(gHarm);
    gHarm.connect(master);

    oscMain.start();
    oscHarm.start();
    nodesToStop.push(oscMain, oscHarm);
    nodesToDisconnect.push(oscMain, oscHarm, gMain, gHarm);
  }

  freqWebMap.set(trackId, {
    gain: master,
    generation,
    stop: () => {
      nodesToStop.forEach((n) => {
        try { n.stop(); } catch {}
      });
      nodesToDisconnect.forEach((n) => {
        try { n.disconnect(); } catch {}
      });
    },
  });
}

export function stopZenFrequencyTrack(trackId: string): void {
  const webEntry = freqWebMap.get(trackId);
  if (webEntry) {
    freqWebMap.delete(trackId);
    webEntry.stop();
  }
  const nativeEntry = freqNativeMap.get(trackId);
  if (nativeEntry) {
    freqNativeMap.delete(trackId);
    void nativeEntry.sound.stopAsync().then(() => nativeEntry.sound.unloadAsync(), () => nativeEntry.sound.unloadAsync().catch(() => {}));
  }
}

export function stopZenFrequencyLoop(): void {
  freqGlobalGen++;
  Array.from(freqWebMap.keys()).forEach(stopZenFrequencyTrack);
  Array.from(freqNativeMap.keys()).forEach(stopZenFrequencyTrack);
}

export function setZenFrequencyVolume(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  freqMasterVolume = clamped;
  const effectiveGain = clamped * 0.38;
  freqWebMap.forEach(({ gain }) => {
    if (webAudioCtx) {
      try { gain.gain.setTargetAtTime(effectiveGain, webAudioCtx.currentTime, 0.04); } catch {}
    }
  });
  freqNativeMap.forEach(({ sound }) => {
    void sound.setVolumeAsync(clamped).catch(() => {});
  });
}

export async function startZenFrequencyLoop(
  trackId: string,
  assetRef: number,
  volume = freqMasterVolume,
  loop = true
): Promise<void> {
  stopZenFrequencyTrack(trackId);
  const myGen = ++freqGlobalGen;
  const clampedVol = Math.max(0, Math.min(1, volume));
  freqMasterVolume = clampedVol;
  if (clampedVol <= 0) return;

  try {
    if (Platform.OS === "web") {
      const ctx = getWebAudioContext();
      if (!ctx) return;
      if (ctx.state === "suspended") await ctx.resume();
      if (ctx.state !== "running") return;
      startWebSynthesizedFrequency(ctx, trackId, clampedVol, myGen);
      return;
    }

    const { sound } = await Audio.Sound.createAsync(assetRef, {
      isLooping: loop,
      volume: clampedVol,
    });
    freqNativeMap.set(trackId, { sound, generation: myGen });
    await sound.playAsync();
  } catch {}
}
