import { clamp, dist, type Vec2 } from '../core/math';
import type { Car } from '../entities/car';
import type { CarStyle } from '../entities/carModel';
import { Chauffeur } from './chauffeur';
import type { Game } from './game';

const REACHED = 15, FINISHED = 9, HEAD_START = 1.6, NEAR = 55, SIDE_BY_SIDE = 3.6;
/** The rival waits a little for a slow player and hurries after a fast one, so the race stays close. */
export const eagerness = (lead: number): number => clamp(1 - (lead / NEAR) * 0.14, 0.78, 1.14);
/** Metres still to go through the checkpoints from `next` on, in straight lines, so both drivers are measured alike. */
export const toGo = (gates: readonly Vec2[], next: number, x: number, z: number): number => gates.slice(next).reduce((sum, p, i, rest) => sum + (i ? dist(...rest[i - 1], ...p) : dist(x, z, ...p)), 0);

/** One race: a line of checkpoints and somebody else who wants to reach them first. */
export class Race {
  private readonly driver: Chauffeur;
  private next = 0;
  private rivalNext = 0;
  private wait = HEAD_START;
  constructor(private readonly g: Game, private readonly gates: readonly Vec2[], private readonly pace: number, style: CarStyle, readonly rival: 'racer' | 'wadha' = 'racer') {
    const { graph } = g.world, line = graph.snap(g.player.x, g.player.z), start: Vec2 = [line.x, line.z], path = graph.through([start, ...gates]);
    const first = path[1] ?? gates[0], heading = Math.atan2(first[0] - start[0], first[1] - start[1]);
    g.ride.state = { x: start[0], z: start[1], heading, vx: 0, vz: 0, steer: 0 }; g.chase.snap(...start, heading);
    this.driver = new Chauffeur(g, path, style, start[0] + Math.cos(heading) * SIDE_BY_SIDE, start[1] - Math.sin(heading) * SIDE_BY_SIDE, heading);
  }
  get car(): Car { return this.driver.car; }
  get target(): Vec2 { return this.gates[Math.min(this.next, this.gates.length - 1)]; }
  get left(): number { return this.gates.length - this.next; }
  /** Metres the rival is ahead of the player; negative when behind. */
  get lead(): number { const { x, z } = this.g.player, s = this.car.state; return toGo(this.gates, this.next, x, z) - toGo(this.gates, this.rivalNext, s.x, s.z); }

  update(dt: number, night: number): 'won' | 'lost' | null {
    const { x, z } = this.g.player;
    if (dist(x, z, ...this.target) < REACHED && ++this.next >= this.gates.length) return 'won';
    if ((this.wait -= dt) > 0) { this.car.place(dt, night); return null; }
    this.driver.drive(dt, this.pace, eagerness(this.lead)); this.car.place(dt, night, { lightsOn: true });
    const s = this.car.state; if (this.rivalNext < this.gates.length - 1 && dist(s.x, s.z, ...this.gates[this.rivalNext]) < REACHED) this.rivalNext++;
    return dist(s.x, s.z, ...this.gates[this.gates.length - 1]) < FINISHED ? 'lost' : null;
  }
  end(): void { this.driver.end(); }
}
