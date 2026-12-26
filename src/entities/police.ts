import * as THREE from 'three';
import { clamp, damp, dist, wrapAngle, type Vec2 } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import type { RoadGraph } from '../world/roadGraph';
import { Car } from './car';
import { Character } from './character';
import { START as RAILS_START } from '../world/landmarks/rails';
import { DISMOUNTED_LOOK, MOTORCYCLIST_LOOK, Officer, OFFICER_LOOK, PARTNER_LOOK, stepsOut } from './officer';
import { isBike, type VehicleKind } from './vehicleKinds';
import { hasLineOfSight, MAX_STARS, Pursuit, type PursuitEvent, type Suspect } from './pursuit';

/** Two stars must stay slower than the un-upgraded Echo (33 m/s), or the drift mission cannot be won. */
const BASE_SPEED = 19, SPEED_PER_STAR = 2.5, SEARCH_SPEED = 13, PATROL_SPEED = 9;
const DIRECT_RANGE = 45, TOO_FAR = 420, LOOK_EVERY = 0.2, EYE = 1.4, STUCK_TIME = 4;
const BLOCK_STARS = 4, BLOCK_CARS = 2, BLOCK_NEAR = 110, BLOCK_FAR = 210, BLOCK_PAUSE = 18, BLOCK_GAP = 2.7;
/** At most this many policemen on foot, and how long a car may wait beside him when nobody can reach him. */
const ON_FOOT = 2, NO_WAY_THROUGH = 9, TOO_NEAR = 14;
/** What comes with each star: the third and the fifth bring motorcycles. */
export const FLEET: readonly VehicleKind[] = ['saloon', 'suv', 'sportbike', 'saloon', 'sportbike'];
/** Which officer rides the motorcycles. */
const MOTORCYCLIST = 2;
const BARRIER: readonly VehicleKind[] = ['suv', 'saloon'];
interface Unit { rider?: Character; car: Car; route: Vec2[]; think: number; stuck: number; goal: Vec2 | null }

/** How much room a patrol leaves an innocent driver, in metres. */
const POLITE = 16, IN_LANE = 3.2;
/** Traffic police: they chase, search and fine, never fight. One car is always on patrol. */
export class Police {
  readonly group = new THREE.Group();
  readonly pursuit = new Pursuit();
  private readonly units: Unit[] = [];
  private readonly blockade: Car[] = [];
  private readonly officers: Officer[] = [];
  private besieged = 0;
  /** Told when somebody gets out, with whether Haidozo is in a car. */
  onStepOut?: (inCar: boolean) => void;
  private blockClock = 0;
  private lookClock = 0;
  private seen = false;
  private suspect: Suspect = { x: 0, z: 0, speed: 0, vehicle: null };

  constructor(private readonly graph: RoadGraph, private readonly field: HeightField, private readonly world: CollisionWorld) {
    for (let i = 0; i < MAX_STARS; i++) this.units.push({ ...this.patrol(FLEET[i % FLEET.length]), route: [], think: 0, stuck: 0, goal: null });
    for (let i = 0; i < BLOCK_CARS; i++) this.blockade.push(this.patrol(BARRIER[i % BARRIER.length]).car);
    for (const look of [OFFICER_LOOK, PARTNER_LOOK, DISMOUNTED_LOOK]) { const o = new Officer(field, world, look); this.officers.push(o); this.group.add(o.root); }
  }
  private patrol(kind: VehicleKind): { car: Car; rider?: Character } {
    const car = new Car({ color: '#f5f6f7', kind, police: true, plate: 'شرطة' }, 1e4, 1e4, 0, this.field, this.world);
    car.model.root.visible = false; this.group.add(car.model.root); if (!isBike(kind)) return { car };
    const rider = new Character(MOTORCYCLIST_LOOK); rider.ride(true); car.model.seat().add(rider.root); return { car, rider };
  }
  get stars() { return this.pursuit.stars; }
  /** Every police car on the road, chasing or not. */
  get active() { return [...this.units.map((u) => u.car), ...this.blockade].filter((c) => c.model.root.visible); }
  report(amount: number) { this.pursuit.report(amount, this.suspect); }
  /** Is an officer looking at him right now? */
  get watching() { return this.seen; }
  clear() { this.pursuit.clear(); this.blockClock = this.besieged = 0; for (const c of this.active) c.model.root.visible = false; for (const o of this.officers) o.getIn(); }
  /** For the scene beside the road, which has an officer of its own. */
  hideOfficers() { for (const o of this.officers) o.getIn(); }
  /** After it he walks back to his car. */
  walkBack(x: number, z: number) { const car = this.active.sort((a, b) => dist(a.state.x, a.state.z, x, z) - dist(b.state.x, b.state.z, x, z))[0]; if (car && dist(car.state.x, car.state.z, x, z) < 25) { const o = this.officers[isBike(car.kind) ? MOTORCYCLIST : 0]; o.getOut(car, [x, z]); o.goBack(); } }

