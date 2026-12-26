import * as THREE from 'three';
import { seen, VIEW } from '../world/reach';
import { pace, type Leader } from './following';
import type { Junction } from './rhythm';
import { clamp, damp, dist, wrapAngle } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import type { RoadGraph } from '../world/roadGraph';
import { Car } from './car';
import type { VehicleKind } from './carModel';
import { BODIES, isBike, isTruck, type Obstacle } from './vehicleKinds';
import { Character, type Look } from './character';

const LANE = 1.75, /** Where he has only just arrived cars may appear close by; otherwise they come and go this far beyond view. */ CLOSE = 45, JUMPED = 80, FILLING = 0.6, BEYOND = 8, SPAWN_MAX = 430, DESPAWN = 470, SEEN = 280, NEAR = 170;
const COLORS = ['#f4f4f2', '#e9e9e6', '#c7c9cb', '#2a2d31', '#6e7276', '#d8cfb8', '#27466b', '#f7f7f5'];
/** What drives around Birkat Al Mouz: mostly saloons, plenty of SUVs, the odd pickup and van. */
const KINDS: readonly VehicleKind[] = ['saloon', 'suv', 'pickup', 'royal', 'saloon', 'van', 'echo', 'patrol', 'pickup', 'saloon'];
/** Rarer things on the road, spread among the ordinary cars. */
const RARE: readonly { kind: VehicleKind; color: string }[] = [{ kind: 'bike', color: '#b3202a' }, { kind: 'tanker', color: '#2f6f9f' }, { kind: 'muscle', color: '#3d4a2c' }, { kind: 'tipper', color: '#c98a1c' }, { kind: 'bike', color: '#e0b020' }];
const ROLLING = { power: 0, topSpeed: 20, grip: 4, brake: 9 }, ORDINARY = 36, RARELY = 5, /** Metres before the crossing where the first car waits. */ STOP_LINE = 8, HEED = 34, HALF_CAR = 2.3, STUNNED = 1.6;
/** Seconds of standing before drivers who wait for each other in a ring let one of them go. */
const PATIENCE = 2.5, STANDING = 0.4;
/** Seconds a driver looks ahead for somebody going his way, half the width he needs, and how hard he brakes before his lamps light up. */
const FORESIGHT = 3.2, LANE_HALF = 1.4, SAME_WAY = 0.5, LAMPS = -0.7;
const RIDER: Look = { face: 'slim', headgear: 'helmet', outfit: 'kurta', robe: '#4a5a52', accent: '#d8d4c8', skin: '#a9714f' };
interface Driver { car: Car; from: number; to: number; /** The node after `to`, chosen early so that he knows what is ahead. */ next: number; speed: number; cruise: number; /** Seconds of rolling free after a crash. */ stunned: number; /** Seconds of standing behind something. */ waited: number; /** The driver he waits for, or -1. */ by: number; /** Drivers he no longer waits for, until he is moving again. */ past: number[]; rider?: Character }

