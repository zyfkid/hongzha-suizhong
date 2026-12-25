/**
 * 零依赖 Web Audio 程序化音效引擎
 * 涵盖火箭发射、建筑爆炸、大楼倒塌、EMP 脉冲、巡逻机警报与校园重建音效
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;

  public unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

    // Punchy ignition thump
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

    // Rocket exhaust whoosh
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

  public playExplosion(heavy = false): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = heavy ? 1.15 : 0.65;

    // Sub-bass shockwave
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

    // Filtered blast roar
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

    // Deep cascading structural rumble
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

    // Reward coin double chime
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
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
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
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      this.playTone(f, 0.22, 0.12, 'triangle', now + idx * 0.085);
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
