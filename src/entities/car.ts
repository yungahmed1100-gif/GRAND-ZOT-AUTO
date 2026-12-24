import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import { createVehicle, type CarStyle, type Panel, type Vehicle, type VehicleKind } from './carModel';
import { BODIES, footprintOf, isBike, isTruck, type Obstacle, type VehicleBody } from './vehicleKinds';
import { forwardSpeed, sideSpeed, slipAngle, stepCar, type CarInput, type CarSpec, type CarState } from './carPhysics';

const UP = new THREE.Vector3(0, 1, 0), DENT_SPEED = 4, GRAVITY = 9.8, STEP = 0.4, MAX_LEAN = 0.72, SPIN_FADE = 2.8, BUMPER_OFF = 9, BONNET_OFF = 13, TRAVEL = 0.1;

/** A drivable car: physics state + collision + model placement on the terrain. */
export class Car {
  state: CarState;
  readonly model: Vehicle;
  readonly kind: VehicleKind;
  readonly body: VehicleBody;
  impact = 0;
  /** Turning on its own after a crash, in radians per second. */
  spin = 0;
  /** 0 is new, 100 is a wreck that still drives, slowly. */
  damage = 0;
  dirt = 0;
  /** Metres above the ground, on a ramp or in the air. */
  lift = 0;
  /** Metres of the jump that just ended, for one step. */
  landed = 0;
  /** Height of anything a car can drive up, above the ground. */
  ramp: (x: number, z: number) => number = () => 0;
  private rise = 0;
  private flown = 0;
  /** Panels that came off since somebody last looked. */
  dropped: THREE.Mesh[] = [];
  /** 0 on tarmac to 1 on stones: how much the ground shakes the body. */
  rough = 0;
  private readonly springs = { roll: { at: 0, v: 0 }, pitch: { at: 0, v: 0 }, heave: { at: 0, v: 0 } };
  private ground = Number.NaN;
  private climbRate = 0;
  private shaken = 0;
  private roll = 0;
  private pitch = 0;
  private lastForward = 0;
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(style: CarStyle, x: number, z: number, heading: number, private readonly field: HeightField, private readonly world: CollisionWorld, beams = false) {
    this.state = { x, z, heading, vx: 0, vz: 0, steer: 0 };
    this.kind = style.kind ?? 'saloon'; this.body = BODIES[this.kind]; this.model = createVehicle(style, beams);
  }
  get speed() { return Math.hypot(this.state.vx, this.state.vz); }
  /** The ground it covers, as circles. */
  get footprint(): Obstacle[] { return footprintOf(this.kind, this.state); }
  get kmh() { return this.speed * 3.6; }
  get slip() { return slipAngle(this.state); }

