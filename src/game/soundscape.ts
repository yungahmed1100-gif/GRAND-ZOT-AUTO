import type { Surroundings } from '../core/ambience';
import { clamp, dist } from '../core/math';
import { windAt } from '../world/wind';
import type { Game } from './game';

const CELL = 40, REFRESH = 0.4, EARSHOT = 17, WATER_EARSHOT = 24, LUSH = 14;
/** Works out what he should hear from where he is and what is going on around him. */
export class Soundscape {
  private readonly palms = new Map<string, number>();
  private clock = 0; private green = 0; private water = 0; private people = 0;
  constructor(private readonly g: Game) { for (const [x, z] of g.world.map.palms) { const k = this.key(x, z); this.palms.set(k, (this.palms.get(k) ?? 0) + 1); } }
  private key(x: number, z: number) { return `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; }

  read(dt: number): Surroundings {
    const { g } = this, { x, z } = g.player, driving = g.inCar, speed = driving ? g.ride.speed : g.player.speed, tarmac = Boolean(g.indoors.room) || g.world.tarmac.has(x, z);
    if ((this.clock -= dt) <= 0) {
      this.clock = REFRESH; this.green = clamp((this.palms.get(this.key(x, z)) ?? 0) / LUSH, 0, 1);
      const near = (lines: readonly (readonly (readonly [number, number])[])[]) => lines.reduce((m, l) => l.reduce((n, p) => Math.min(n, dist(p[0], p[1], x, z)), m), Infinity);
      this.water = Math.max(1 - near(g.world.map.falaj) / WATER_EARSHOT, g.air.flow * (1 - near(g.world.map.wadi) / (WATER_EARSHOT * 4)), 0); this.people = g.people.within(x, z, EARSHOT);
    }
    return { night: g.sky.night, rain: g.air.rain, dust: g.air.dust, wind: driving ? speed : 0, breeze: Math.hypot(...windAt(x, z)), tyres: driving ? speed : 0, gravel: !tarmac, people: this.people, green: this.green, water: this.water, steps: driving || g.player.lift > 0 || g.drifting.hears ? 0 : speed, indoors: driving || Boolean(g.indoors.room) };
  }
}
