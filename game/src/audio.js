// Synthesized sound only — granite rumble, the clack of a take-out,
// brush swishes and a small chime for scoring. No audio files, and the
// context is created on the first user gesture so browsers stay happy.

export class RinkAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  ensureStarted() {
    if (this.context || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.context.destination);
    this.slideGain = this.makeNoiseLoop(180, 0.7);
    this.sweepGain = this.makeNoiseLoop(2400, 0.5);
  }

  makeNoiseLoop(filterFrequency, q) {
    const ctx = this.context;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  // Stone rumble follows the fastest stone on the sheet.
  setSlideLevel(speed) {
    if (!this.slideGain) return;
    const level = Math.min(0.16, Math.max(0, (speed - 30) / 2600));
    this.slideGain.gain.setTargetAtTime(level, this.context.currentTime, 0.08);
  }

  setSweepLevel(power, brushing) {
    if (!this.sweepGain) return;
    const level = brushing ? 0.05 + power * 0.1 : 0;
    this.sweepGain.gain.setTargetAtTime(level, this.context.currentTime, 0.05);
  }

  clack(impulse) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const strength = Math.min(1, impulse / 260);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150 + strength * 700, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05 + strength * 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  releaseWhoosh() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.35);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  chime(points) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const notes = [523.25, 659.25, 783.99, 1046.5].slice(0, 2 + Math.min(2, points));
    notes.forEach((frequency, index) => {
      const at = ctx.currentTime + index * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.16, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.7);
      osc.connect(gain).connect(this.master);
      osc.start(at);
      osc.stop(at + 0.75);
    });
  }

  click() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 740;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  }
}
