export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private streamDestination: MediaStreamAudioDestinationNode | null = null;
  private musicInterval: number | null = null;
  private musicStep = 0;

  private soundEnabled = true;
  private musicEnabled = false;
  private narrationEnabled = true;
  private volume = 0.72;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.streamDestination = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.streamDestination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public getAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.streamDestination ? this.streamDestination.stream : null;
  }

  public configure(opts: {
    soundEnabled: boolean;
    musicEnabled: boolean;
    narrationEnabled: boolean;
    volume: number;
  }): void {
    this.soundEnabled = opts.soundEnabled;
    this.narrationEnabled = opts.narrationEnabled;
    this.volume = Math.max(0, Math.min(1, opts.volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
    const wantMusic = opts.musicEnabled;
    if (wantMusic !== this.musicEnabled) {
      this.musicEnabled = wantMusic;
      if (wantMusic) {
        this.startMusic();
      } else {
        this.stopMusic();
      }
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.25,
    startOffset = 0,
    endFreq?: number,
    target: 'sfx' | 'music' = 'sfx'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.musicGain) return;
    if (target === 'sfx' && !this.soundEnabled) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + Math.min(0.018, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(target === 'sfx' ? this.sfxGain : this.musicGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, gainLevel = 0.14, offset = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.soundEnabled) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.value = gainLevel;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(ctx.currentTime + offset);
  }

  public playShuffle(): void {
    if (!this.soundEnabled) return;
    for (let i = 0; i < 6; i++) {
      this.playNoiseBurst(0.055, 1400 + i * 220, 0.12, i * 0.075);
      this.playTone(220 + i * 30, 0.04, 'triangle', 0.04, i * 0.075);
    }
  }

  public playDraw(): void {
    if (!this.soundEnabled) return;
    this.playNoiseBurst(0.09, 1800, 0.13, 0);
    this.playTone(300, 0.16, 'sine', 0.12, 0, 560);
  }

  public playSuspense(): void {
    if (!this.soundEnabled) return;
    this.playTone(260, 0.1, 'triangle', 0.09, 0);
    this.playTone(290, 0.1, 'triangle', 0.1, 0.11);
    this.playTone(330, 0.12, 'triangle', 0.12, 0.22);
  }

  public playReveal(): void {
    if (!this.soundEnabled) return;
    this.playTone(523.25, 0.16, 'triangle', 0.22, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.22, 0.06);
    this.playTone(783.99, 0.28, 'sine', 0.24, 0.12);
    this.playTone(1046.5, 0.26, 'sine', 0.16, 0.16);
  }

  public playHit(): void {
    if (!this.soundEnabled) return;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', 0.2, idx * 0.065);
    });
  }

  public playMark(): void {
    if (!this.soundEnabled) return;
    this.playTone(660, 0.1, 'sine', 0.22, 0, 990);
    this.playTone(1320, 0.18, 'sine', 0.14, 0.05);
  }

  public playMiss(): void {
    if (!this.soundEnabled) return;
    this.playTone(320, 0.18, 'sine', 0.14, 0, 210);
    this.playTone(240, 0.22, 'triangle', 0.1, 0.12, 165);
  }

  public playCheer(): void {
    if (!this.soundEnabled) return;
    this.playNoiseBurst(0.35, 1600, 0.07, 0);
    this.playNoiseBurst(0.35, 2200, 0.06, 0.14);
    this.playTone(523.25, 0.18, 'triangle', 0.16, 0.02);
    this.playTone(659.25, 0.18, 'triangle', 0.16, 0.1);
    this.playTone(783.99, 0.26, 'triangle', 0.18, 0.18);
  }

  public playVictory(): void {
    if (!this.soundEnabled) return;
    const melody: Array<[number, number, number]> = [
      [523.25, 0.0, 0.18],
      [659.25, 0.14, 0.18],
      [783.99, 0.28, 0.18],
      [1046.5, 0.42, 0.34],
      [783.99, 0.66, 0.18],
      [1046.5, 0.82, 0.62],
    ];
    for (const [freq, offset, dur] of melody) {
      this.playTone(freq, dur, 'triangle', 0.26, offset);
      this.playTone(freq * 0.5, dur, 'sine', 0.12, offset);
    }
    this.playNoiseBurst(0.55, 1900, 0.08, 0.4);
  }

  public speak(text: string): void {
    if (!this.narrationEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'pt-BR';
      utter.rate = 1.05;
      utter.pitch = 1.15;
      utter.volume = Math.min(1, this.volume);
      const voices = window.speechSynthesis.getVoices();
      const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      if (ptVoice) utter.voice = ptVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech errors in restricted sandboxes
    }
  }

  public cancelSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // noop
      }
    }
  }

  private startMusic(): void {
    this.stopMusic();
    this.ensureContext();
    // Cheerful original kids marimba loop in C major pentatonic
    const pattern = [
      523.25, 659.25, 783.99, 659.25,
      880.0, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99,
      659.25, 523.25, 587.33, 523.25,
    ];
    const bass = [261.63, 0, 261.63, 0, 220.0, 0, 293.66, 0, 196.0, 0, 261.63, 0, 220.0, 0, 196.0, 0];

    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const idx = this.musicStep % pattern.length;
      this.playTone(pattern[idx], 0.22, 'sine', 0.2, 0, undefined, 'music');
      if (bass[idx] > 0) {
        this.playTone(bass[idx], 0.3, 'triangle', 0.14, 0, undefined, 'music');
      }
      this.musicStep++;
    }, 320);
  }

  private stopMusic(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public dispose(): void {
    this.stopMusic();
    this.cancelSpeech();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