  drive(input: CarInput, spec: CarSpec, dt: number) {
    this.impact = 0; this.landed = 0;
    if (this.airborne) this.state = { ...this.state, x: this.state.x + this.state.vx * dt, z: this.state.z + this.state.vz * dt }; else this.state = stepCar(this.state, input, { ...spec, wheelbase: this.body.wheelbase }, dt, this.field.slope(this.state.x, this.state.z));
    if (this.spin) { this.state = { ...this.state, heading: this.state.heading + this.spin * dt }; this.spin = Math.abs(this.spin) < 0.05 ? 0 : this.spin * Math.exp(-SPIN_FADE * dt); }
    this.climb(dt);
    if (!this.field.contains(this.state.x, this.state.z, 40)) this.bounce(0, 0, Math.sign(-this.state.x), Math.sign(-this.state.z), 1);
    const sin = Math.sin(this.state.heading), cos = Math.cos(this.state.heading);
    for (const o of this.body.probes) {
      const px = this.state.x + sin * o, pz = this.state.z + cos * o, c = this.world.resolve(px, pz, this.body.radius);
      if (c.hit) this.bounce(c.x - px, c.z - pz, c.nx, c.nz, 0.25);
    }
  }
  get airborne(): boolean { return this.lift > this.ramp(this.state.x, this.state.z) + 0.02; }
  /** Follows a ramp up, flies off its end, and falls. The high end is a wall for whoever comes from behind. */
  private climb(dt: number) {
    const { x, z, vx, vz } = this.state, floor = this.ramp(x, z);
    if (floor - this.lift > STEP) { this.state = { ...this.state, x: x - vx * dt, z: z - vz * dt, vx: -vx * 0.25, vz: -vz * 0.25 }; this.impact = this.speed * 3; return; }
    if (this.lift <= floor + 0.02) { this.rise = Math.max(0, (floor - this.lift) / dt); this.lift = floor; return; }
    this.rise -= GRAVITY * dt; this.lift += this.rise * dt; this.flown += Math.hypot(vx, vz) * dt;
    if (this.lift > floor) return;
    this.lift = floor; this.rise = 0; this.landed = this.flown; this.flown = 0;
  }
  /** Moves the car out of an obstacle and removes velocity heading into it. */
  bounce(dx: number, dz: number, nx: number, nz: number, restitution: number) {
    const into = this.state.vx * nx + this.state.vz * nz, cut = into < 0 ? into * (1 + restitution) : 0;
    this.impact = Math.max(this.impact, -Math.min(0, into));
    if (into < -DENT_SPEED) this.crumple(nx, nz, -into);
    this.state = { ...this.state, x: this.state.x + dx, z: this.state.z + dz, vx: (this.state.vx - nx * cut) * (cut ? 0.985 : 1), vz: (this.state.vz - nz * cut) * (cut ? 0.985 : 1) };
  }
  /** Hits something that gives way, from the front. */
  crash(speed: number) { const s = this.state; this.impact = Math.max(this.impact, speed); if (speed > DENT_SPEED) this.crumple(-Math.sin(s.heading), -Math.cos(s.heading), speed); }
  /** Takes its share of a crash with another vehicle. `n` points away from the other one. */
  struck(c: { vx: number; vz: number; spin: number; felt: number }, nx: number, nz: number) {
    this.state = { ...this.state, vx: this.state.vx + c.vx, vz: this.state.vz + c.vz }; this.spin = c.spin; this.impact = Math.max(this.impact, c.felt);
    if (c.felt > DENT_SPEED) this.crumple(nx, nz, c.felt);
  }
  private crumple(nx: number, nz: number, speed: number) {
    const s = Math.sin(this.state.heading), c = Math.cos(this.state.heading), side = -(nx * c - nz * s), along = -(nx * s + nz * c);
    this.damage = Math.min(100, this.damage + (speed - DENT_SPEED) * 1.1);
    this.model.dent?.(side * 0.9, 0.65, Math.sign(along) * Math.min(this.body.half - 0.05, Math.abs(along) * (this.body.half + 0.1)), Math.min(0.3, speed * 0.018));
    if (isBike(this.kind) || isTruck(this.kind)) return;
    if (speed > BUMPER_OFF && Math.abs(along) > 0.6) this.drop(along > 0 ? 'front' : 'rear');
    if (speed > BONNET_OFF && along > 0.75) this.drop('bonnet');
  }
  private drop(panel: Panel) { const piece = this.model.shed?.(panel); if (piece) this.dropped.push(piece); }
  /** A spring with a little bounce left in it, as in a car that is not new. */
  private spring(s: { at: number; v: number }, target: number, dt: number, stiff = 95, soft = 9) { const step = Math.min(dt, 1 / 30); s.v += ((target - s.at) * stiff - s.v * soft) * step; s.at += s.v * step; return s.at; }
  repair() { this.damage = 0; this.dirt = 0; this.model.repair?.(); }
  place(dt: number, night: number, extra: { braking?: boolean; siren?: boolean; time?: number; lightsOn?: boolean; beams?: number } = {}) {
    const s = this.state, [gx, gz] = this.field.slope(s.x, s.z), vf = forwardSpeed(s), accel = dt > 0 ? (vf - this.lastForward) / dt : 0;
    this.lastForward = vf;
    this.up.lerp(new THREE.Vector3(-gx, 1, -gz).normalize(), damp(12, dt)).normalize();
    this.model.root.quaternion.setFromUnitVectors(UP, this.up).multiply(new THREE.Quaternion().setFromAxisAngle(UP, s.heading));
    this.model.root.position.set(s.x, this.field.at(s.x, s.z) + 0.1 + this.lift, s.z);
    // A car leans out of a bend; a motorcycle leans into it, as far as the bend asks for.
    const lean = isBike(this.kind) ? clamp(-Math.atan((vf * vf * Math.tan(s.steer)) / this.body.wheelbase / GRAVITY), -MAX_LEAN, MAX_LEAN) : clamp(s.steer * vf * 0.012 + sideSpeed(s) * 0.012, -0.08, 0.08), { springs } = this, h = this.field.at(s.x, s.z) + this.lift;
    this.shaken += Math.abs(vf) * dt; const shake = this.rough * Math.min(1, Math.abs(vf) / 14), rate = dt > 0 && Number.isFinite(this.ground) ? clamp((h - this.ground) / dt, -9, 9) : 0; this.ground = h;
    // The body keeps going up or down when the wheels change direction.
    if (dt > 0 && !isBike(this.kind)) { springs.heave.v += clamp(this.climbRate - rate, -1.2, 1.2) * 0.5; this.climbRate = rate; }
    this.roll = isBike(this.kind) ? this.roll + (lean - this.roll) * damp(7, dt) : this.spring(springs.roll, lean * 1.25 + Math.sin(this.shaken * 2.1) * 0.014 * shake, dt);
    const nose = (this.lift > 0.02 ? clamp(-Math.atan2(this.rise, Math.max(4, vf)), -0.4, 0.3) : clamp(-accel * 0.0062, -0.055, 0.065));
    this.pitch = this.lift > 0.02 || isBike(this.kind) ? this.pitch + (nose - this.pitch) * damp(6, dt) : this.spring(springs.pitch, nose + Math.sin(this.shaken * 1.7 + 1) * 0.01 * shake, dt);
    const heave = clamp(this.spring(springs.heave, Math.sin(this.shaken * 2.9) * 0.012 * shake, dt, 130, 10), -TRAVEL, TRAVEL);
    this.model.update({ speed: vf, steer: s.steer, dt, night, roll: this.roll, pitch: this.pitch, heave, ...extra });
  }
}
