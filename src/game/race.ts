import { clamp, damp, dist, wrapAngle, type Vec2 } from '../core/math';
import { Car } from '../entities/car';
import type { CarStyle } from '../entities/carModel';
import type { Game } from './game';

const LANE = 1.75, REACHED = 15, FINISHED = 9, HEAD_START = 1.6, NEAR = 55, SIDE_BY_SIDE = 3.6;
/** How fast a driver dares to go when the road turns by this much, in m/s. */
const corner = (turn: number, pace: number) => pace * clamp(1.15 - Math.abs(turn) * 1.2, 0.36, 1);
/** The rival waits a little for a slow player and hurries after a fast one, so the race stays close. */
export const eagerness = (lead: number): number => clamp(1 - (lead / NEAR) * 0.14, 0.78, 1.14);
/** Metres still to go through the checkpoints from `next` on, in straight lines, so both drivers are measured alike. */
export const toGo = (gates: readonly Vec2[], next: number, x: number, z: number): number => gates.slice(next).reduce((sum, p, i, rest) => sum + (i ? dist(...rest[i - 1], ...p) : dist(x, z, ...p)), 0);

/** One race: a line of checkpoints and somebody else who wants to reach them first. */
export class Race {
  readonly car: Car;
  private next = 0;
  private rivalNext = 0;
  private readonly path: Vec2[] = [];
  private at = 1;
  private wait = HEAD_START;
  private speed = 0;
  constructor(private readonly g: Game, private readonly gates: readonly Vec2[], private readonly pace: number, style: CarStyle, readonly rival: 'racer' | 'wadha' = 'racer') {
    const { graph, field, collision } = g.world, line = graph.snap(g.player.x, g.player.z), start: Vec2 = [line.x, line.z];
    [start, ...gates].forEach((p, i, all) => { if (i) this.path.push(...graph.route(all[i - 1], p)); });
    const first = this.path[1] ?? gates[0], heading = Math.atan2(first[0] - start[0], first[1] - start[1]);
    g.ride.state = { x: start[0], z: start[1], heading, vx: 0, vz: 0, steer: 0 }; g.chase.snap(...start, heading);
    this.car = new Car(style, start[0] + Math.cos(heading) * SIDE_BY_SIDE, start[1] - Math.sin(heading) * SIDE_BY_SIDE, heading, field, collision);
    g.addToScene(this.car.model.root);
  }
  get target(): Vec2 { return this.gates[Math.min(this.next, this.gates.length - 1)]; }
  get left(): number { return this.gates.length - this.next; }
  /** Metres the rival is ahead of the player; negative when behind. */
  get lead(): number { const { x, z } = this.g.player, s = this.car.state; return toGo(this.gates, this.next, x, z) - toGo(this.gates, this.rivalNext, s.x, s.z); }

  update(dt: number, night: number): 'won' | 'lost' | null {
    const { x, z } = this.g.player;
    if (dist(x, z, ...this.target) < REACHED && ++this.next >= this.gates.length) return 'won';
    if ((this.wait -= dt) > 0) { this.car.place(dt, night); return null; }
    this.drive(dt); this.car.place(dt, night, { lightsOn: true });
    const s = this.car.state; if (this.rivalNext < this.gates.length - 1 && dist(s.x, s.z, ...this.gates[this.rivalNext]) < REACHED) this.rivalNext++;
    return dist(s.x, s.z, ...this.gates[this.gates.length - 1]) < FINISHED ? 'lost' : null;
  }
  private drive(dt: number) {
    const { path } = this, s = this.car.state;
    while (this.at < path.length - 1 && dist(s.x, s.z, ...path[this.at]) < 6 + this.speed * 0.25) this.at++;
    const to = path[this.at] ?? this.target, from = path[this.at - 1] ?? [s.x, s.z], l = dist(...from, ...to) || 1, last = this.at >= path.length - 1;
    const tx = to[0] - (last ? 0 : ((to[1] - from[1]) / l) * LANE), tz = to[1] + (last ? 0 : ((to[0] - from[0]) / l) * LANE), turn = wrapAngle(Math.atan2(tx - s.x, tz - s.z) - s.heading);
    const sin = Math.sin(s.heading), cos = Math.cos(s.heading), others = [...this.g.traffic.drivers.map((d) => d.car.state), ...(this.g.inCar ? [this.g.ride.state] : [])];
    const blocked = others.some((o) => { const ox = o.x - s.x, oz = o.z - s.z, ahead = ox * sin + oz * cos; return ahead > 0.5 && ahead < 5 + this.speed * 0.45 && Math.abs(ox * cos - oz * sin) < 1.9; });
    const want = blocked ? 5 : corner(turn, this.pace) * eagerness(this.lead);
    this.speed += (want - this.speed) * damp(want < this.speed ? 3 : 0.75, dt);
    const heading = s.heading + turn * damp(4.5, dt) * Math.min(1, this.speed / 3), vx = Math.sin(heading) * this.speed, vz = Math.cos(heading) * this.speed;
    this.car.state = { x: s.x + vx * dt, z: s.z + vz * dt, heading, vx, vz, steer: clamp(turn, -0.5, 0.5) };
  }
  end(): void { this.car.model.root.removeFromParent(); }
}
