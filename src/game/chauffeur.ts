import { clamp, damp, dist, wrapAngle, type Vec2 } from '../core/math';
import { Car } from '../entities/car';
import type { CarStyle } from '../entities/carModel';
import type { Game } from './game';

const LANE = 1.75;
/** How fast a driver dares to go when the road turns by this much, in m/s. */
const corner = (turn: number, pace: number) => pace * clamp(1.15 - Math.abs(turn) * 1.2, 0.36, 1);

/** Somebody who drives a car of his own along a line of road points, on the right and behind whoever is in front. */
export class Chauffeur {
  readonly car: Car;
  private at = 1;
  private speed = 0;
  constructor(private readonly g: Game, private readonly path: readonly Vec2[], style: CarStyle, x: number, z: number, heading: number) {
    this.car = new Car(style, x, z, heading, g.world.field, g.world.collision); g.addToScene(this.car.model.root);
  }
  /** One step in time at this pace, in m/s. */
  drive(dt: number, pace: number, eager = 1): void {
    const { path } = this, s = this.car.state;
    while (this.at < path.length - 1 && dist(s.x, s.z, ...path[this.at]) < 6 + this.speed * 0.25) this.at++;
    const to = path[this.at] ?? path[path.length - 1], from = path[this.at - 1] ?? [s.x, s.z], l = dist(...from, ...to) || 1, last = this.at >= path.length - 1;
    const tx = to[0] - (last ? 0 : ((to[1] - from[1]) / l) * LANE), tz = to[1] + (last ? 0 : ((to[0] - from[0]) / l) * LANE), turn = wrapAngle(Math.atan2(tx - s.x, tz - s.z) - s.heading);
    const sin = Math.sin(s.heading), cos = Math.cos(s.heading), others = [...this.g.traffic.drivers.map((d) => d.car.state), ...(this.g.inCar ? [this.g.ride.state] : [])];
    const blocked = others.some((o) => { const ox = o.x - s.x, oz = o.z - s.z, ahead = ox * sin + oz * cos; return ahead > 0.5 && ahead < 5 + this.speed * 0.45 && Math.abs(ox * cos - oz * sin) < 1.9; });
    const want = blocked ? Math.min(5, pace) : corner(turn, pace) * eager;
    this.speed += (want - this.speed) * damp(want < this.speed ? 3 : 0.75, dt);
    const heading = s.heading + turn * damp(4.5, dt) * Math.min(1, this.speed / 3), vx = Math.sin(heading) * this.speed, vz = Math.cos(heading) * this.speed;
    this.car.state = { x: s.x + vx * dt, z: s.z + vz * dt, heading, vx, vz, steer: clamp(turn, -0.5, 0.5) };
  }
  /** Stands still from now on. */
  stop(): void { this.speed = 0; this.car.state = { ...this.car.state, vx: 0, vz: 0, steer: 0 }; }
  end(): void { this.car.model.root.removeFromParent(); }
}
