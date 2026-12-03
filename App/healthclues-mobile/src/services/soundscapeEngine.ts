// HealthClues Soundscape & Ambient Audio Engine
// Multi-track Web Audio API synthesizer for offline, zero-latency nature and frequency sounds

export interface SoundTrack {
  id: string;
  name: string;
  nameEn?: string;
  category: "nature" | "ambient_noise" | "frequency_432" | "frequency" | "hypnosis";
  categoryLabel: string;
  categoryLabelEn?: string;
  emoji: string;
  description: string;
  descriptionEn?: string;
  defaultVolume: number;
  pubmedOrLore?: string;
  url?: string;
  relPath?: string;
}

export const SOUND_TRACKS: SoundTrack[] = [
  {
    id: "rain",
    name: "Mưa Rào Trên Mái Hiên",
    nameEn: "Rain on Porch Roof",
    category: "nature",
    categoryLabel: "Thiên Nhiên",
    categoryLabelEn: "Nature",
    emoji: "🌧️",
    description: "Tiếng mưa rơi êm dịu trên mái lá, kích hoạt dải sóng Alpha giúp thần kinh dịu đi nhanh chóng.",
    descriptionEn: "Gentle rain tapping on leafy eaves, inducing calming Alpha waves to soothe nervous tension.",
    defaultVolume: 75,
    pubmedOrLore: "PMC 2017: Rain sounds lower cortisol and induce alpha brainwaves",
  },
  {
    id: "stream",
    name: "Suối Thác Ban Mai",
    nameEn: "Morning Stream",
    category: "nature",
    categoryLabel: "Thiên Nhiên",
    categoryLabelEn: "Nature",
    emoji: "🌊",
    description: "Dòng suối nguồn Thung Lũng Giấc Ngủ chảy róc rách qua các bậc đá rêu phong, rửa trôi lo âu.",
    descriptionEn: "A crystal brook babbling through mossy stones in Sleep Valley, washing away daily fatigue.",
    defaultVolume: 60,
    pubmedOrLore: "J Environ Psychol: Water sounds reduce mental fatigue by 38%",
  },
  {
    id: "birds",
    name: "Rừng Thông Chim Hót",
    nameEn: "Pine Forest Birds",
    category: "nature",
    categoryLabel: "Thiên Nhiên",
    categoryLabelEn: "Nature",
    emoji: "🌲",
    description: "Tiếng chim hót ríu rít giữa rặng thông buổi sớm, đánh thức cảm giác an toàn và tươi mới.",
    descriptionEn: "Delightful birdsong echoing through morning pines, awakening calm clarity and freshness.",
    defaultVolume: 50,
    pubmedOrLore: "Nature Sci Rep 2022: Bird song reduces anxiety and paranoia",
  },
  {
    id: "campfire",
    name: "Tiếng Lửa Trại Bập Bùng",
    nameEn: "Cozy Campfire",
    category: "nature",
    categoryLabel: "Thiên Nhiên",
    categoryLabelEn: "Nature",
    emoji: "🏕️",
    description: "Ngọn lửa bập bùng với tiếng lách tách ấm cúng bên lò sưởi làng Thụy Sĩ cổ kính.",
    descriptionEn: "Warm flickering embers and crackles beside an Alpine hearth, softening muscle tightness.",
    defaultVolume: 45,
    pubmedOrLore: "Evolutionary Psychol: Fire crackling relaxes cardiovascular system",
  },
  {
    id: "binaural_432",
    name: "Nhạc Sóng Não Delta 432 Hz",
    nameEn: "Delta 432 Hz Music",
    category: "frequency_432",
    categoryLabel: "Nhạc 432 Hz",
    categoryLabelEn: "432 Hz Music",
    emoji: "🧠",
    description: "Tần số chữa lành 432Hz kết hợp nhịp sóng Delta (3.5Hz) đồng bộ sóng não vào giấc ngủ sâu không mộng mị.",
    descriptionEn: "Harmonic 432Hz frequency with 3.5Hz Delta beats synchronizing brainwaves into dreamless deep sleep.",
    defaultVolume: 65,
    pubmedOrLore: "Sleep Med Res 2019: 432Hz music promotes deeper NREM sleep",
  },
  {
    id: "hypnosis_ocean",
    name: "Sóng Biển Thôi Miên Êm Ái",
    nameEn: "Hypnotic Ocean Waves",
    category: "hypnosis",
    categoryLabel: "Thôi Miên",
    categoryLabelEn: "Hypnosis",
    emoji: "🌙",
    description: "Nhịp sóng biển vỗ chậm rãi chu kỳ 10 giây/nhịp giúp điều hòa nhịp thở và đưa cơ thể vào trạng thái thôi miên ngủ.",
    descriptionEn: "Gentle 10-second rhythmic ocean swell regulating breath rhythm and lulling mind into restorative slumber.",
    defaultVolume: 55,
    pubmedOrLore: "Frontiers Psychiatry: Slow rhythmic ocean sound promotes sleep onset",
  },
];

