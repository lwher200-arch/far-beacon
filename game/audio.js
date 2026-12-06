// Sounds, all synthesized with WebAudio oscillators — no audio files, no
// network. The engine hum follows the throttle; everything else is a blip.
export function createSoundBank() {
  return {
    ctx: null,
    master: null,
    humOsc: null,
    humGain: null,
    muted: false,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      // Engine hum: two detuned saws through a low-pass, gain tied to thrust.
      this.humOsc = this.ctx.createOscillator();
      this.humOsc.type = 'sawtooth';
      this.humOsc.frequency.value = 52;
      const humOsc2 = this.ctx.createOscillator();
      humOsc2.type = 'sawtooth';
      humOsc2.frequency.value = 55;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0;
      this.humOsc.connect(filter);
      humOsc2.connect(filter);
      filter.connect(this.humGain);
      this.humGain.connect(this.master);
      this.humOsc.start();
      humOsc2.start();
    },
    setThrust(on) {
      if (!this.ctx || !this.humGain) return;
      const target = on && !this.muted ? 0.12 : 0;
      this.humGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    },
    tone(freq, duration, type = 'sine', volume = 0.2, when = 0) {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    },
    scanBlip() {
      this.tone(880, 0.18, 'sine', 0.16);
      this.tone(1320, 0.22, 'sine', 0.12, 0.07);
    },
    discoveryChime() {
      this.tone(523, 0.3, 'triangle', 0.22);
      this.tone(659, 0.3, 'triangle', 0.22, 0.09);
      this.tone(784, 0.45, 'triangle', 0.24, 0.18);
      this.tone(1046, 0.6, 'sine', 0.18, 0.27);
    },
    dockThunk() {
      this.tone(180, 0.16, 'square', 0.14);
      this.tone(90, 0.22, 'sine', 0.2, 0.05);
    },
    alarm() {
      this.tone(220, 0.3, 'square', 0.12);
      this.tone(220, 0.3, 'square', 0.12, 0.35);
    },
    winFanfare() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.2, i * 0.12));
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
      return this.muted;
    },
  };
}
