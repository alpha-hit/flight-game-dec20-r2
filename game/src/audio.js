// All sound is synthesised with WebAudio — no audio files, no network.
// A soft two-stroke putter for the engine, wind that rises with speed,
// glass chimes for rings, a warm chord when a bloom wakes, bee buzz,
// and a little dawn melody on the title screen.

export class DawnAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.master = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startEngineLoop();
    this.startWindLoop();
  }

  startEngineLoop() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 72;
    const putter = ctx.createOscillator();
    putter.type = 'square';
    putter.frequency.value = 13;
    const putterGain = ctx.createGain();
    putterGain.gain.value = 0.35;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    putter.connect(putterGain);
    putterGain.connect(this.engineGain.gain);
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    putter.start();
  }

  startWindLoop() {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.82 + white * 0.18;
      data[i] = last * 2.4;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0;
    source.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    source.start();
  }

  setFlightSound(speedRatio, boosting, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const engineLevel = flying ? 0.05 + speedRatio * 0.05 : 0.0;
    this.engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(64 + speedRatio * 58 + (boosting ? 16 : 0), t, 0.1);
    this.windGain.gain.setTargetAtTime(flying ? 0.015 + speedRatio * 0.075 : 0.0, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(520 + speedRatio * 900, t, 0.15);
  }

  tone(freq, startIn, duration, type = 'sine', level = 0.16, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + startIn;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(level, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  ringChime(combo) {
    const base = 880 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, 0, 0.5, 'sine', 0.18);
    this.tone(base * 1.5, 0.06, 0.55, 'sine', 0.13);
    this.tone(base * 2, 0.12, 0.6, 'triangle', 0.08);
  }

  centreRingChime(combo) {
    this.ringChime(combo);
    this.tone(1568, 0.1, 0.7, 'sine', 0.14);
    this.tone(2093, 0.18, 0.8, 'sine', 0.1);
  }

  bloomWakeChord() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, i * 0.09, 1.4, 'triangle', 0.14);
    });
    this.tone(261.63, 0, 1.6, 'sine', 0.1);
  }

  pollenRelease() {
    this.tone(1180, 0, 0.45, 'sine', 0.07, 620);
    this.tone(1760, 0.05, 0.4, 'sine', 0.05, 880);
  }

  beeSting() {
    this.tone(196, 0, 0.28, 'sawtooth', 0.16, 98);
    this.tone(1480, 0, 0.16, 'square', 0.05, 900);
  }

  gustWarning() {
    this.tone(440, 0, 0.22, 'triangle', 0.1);
    this.tone(440, 0.28, 0.22, 'triangle', 0.1);
  }

  nearMissWhoosh() {
    this.tone(320, 0, 0.35, 'sine', 0.08, 980);
  }

  landingThump(gentle) {
    this.tone(gentle ? 98 : 74, 0, 0.5, 'sine', 0.24, 49);
    if (gentle) [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.15 + i * 0.11, 1.1, 'triangle', 0.12));
  }

  crashClatter() {
    this.tone(82, 0, 0.8, 'sawtooth', 0.2, 41);
    this.tone(1244, 0.02, 0.3, 'square', 0.06, 311);
    this.tone(622, 0.12, 0.4, 'square', 0.05, 155);
  }

  uiClick() {
    this.tone(740, 0, 0.12, 'triangle', 0.1);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
