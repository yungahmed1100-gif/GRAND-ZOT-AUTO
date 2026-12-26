import { WETNESS } from '../world/wet';
import type { Game } from './game';

/** Dust and leaves on the wind, steam over the karak and what his shoes stir up. Nothing here changes the game. */
const LEAVES = ['#8a7a3c', '#6f7a3a', '#a08a4e'] as const, SAND = '#c6a47a';
/** Metres per second of wind that lifts leaves and sand, and the most puffs a second. */
const WALKS = 0.5, RUNS = 3, LIFTS = 3.2, STEAM_GAP = 0.14, AROUND = 16;
export class Drifting {
  private leafClock = 0; private hazeClock = 0; private steamClock = 0;
  /** His real steps are heard, so nobody has to guess their rhythm. */
  readonly hears: boolean;
  constructor(private readonly g: Game) { this.hears = g.player.body.onStep((x, z) => this.stepped(x, z)); }
  /** `breeze` in m/s and `green` from 0 to 1 are what `Soundscape` measured around him. */
  update(dt: number, breeze: number, green: number): void {
    const { g } = this; if (g.indoors.room) { this.steam(dt); return; }
    const { x, z } = g.player, dry = 1 - Math.min(1, WETNESS.value * 2), near = (): [number, number, number] => { const a = Math.random() * 6.28, r = 3 + Math.random() * AROUND, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; return [px, g.world.field.at(px, pz), pz]; };
    const blows = Math.max(0, breeze - LIFTS) * dry;
    this.leafClock -= dt * Math.min(5, (0.25 + blows) * green * 2.5); if (this.leafClock < 0) { this.leafClock = 1; const [px, y, pz] = near(); g.effects.emit('leaf', px, y + 0.5 + Math.random() * 3, pz, LEAVES[Math.floor(Math.random() * LEAVES.length)], [0, 0.4, 0], y); }
    this.hazeClock -= dt * Math.min(14, blows * 0.9 + g.air.dust * 12); if (this.hazeClock < 0) { this.hazeClock = 1; const [px, y, pz] = near(); if (!g.world.tarmac.has(px, pz)) g.effects.emit('haze', px, y + 0.3, pz, SAND, [0, 0.1, 0], y); }
  }
  /** One shoe comes down: its sound, a print in sand and a little dust when he runs. */
  private stepped(x: number, z: number): void {
    const { g } = this, { speed, heading } = g.player; if (g.inCar || g.player.lift > 0 || speed < WALKS) return;
    const inside = Boolean(g.indoors.room), sand = !inside && !g.world.tarmac.has(x, z), wet = inside ? 0 : WETNESS.value; g.audio.step(speed, sand, wet);
    if (!sand || wet > 0.3) return; const y = g.world.field.at(x, z); if (g.world.footing.above(x, z) > 0.02) return;
    g.driving.skids.print(x, z, heading); if (speed > RUNS) g.effects.emit('scuff', x, y + 0.06, z, SAND, [-Math.sin(heading) * 0.5, 0.4, -Math.cos(heading) * 0.5], y);
  }
  private steam(dt: number): void {
    const { g } = this, from = g.indoors.room?.steam; if (!from || (this.steamClock -= dt) > 0) return;
    this.steamClock = STEAM_GAP; const p = from[Math.floor(Math.random() * from.length)]; g.effects.emit('steam', p[0] + (Math.random() - 0.5) * 0.08, p[1], p[2], '#f2eee6', [0, 0.45, 0], p[1] - 1);
  }
}
