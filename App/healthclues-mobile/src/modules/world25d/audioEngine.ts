/**
 * Web Audio API synthesizer for HealthClues 2.5D World.
 * Generates procedural fantasy sound effects and ambient sounds with zero external asset dependencies.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private ambientHolds = new Set<symbol>();
  private ambientGain: GainNode | null = null;
  private footstepTimer: any = null;

  constructor() {
    // AudioContext will be initialized on first user interaction to comply with autoplay policy.
  }

  private initContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(value: boolean): void {
    this.muted = value;
    if (this.ambientGain) {
      this.ambientGain.gain.value = this.muted || this.ambientHolds.size ? 0 : 0.08;
    }
    if (this.muted) {
      this.stopFootsteps();
    }
  }

  public suspendAmbient(): () => void {
    const hold = Symbol();
    this.ambientHolds.add(hold);
    if (this.ambientGain) this.ambientGain.gain.value = 0;
    this.stopFootsteps();
    return () => {
      if (this.ambientHolds.delete(hold) && !this.ambientHolds.size && this.ambientGain && !this.muted) {
        this.ambientGain.gain.value = 0.08;
      }
    };
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Magical chime / harp sound when clicking an anchor or landmark.
   */
  public playClick(toneFreq: number = 523.25) {
    if (this.muted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const chords = [toneFreq, toneFreq * 1.25, toneFreq * 1.5, toneFreq * 2];
    chords.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.05);

      gain.gain.setValueAtTime(0, ctx.currentTime + index * 0.05);
      gain.gain.linearRampToValueAtTime(0.12 / (index + 1), ctx.currentTime + index * 0.05 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + index * 0.05 + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + index * 0.05);
      osc.stop(ctx.currentTime + index * 0.05 + 0.65);
    });
  }

  public playChime(freq: number = 587) {
    this.playClick(freq);
  }

  /**
   * Soft footsteps sound for gravel / stone path.
   */
  public playFootstep() {
    if (this.muted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    // Noise buffer for gravel crunch
    const bufferSize = ctx.sampleRate * 0.04; // 40ms burst
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.4));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // Bandpass filter to make it sound like earth/stone footsteps
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700 + Math.random() * 200, ctx.currentTime);
    filter.Q.setValueAtTime(2.5, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start();
  }

  public startFootsteps(intervalMs: number = 320) {
    if (this.muted) return;
    if (this.footstepTimer) return;
    this.playFootstep();
    this.footstepTimer = setInterval(() => {
      this.playFootstep();
    }, intervalMs);
  }

  public stopFootsteps() {
    if (this.footstepTimer) {
      clearInterval(this.footstepTimer);
      this.footstepTimer = null;
    }
  }

  /**
   * Triumphant arrival chime when character reaches a landmark.
   */
  public playArrival() {
    if (this.muted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51]; // A major arpeggio
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);

      gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.08 + 1.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + idx * 0.08);
      osc.stop(ctx.currentTime + idx * 0.08 + 1.25);
    });
  }

  /**
   * Subtle ambient wind and water breeze.
   */
  public startAmbient() {
    if (typeof window === 'undefined') return;
    const ctx = this.initContext();
    if (!ctx || this.ambientGain) return;

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02; // Pink noise
      lastOut = data[i];
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, ctx.currentTime);

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.setValueAtTime(this.muted || this.ambientHolds.size ? 0 : 0.06, ctx.currentTime);

    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(ctx.destination);

    noise.start();
  }
}

export const audioEngine = new SoundEngine();
