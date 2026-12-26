/**
 * 零依赖 Web Audio 小 GTA 程序化音效 + 3 频道车载校园广播 FM 合成引擎
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;

  // Campus FM Radio step sequencer (plays cleanly while driving!)
  private radioStation = 'off';
  private radioStep = 0;
  private radioAccum = 0;

  public unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.5);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.unlock();
      this.playClick();
    }
    return this.enabled;
  }

  public setRadioStation(stationId: string): void {
    this.radioStation = stationId;
    this.radioStep = 0;
    this.radioAccum = 0;
  }

  /**
   * 帧更新车载校园广播 FM 节拍（轻量零分配 Web Audio 合成）
   */
  public updateRadio(dt: number, inVehicle: boolean): void {
    if (!inVehicle || !this.enabled || this.radioStation === 'off') return;
    const ctx = this.ready();
    if (!ctx) return;

    const stepDur =
      this.radioStation === 'rock' ? 0.22 : this.radioStation === 'lofi' ? 0.36 : 0.24;
    this.radioAccum += dt;
    if (this.radioAccum < stepDur) return;
    this.radioAccum -= stepDur;

    const now = ctx.currentTime;
    const s = this.radioStep++ % 16;

    if (this.radioStation === 'rock') {
      // Driving synth-rock bassline & kick
      const bassNotes = [110, 110, 130.8, 146.8, 110, 110, 164.8, 146.8, 98, 98, 110, 130.8, 146.8, 130.8, 110, 98];
      this.playTone(bassNotes[s], 0.16, 0.045, 'sawtooth', now);
      if (s % 4 === 0) this.playKick(now, 0.08);
      if (s % 4 === 2) this.playHat(now, 0.035);
      if (s % 2 === 0) {
        const lead = [440, 523.25, 659.25, 587.33, 440, 392, 440, 523.25][(s / 2) % 8];
        this.playTone(lead, 0.14, 0.028, 'square', now);
      }
    } else if (this.radioStation === 'lofi') {
      // Warm chill electric piano chords
      const chords = [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
      ];
      if (s % 4 === 0) {
        const ch = chords[(s / 4) % 4];
        for (const f of ch) this.playTone(f, 0.9, 0.018, 'triangle', now);
      }
      if (s === 0 || s === 6 || s === 10) this.playKick(now, 0.05);
      if (s % 4 === 2) this.playHat(now, 0.02);
    } else if (this.radioStation === 'chip') {
      // Upbeat retro campus chiptune melody
      const mel = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 1046.5, 880, 783.99, 659.25];
      this.playTone(mel[s], 0.16, 0.032, 'square', now);
      if (s % 2 === 0) this.playTone(mel[s] * 0.25, 0.18, 0.04, 'triangle', now);
      if (s % 4 === 0) this.playKick(now, 0.06);
    }
  }

  private playKick(now: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.1);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private playHat(now: number, vol: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(hp).connect(g).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.05);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ready(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state === 'suspended') return null;
    return this.ctx;
  }

  public playLaunch(cluster = false): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(cluster ? 220 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    oscGain.gain.setValueAtTime(0.32, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.38);
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.04);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.45);
  }

  public playFireworkLaunch(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1680, now + 0.16);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playRailgun(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1850, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.32);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
    this.playTone(2200, 0.08, 0.1, 'sine', now);
  }

  public playExplosion(heavy = false): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = heavy ? 1.15 : 0.65;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 95 : 120, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + dur * 0.75);
    subGain.gain.setValueAtTime(heavy ? 0.55 : 0.42, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.8);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + dur);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 1800 : 1400, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.48 : 0.34, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp).connect(nGain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.05);
  }

  public playCollapse(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    this.playExplosion(true);

    const rumble = ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(360, now + 0.15);
    bp.frequency.linearRampToValueAtTime(110, now + 1.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.4, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    rumble.connect(bp).connect(g).connect(ctx.destination);
    rumble.start(now + 0.08);
    rumble.stop(now + 1.6);

    this.playTone(660, 0.12, 0.12, 'triangle', now + 0.32);
    this.playTone(880, 0.16, 0.14, 'triangle', now + 0.44);
  }

  public playEmpPulse(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.45);
    filter.Q.value = 3.5;
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(filter).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
    this.playTone(1320, 0.14, 0.12, 'sine', now + 0.02);
  }

  public playSirenChirp(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(1180, now + 0.28);
    osc.frequency.linearRampToValueAtTime(640, now + 0.56);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playTireScreech(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2250, now);
    bp.Q.value = 7.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.24);
  }

  public playPropSmash(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(280 + Math.random() * 140, 0.12, 0.11, 'square', now);
    this.playTone(150, 0.15, 0.12, 'triangle', now + 0.02);
  }

  public playWastedDrop(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 1.1);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.3);
    this.playTone(220, 0.85, 0.12, 'triangle', now + 0.05);
    this.playTone(196, 0.9, 0.12, 'triangle', now + 0.28);
  }

  public playPayNSpray(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Spray paint hiss + triumphant chord!
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 3400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(hp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.48);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.24, 0.11, 'triangle', now + 0.25 + i * 0.07);
    });
  }

  public playGoalCheer(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this.playTone(f, 0.24, 0.12, 'triangle', now + i * 0.08);
    });
  }

  public playDroneAlert(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(740, 0.09, 0.08, 'square', now);
    this.playTone(980, 0.09, 0.08, 'square', now + 0.11);
  }

  public playRebuild(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone(freq, 0.18, 0.11, 'triangle', now + idx * 0.08);
    });
  }

  public playClick(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.playTone(620, 0.05, 0.06, 'sine', ctx.currentTime);
  }

  public playStarCollect(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(880, 0.12, 0.11, 'triangle', now);
    this.playTone(1174.66, 0.14, 0.12, 'triangle', now + 0.08);
    this.playTone(1567.98, 0.22, 0.13, 'sine', now + 0.16);
  }

  public playCheckpoint(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(659.25, 0.1, 0.11, 'sine', now);
    this.playTone(987.77, 0.16, 0.12, 'triangle', now + 0.07);
  }

  public playMissionComplete(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Iconic GTA-inspired rising triumphant fanfare
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, idx) => {
      this.playTone(f, 0.26, 0.13, 'triangle', now + idx * 0.09);
    });
  }

  public playNitroWhoosh(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    noise.connect(bp).connect(g).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.36);
  }

  public playCarHorn(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(420, 0.14, 0.08, 'sawtooth', now);
    this.playTone(525, 0.14, 0.07, 'sawtooth', now);
  }

  private playTone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    startTime: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
