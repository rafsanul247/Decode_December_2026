const MUTE_KEY = 'decodify.mute.v1';

type OscType = OscillatorType;

/**
 * Self-contained Web Audio API synthesizer for SFX and subtle ambient music.
 *
 * Requires zero external audio files so the build is always 100% portable and
 * offline-safe. Gracefully no-ops in headless/Node environments.
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicActive = false;

  constructor() {
    this.muted = this.loadMute();
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.ensureContext();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  private loadMute(): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveMute(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.saveMute();
    if (this.muted) {
      this.stopMusicLoop();
    } else {
      this.ensureContext();
      if (this.musicActive) this.startMusicLoop();
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscType = 'triangle',
    gainPeak = 0.14,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private noise(durationSec: number, gainPeak = 0.08): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
  }

  /* ------------------------------------------------------------------ SFX */

  playJump(isWall = false): void {
    if (isWall) {
      this.tone(330, 620, 0.11, 'square', 0.09);
      this.tone(480, 740, 0.09, 'triangle', 0.08, 0.03);
      return;
    }
    this.tone(240, 520, 0.12, 'triangle', 0.13);
  }

  playDash(): void {
    this.noise(0.14, 0.12);
    this.tone(620, 220, 0.15, 'sawtooth', 0.08);
  }

  playLand(): void {
    this.tone(130, 65, 0.06, 'sine', 0.07);
  }

  playCoin(combo = 0): void {
    const pitch = Math.min(1.5, 1 + combo * 0.06);
    this.tone(740 * pitch, 880 * pitch, 0.06, 'sine', 0.11);
    this.tone(1046 * pitch, 1318 * pitch, 0.11, 'triangle', 0.11, 0.045);
  }

  playFragment(): void {
    this.tone(523, 659, 0.08, 'triangle', 0.13, 0);
    this.tone(659, 784, 0.08, 'triangle', 0.13, 0.07);
    this.tone(784, 1046, 0.16, 'sine', 0.15, 0.14);
  }

  playKey(): void {
    this.tone(587, 880, 0.09, 'square', 0.08, 0);
    this.tone(880, 1175, 0.16, 'triangle', 0.12, 0.07);
  }

  playUnlock(): void {
    this.tone(440, 554, 0.09, 'triangle', 0.13, 0);
    this.tone(554, 659, 0.09, 'triangle', 0.13, 0.08);
    this.tone(659, 880, 0.18, 'sine', 0.15, 0.16);
  }

  playSwitch(): void {
    this.tone(360, 540, 0.08, 'square', 0.07);
  }

  playCheckpoint(): void {
    this.tone(493, 659, 0.1, 'sine', 0.12, 0);
    this.tone(659, 987, 0.18, 'triangle', 0.13, 0.09);
  }

  playSpring(): void {
    this.tone(240, 760, 0.2, 'sine', 0.14);
    this.tone(320, 880, 0.16, 'triangle', 0.09, 0.03);
  }

  playOrb(): void {
    this.tone(440, 880, 0.14, 'sine', 0.12);
    this.tone(660, 1100, 0.12, 'triangle', 0.09, 0.04);
  }

  playStomp(): void {
    this.tone(320, 110, 0.11, 'sawtooth', 0.11);
    this.tone(480, 680, 0.08, 'triangle', 0.09, 0.04);
  }

  playHurt(): void {
    this.tone(240, 95, 0.18, 'sawtooth', 0.14);
    this.noise(0.12, 0.09);
  }

  playDeath(): void {
    this.tone(360, 180, 0.16, 'sawtooth', 0.12, 0);
    this.tone(240, 85, 0.28, 'sawtooth', 0.12, 0.14);
  }

  playComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.tone(freq, freq * 1.02, 0.16, 'triangle', 0.13, i * 0.09);
    });
  }

  playGameOver(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      this.tone(freq, freq * 0.96, 0.2, 'sawtooth', 0.09, i * 0.13);
    });
  }

  playUiSelect(): void {
    this.tone(520, 580, 0.04, 'sine', 0.06);
  }

  playUiConfirm(): void {
    this.tone(520, 780, 0.09, 'triangle', 0.09);
  }

  /* --------------------------------------------------------- ambient BGM */

  startMusic(): void {
    this.musicActive = true;
    if (!this.muted) this.startMusicLoop();
  }

  stopMusic(): void {
    this.musicActive = false;
    this.stopMusicLoop();
  }

  private startMusicLoop(): void {
    if (typeof window === 'undefined' || this.musicTimer !== null) return;
    // Soft minor-pentatonic pulse (A3, C4, D4, E4, G4)
    const bass = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98];
    const arp = [440, 523.25, 659.25, 587.33, 440, 523.25, 783.99, 659.25];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.musicActive) return;
      const idx = this.musicStep % bass.length;
      this.tone(bass[idx], bass[idx], 0.22, 'triangle', 0.028);
      if (this.musicStep % 2 === 0) {
        const a = arp[(this.musicStep / 2) % arp.length];
        this.tone(a, a, 0.14, 'sine', 0.018, 0.05);
      }
      this.musicStep += 1;
    }, 280);
  }

  private stopMusicLoop(): void {
    if (typeof window !== 'undefined' && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audio = new AudioManager();
