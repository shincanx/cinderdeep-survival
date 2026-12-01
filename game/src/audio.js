// Synthesized sound effects — WebAudio oscillators and noise only, no audio
// files, so the game stays fully static and offline. Everything is guarded:
// audio starts only after a user gesture, and silence is fine in headless runs.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.drone = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.startDrone();
    } catch {
      this.ctx = null;
    }
  }

  startDrone() {
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 48;
      gain.gain.value = 0.035;
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.07;
      lfoGain.gain.value = 0.015;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      lfo.start();
      this.drone = { osc, gain, lfo };
    } catch { /* silence is acceptable */ }
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* ignore */ }
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass || 1200;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
    } catch { /* ignore */ }
  }

  mine() { this.noise(0.09, 0.2, 900); this.tone(180, 0.08, 'square', 0.06, 90); }
  pickup() { this.tone(660, 0.09, 'sine', 0.1, 990); }
  build() { this.noise(0.12, 0.18, 700); this.tone(140, 0.14, 'triangle', 0.12, 90); }
  eat() { this.tone(420, 0.1, 'sine', 0.1, 300); this.tone(520, 0.12, 'sine', 0.08, 340); }
  hurt() { this.tone(220, 0.2, 'sawtooth', 0.12, 70); }
  hitCrawler() { this.noise(0.1, 0.2, 1600); this.tone(300, 0.1, 'square', 0.08, 150); }
  crawlerDie() { this.tone(320, 0.35, 'sawtooth', 0.1, 50); }
  denied() { this.tone(160, 0.15, 'square', 0.08, 120); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 'sine', 0.12), i * 140)); }
  dawn() { this.tone(392, 0.5, 'sine', 0.08, 587); }
}
