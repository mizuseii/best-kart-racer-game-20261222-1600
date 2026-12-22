// Procedural WebAudio: engine hum, pickups, boosts, hits, jingles. Starts on first input.
'use strict';
EC.Audio = {
  ctx: null, engineOsc: null, engineGain: null, muted: false,
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // engine: sawtooth + lowpass, pitch follows player speed
    this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60;
    const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 700;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(filt); filt.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start();
  },
  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.18, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.02);
  },
  noise(dur, vol, freqFrom, freqTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(freqFrom || 600, t0);
    f.frequency.exponentialRampToValueAtTime(freqTo || 2400, t0 + dur);
    const g = this.ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t0);
  },
  engine(speedRatio, racing) {
    if (!this.ctx) return;
    const target = racing && !this.muted ? 0.028 + speedRatio * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, this.ctx.currentTime, 0.06);
  },
  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.14); },
  pickup() { this.tone(660, 0.1, 'sine', 0.16); this.tone(990, 0.14, 'sine', 0.16, null, 0.07); },
  rouletteTick() { this.tone(1200, 0.04, 'square', 0.05); },
  itemReady() { this.tone(784, 0.1, 'triangle', 0.18); this.tone(1175, 0.18, 'triangle', 0.18, null, 0.08); },
  boost() { this.noise(0.55, 0.22, 400, 3200); this.tone(220, 0.5, 'sawtooth', 0.08, 660); },
  driftReady() { this.tone(1560, 0.12, 'sine', 0.12); },
  hit() { this.noise(0.3, 0.3, 300, 90); this.tone(140, 0.35, 'square', 0.16, 60); },
  shieldPop() { this.tone(520, 0.25, 'sine', 0.2, 180); this.noise(0.2, 0.12, 1800, 600); },
  thunder() { this.noise(0.7, 0.32, 2400, 120); this.tone(90, 0.6, 'sawtooth', 0.14, 45); },
  slip() { this.noise(0.4, 0.16, 900, 300); },
  lap(final) {
    const base = final ? [784, 988, 1175, 1568] : [659, 880, 1109];
    base.forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.18, null, i * 0.11));
  },
  finish(win) {
    const notes = win ? [523, 659, 784, 1047, 784, 1047] : [392, 440, 523, 659];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.2, null, i * 0.16));
  },
  click() { this.tone(700, 0.06, 'triangle', 0.1); },
};
