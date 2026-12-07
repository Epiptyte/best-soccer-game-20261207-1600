// audio.js — every sound is synthesised live with WebAudio. No audio files,
// no network, no assets. One job: make the noises a soccer match makes.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  // Browsers only allow audio after a user gesture; create lazily and survive
  // headless runs (no AudioContext) without throwing.
  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  unlock() {
    if (this.ensure() && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      /* audio is decoration; never break the game */
    }
  }

  _noise(dur, vol, filterFreq, filterType = 'bandpass') {
    if (this.muted || !this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.value = filterFreq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filt).connect(g).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    } catch {
      /* audio is decoration; never break the game */
    }
  }

  // A boot on the ball: low thump, harder when struck harder.
  kick(power = 0.5) {
    this._tone(140 + 60 * power, 0.09, 'sine', 0.25 + 0.35 * power, 55);
    this._noise(0.05, 0.12 * power, 900, 'lowpass');
  }

  // A short pass: soft tick.
  pass() {
    this._tone(320, 0.06, 'triangle', 0.16, 180);
  }

  // Ball bouncing off a post or the crossbar.
  post() {
    this._tone(620, 0.16, 'square', 0.12, 420);
    this._tone(930, 0.1, 'square', 0.06, 700);
  }

  // Referee whistle: one long blast, or three short ones at full time.
  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      const delay = i * 0.45;
      setTimeout(() => this._tone(2350, 0.38, 'square', 0.09, 2250), delay * 1000);
    }
  }

  // The crowd erupts: a swell of filtered noise that lasts a couple of seconds.
  cheer() {
    this._noise(2.2, 0.5, 1100);
    this._noise(1.4, 0.25, 2400);
  }

  // A low murmur that swells while a shot is in the air.
  gasp() {
    this._noise(0.7, 0.22, 1500);
  }

  // Tiny click for menu / kickoff.
  click() {
    this._tone(660, 0.05, 'triangle', 0.12, 520);
  }
}
