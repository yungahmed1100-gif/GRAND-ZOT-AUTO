import * as THREE from 'three';
import { clamp, damp, dist, wrapAngle, type Vec2 } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import type { RoadGraph } from '../world/roadGraph';
import { Car } from './car';

/** Two stars must stay slower than the un-upgraded Cerato (33 m/s), or the drift mission cannot be won. */
const BASE_SPEED = 19, SPEED_PER_STAR = 2.5;
const MAX_UNITS = 3, DIRECT_RANGE = 45, BUST_RANGE = 7, BUST_TIME = 3.5, ESCAPE_RANGE = 130, ESCAPE_TIME = 5;
interface Unit { car: Car; route: Vec2[]; think: number }

/** Traffic police: they chase and fine, never fight. Heat is measured in stars (0-3). */
export class Police {
  readonly group = new THREE.Group();
  heat = 0;
  private readonly units: Unit[] = [];
  private bust = 0;
  private lost = 0;
  constructor(private readonly graph: RoadGraph, field: HeightField, world: CollisionWorld) {
    for (let i = 0; i < MAX_UNITS; i++) {
      const car = new Car({ color: '#f5f6f7', police: true, plate: 'شرطة' }, 1e4, 1e4, 0, field, world);
      car.model.root.visible = false; this.units.push({ car, route: [], think: 0 }); this.group.add(car.model.root);
    }
  }
  get stars() { return Math.ceil(this.heat); }
  get active() { return this.units.filter((u) => u.car.model.root.visible).map((u) => u.car); }
  report(amount: number) { this.heat = clamp(this.heat + amount, 0, MAX_UNITS); this.lost = 0; }
  clear() { this.heat = this.bust = this.lost = 0; for (const u of this.units) u.car.model.root.visible = false; }

  private deploy(u: Unit, x: number, z: number) {
    for (let i = 0; i < 60; i++) {
      const n = this.graph.nodes[Math.floor(Math.random() * this.graph.nodes.length)], d = dist(n.x, n.z, x, z);
      if (!n.major || d < 90 || d > 220) continue;
      u.car.state = { x: n.x, z: n.z, heading: Math.atan2(x - n.x, z - n.z), vx: 0, vz: 0, steer: 0 };
      u.car.model.root.visible = true; u.think = 0;
      return;
    }
  }
  /** Returns what happened this frame, if anything. */
  update(dt: number, night: number, time: number, target: { x: number; z: number; speed: number }): 'busted' | 'escaped' | null {
    let nearest = Infinity;
    this.units.forEach((u, i) => {
      if (i >= this.stars) { u.car.model.root.visible = false; return; }
      if (!u.car.model.root.visible || dist(u.car.state.x, u.car.state.z, target.x, target.z) > 420) this.deploy(u, target.x, target.z);
      const s = u.car.state, d = dist(s.x, s.z, target.x, target.z);
      nearest = Math.min(nearest, d);
      if ((u.think -= dt) <= 0) { u.think = 1.2 + i * 0.3; u.route = d < DIRECT_RANGE ? [] : this.graph.route([s.x, s.z], [target.x, target.z]).slice(1); }
      while (u.route.length && dist(s.x, s.z, ...u.route[0]) < 9) u.route.shift();
      const [gx, gz] = u.route[0] ?? [target.x, target.z], turn = wrapAngle(Math.atan2(gx - s.x, gz - s.z) - s.heading);
      const arriving = d < 9 && target.speed < 4, cruise = arriving ? 0 : (BASE_SPEED + this.stars * SPEED_PER_STAR) * clamp(1.05 - Math.abs(turn) * 0.75, 0.25, 1), v = u.car.speed + (cruise - u.car.speed) * damp(arriving ? 5 : 1.3, dt);
      const throttle = u.car.speed < v ? 1 : -0.5;
      u.car.drive({ throttle: arriving ? (u.car.speed > 0.5 ? -1 : 0) : throttle, steer: clamp(turn * 1.8, -1, 1), handbrake: false }, { power: 8.5, topSpeed: Math.max(5, cruise), grip: 9, brake: 14 }, dt);
      u.car.place(dt, night, { siren: true, time });
    });
    if (!this.stars) return null;
    this.bust = nearest < BUST_RANGE && target.speed < 2.5 ? this.bust + dt : 0;
    this.lost = nearest > ESCAPE_RANGE ? this.lost + dt : Math.max(0, this.lost - dt);
    if (this.bust > BUST_TIME) { this.clear(); return 'busted'; }
    if (this.lost > ESCAPE_TIME) { this.clear(); return 'escaped'; }
    return null;
  }
}