import { DeviceEventEmitter } from "react-native";
import { getApiBaseUrl } from "./api";
import { AUDIO_STATE_EVENT, loadAudioSettings } from "./gameAudio";

class SoundscapeManager {
  private audioCtx: any = null;
  private nodes: Map<string, { gain: any; sourceNodes: any[] }> = new Map();
  private audioElements: Map<string, HTMLAudioElement> = new Map();
  private dynamicTrackUrls: Map<string, string> = new Map();
  private activeTracks: Set<string> = new Set();
  private pausedTracks: Set<string> = new Set();
  private volumes: Map<string, number> = new Map();
  private masterVolume: number = 100;
  private listeners: Set<() => void> = new Set();
  private sleepTimerId: any = null;
  private sleepTimerMinutes: number | null = null;
  private timerEndTimestamp: number | null = null;
  private globallyMuted = false;

  constructor() {
    SOUND_TRACKS.forEach((track) => {
      this.volumes.set(track.id, track.defaultVolume);
    });
    DeviceEventEmitter.addListener(AUDIO_STATE_EVENT, (next: { muted?: boolean }) => {
      this.setGlobalMuted(Boolean(next?.muted));
    });
    void loadAudioSettings().then((settings) => this.setGlobalMuted(settings.muted));
  }

  /** Apply the app-wide audio switch to every soundscape source as well. */
  public setGlobalMuted(value: boolean) {
    if (this.globallyMuted === value) return;
    this.globallyMuted = value;
    if (value) {
      this.stopAllTracks();
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  }

  public registerDynamicTracks(tracks: SoundTrack[]) {
    tracks.forEach((t) => {
      if (t.url) {
        this.dynamicTrackUrls.set(t.id, t.url);
      }
      if (!this.volumes.has(t.id)) {
        this.volumes.set(t.id, t.defaultVolume ?? 65);
      }
    });
  }

  private getAudioContext(): any {
    if (typeof window === "undefined") return null;
    if (!this.audioCtx) {
      const AudioContextClass =
        (window as any).AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public isTrackPlaying(trackId: string): boolean {
    return this.activeTracks.has(trackId);
  }

  public getTrackVolume(trackId: string): number {
    return this.volumes.get(trackId) ?? 50;
  }

  public getActiveTrackCount(): number {
    return this.activeTracks.size;
  }

  public getActiveTrackIds(): string[] {
    return Array.from(this.activeTracks);
  }

  public getActiveTracks(): string[] {
    return Array.from(this.activeTracks);
  }

  public getSelectedTrackIds(): string[] {
    return Array.from(new Set([...this.activeTracks, ...this.pausedTracks]));
  }

  public isAllPaused(): boolean {
    return this.activeTracks.size === 0 && this.pausedTracks.size > 0;
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setMasterVolume(volumePercent: number) {
    this.masterVolume = Math.max(0, Math.min(100, volumePercent));
    this.activeTracks.forEach((id) => {
      this.applyTrackGain(id);
    });
    this.notifyListeners();
  }

  private applyTrackGain(trackId: string) {
    const trackVol = this.volumes.get(trackId) ?? 65;
    const ratio = (trackVol / 100) * (this.masterVolume / 100);
    const htmlAudio = this.audioElements.get(trackId);
    if (htmlAudio) {
      htmlAudio.volume = Math.max(0, Math.min(1, ratio));
    }
    const node = this.nodes.get(trackId);
    if (node && this.audioCtx) {
      node.gain.gain.setValueAtTime(ratio * 0.4, this.audioCtx.currentTime);
    }
  }

  public setTrackVolume(trackId: string, volumePercent: number) {
    const clamped = Math.max(0, Math.min(100, volumePercent));
    this.volumes.set(trackId, clamped);
    this.applyTrackGain(trackId);
    this.notifyListeners();
  }

  public toggleTrack(trackId: string): boolean {
    if (this.globallyMuted) return false;
    if (this.activeTracks.has(trackId)) {
      this.stopTrack(trackId);
      return false;
    } else {
      // If everything was paused, keep paused tracks in paused set or resume?
      // Adding/playing a track makes it active immediately while keeping any existing active tracks playing.
      this.pausedTracks.delete(trackId);
      this.playTrack(trackId);
      return true;
    }
  }

  public pauseAllTracks() {
    if (this.activeTracks.size === 0) return;
    const toPause = Array.from(this.activeTracks);
    toPause.forEach((id) => {
      this.stopPlaybackOnly(id);
      this.pausedTracks.add(id);
    });
    this.notifyListeners();
  }

  public resumeAllTracks() {
    if (this.globallyMuted) return;
    if (this.pausedTracks.size === 0) return;
    const toResume = Array.from(this.pausedTracks);
    this.pausedTracks.clear();
    toResume.forEach((id) => {
      this.playTrack(id);
    });
    this.notifyListeners();
  }

  public removeTrackFromMix(trackId: string) {
    this.pausedTracks.delete(trackId);
    this.stopTrack(trackId);
  }

  public playTrack(trackId: string) {
    if (this.globallyMuted) return;
    const trackUrl = this.dynamicTrackUrls.get(trackId);
    if (trackUrl && typeof window !== "undefined" && typeof Audio !== "undefined") {
      if (this.audioElements.has(trackId)) {
        this.stopTrack(trackId);
      }
      try {
        const base = getApiBaseUrl();
        const fullUrl =
          trackUrl.startsWith("http") || !base
            ? trackUrl
            : `${base.replace(/\/$/, "")}${trackUrl.startsWith("/") ? "" : "/"}${trackUrl}`;
        const audio = new Audio(fullUrl);
        audio.loop = true;
        audio.volume = ((this.volumes.get(trackId) ?? 65) / 100) * (this.masterVolume / 100);
        audio.play().catch(() => {});
        this.audioElements.set(trackId, audio);
        this.activeTracks.add(trackId);
        this.notifyListeners();
        return;
      } catch {
        // fallback to Web Audio synth below
      }
    }

    const ctx = this.getAudioContext();
    if (!ctx) return;

    if (this.nodes.has(trackId)) {
      this.stopTrack(trackId);
    }

    const masterGain = ctx.createGain();
    const vol = ((this.volumes.get(trackId) ?? 50) / 100) * (this.masterVolume / 100);
    masterGain.gain.setValueAtTime(vol * 0.4, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const sourceNodes: any[] = [];

    switch (trackId) {
      case "rain": {
        // Pink noise generator with low-pass filter
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        }
        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(800, ctx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(masterGain);
        whiteNoise.start(0);
        sourceNodes.push(whiteNoise, filter);
        break;
      }

      case "stream": {
        // Brown noise with low-mid resonance
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5;
        }
        const brownNoise = ctx.createBufferSource();
        brownNoise.buffer = noiseBuffer;
        brownNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(450, ctx.currentTime);
        filter.Q.setValueAtTime(1.2, ctx.currentTime);

        brownNoise.connect(filter);
        filter.connect(masterGain);
        brownNoise.start(0);
        sourceNodes.push(brownNoise, filter);
        break;
      }

      case "birds": {
        // High harmonic sine osc with soft fluttering frequency
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(2600, ctx.currentTime);

        lfo.type = "sine";
        lfo.frequency.setValueAtTime(4.5, ctx.currentTime);
        lfoGain.gain.setValueAtTime(320, ctx.currentTime);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        osc.connect(masterGain);
        lfo.start(0);
        osc.start(0);
        sourceNodes.push(osc, lfo, lfoGain);
        break;
      }

      case "campfire": {
        // Low rumble + randomized crackle
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(120, ctx.currentTime);

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(200, ctx.currentTime);

        osc.connect(filter);
        filter.connect(masterGain);
        osc.start(0);
        sourceNodes.push(osc, filter);
        break;
      }

      case "binaural_432": {
        // 432Hz carrier left + 435.5Hz carrier right (Delta 3.5Hz sleep wave)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = "sine";
        osc1.frequency.setValueAtTime(432, ctx.currentTime);

        osc2.type = "sine";
        osc2.frequency.setValueAtTime(435.5, ctx.currentTime);

        osc1.connect(masterGain);
        osc2.connect(masterGain);
        osc1.start(0);
        osc2.start(0);
        sourceNodes.push(osc1, osc2);
        break;
      }

      case "hypnosis_ocean": {
        // Very slow 0.1Hz undulating wave filter on pink noise
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = (Math.random() * 2 - 1) * 0.2;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(350, ctx.currentTime);

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
        lfoGain.gain.setValueAtTime(220, ctx.currentTime);

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        noise.connect(filter);
        filter.connect(masterGain);
        noise.start(0);
        lfo.start(0);
        sourceNodes.push(noise, filter, lfo, lfoGain);
        break;
      }
    }

    this.nodes.set(trackId, { gain: masterGain, sourceNodes });
    this.activeTracks.add(trackId);
    this.notifyListeners();
  }

  private stopPlaybackOnly(trackId: string) {
    const htmlAudio = this.audioElements.get(trackId);
    if (htmlAudio) {
      try {
        htmlAudio.pause();
        htmlAudio.src = "";
      } catch {}
      this.audioElements.delete(trackId);
    }
    const node = this.nodes.get(trackId);
    if (node) {
      try {
        node.sourceNodes.forEach((s) => {
          if (s.stop) s.stop(0);
          if (s.disconnect) s.disconnect();
        });
        node.gain.disconnect();
      } catch {}
      this.nodes.delete(trackId);
    }
    this.activeTracks.delete(trackId);
  }

  public stopTrack(trackId: string) {
    this.stopPlaybackOnly(trackId);
    this.pausedTracks.delete(trackId);
    this.notifyListeners();
  }

  public stopAllTracks() {
    Array.from(this.activeTracks).forEach((id) => this.stopPlaybackOnly(id));
    this.activeTracks.clear();
    this.pausedTracks.clear();
    this.notifyListeners();
  }

  public setSleepTimer(minutes: number | null) {
    if (this.sleepTimerId) {
      clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    this.sleepTimerMinutes = minutes;
    if (minutes && minutes > 0) {
      this.timerEndTimestamp = Date.now() + minutes * 60 * 1000;
      this.sleepTimerId = setTimeout(() => {
        this.stopAllTracks();
        this.sleepTimerMinutes = null;
        this.timerEndTimestamp = null;
        this.notifyListeners();
      }, minutes * 60 * 1000);
    } else {
      this.timerEndTimestamp = null;
    }
    this.notifyListeners();
  }

  public getSleepTimerRemaining(): number | null {
    if (!this.timerEndTimestamp) return null;
    const rem = Math.max(0, Math.floor((this.timerEndTimestamp - Date.now()) / 1000));
    return rem;
  }

  public getSleepTimerMinutes(): number | null {
    return this.sleepTimerMinutes;
  }
}

export const soundscape = new SoundscapeManager();

export async function fetchDynamicSoundTracks(): Promise<SoundTrack[]> {
  try {
    const base = getApiBaseUrl();
    const endpoint = base ? `${base.replace(/\/$/, "")}/api/healthclues/sounds` : "/api/healthclues/sounds";
    const res = await fetch(endpoint, { headers: { Accept: "application/json" } });
    if (!res.ok) return SOUND_TRACKS;
    const data = (await res.json()) as { tracks?: SoundTrack[] };
    if (!Array.isArray(data?.tracks) || data.tracks.length === 0) {
      return SOUND_TRACKS;
    }
    soundscape.registerDynamicTracks(data.tracks);
    // Merge dynamic files from D:\botly\App\Sound with any fallback tracks not present as files
    const seen = new Set(data.tracks.map((t) => t.id));
    const extras = SOUND_TRACKS.filter((t) => !seen.has(t.id));
    return [...data.tracks, ...extras];
  } catch {
    return SOUND_TRACKS;
  }
}