  private deploy(u: Unit, x: number, z: number) {
    for (let i = 0; i < 60; i++) {
      const n = this.graph.nodes[Math.floor(Math.random() * this.graph.nodes.length)], d = dist(n.x, n.z, x, z);
      if (!n.major || d < 90 || d > 220) continue;
      u.car.state = { x: n.x, z: n.z, heading: Math.atan2(x - n.x, z - n.z), vx: 0, vz: 0, steer: 0 };
      u.car.model.root.visible = true; Object.assign(u, { think: 0, stuck: 0, goal: null, route: [] });
      return;
    }
  }
  private canSee(car: Car, s: Suspect): boolean {
    const { x, z } = car.state; if (dist(x, z, s.x, s.z) > this.pursuit.sightRange(s)) return false;
    return hasLineOfSight(x, z, s.x, s.z, (a, b) => this.world.blocks(a, b, this.field.at(a, b) + EYE));
  }
  private randomNear(x: number, z: number, radius: number): Vec2 {
    for (let i = 0; i < 40; i++) { const n = this.graph.nodes[Math.floor(Math.random() * this.graph.nodes.length)]; if (n.major && dist(n.x, n.z, x, z) < radius) return [n.x, n.z]; }
    return [x, z];
  }
  /** Chasing: straight at him. Searching: the last place he was seen, then around it. On patrol: anywhere nearby. */
  private goalOf(u: Unit, s: Suspect): Vec2 {
    if (this.stars && !this.pursuit.searching) { u.goal = null; return [s.x, s.z]; }
    const at = u.car.state, { lastSeen, radius } = this.pursuit;
    if (this.stars) { if (!u.goal) u.goal = [lastSeen.x, lastSeen.z]; else if (dist(at.x, at.z, ...u.goal) < 14) u.goal = this.randomNear(lastSeen.x, lastSeen.z, radius); }
    else if (!u.goal || dist(at.x, at.z, ...u.goal) < 14) u.goal = this.randomNear(s.x, s.z, 260);
    return u.goal;
  }
  /** Is he right in front of a patrol that means him no harm? Then it waits for him to pass. */
  private givesWay(at: Car['state'], s: Suspect): boolean {
    const dx = s.x - at.x, dz = s.z - at.z, sin = Math.sin(at.heading), cos = Math.cos(at.heading);
    return Math.hypot(dx, dz) < POLITE && sin * dx + cos * dz > 0 && (s.speed > 1 || Math.abs(cos * dx - sin * dz) < IN_LANE);
  }
  /** Time to stop: an officer is out, the suspect is caught up with, or somebody innocent needs room. */
  private arriving(u: Unit, s: Suspect, chasing: boolean, away: number): boolean {
    if (this.officers.some((o) => o.car === u.car)) return true;
    if (chasing) return s.vehicle ? away < 9 && s.speed < 4 : away < 13;
    return !this.stars && this.givesWay(u.car.state, s);
  }
  private drive(u: Unit, i: number, dt: number, s: Suspect, night: number, time: number) {
    const { car } = u, at = car.state, chasing = this.stars > 0 && !this.pursuit.searching, goal = this.goalOf(u, s), away = dist(at.x, at.z, ...goal);
    if ((u.think -= dt) <= 0) { u.think = 1.2 + i * 0.3; u.route = chasing && away < DIRECT_RANGE ? [] : this.graph.route([at.x, at.z], goal).slice(1); }
    while (u.route.length && dist(at.x, at.z, ...u.route[0]) < 9) u.route.shift();
    const [gx, gz] = u.route[0] ?? goal, turn = wrapAngle(Math.atan2(gx - at.x, gz - at.z) - at.heading), arriving = this.arriving(u, s, chasing, away);
    const pace = chasing ? BASE_SPEED + this.stars * SPEED_PER_STAR : this.stars ? SEARCH_SPEED : PATROL_SPEED, cruise = arriving ? 0 : pace * clamp(1.05 - Math.abs(turn) * 0.75, 0.25, 1);
    const wanted = car.speed + (cruise - car.speed) * damp(arriving ? 5 : 1.3, dt), throttle = arriving ? (car.speed > 0.5 ? -1 : 0) : car.speed < wanted ? 1 : -0.5;
    car.drive({ throttle, steer: clamp(turn * 1.8, -1, 1), handbrake: false }, { power: 8.5, topSpeed: Math.max(5, cruise), grip: 9, brake: 14 }, dt);
    car.place(dt, night, { siren: this.stars > 0, time }); this.showRider(u, dt);
    u.stuck = !arriving && car.speed < 0.8 ? u.stuck + dt : 0;
    if (u.stuck > STUCK_TIME && dist(at.x, at.z, s.x, s.z) > 60) this.deploy(u, s.x, s.z);
  }
  /** Whoever got off his motorcycle is not on it any more. */
  private showRider({ rider, car }: Unit, dt: number): void {
    if (!rider) return; rider.root.visible = !this.officers.some((o) => o.car === car); if (rider.root.visible) rider.animate(0, dt);
  }
  /** With four stars two cars park across the road ahead of him. There is always room to squeeze past on the shoulder, so never between guard rails. */
  private roadblock(dt: number, s: Suspect, night: number, time: number, moving: { vx: number; vz: number }) {
    const { state: at, model } = this.blockade[0];
    if (model.root.visible) {
      if (!this.stars || dist(at.x, at.z, s.x, s.z) > BLOCK_FAR + 60) for (const c of this.blockade) c.model.root.visible = false;
      for (const c of this.blockade) c.place(dt, night, { siren: true, time }); return;
    }
    if (this.stars < BLOCK_STARS || this.pursuit.searching || Math.hypot(moving.vx, moving.vz) < 8 || (this.blockClock -= dt) > 0) return;
    this.blockClock = 1; const node = this.nodeAhead(s, moving); if (!node) return;
    this.blockClock = BLOCK_PAUSE; const next = this.graph.nodes[node.links[0]], along = Math.atan2(next.x - node.x, next.z - node.z);
    this.blockade.forEach((c, i) => {
      const side = (i - 0.5) * 2 * BLOCK_GAP;
      c.state = { x: node.x + Math.cos(along) * side, z: node.z - Math.sin(along) * side, heading: along + Math.PI / 2 + (i ? 0.25 : -0.25), vx: 0, vz: 0, steer: 0 }; c.model.root.visible = true;
    });
  }
  /** A plain piece of main road in the direction he drives. */
  private nodeAhead(s: Suspect, { vx, vz }: { vx: number; vz: number }) {
    const v = Math.hypot(vx, vz);
    return this.graph.nodes.find((n) => {
      const dx = n.x - s.x, dz = n.z - s.z, d = Math.hypot(dx, dz);
      return n.major && n.z > RAILS_START && n.links.length === 2 && d > BLOCK_NEAR && d < BLOCK_FAR && (dx * vx + dz * vz) / (d * v) > 0.85;
    });
  }

