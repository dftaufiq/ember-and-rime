// audio.js — one job: synthesised sound effects.
// WebAudio oscillators and filtered noise only — no audio files, no network.
// The context is created on the first key press, never before (browsers
// require a gesture; screenshot runs never create one).

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch { this.ctx = null; }
  }

  _tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* audio is cosmetic; never break the game */ }
  }

  _noise(dur, gain, cutoff) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = cutoff;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(this.ctx.destination);
      src.start(t);
    } catch { /* cosmetic */ }
  }

  hit() { this._noise(0.09, 0.5, 1800); this._tone(140, 0.1, 'triangle', 0.35, 60); }
  heavyHit() { this._noise(0.16, 0.7, 1200); this._tone(110, 0.18, 'triangle', 0.5, 45); }
  block() { this._tone(220, 0.07, 'square', 0.16, 160); this._noise(0.05, 0.2, 900); }
  swing() { this._noise(0.07, 0.14, 2400); }
  jump() { this._tone(300, 0.09, 'sine', 0.12, 520); }
  ko() { this._tone(392, 0.5, 'sawtooth', 0.25, 98); this._noise(0.4, 0.4, 700); }
  special() { this._tone(220, 0.35, 'sawtooth', 0.22, 880); this._noise(0.3, 0.4, 3000); }
  round() { this._tone(523, 0.12, 'triangle', 0.25); this._tone(784, 0.2, 'triangle', 0.25); }
}
