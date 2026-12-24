import { STATIONS, type Note, type Station } from './radioScore';

const AHEAD = 0.25, TALK_EVERY = 38, VOLUME = 0.55;
/** Plays the stations through a small car speaker. Notes are booked slightly ahead, so a slow frame never breaks the beat. */
export class Radio {
  /** Index into STATIONS, or -1 when it is off. */
  station = -1;
  private readonly out: GainNode;
  private readonly noise: AudioBuffer;
  private readonly plucks = new Map<number, AudioBuffer>();
  private step = 0; private next = 0; private talkIn = 12; private lastTalk = -1;

  constructor(private readonly c: AudioContext, master: AudioNode) {
    this.out = c.createGain(); this.out.gain.value = 0;
    const low = c.createBiquadFilter(), high = c.createBiquadFilter(), press = c.createDynamicsCompressor(); low.type = 'highpass'; low.frequency.value = 70; high.type = 'lowpass'; high.frequency.value = 7200;
    press.threshold.value = -20; press.ratio.value = 4;
    this.out.connect(low).connect(high).connect(press).connect(master);
    this.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  get current(): Station | null { return STATIONS[this.station] ?? null; }
  /** Off, then each station, then off again. */
  turn(): Station | null { this.station = this.station + 1 >= STATIONS.length ? -1 : this.station + 1; this.step = 0; this.next = this.c.currentTime + 0.12; this.talkIn = 12; this.tune(); return this.current; }
  /** A short hiss between stations. */
  private tune() { this.hit(this.c.currentTime, 0.1, 1800, 0.16, 'bandpass'); }

  /** Returns something the presenter says, now and then. */
  update(dt: number, listening: boolean): string | null {
    const s = this.current, t = this.c.currentTime; this.out.gain.setTargetAtTime(s && listening ? VOLUME : 0, t, 0.08);
    if (!s || !listening) { this.next = Math.max(this.next, t + 0.05); return null; }
    if (this.next < t - 0.5) this.next = t + 0.05;
    while (this.next < t + AHEAD) { for (const n of s.play(this.step)) this.play(n, this.next, s); this.next += s.step; this.step = (this.step + 1) % s.steps; }
    if ((this.talkIn -= dt) > 0) return null;
    this.talkIn = TALK_EVERY; this.lastTalk = (this.lastTalk + 1 + Math.floor(Math.random() * (s.talk.length - 1))) % s.talk.length; return s.talk[this.lastTalk];
  }
  private play(n: Note, t: number, s: Station) {
    const f = s.root * 2 ** (n.pitch / 12), length = n.length * s.step;
    if (n.voice === 'oud') { const b = this.c.createBufferSource(), g = this.c.createGain(); b.buffer = this.pluck(f); g.gain.setValueAtTime(n.volume, t); g.gain.setTargetAtTime(0.0001, t + length + 0.25, 0.12); b.connect(g).connect(this.out); b.start(t); b.stop(t + 1.6); }
    else if (n.voice === 'bass') this.tone(f, t, length * 0.9, n.volume, 'triangle', 0.01);
    else if (n.voice === 'pad') { this.tone(f, t, length, n.volume, 'triangle', 0.5); this.tone(f * 1.004, t, length, n.volume * 0.6, 'sine', 0.6); }
    else if (n.voice === 'lead') { this.tone(f, t, length * 0.95, n.volume * 0.6, 'square', 0.012); this.tone(f * 2.003, t, length * 0.8, n.volume * 0.25, 'triangle', 0.012); }
    else if (n.voice === 'keys') { this.tone(f, t, 0.9, n.volume, 'sine', 0.006); this.tone(f * 3, t, 0.18, n.volume * 0.2, 'sine', 0.004); }
    else if (n.voice === 'kick') this.tone(120, t, 0.22, n.volume, 'sine', 0.003, 42);
    else if (n.voice === 'dum') { this.tone(105, t, 0.3, n.volume, 'sine', 0.004, 72); this.hit(t, 0.02, 500, n.volume * 0.2, 'lowpass'); }
    else if (n.voice === 'tak') this.hit(t, 0.05, 2600, n.volume, 'bandpass');
    else if (n.voice === 'snare') { this.hit(t, 0.13, 1700, n.volume, 'highpass'); this.tone(190, t, 0.08, n.volume * 0.7, 'triangle', 0.002, 140); }
    else this.hit(t, 0.035, 7000, n.volume, 'highpass');
  }
  private tone(f: number, t: number, length: number, volume: number, type: OscillatorType, attack: number, to = f) {
    const o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(length, attack + 0.02) + 0.04);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + Math.max(length, attack) + 0.1);
  }
  private hit(t: number, length: number, f: number, volume: number, type: BiquadFilterType) {
    const b = this.c.createBufferSource(), q = this.c.createBiquadFilter(), g = this.c.createGain(); b.buffer = this.noise; q.type = type; q.frequency.value = f;
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length); b.connect(q).connect(g).connect(this.out); b.start(t, Math.random() * 0.2); b.stop(t + length + 0.02);
  }
  /** A plucked string: a burst of noise that runs round a short loop and loses its brightness (Karplus and Strong's method). */
  private pluck(f: number): AudioBuffer {
    const key = Math.round(f * 10), known = this.plucks.get(key); if (known) return known;
    const rate = this.c.sampleRate, length = Math.floor(rate * 1.6), buffer = this.c.createBuffer(1, length, rate), d = buffer.getChannelData(0), loop = Math.max(2, Math.round(rate / f));
    let last = 0; for (let i = 0; i < loop; i++) { last = last * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = last * 1.8; }
    for (let i = loop; i < length; i++) d[i] = (d[i - loop] * 0.5 + d[i - loop + (i > loop ? -1 : 0)] * 0.5) * 0.9965;
    this.plucks.set(key, buffer); return buffer;
  }
}