/** Ambient traffic that follows the real road graph, driving on the right. */
export class Traffic {
  readonly group = new THREE.Group();
  readonly drivers: Driver[] = [];
  private was = { x: 1e4, z: 1e4 };
  /** Seconds left in which cars may still appear close by, because he has only just come here. */
  private filling = 0;
  private readonly majors: readonly number[];
  constructor(private readonly graph: RoadGraph, private readonly field: HeightField, private readonly world: CollisionWorld) {
    this.majors = graph.nodes.flatMap((n, i) => (n.major ? [i] : []));
    const styles = [...Array.from({ length: ORDINARY }, (_, i) => ({ color: COLORS[i % COLORS.length], kind: KINDS[(i * 3) % KINDS.length] }))]; RARE.forEach((rare, i) => styles.splice(i * (RARELY + 1) + 2, 0, rare));
    for (const style of styles) {
      const d: Driver = { car: this.build(style), from: -1, to: -1, next: -1, speed: 0, stunned: 0, waited: 0, by: -1, past: [], cruise: isTruck(style.kind) ? 7 + Math.random() * 2 : 8 + Math.random() * 6 };
      if (isBike(style.kind)) this.mount(d); this.drivers.push(d);
    }
  }
  private build(style: { color: string; kind: VehicleKind }): Car { const car = new Car(style, 1e4, 1e4, 0, this.field, this.world); car.model.root.visible = false; this.group.add(car.model.root); return car; } // out of sight until it has a place on a road
  /** Puts somebody on a motorcycle; in a car nobody can tell. */
  private mount(d: Driver) { d.rider ??= new Character(RIDER); d.rider.pose = 'ride'; d.car.model.seat().add(d.rider.root); }
  /** After a crash the car rolls free for a moment, then its driver collects himself. */
  stun(car: Car): void { const d = this.drivers.find((o) => o.car === car); if (d) d.stunned = STUNNED; }
  /** Hands a car over to the player and puts a new one on the road somewhere else. */
  release(car: Car): void {
    const d = this.drivers.find((o) => o.car === car); if (!d) return;
    d.car = this.build({ color: COLORS[Math.floor(Math.random() * COLORS.length)], kind: car.kind }); d.from = -1; d.stunned = 0; if (d.rider) this.mount(d);
  }
  private respawn(d: Driver, x: number, z: number, nearest: number) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const from = this.majors[Math.floor(Math.random() * this.majors.length)], a = this.graph.nodes[from], away = dist(a.x, a.z, x, z);
      if (away < nearest || away > SPAWN_MAX) continue;
      const to = a.links.find((n) => this.graph.nodes[n].major);
      if (to === undefined || this.drivers.some((o) => o !== d && dist(o.car.state.x, o.car.state.z, a.x, a.z) < 14)) continue;
      const b = this.graph.nodes[to], heading = Math.atan2(b.x - a.x, b.z - a.z);
      Object.assign(d, { from, to, next: this.onward(from, to), speed: d.cruise, waited: 0, by: -1, past: [] });
      d.car.state = { x: a.x - Math.cos(heading) * LANE, z: a.z + Math.sin(heading) * LANE, heading, vx: 0, vz: 0, steer: 0 };
      return;
    }
  }
  /** Somewhere to go after `to`, back only where the road ends. */
  private onward(from: number, to: number): number { const options = this.graph.nodes[to].links.filter((n) => n !== from && this.graph.nodes[n].major); return options.length ? options[Math.floor(Math.random() * options.length)] : from; }
  private advance(d: Driver) { const { to, next } = d; d.from = to; d.to = next; d.next = this.onward(to, next); }
  /** Metres to the line where the policeman holds him, or none. Looks past the next bend, because some roads reach the crossing with a very short last piece. */
  private heldAt(d: Driver, toGo: number, control: { junction: Junction; time: number }): number | null {
    const { node, open } = control.junction, last = d.to === node ? d.from : d.next === node ? d.to : -1; if (last < 0) return null;
    const a = this.graph.nodes[last], b = this.graph.nodes[node], left = toGo + (d.to === node ? 0 : dist(a.x, a.z, b.x, b.z)) - STOP_LINE;
    return left > -2 && left < HEED && !open(Math.atan2(b.x - a.x, b.z - a.z), control.time) ? Math.max(0.3, left) : null;
  }
  /** Does everybody in this row wait for the next, until it comes back to him? */
  private inRing(i: number): boolean {
    let k = this.drivers[i].by; for (let n = 0; n < this.drivers.length && k >= 0 && k !== i; n++) k = this.drivers[k].by;
    return k === i;
  }
  /** Sends home whoever is not needed at this hour, once nobody sees him go. Says whether this driver is on the road. */
  private working(d: Driver, i: number, most: number, focus: { x: number; z: number }): boolean {
    if (i < most) return true; const { x, z } = d.car.state;
    if (d.from >= 0 && dist(x, z, focus.x, focus.z) > seen(SEEN, NEAR) + BEYOND) { d.from = -1; d.speed = 0; d.waited = 0; d.by = -1; d.car.state = { x: 1e4, z: 1e4, heading: 0, vx: 0, vz: 0, steer: 0 }; d.car.model.root.visible = false; }
    return d.from >= 0;
  }
  /** `share` is how many of all cars are out at this hour; `control` is the policeman at a crossing. Weak devices get fewer cars. */
  update(dt: number, night: number, focus: { x: number; z: number }, obstacles: readonly Obstacle[], share = 1, control: { junction: Junction; time: number } | null = null) {
    const most = Math.round(this.drivers.length * share * Math.min(1, VIEW.reach));
    this.filling = dist(focus.x, focus.z, this.was.x, this.was.z) > JUMPED ? FILLING : this.filling - dt; const arrived = this.filling > 0; this.was = { x: focus.x, z: focus.z };
    const taken = this.drivers.map((d) => d.car.footprint);
    for (const [i, d] of this.drivers.entries()) {
      if (!this.working(d, i, most, focus)) continue;
      if (d.from < 0 || dist(d.car.state.x, d.car.state.z, focus.x, focus.z) > DESPAWN) { this.respawn(d, focus.x, focus.z, arrived ? CLOSE : seen(SEEN, NEAR) + BEYOND); if (d.from < 0) continue; }
      const s = d.car.state; // read after the respawn, which puts the car somewhere else
      if (d.stunned > 0) { d.stunned -= dt; if (dt) d.car.drive({ throttle: 0, steer: 0, handbrake: true }, ROLLING, dt); d.speed = 0; d.car.place(dt, night, { braking: true }); continue; }
      const a = this.graph.nodes[d.from], b = this.graph.nodes[d.to], len = dist(a.x, a.z, b.x, b.z) || 1, dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const t = (s.x - a.x) * dx + (s.z - a.z) * dz;
      if (t > len - 2.5) { this.advance(d); continue; }
      const look = Math.min(len, t + 7), tx = a.x + dx * look - dz * LANE, tz = a.z + dz * look + dx * LANE;
      const turn = wrapAngle(Math.atan2(tx - s.x, tz - s.z) - s.heading), sin = Math.sin(s.heading), cos = Math.cos(s.heading);
      const extra = BODIES[d.car.kind].half - HALF_CAR, inWay = (o: Obstacle) => { const ox = o.x - s.x, oz = o.z - s.z, ahead = ox * sin + oz * cos; return ahead > 0.5 && ahead < 5 + extra + d.speed * 1.1 && Math.abs(ox * cos - oz * sin) < 1.4 + o.r * 0.85; };
      // Close by, anything in the way counts. Further off, only what goes his way or stands: oncoming cars pass on their own side.
      let lead: Leader | null = null, by = -1;
      const consider = (o: Obstacle, vx: number, vz: number, who = -1) => {
        const ox = o.x - s.x, oz = o.z - s.z, ahead = ox * sin + oz * cos, gap = ahead - BODIES[d.car.kind].half - o.r, along = vx * sin + vz * cos, theirs = Math.hypot(vx, vz);
        if (ahead < 0.5 || gap > 4 + d.speed * FORESIGHT || Math.abs(ox * cos - oz * sin) > LANE_HALF + o.r * 0.85 || (lead && lead.gap <= gap)) return;
        if (!inWay(o) && theirs > 1 && along < theirs * SAME_WAY) return; lead = { gap, speed: Math.max(0, along) }; by = who;
      };
      taken.forEach((list, k) => { if (k === i || d.past.includes(k)) return; const { vx, vz } = this.drivers[k].car.state; for (const o of list) consider(o, vx, vz, k); }); for (const o of obstacles) consider(o, o.vx ?? 0, o.vz ?? 0);
      const gap = control ? this.heldAt(d, len - t, control) : null, first = lead as Leader | null; if (gap !== null && (!first || first.gap > gap)) { lead = { gap, speed: 0 }; by = -1; }
      const pedal = pace(d.speed, d.cruise * clamp(1 - Math.abs(turn) * 1.1, 0.25, 1), lead); d.speed = Math.max(0, d.speed + pedal * dt);
      d.by = by; const blocked = lead !== null && pedal < 0.2;
      d.waited = blocked && d.speed < STANDING ? d.waited + dt : 0; if (d.speed > d.cruise * 0.6) d.past = [];
      if (d.waited > PATIENCE && this.inRing(i)) { d.past = [...d.past, d.by]; d.by = -1; }
      const away = dist(s.x, s.z, focus.x, focus.z), heading = s.heading + turn * damp(4, dt) * Math.min(1, d.speed / 3), vx = Math.sin(heading) * d.speed, vz = Math.cos(heading) * d.speed;
      d.car.state = { x: s.x + vx * dt, z: s.z + vz * dt, heading, vx, vz, steer: clamp(turn, -0.5, 0.5) };
      d.car.model.root.visible = away < seen(SEEN, NEAR);
      d.car.place(dt, night, { braking: pedal < LAMPS || (blocked && d.speed < STANDING), far: away > VIEW.springs }); if (d.rider && d.car.model.root.visible) d.rider.animate(0, dt);
    }
  }
}
