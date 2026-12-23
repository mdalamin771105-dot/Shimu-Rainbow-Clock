import { AlarmSoundId } from '../types';

export interface AlarmSoundOption {
  id: AlarmSoundId;
  name: string;
  description: string;
}

export const ALARM_SOUND_OPTIONS: AlarmSoundOption[] = [
  { id: 'classic_bell', name: 'Classic Bell', description: 'Crisp double-strike harmonic bell' },
  { id: 'crystal_chime', name: 'Crystal Chime', description: 'Ascending pentatonic glass chime' },
  { id: 'soft_marimba', name: 'Soft Marimba', description: 'Warm wooden morning arpeggio' },
  { id: 'morning_pulse', name: 'Morning Pulse', description: 'Gentle rising rhythmic tone' },
  { id: 'dhaka_temple', name: 'Resonant Gong', description: 'Deep bronze resonant chime' },
];

class AlarmAudioEngine {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private isPlaying = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playNote(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    peakGain = 0.2
  ): void {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private triggerPattern(soundId: AlarmSoundId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (soundId) {
      case 'classic_bell':
        this.playNote(ctx, 880, 0, 0.35, 'triangle', 0.24);
        this.playNote(ctx, 1760, 0, 0.25, 'sine', 0.12);
        this.playNote(ctx, 880, 0.22, 0.45, 'triangle', 0.24);
        this.playNote(ctx, 1760, 0.22, 0.32, 'sine', 0.12);
        break;
      case 'crystal_chime':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
          this.playNote(ctx, freq, i * 0.11, 0.65, 'sine', 0.16);
        });
        break;
      case 'soft_marimba':
        [392, 493.88, 587.33, 493.88, 783.99].forEach((freq, i) => {
          this.playNote(ctx, freq, i * 0.14, 0.28, 'triangle', 0.22);
        });
        break;
      case 'morning_pulse':
        [440, 554.37, 659.25, 880].forEach((freq, i) => {
          this.playNote(ctx, freq, i * 0.22, 0.18, 'sine', 0.19);
        });
        break;
      case 'dhaka_temple':
        this.playNote(ctx, 220, 0, 1.35, 'sine', 0.28);
        this.playNote(ctx, 440, 0, 0.95, 'triangle', 0.11);
        this.playNote(ctx, 661.5, 0.01, 0.7, 'sine', 0.09);
        break;
    }
  }

  public preview(soundId: AlarmSoundId): void {
    this.stop();
    this.triggerPattern(soundId);
  }

  public startLoop(soundId: AlarmSoundId): void {
    this.stop();
    this.isPlaying = true;
    this.triggerPattern(soundId);
    this.loopTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.triggerPattern(soundId);
    }, 1800);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }
}

export const alarmAudio = new AlarmAudioEngine();
