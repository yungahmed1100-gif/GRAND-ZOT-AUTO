import * as THREE from 'three';
import { clamp, damp, dist, wrapAngle } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import type { RoadGraph } from '../world/roadGraph';
import { Car } from './car';
import type { VehicleKind } from './carModel';

const COUNT = 16, LANE = 1.75, SPAWN_MIN = 130, SPAWN_MAX = 380, DESPAWN = 460, SEEN = 280;
const COLORS = ['#f4f4f2', '#e9e9e6', '#c7c9cb', '#2a2d31', '#6e7276', '#d8cfb8', '#27466b', '#f7f7f5'];
/** What drives around Birkat Al Mouz: mostly saloons, plenty of SUVs, the odd pickup and van. */
const KINDS: readonly VehicleKind[] = ['saloon', 'suv', 'pickup', 'saloon', 'suv', 'van', 'saloon', 'pickup'];
interface Driver { car: Car; from: number; to: number; speed: number; cruise: number }
export interface Obstacle { x: number; z: number; r: number }

/** Ambient traffic that follows the real road graph, driving on the right. */
export class Traffic {
  readonly group = new THREE.Group();
  readonly drivers: Driver[] = [];
  constructor(private readonly graph: RoadGraph, private readonly field: HeightField, private readonly world: CollisionWorld) {
    for (let i = 0; i < COUNT; i++) {
      const car = new Car({ color: COLORS[i % COLORS.length], kind: KINDS[(i * 3) % KINDS.length] }, 1e4, 1e4, 0, field, world);
      this.drivers.push({ car, from: -1, to: -1, speed: 0, cruise: 8 + Math.random() * 6 });
      this.group.add(car.model.root);
    }
  }
  /** Hands a car over to the player and puts a new one on the road somewhere else. */
  release(car: Car): void {
    const d = this.drivers.find((o) => o.car === car); if (!d) return;
    d.car = new Car({ color: COLORS[Math.floor(Math.random() * COLORS.length)], kind: car.kind }, 1e4, 1e4, 0, this.field, this.world); d.from = -1; this.group.add(d.car.model.root);
  }
  private respawn(d: Driver, x: number, z: number) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const from = Math.floor(Math.random() * this.graph.nodes.length), a = this.graph.nodes[from], away = dist(a.x, a.z, x, z);
      if (!a.major || away < SPAWN_MIN || away > SPAWN_MAX) continue;
      const to = a.links.find((n) => this.graph.nodes[n].major);
      if (to === undefined || this.drivers.some((o) => o !== d && dist(o.car.state.x, o.car.state.z, a.x, a.z) < 14)) continue;
      const b = this.graph.nodes[to], heading = Math.atan2(b.x - a.x, b.z - a.z);
      Object.assign(d, { from, to, speed: d.cruise });
      d.car.state = { x: a.x - Math.cos(heading) * LANE, z: a.z + Math.sin(heading) * LANE, heading, vx: 0, vz: 0, steer: 0 };
      return;
    }
  }
  private advance(d: Driver) {
    const node = this.graph.nodes[d.to], options = node.links.filter((n) => n !== d.from && this.graph.nodes[n].major), next = options.length ? options[Math.floor(Math.random() * options.length)] : d.from;
    d.from = d.to; d.to = next;
  }
  update(dt: number, night: number, focus: { x: number; z: number }, obstacles: readonly Obstacle[]) {
    for (const d of this.drivers) {
      const s = d.car.state;
      if (d.from < 0 || dist(s.x, s.z, focus.x, focus.z) > DESPAWN) { this.respawn(d, focus.x, focus.z); if (d.from < 0) continue; }
      const a = this.graph.nodes[d.from], b = this.graph.nodes[d.to], len = dist(a.x, a.z, b.x, b.z) || 1, dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const t = (s.x - a.x) * dx + (s.z - a.z) * dz;
      if (t > len - 2.5) { this.advance(d); continue; }
      const look = Math.min(len, t + 7), tx = a.x + dx * look - dz * LANE, tz = a.z + dz * look + dx * LANE;
      const turn = wrapAngle(Math.atan2(tx - s.x, tz - s.z) - s.heading), sin = Math.sin(s.heading), cos = Math.cos(s.heading);
      const blocked = [...obstacles, ...this.drivers.filter((o) => o !== d).map((o) => ({ x: o.car.state.x, z: o.car.state.z, r: 1.2 }))].some((o) => { const ox = o.x - s.x, oz = o.z - s.z, ahead = ox * sin + oz * cos; return ahead > 0.5 && ahead < 5 + d.speed * 1.1 && Math.abs(ox * cos - oz * sin) < 1.2 + o.r; });
      d.speed += ((blocked ? 0 : d.cruise * clamp(1 - Math.abs(turn) * 1.1, 0.25, 1)) - d.speed) * damp(blocked ? 5 : 1.2, dt);
      const heading = s.heading + turn * damp(4, dt) * Math.min(1, d.speed / 3), vx = Math.sin(heading) * d.speed, vz = Math.cos(heading) * d.speed;
      d.car.state = { x: s.x + vx * dt, z: s.z + vz * dt, heading, vx, vz, steer: clamp(turn, -0.5, 0.5) };
      d.car.model.root.visible = dist(d.car.state.x, d.car.state.z, focus.x, focus.z) < SEEN;
      d.car.place(dt, night, { braking: blocked });
    }
  }
}
