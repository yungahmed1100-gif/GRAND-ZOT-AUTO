import * as THREE from 'three';
import { dist } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import type { Car } from './car';
import { Character, type Look } from './character';
import { DUTY } from './uniform';
import type { Suspect } from './pursuit';

export const OFFICER_LOOK: Look = { face: 'stern', headgear: 'beret', robe: DUTY.shirt, accent: '#141b2b', skin: '#8f6044', outfit: 'police', beard: 'short' };
/** The second man on foot. */
export const PARTNER_LOOK: Look = { ...OFFICER_LOOK, face: 'calm', headgear: 'peaked', skin: '#a9714f', width: 1.12 };
/** Police motorcyclists wear the bright vest under their helmet. */
export const MOTORCYCLIST_LOOK: Look = { ...OFFICER_LOOK, face: 'sharp', headgear: 'cap', outfit: 'vest', skin: '#b27a57' };
/** The same man on foot: the helmet stays on the seat. */
export const DISMOUNTED_LOOK: Look = { ...MOTORCYCLIST_LOOK, headgear: 'beret' };
/** Slower than Haidozo's 6.2 m/s, so running away on foot stays possible. */
export const OFFICER_RUN = 5.3;
const OFFICER_WALK = 2.1, PARKED = 0.8, GET_OUT_CAR = 13, GET_OUT_FOOT = 17, DRIVING_OFF = 4.5, LEASH = 34, DOOR_GAP = 0.75, BODY = 0.32, ARM = 0.95, AT_DOOR = 0.7, WALK_BACK = 7, PATIENCE = 2.5;

/** Does an officer get out? Only from a standing car, and only when the man he wants is close and not driving off. */
export const stepsOut = (carSpeed: number, away: number, s: Suspect): boolean => carSpeed < PARKED && (s.vehicle ? away < GET_OUT_CAR && s.speed < 2.5 : away < GET_OUT_FOOT);
/** Does he give up and go back to his car? */
export const turnsBack = (fromCar: number, s: Suspect): boolean => fromCar > LEASH || (s.vehicle !== null && s.speed > DRIVING_OFF);

/** A policeman on foot: out of the car, after Haidozo, and back again. */
export class Officer {
  readonly body: Character;
  x = 0;
  z = 0;
  car: Car | null = null;
  /** Close enough to put a hand on his shoulder. */
  holding = false;
  private returning = 0;
  /** Seconds beside the car without reaching the window, for instance because of a wall. */
  private beside = 0;

  constructor(private readonly field: HeightField, private readonly world: CollisionWorld, look: Look = OFFICER_LOOK) { this.body = new Character(look); this.body.root.visible = false; }

  private door(car: Car): [number, number] { const { x, z, heading } = car.state, side = car.body.width + DOOR_GAP; return [x + Math.cos(heading) * side, z - Math.sin(heading) * side]; }
  getOut(car: Car, at: readonly [number, number] = this.door(car)): void {
    const free = this.world.resolve(at[0], at[1], BODY); this.car = car; this.x = free.x; this.z = free.z; this.returning = this.beside = 0; this.holding = false;
    this.body.root.visible = true; this.body.root.rotation.y = car.state.heading; this.show(0, 0);
  }
  getIn(): void { this.car = null; this.holding = false; this.body.root.visible = false; }
  goBack(): void { this.returning ||= WALK_BACK; this.holding = false; }

  update(dt: number, s: Suspect, target: Car | null, wanted: boolean, cars: readonly Car[]): void {
    const { car } = this; if (!car) return;
    if (!wanted || turnsBack(dist(this.x, this.z, car.state.x, car.state.z), s)) this.goBack(); else this.returning = 0;
    if (this.returning) {
      const [dx, dz] = this.door(car); this.returning -= dt;
      if (this.returning <= 0 || dist(this.x, this.z, dx, dz) < AT_DOOR) { this.getIn(); return; }
      this.walk(dt, dx, dz, wanted ? OFFICER_RUN : OFFICER_WALK, cars); return;
    }
    const gap = target ? Math.min(...target.footprint.map((o) => dist(this.x, this.z, o.x, o.z) - o.r)) : dist(this.x, this.z, s.x, s.z) - BODY;
    const window = target ? this.door(target) : null; this.beside = gap < ARM ? this.beside + dt : 0;
    this.holding = window ? dist(this.x, this.z, ...window) < AT_DOOR || this.beside > PATIENCE : gap < ARM;
    if (this.holding) { this.body.root.rotation.y = Math.atan2(s.x - this.x, s.z - this.z); this.body.pose = 'talk'; this.show(0, dt); return; }
    this.walk(dt, ...(window ?? [s.x, s.z] as const), OFFICER_RUN, cars);
  }
  private walk(dt: number, tx: number, tz: number, pace: number, cars: readonly Car[]): void {
    const heading = Math.atan2(tx - this.x, tz - this.z), fromX = this.x, fromZ = this.z;
    let x = this.x + Math.sin(heading) * pace * dt, z = this.z + Math.cos(heading) * pace * dt;
    // Cars are walked around, and one that comes at him pushes him clear before it touches him.
    for (const c of cars) for (const o of c.footprint) {
      const reach = o.r + BODY + Math.min(1.2, Math.abs(c.speed) * 0.12), dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1e-4; if (d >= reach) continue;
      const nx = dx / d, nz = dz / d, side = Math.sign((tx - x) * -nz + (tz - z) * nx) || 1; x = o.x + nx * reach - nz * side * pace * dt; z = o.z + nz * reach + nx * side * pace * dt;
    }
    const free = this.world.resolve(x, z, BODY); this.x = free.x; this.z = free.z; this.body.pose = 'stand'; this.body.root.rotation.y = heading;
    this.show(dt ? Math.min(pace, dist(fromX, fromZ, this.x, this.z) / dt) : 0, dt);
  }
  private show(speed: number, dt: number): void { this.body.root.position.set(this.x, this.field.at(this.x, this.z) + 0.02, this.z); this.body.animate(speed, dt); }
  get root(): THREE.Object3D { return this.body.root; }
}
