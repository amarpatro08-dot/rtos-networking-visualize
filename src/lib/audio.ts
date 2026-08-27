/* ---------------------------------------------------------------
 * Synthesised ambience — no audio files, fully generated.
 * A low warm drone (three detuned oscillators through a soft
 * low-pass) plus filtered "air" noise with a slow swell LFO.
 * OFF by default; the AudioContext is created only inside the
 * user's toggle gesture.
 * ------------------------------------------------------------- */

class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private running = false;

  private ensure() {
    if (this.ctx) return;
    const Ctor = window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
  }

  start() {
    this.ensure();
    if (!this.ctx || !this.master || this.running) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 340;
    lp.Q.value = 0.4;
    lp.connect(this.master);

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.055;
    droneGain.connect(lp);

    const specs: [OscillatorType, number, number][] = [
      ["sine", 55, 1],
      ["triangle", 110.4, 0.4],
      ["sine", 164.9, 0.18],
    ];
    specs.forEach(([type, freq, g]) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = g;
      osc.connect(og).connect(droneGain);
      osc.start();
      this.sources.push(osc);
    });

    // slow breath on the drone
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 0.02;
    lfo.connect(lfoAmt).connect(droneGain.gain);
    lfo.start();
    this.sources.push(lfo);

    // filtered air
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 620;
    bp.Q.value = 0.5;
    const ng = ctx.createGain();
    ng.gain.value = 0.016;
    noise.connect(bp).connect(ng).connect(this.master);
    noise.start();
    this.sources.push(noise);

    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.4);
    this.running = true;
  }

  stop() {
    if (!this.ctx || !this.master || !this.running) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.linearRampToValueAtTime(0, t + 0.8);
    const srcs = this.sources;
    this.sources = [];
    this.running = false;
    window.setTimeout(() => srcs.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } }), 1000);
  }

  /** Short swell used on room transitions when audio is on. */
  swell() {
    if (!this.ctx || !this.master || !this.running) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(1.35, t + 0.35);
    this.master.gain.linearRampToValueAtTime(1, t + 1.6);
  }
}

export const ambience = new Ambience();