  /** Policemen get out, run and walk back. Returns how far the nearest hand is from his shoulder. */
  private onFoot(dt: number, s: Suspect, nearestCar: number): number {
    const wanted = this.stars > 0 && !this.pursuit.searching, target = s.vehicle instanceof Car ? s.vehicle : null;
    if (wanted) for (const { car, rider } of this.units) {
      if (!car.model.root.visible || this.officers.some((o) => o.car === car) || !stepsOut(Math.abs(car.speed), dist(car.state.x, car.state.z, s.x, s.z), s)) continue;
      if (this.officers.filter((o) => o.car).length >= ON_FOOT) break; const spare = this.officers.find((o, i) => !o.car && Boolean(rider) === (i === MOTORCYCLIST)); if (!spare) continue;
      if (this.officers.every((o) => !o.car)) this.onStepOut?.(target !== null);
      spare.getOut(car);
    }
    const cars = target ? [...this.active, target] : this.active;
    for (const o of this.officers) { if (o.car && !o.car.model.root.visible) o.getIn(); o.update(dt, s, target, wanted, cars); }
    // Behind a wall nobody can reach him, but he cannot sit there for ever either.
    this.besieged = wanted && nearestCar < TOO_NEAR && s.speed < 1 ? this.besieged + dt : 0;
    return this.officers.some((o) => o.holding) || this.besieged > NO_WAY_THROUGH ? 0 : Infinity;
  }

  /** Returns what happened this frame, if anything. */
  update(dt: number, night: number, time: number, suspect: Suspect, moving: { vx: number; vz: number } = { vx: 0, vz: 0 }): PursuitEvent {
    this.suspect = suspect; let nearest = Infinity;
    const wanted = Math.max(1, this.stars);
    this.units.forEach((u, i) => {
      const { car } = u, away = dist(car.state.x, car.state.z, suspect.x, suspect.z);
      // Cars that are no longer needed leave once he cannot see them go.
      if (i >= wanted) { if (car.model.root.visible && away > 120) car.model.root.visible = false; if (!car.model.root.visible) return; }
      else if (!car.model.root.visible || away > TOO_FAR) this.deploy(u, suspect.x, suspect.z);
      nearest = Math.min(nearest, dist(car.state.x, car.state.z, suspect.x, suspect.z));
      this.drive(u, i, dt, suspect, night, time);
    });
    nearest = this.onFoot(dt, suspect, nearest);
    this.roadblock(dt, suspect, night, time, moving);
    if ((this.lookClock -= dt) <= 0) { this.lookClock = LOOK_EVERY; this.seen = this.officers.some((o) => o.holding) || this.active.some((c) => this.canSee(c, suspect)); }
    return this.pursuit.update(dt, this.seen, nearest, suspect);
  }
}
