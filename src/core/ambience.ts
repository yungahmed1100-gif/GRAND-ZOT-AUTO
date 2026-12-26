import { clamp } from './math';

export interface Surroundings { /** 0 day, 1 night. */ night: number; rain: number; dust: number; /** Speed through the air, m/s. */ wind: number; /** The breeze where he stands, m/s, gusts included. */ breeze: number; /** On tarmac or on gravel, 0 when not driving. */ tyres: number; gravel: boolean; people: number; /** 0 to 1: how close palms or gardens are. */ green: number; water: number; steps: number; indoors: boolean }
interface Layer { gain: GainNode; filter: BiquadFilterNode }

/** Wind, rain, insects, birds, voices and footsteps. Each layer is filtered noise or a few tones, mixed by what surrounds him. */
export class Ambience {
  private readonly noise: AudioBuffer;
  private readonly wind: Layer; private readonly rain: Layer; private readonly tyres: Layer; private readonly crowd: Layer; private readonly water: Layer;
  private readonly insects: GainNode;
  private birdIn = 3; private stride = 0; private babble = 0;

  constructor(private readonly c: AudioContext, private readonly out: AudioNode) {
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { last = last * 0.7 + (Math.random() * 2 - 1) * 0.3; d[i] = last * 1.8; }
    this.wind = this.layer('lowpass', 320, 0.6); this.rain = this.layer('highpass', 2200, 0.4); this.tyres = this.layer('bandpass', 700, 0.7); this.crowd = this.layer('bandpass', 520, 1.6); this.water = this.layer('bandpass', 1300, 0.8);
    // Crickets: a high tone switched on and off quickly, in slow waves.
    this.insects = c.createGain(); this.insects.gain.value = 0; const chirp = c.createGain(), o = c.createOscillator(), fast = c.createOscillator(), slow = c.createOscillator(), depth = c.createGain(), wave = c.createGain();
    o.frequency.value = 4350; fast.type = 'square'; fast.frequency.value = 27; slow.frequency.value = 1.35; chirp.gain.value = 0; depth.gain.value = 0.5; wave.gain.value = 0.5; const pulse = c.createGain(); pulse.gain.value = 0.4;
    fast.connect(depth).connect(chirp.gain); slow.connect(wave).connect(pulse.gain); o.connect(chirp).connect(pulse).connect(this.insects).connect(out); for (const n of [o, fast, slow]) n.start();
  }
  private layer(type: BiquadFilterType, frequency: number, q: number): Layer {
    const b = this.c.createBufferSource(), filter = this.c.createBiquadFilter(), gain = this.c.createGain(); b.buffer = this.noise; b.loop = true; b.playbackRate.value = 0.9 + Math.random() * 0.2; filter.type = type; filter.frequency.value = frequency; filter.Q.value = q; gain.gain.value = 0;
    b.connect(filter).connect(gain).connect(this.out); b.start(0, Math.random()); return { gain, filter };
  }
  update(dt: number, s: Surroundings, time: number): void {
    const t = this.c.currentTime, shut = s.indoors ? 0.4 : 1, set = (p: AudioParam, v: number, k = 0.25) => { if (Number.isFinite(v)) p.setTargetAtTime(v, t, k); }; // one bad number must not stop the game
    const gust = clamp(s.breeze / 7, 0, 1.4), blown = gust * (0.6 + s.green * 0.6); // palms rustle
    set(this.wind.gain.gain, (0.012 + 0.075 * blown + s.dust * 0.07 * gust + clamp(s.wind / 45, 0, 1) * 0.2) * shut); set(this.wind.filter.frequency, 240 + s.wind * 14 + gust * 190);
    set(this.rain.gain.gain, s.rain * 0.13 * shut); set(this.water.gain.gain, s.water * 0.12 * shut);
    set(this.tyres.gain.gain, clamp(s.tyres / 32, 0, 1) * (s.gravel ? 0.2 : 0.075), 0.1); set(this.tyres.filter.frequency, s.gravel ? 420 + s.tyres * 12 : 620 + s.tyres * 22);
    set(this.insects.gain, s.night * (1 - s.rain) * (0.016 + s.green * 0.03) * shut);
    // Voices: the pitch of the murmur wanders, the way talk rises and falls.
    this.babble -= dt; if (this.babble <= 0) { this.babble = 0.12 + Math.random() * 0.2; set(this.crowd.filter.frequency, 330 + Math.random() * 520, 0.05); set(this.crowd.gain.gain, clamp(s.people / 5, 0, 1) * (0.09 + Math.random() * 0.09) * shut, 0.06); }
    if ((this.birdIn -= dt) <= 0) { this.birdIn = 1.2 + Math.random() * (7 - s.green * 5); if (s.night < 0.4 && s.rain < 0.2 && s.dust < 0.4) this.bird((0.012 + s.green * 0.026) * shut); }
    this.stride += s.steps * dt; if (this.stride > 0.78) { this.stride = 0; this.step(0.05 + clamp(s.steps / 7, 0, 1) * 0.1, s.gravel); }
  }
  private bird(volume: number) {
    const base = 2300 + Math.random() * 1700, notes = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5 ? 1.22 : 0.84;
    for (let i = 0; i < notes; i++) {
      const t = this.c.currentTime + i * (0.09 + Math.random() * 0.05), o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * up, t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.09);
    }
  }
  /** One shoe on tarmac, on gravel or in a puddle. */
  step(volume: number, gravel: boolean, wet = 0) {
    const t = this.c.currentTime, b = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain(), length = (gravel ? 0.11 : 0.06) + wet * 0.09; b.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = (wet > 0.4 ? 950 : gravel ? 1500 : 420) * (0.85 + Math.random() * 0.3); f.Q.value = 0.8;
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length); b.connect(f).connect(g).connect(this.out); b.start(t, Math.random()); b.stop(t + length + 0.02);
  }
}
