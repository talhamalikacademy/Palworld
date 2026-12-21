class SoundFXEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.65;
  private ambientEnabled = false;
  private ambientTimer: number | null = null;
  private chordStep = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopAmbient();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public getVolume(): number {
    return this.volume;
  }

  public setAmbientEnabled(enabled: boolean) {
    this.ambientEnabled = enabled;
    if (enabled && !this.muted) {
      this.startAmbient();
    } else {
      this.stopAmbient();
    }
  }

  public isAmbientEnabled(): boolean {
    return this.ambientEnabled;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14,
    slideTo?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    }
    const peak = Math.max(0.001, gainVal * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playUiClick() {
    this.tone(580, 0.06, 'triangle', 0.09, 760);
  }

  public playStep() {
    this.tone(110 + Math.random() * 25, 0.05, 'triangle', 0.05, 70);
  }

  public playGliderOpen() {
    this.tone(240, 0.24, 'sine', 0.12, 540);
    this.tone(420, 0.22, 'triangle', 0.08, 690, 0.05);
  }

  public playUpdraft() {
    this.tone(330, 0.35, 'sine', 0.14, 880);
    this.tone(495, 0.3, 'triangle', 0.09, 990, 0.04);
  }

  public playAttack(ranged = false) {
    if (ranged) {
      this.tone(720, 0.14, 'triangle', 0.12, 260);
    } else {
      this.tone(240, 0.11, 'sawtooth', 0.1, 95);
    }
  }

  public playHit(superEffective = false) {
    if (superEffective) {
      this.tone(220, 0.14, 'square', 0.14, 110);
      this.tone(660, 0.18, 'triangle', 0.12, 880, 0.03);
    } else {
      this.tone(175, 0.1, 'triangle', 0.12, 85);
    }
  }

  public playExplosion(isFire = false) {
    // Low sub-bass shockwave boom
    this.tone(isFire ? 115 : 98, 0.42, 'sawtooth', 0.24, 30);
    this.tone(64, 0.55, 'sine', 0.28, 22, 0.02);
    this.tone(isFire ? 310 : 210, 0.24, 'triangle', 0.16, 48, 0.03);
    // Filtered white-noise blast crackle
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const dur = isFire ? 0.55 : 0.44;
    const bufLen = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.pow(1 - i / bufLen, 1.85);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isFire ? 1600 : 1200, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public playHarvest() {
    this.tone(190, 0.09, 'square', 0.08, 120);
    this.tone(520, 0.08, 'sine', 0.07, 680, 0.05);
  }

  public playBuild() {
    this.tone(260, 0.09, 'triangle', 0.12, 340);
    this.tone(390, 0.12, 'sine', 0.1, 520, 0.06);
  }

  public playThrowSphere() {
    this.tone(360, 0.16, 'sine', 0.12, 740);
  }

  public playWobble(step: number) {
    const base = 340 + step * 75;
    this.tone(base, 0.12, 'sine', 0.11, base * 1.18);
  }

  public playCaptureSuccess() {
    this.tone(523.25, 0.18, 'triangle', 0.15);
    this.tone(659.25, 0.18, 'triangle', 0.15, undefined, 0.11);
    this.tone(783.99, 0.2, 'triangle', 0.16, undefined, 0.22);
    this.tone(1046.5, 0.42, 'sine', 0.18, undefined, 0.34);
  }

  public playCaptureFail() {
    this.tone(320, 0.16, 'sawtooth', 0.1, 140);
    this.tone(210, 0.2, 'sawtooth', 0.09, 110, 0.1);
  }

  public playShrineDiscover() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, idx) => {
      this.tone(n, 0.45, 'sine', 0.13, undefined, idx * 0.09);
    });
  }

  public playSummon() {
    this.tone(420, 0.14, 'sine', 0.12, 840);
    this.tone(630, 0.2, 'triangle', 0.09, 920, 0.05);
  }

  public playLevelUp() {
    [440, 554.37, 659.25, 880].forEach((n, idx) => {
      this.tone(n, 0.28, 'triangle', 0.14, undefined, idx * 0.08);
    });
  }

  public playIntroChime() {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((n, idx) => {
      this.tone(n, 1.35, 'sine', 0.085, undefined, idx * 0.22);
    });
    this.tone(130.81, 2.2, 'triangle', 0.06, 146.83, 0.1);
  }

  public playMapRoll(open: boolean) {
    if (open) {
      this.tone(220, 0.16, 'triangle', 0.1, 390);
      this.tone(440, 0.14, 'sine', 0.07, 580, 0.05);
    } else {
      this.tone(420, 0.14, 'triangle', 0.09, 210);
    }
  }

  public playTravelSlam() {
    this.tone(190, 0.28, 'sawtooth', 0.16, 52);
    this.tone(520, 0.34, 'sine', 0.14, 980, 0.06);
    this.tone(880, 0.4, 'triangle', 0.11, 1320, 0.14);
  }

  public playTravelArrive() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      this.tone(n, 0.36, 'sine', 0.13, undefined, idx * 0.06);
    });
  }

  private startAmbient() {
    if (this.ambientTimer !== null) return;
    const chords = [
      [261.63, 329.63, 392.0],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
    ];
    const playBar = () => {
      if (!this.ambientEnabled || this.muted) return;
      const chord = chords[this.chordStep % chords.length];
      this.chordStep++;
      chord.forEach((freq, i) => {
        this.tone(freq, 2.6, 'sine', 0.032, undefined, i * 0.12);
      });
    };
    playBar();
    this.ambientTimer = window.setInterval(playBar, 3200);
  }

  private stopAmbient() {
    if (this.ambientTimer !== null) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }
}

export const soundFX = new SoundFXEngine();
