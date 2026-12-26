import * as THREE from 'three';
import { seen } from '../world/reach';
import { clamp, damp, dist, wrapAngle } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import type { RoadGraph } from '../world/roadGraph';
import { Car } from './car';
import type { VehicleKind } from './carModel';
import { BODIES, isBike, isTruck, type Obstacle } from './vehicleKinds';
import { Character, type Look } from './character';

const LANE = 1.75, SPAWN_MIN = 130, SPAWN_MAX = 380, DESPAWN = 460, SEEN = 280, NEAR = 170;
const COLORS = ['#f4f4f2', '#e9e9e6', '#c7c9cb', '#2a2d31', '#6e7276', '#d8cfb8', '#27466b', '#f7f7f5'];
/** What drives around Birkat Al Mouz: mostly saloons, plenty of SUVs, the odd pickup and van. */
const KINDS: readonly VehicleKind[] = ['saloon', 'suv', 'pickup', 'saloon', 'suv', 'van', 'echo', 'pickup'];
/** Rarer things on the road, after the ordinary cars. */
const RARE: readonly { kind: VehicleKind; color: string }[] = [{ kind: 'bike', color: '#b3202a' }, { kind: 'tanker', color: '#2f6f9f' }, { kind: 'muscle', color: '#3d4a2c' }, { kind: 'tipper', color: '#c98a1c' }, { kind: 'bike', color: '#e0b020' }];
const ROLLING = { power: 0, topSpeed: 20, grip: 4, brake: 9 }, ORDINARY = 14, HALF_CAR = 2.3, STUNNED = 1.6;
/** Seconds of standing before drivers who wait for each other in a ring let one of them go. */
const PATIENCE = 2.5, STANDING = 0.4;
const RIDER: Look = { face: 'slim', headgear: 'helmet', outfit: 'kurta', robe: '#4a5a52', accent: '#d8d4c8', skin: '#a9714f' };
interface Driver { car: Car; from: number; to: number; speed: number; cruise: number; /** Seconds of rolling free after a crash. */ stunned: number; /** Seconds of standing behind something. */ waited: number; /** The driver he waits for, or -1. */ by: number; /** Drivers he no longer waits for, until he is moving again. */ past: number[]; rider?: Character }

