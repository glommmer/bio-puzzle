export class AudioEngine {
  private ctx: AudioContext | null = null;
  muted = false;
  unlock() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  private tone(freq: number, duration = .12, type: OscillatorType = 'sine', gain = .08, when = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(.0001, t + duration);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + duration);
  }
  select() { this.tone(660, .05, 'triangle', .04); }
  synthesis() { this.tone(523, .12, 'sine', .08); this.tone(784, .16, 'sine', .07, .07); }
  flip() {
    if (this.muted) return; this.unlock(); if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const amp = this.ctx.createGain();
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(1100, t + .22);
    amp.gain.setValueAtTime(.07, t); amp.gain.exponentialRampToValueAtTime(.0001, t + .25);
    osc.connect(amp).connect(this.ctx.destination); osc.start(t); osc.stop(t + .25);
  }
  chain(depth: number) {
    const base = 440 * Math.pow(1.335, Math.max(0, depth - 1));
    this.tone(base, .14, 'triangle', .09);
    this.tone(base * 1.5, .18, 'triangle', .08, .06);
  }
  clear() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .22, 'triangle', .09, i * .11)); }
}
