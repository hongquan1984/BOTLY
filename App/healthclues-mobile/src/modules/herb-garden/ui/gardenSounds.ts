import { Platform } from 'react-native';

const notes = {
  open: [440, 587], close: [587, 440], buy_seed: [660, 880], plant_seed: [392, 523],
  ready: [523, 660, 784], harvest: [440, 660, 740], craft_tea: [494, 622, 831], sell_tea: [587, 784, 988],
} as const;
type Cue = keyof typeof notes;

const clips: Record<Cue, number> = {
  open: require('../../../../assets/herb-garden/sounds/open.wav'),
  close: require('../../../../assets/herb-garden/sounds/close.wav'),
  buy_seed: require('../../../../assets/herb-garden/sounds/buy-seed.wav'),
  plant_seed: require('../../../../assets/herb-garden/sounds/plant-seed.wav'),
  ready: require('../../../../assets/herb-garden/sounds/ready.wav'),
  harvest: require('../../../../assets/herb-garden/sounds/harvest.wav'),
  craft_tea: require('../../../../assets/herb-garden/sounds/craft-tea.wav'),
  sell_tea: require('../../../../assets/herb-garden/sounds/sell-tea.wav'),
};

let unlocked = false;
let webAudio: AudioContext | undefined;
let webResume: Promise<void> | undefined;

/** Only call from an explicit player action. */
export function unlockGardenSound() {
  unlocked = true;
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    webAudio ??= new Audio();
    if (webAudio.state !== 'running' && !webResume) {
      webResume = webAudio.resume().catch(() => {}).finally(() => { webResume = undefined; });
    }
  } catch {
    // Browser autoplay policy or missing audio support must not affect the garden.
  }
}

async function playWeb(cue: Cue) {
  await webResume;
  const context = webAudio;
  if (context?.state !== 'running') return;
  const start = context.currentTime + 0.005;
  notes[cue].forEach((frequency, index) => {
    const time = start + index * 0.067;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.075, time + 0.012);
    gain.gain.linearRampToValueAtTime(0, time + 0.12);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(time);
    oscillator.stop(time + 0.12);
  });
}

async function playNative(cue: Cue) {
  const { Audio } = require('expo-av') as typeof import('expo-av');
  const { sound } = await Audio.Sound.createAsync(clips[cue], { volume: 0.34 });
  const release = () => {
    sound.setOnPlaybackStatusUpdate(null);
    return sound.unloadAsync().catch(() => {});
  };
  sound.setOnPlaybackStatusUpdate(status => {
    if (!status.isLoaded || status.didJustFinish) void release();
  });
  try {
    await sound.playAsync();
  } catch {
    await release();
  }
}

export function playGardenSound(cue: Cue) {
  if (!unlocked) return;
  const playback = Platform.OS === 'web' ? playWeb(cue) : playNative(cue);
  void playback.catch(() => {});
}
