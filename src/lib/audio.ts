/* ------------------------------------------------------------------ */
/*  Synthesized ambience — zero audio assets. OFF by default.          */
/*  Room tone: filtered brown noise · slow drone · transition swell.   */
/* ------------------------------------------------------------------ */

class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private started = false;

  private ensure() {
    if (this.ctx) return;
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    // brown noise → lowpass → room tone
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 340;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.value = 0.05;
    src.connect(lp).connect(noiseGain).connect(this.master);
    src.start();

    // two detuned sines → slow-breathing drone
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.016;
    const o1 = this.ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = 55;
    const o2 = this.ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = 110.4;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoAmp = this.ctx.createGain();
    lfoAmp.gain.value = 0.008;
    lfo.connect(lfoAmp).connect(droneGain.gain);
    o1.connect(droneGain);
    o2.connect(droneGain);
    droneGain.connect(this.master);
    o1.start();
    o2.start();
    lfo.start();
  }

  /** Begin the room tone (user gesture required first). */
  start() {
    this.ensure();
    this.started = true;
    this.ctx?.resume();
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 1.8);
    }
  }

  /** Fade the house to silence. */
  stop() {
    if (!this.ctx || !this.master) return;
    this.started = false;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.9);
  }

  /** Warm two-note swell — played when crossing between rooms. */
  swell() {
    if (!this.started || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    [392, 587.33].forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.09);
      g.gain.linearRampToValueAtTime(0.04, t + i * 0.09 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 1.1);
      o.connect(g).connect(this.master!);
      o.start(t + i * 0.09);
      o.stop(t + i * 0.09 + 1.2);
    });
  }

  /** Small brass tick — an object acknowledging the cursor. */
  tick() {
    if (!this.started || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(1180, t);
    o.frequency.exponentialRampToValueAtTime(720, t + 0.07);
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.14);
  }
}

export const ambience = new Ambience();
