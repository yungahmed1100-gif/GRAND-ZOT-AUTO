import { Ambience, type Surroundings } from './ambience';
import { clamp } from './math';
import { Radio } from './radio';

/** The world's own sounds, against the engine and the radio. */
const OUTDOORS = 2.4, MIX = 0.5;

/** Everything is synthesised, so the game ships no audio files. */
export class GameAudio {
  private ctx?: AudioContext;
  private master!: GainNode;
  private music!: GainNode;
  private levels = { sound: 1, radio: 1 };
  private engine!: { a: OscillatorNode; b: OscillatorNode; filter: BiquadFilterNode; gain: GainNode };
  private skid!: GainNode;
  private siren!: { osc: OscillatorNode; gain: GainNode };
  private rumble!: { noise: BiquadFilterNode; gain: GainNode };
  private ambience?: Ambience;
  /** A footstep at `speed` metres per second. */
  step(speed: number, gravel: boolean, wet: number): void { this.ambience?.step(0.05 + Math.min(1, speed / 7) * 0.1, gravel, wet); }
  radio?: Radio;

  start() {
    if (this.ctx) return;
    const c = (this.ctx = new AudioContext()), out = (this.master = c.createGain());
    out.connect(c.destination); this.music = c.createGain(); this.music.connect(out); this.setLevels(this.levels.sound, this.levels.radio);
    for (const touched of ['pointerup', 'touchend', 'keydown'] as const) addEventListener(touched, () => { if (c.state !== 'running' && !document.hidden) void c.resume(); }); // phones stay silent until the first touch, and again after a call or a locked screen
    document.addEventListener('visibilitychange', () => { void (document.hidden ? c.suspend() : c.resume()); }); // an engine must not hum in a hidden tab
    const osc = (type: OscillatorType, to: AudioNode) => { const o = c.createOscillator(); o.type = type; o.connect(to); o.start(); return o; };
    const gain = (to: AudioNode) => { const g = c.createGain(); g.gain.value = 0; g.connect(to); return g; };
    const eg = gain(out), filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.connect(eg);
    this.engine = { a: osc('sawtooth', filter), b: osc('square', filter), filter, gain: eg };
    const noise = c.createBufferSource(), buffer = c.createBuffer(1, c.sampleRate, c.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const band = c.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1150; band.Q.value = 3.5; this.skid = gain(out); band.connect(this.skid);
    noise.buffer = buffer; noise.loop = true; noise.connect(band); noise.start();
    const low = c.createBiquadFilter(), rg = gain(out); low.type = 'lowpass'; low.frequency.value = 180; noise.connect(low).connect(rg); this.rumble = { noise: low, gain: rg };
    this.radio = new Radio(c, this.music); const outdoors = c.createGain(); outdoors.gain.value = OUTDOORS; outdoors.connect(out); this.ambience = new Ambience(c, outdoors);
    const sg = gain(out); this.siren = { osc: osc('triangle', sg), gain: sg };
  }
  /** Volumes from the settings, as multipliers of the normal mix. */
  setLevels(sound: number, radio: number): void { this.levels = { sound, radio }; if (this.ctx) { this.master.gain.value = MIX * sound; this.music.gain.value = radio; } }
  update(dt: number, o: { inCar: boolean; speed: number; throttle: number; slip: number; siren: boolean; time: number; around: Surroundings | null; voice?: readonly [pitch: number, loudness: number] }): string | null {
    const c = this.ctx;
    if (!c) return null;
    const t = c.currentTime, gear = Math.min(5, Math.floor(o.speed / 7.5)), rpm = 0.28 + ((o.speed - gear * 7.5) / 7.5) * 0.55 + gear * 0.035, [pitch, loud] = o.voice ?? [1, 1], f = (36 + rpm * 92) * pitch;
    this.engine.a.frequency.setTargetAtTime(f, t, 0.05); this.engine.b.frequency.setTargetAtTime(f / 2, t, 0.05); this.engine.filter.frequency.setTargetAtTime((260 + rpm * 700 + Math.abs(o.throttle) * 500) * (0.5 + pitch * 0.5), t, 0.08);
    this.engine.gain.gain.setTargetAtTime(o.inCar ? (0.055 + Math.abs(o.throttle) * 0.06) * loud : 0, t, 0.1);
    this.skid.gain.setTargetAtTime(o.inCar && o.speed > 6 ? clamp((o.slip - 0.15) * 0.9, 0, 0.3) : 0, t, 0.05);
    this.siren.osc.frequency.setTargetAtTime(700 + Math.sin(o.time * 4) * 280, t, 0.03); this.siren.gain.gain.setTargetAtTime(o.siren ? 0.035 : 0, t, 0.1);
    this.rumble.gain.gain.setTargetAtTime(o.inCar ? (0.05 + Math.abs(o.throttle) * 0.12) * loud : 0, t, 0.12); this.rumble.noise.frequency.setTargetAtTime(110 + rpm * 260, t, 0.08);
    if (o.around) this.ambience?.update(dt, o.around, o.time);
    return this.radio?.update(dt, o.inCar) ?? null;
  }
  private pluck(freq: number, volume: number) { for (const [m, v] of [[1, 1], [2, 0.45], [3, 0.25]]) this.tone(freq * m, 0.55 / m, volume * v * 0.5, 'triangle'); }
  tone(freq: number, length: number, volume: number, type: OscillatorType = 'sine', to = freq) {
    const c = this.ctx;
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + length);
  }
  horn(pitch = 1) { for (const f of [415, 330]) this.tone(f * pitch, pitch < 1 ? 0.6 : 0.35, 0.16, 'square'); }
  bleat() { for (let i = 0; i < 5; i++) setTimeout(() => this.tone(430 - i * 14 + (i % 2) * 36, 0.09, 0.09, 'sawtooth', 360), i * 75); }
  thud(force: number) { this.tone(110, 0.2, clamp(force / 22, 0.05, 0.6), 'square', 35); }
  door() { this.tone(120, 0.15, 0.2, 'square', 60); setTimeout(() => this.tone(90, 0.12, 0.3, 'triangle', 45), 90); }
  clatter(speed: number) { const v = clamp(speed / 40, 0.12, 0.4); this.tone(260, 0.12, v, 'square', 90); setTimeout(() => this.tone(190, 0.16, v * 0.7, 'square', 60), 110); }
  punch(strength: number) { this.tone(150, 0.13, 0.35 * strength, 'triangle', 45); this.tone(620, 0.04, 0.12 * strength, 'square', 180); }
  /** Both feet back on the ground. */
  land(speed: number) { this.tone(80, 0.1, clamp(speed / 26, 0.08, 0.34), 'triangle', 42); }
  /** Shoulder against shoulder. */
  bump() { this.tone(95, 0.12, 0.22, 'triangle', 55); this.tone(240, 0.05, 0.05, 'square', 120); }
  swish() { this.tone(520, 0.1, 0.04, 'sine', 180); }
  ring() { for (const t of [0, 180, 700, 880]) setTimeout(() => this.tone(t % 100 ? 660 : 880, 0.14, 0.12, 'sine', 700), t); }
  shutter() { this.tone(1900, 0.03, 0.2, 'square', 700); setTimeout(() => this.tone(1200, 0.04, 0.16, 'square', 400), 70); }
  blip() { this.tone(740, 0.07, 0.1, 'triangle'); }
  fanfare() { [0, 4, 7, 12].forEach((n, i) => setTimeout(() => this.pluck(293.7 * 2 ** (n / 12), 0.55), i * 110)); }
  /** Somebody crying, badly. */
  /** A policeman's whistle: one short, one long. */
  whistle() { for (const [at, long] of [[0, 0.12], [190, 0.42]] as const) setTimeout(() => { this.tone(2350, long, 0.07, 'square', 2280); this.tone(2410, long, 0.05, 'sine', 2330); }, at); }
  sob() { for (const [i, f] of [520, 470, 500, 430].entries()) setTimeout(() => this.tone(f, 0.26, 0.09, 'triangle', f * 0.62), i * 330); }
  fail() { this.tone(220, 0.7, 0.25, 'sawtooth', 70); }
}
