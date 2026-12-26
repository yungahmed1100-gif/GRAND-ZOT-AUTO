import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import { createVehicle, type CarStyle, type Panel, type Vehicle, type VehicleKind } from './carModel';
import { restBody, stepBody, type Body, type Chassis } from './suspension';
import { BODIES, chassisOf, footprintOf, isBike, isTruck, type Obstacle, type VehicleBody } from './vehicleKinds';
import { forwardSpeed, slipAngle, stepCar, type CarInput, type CarSpec, type CarState } from './carPhysics';

const UP = new THREE.Vector3(0, 1, 0), DENT_SPEED = 4, GRAVITY = 9.8, STEP = 0.4, MAX_LEAN = 0.72, SPIN_FADE = 2.8, BUMPER_OFF = 9, BONNET_OFF = 13;
/** Metres that stones lift a wheel, how much of a fall the springs take, and how quickly the measured push follows. */
const STONES = 0.034, THUD = 0.55, HARDEST_THUD = 4, FEEL = 22;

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
  private readonly chassis: Chassis;
  private frame: Body = restBody();
  /** How hard it is being pushed along and to its left, m/s²; the camera feels it as well. */
  readonly push = { forward: 0, sideways: 0 };
  /** Metres per second at which it came down, until the springs have taken it. */
  private thud = 0;
  /** The same for the camera, during one frame. */
  sank = 0;
  private ground = Number.NaN;
  private climbRate = 0;
  private shaken = 0;
  private roll = 0;
  private pitch = 0;
  private was: { vx: number; vz: number } | null = null;
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(style: CarStyle, x: number, z: number, heading: number, private readonly field: HeightField, private readonly world: CollisionWorld, beams = false) {
    this.state = { x, z, heading, vx: 0, vz: 0, steer: 0 };
    this.kind = style.kind ?? 'saloon'; this.body = BODIES[this.kind]; this.chassis = chassisOf(this.kind); this.model = createVehicle(style, beams);
  }
  get speed() { return Math.hypot(this.state.vx, this.state.vz); }
  /** The ground it covers, as circles. */
  get footprint(): Obstacle[] { return footprintOf(this.kind, this.state).map((c) => ({ ...c, vx: this.state.vx, vz: this.state.vz })); }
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
    this.thud = Math.max(this.thud, -this.rise); this.lift = floor; this.rise = 0; this.landed = this.flown; this.flown = 0;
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
  repair() { this.damage = 0; this.dirt = 0; this.model.repair?.(); }
  place(dt: number, night: number, extra: { braking?: boolean; siren?: boolean; time?: number; lightsOn?: boolean; beams?: number; /** Too far away to see its springs work. */ far?: boolean } = {}) {
    const s = this.state, [gx, gz] = this.field.slope(s.x, s.z), vf = forwardSpeed(s), bike = isBike(this.kind); this.feel(dt); this.sank = this.thud;
    this.up.lerp(new THREE.Vector3(-gx, 1, -gz).normalize(), damp(12, dt)).normalize();
    this.model.root.quaternion.setFromUnitVectors(UP, this.up).multiply(new THREE.Quaternion().setFromAxisAngle(UP, s.heading));
    this.model.root.position.set(s.x, this.field.at(s.x, s.z) + 0.1 + this.lift, s.z);
    // On a ramp or in the air the whole car points where it flies.
    const flying = this.lift > 0.02 ? clamp(-Math.atan2(this.rise, Math.max(4, vf)), -0.4, 0.3) : 0, nose = bike && !flying ? clamp(-this.push.forward * 0.0062, -0.055, 0.065) : flying; this.pitch += (nose - this.pitch) * damp(6, dt);
    const { far, ...rest } = extra;
    if (bike) {
      // A motorcycle leans into a bend, as far as the bend asks for.
      const lean = clamp(-Math.atan((vf * vf * Math.tan(s.steer)) / this.body.wheelbase / GRAVITY), -MAX_LEAN, MAX_LEAN); this.roll += (lean - this.roll) * damp(7, dt);
      this.thud = 0; this.model.update({ speed: vf, steer: s.steer, dt, night, roll: this.roll, pitch: this.pitch, heave: 0, ...rest }); return;
    }
    this.ride(dt, vf, far ?? false); const { frame } = this;
    this.model.update({ speed: vf, steer: s.steer, dt, night, roll: frame.roll, pitch: this.pitch + frame.pitch, heave: frame.heave, wheels: frame.wheels.map((w) => w.up), ...rest });
  }
  /** Measures how hard the car is pushed, from what its speed did since the last frame. */
  private feel(dt: number) {
    const { vx, vz, heading } = this.state, { was, push } = this; if (dt <= 0) return; this.was = { vx, vz };
    const ax = was ? (vx - was.vx) / dt : 0, az = was ? (vz - was.vz) / dt : 0, sin = Math.sin(heading), cos = Math.cos(heading), k = damp(FEEL, dt);
    push.forward += (ax * sin + az * cos - push.forward) * k; push.sideways += (ax * cos - az * sin - push.sideways) * k;
  }
  /** Lets the body work on its four springs over whatever the wheels roll across. */
  private ride(dt: number, vf: number, far: boolean) {
    if (far) { this.frame = restBody(); this.ground = Number.NaN; this.thud = 0; return; } if (dt <= 0) return;
    const { x, z, heading } = this.state, { chassis: c, up } = this, sin = Math.sin(heading), cos = Math.cos(heading), middle = this.field.at(x, z), h = middle + this.lift, rate = Number.isFinite(this.ground) ? clamp((h - this.ground) / dt, -9, 9) : 0; this.ground = h;
    this.shaken += Math.abs(vf) * dt; const shake = this.rough * Math.min(1, Math.abs(vf) / 9) * STONES;
    const under = ([[c.half, c.front], [-c.half, c.front], [c.half, c.rear], [-c.half, c.rear]] as const).map(([side, along], i) => {
      const dx = sin * along + cos * side, dz = cos * along - sin * side, plane = -(up.x * dx + up.z * dz) / up.y, s = this.shaken + along;
      return this.field.at(x + dx, z + dz) - middle - plane + (Math.sin(s * 2.3 + i * 1.9) + Math.sin(s * 5.1 + i * 4.1) * 0.6) * shake;
    }) as unknown as readonly [number, number, number, number];
    // The body keeps going up or down when the wheels change direction, and comes down on its springs after a jump.
    this.frame = stepBody({ ...this.frame, heaveV: this.frame.heaveV + clamp(this.climbRate - rate, -1.2, 1.2) * 0.5 - Math.min(this.thud, HARDEST_THUD) * THUD }, c, { ground: under, forward: this.push.forward, sideways: this.push.sideways, airborne: this.airborne }, dt); this.climbRate = rate; this.thud = 0;
  }
}