/** Ambient traffic that follows the real road graph, driving on the right. */
export class Traffic {
  readonly group = new THREE.Group();
  readonly drivers: Driver[] = [];
  constructor(private readonly graph: RoadGraph, private readonly field: HeightField, private readonly world: CollisionWorld) {
    const styles = [...Array.from({ length: ORDINARY }, (_, i) => ({ color: COLORS[i % COLORS.length], kind: KINDS[(i * 3) % KINDS.length] })), ...RARE];
    for (const style of styles) {
      const d: Driver = { car: this.build(style), from: -1, to: -1, speed: 0, stunned: 0, waited: 0, by: -1, past: [], cruise: isTruck(style.kind) ? 7 + Math.random() * 2 : 8 + Math.random() * 6 };
      if (isBike(style.kind)) this.mount(d); this.drivers.push(d);
    }
  }
  private build(style: { color: string; kind: VehicleKind }): Car { const car = new Car(style, 1e4, 1e4, 0, this.field, this.world); this.group.add(car.model.root); return car; }
  /** Puts somebody on a motorcycle; in a car nobody can tell. */
  private mount(d: Driver) { d.rider ??= new Character(RIDER); d.rider.pose = 'ride'; d.car.model.seat().add(d.rider.root); }
  /** After a crash the car rolls free for a moment, then its driver collects himself. */
  stun(car: Car): void { const d = this.drivers.find((o) => o.car === car); if (d) d.stunned = STUNNED; }
  /** Hands a car over to the player and puts a new one on the road somewhere else. */
  release(car: Car): void {
    const d = this.drivers.find((o) => o.car === car); if (!d) return;
    d.car = this.build({ color: COLORS[Math.floor(Math.random() * COLORS.length)], kind: car.kind }); d.from = -1; d.stunned = 0; if (d.rider) this.mount(d);
  }
  private respawn(d: Driver, x: number, z: number) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const from = Math.floor(Math.random() * this.graph.nodes.length), a = this.graph.nodes[from], away = dist(a.x, a.z, x, z);
      if (!a.major || away < SPAWN_MIN || away > SPAWN_MAX) continue;
      const to = a.links.find((n) => this.graph.nodes[n].major);
      if (to === undefined || this.drivers.some((o) => o !== d && dist(o.car.state.x, o.car.state.z, a.x, a.z) < 14)) continue;
      const b = this.graph.nodes[to], heading = Math.atan2(b.x - a.x, b.z - a.z);
      Object.assign(d, { from, to, speed: d.cruise, waited: 0, by: -1, past: [] });
      d.car.state = { x: a.x - Math.cos(heading) * LANE, z: a.z + Math.sin(heading) * LANE, heading, vx: 0, vz: 0, steer: 0 };
      return;
    }
  }
  private advance(d: Driver) {
    const node = this.graph.nodes[d.to], options = node.links.filter((n) => n !== d.from && this.graph.nodes[n].major), next = options.length ? options[Math.floor(Math.random() * options.length)] : d.from;
    d.from = d.to; d.to = next;
  }
  /** Does everybody in this row wait for the next, until it comes back to him? */
  private inRing(i: number): boolean {
    let k = this.drivers[i].by; for (let n = 0; n < this.drivers.length && k >= 0 && k !== i; n++) k = this.drivers[k].by;
    return k === i;
  }
  update(dt: number, night: number, focus: { x: number; z: number }, obstacles: readonly Obstacle[]) {
    const taken = this.drivers.map((d) => d.car.footprint);
    for (const [i, d] of this.drivers.entries()) {
      const s = d.car.state;
      if (d.from < 0 || dist(s.x, s.z, focus.x, focus.z) > DESPAWN) { this.respawn(d, focus.x, focus.z); if (d.from < 0) continue; }
      if (d.stunned > 0) { d.stunned -= dt; if (dt) d.car.drive({ throttle: 0, steer: 0, handbrake: true }, ROLLING, dt); d.speed = 0; d.car.place(dt, night, { braking: true }); continue; }
      const a = this.graph.nodes[d.from], b = this.graph.nodes[d.to], len = dist(a.x, a.z, b.x, b.z) || 1, dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const t = (s.x - a.x) * dx + (s.z - a.z) * dz;
      if (t > len - 2.5) { this.advance(d); continue; }
      const look = Math.min(len, t + 7), tx = a.x + dx * look - dz * LANE, tz = a.z + dz * look + dx * LANE;
      const turn = wrapAngle(Math.atan2(tx - s.x, tz - s.z) - s.heading), sin = Math.sin(s.heading), cos = Math.cos(s.heading);
      const extra = BODIES[d.car.kind].half - HALF_CAR, inWay = (o: Obstacle) => { const ox = o.x - s.x, oz = o.z - s.z, ahead = ox * sin + oz * cos; return ahead > 0.5 && ahead < 5 + extra + d.speed * 1.1 && Math.abs(ox * cos - oz * sin) < 1.4 + o.r * 0.85; };
      d.by = taken.findIndex((o, k) => k !== i && !d.past.includes(k) && o.some(inWay)); const blocked = d.by >= 0 || obstacles.some(inWay);
      d.speed += ((blocked ? 0 : d.cruise * clamp(1 - Math.abs(turn) * 1.1, 0.25, 1)) - d.speed) * damp(blocked ? 5 : 1.2, dt);
      d.waited = blocked && d.speed < STANDING ? d.waited + dt : 0; if (d.speed > d.cruise * 0.6) d.past = [];
      if (d.waited > PATIENCE && this.inRing(i)) { d.past = [...d.past, d.by]; d.by = -1; }
      const heading = s.heading + turn * damp(4, dt) * Math.min(1, d.speed / 3), vx = Math.sin(heading) * d.speed, vz = Math.cos(heading) * d.speed;
      d.car.state = { x: s.x + vx * dt, z: s.z + vz * dt, heading, vx, vz, steer: clamp(turn, -0.5, 0.5) };
      d.car.model.root.visible = dist(d.car.state.x, d.car.state.z, focus.x, focus.z) < seen(SEEN, NEAR);
      d.car.place(dt, night, { braking: blocked }); if (d.rider && d.car.model.root.visible) d.rider.animate(0, dt);
    }
  }
}
