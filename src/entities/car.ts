import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import { createVehicle, type CarStyle, type Vehicle } from './carModel';
import { forwardSpeed, sideSpeed, slipAngle, stepCar, type CarInput, type CarSpec, type CarState } from './carPhysics';

const PROBES = [1.35, 0, -1.35], RADIUS = 0.98, UP = new THREE.Vector3(0, 1, 0);

/** A drivable car: physics state + collision + model placement on the terrain. */
export class Car {
  state: CarState;
  readonly model: Vehicle;
  impact = 0;
  private roll = 0;
  private pitch = 0;
  private lastForward = 0;
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(style: CarStyle, x: number, z: number, heading: number, private readonly field: HeightField, private readonly world: CollisionWorld, beams = false) {
    this.state = { x, z, heading, vx: 0, vz: 0, steer: 0 };
    this.model = createVehicle(style, beams);
  }
  get speed() { return Math.hypot(this.state.vx, this.state.vz); }
  get kmh() { return this.speed * 3.6; }
  get slip() { return slipAngle(this.state); }

  drive(input: CarInput, spec: CarSpec, dt: number) {
    this.impact = 0;
    this.state = stepCar(this.state, input, spec, dt, this.field.slope(this.state.x, this.state.z));
    if (!this.field.contains(this.state.x, this.state.z, 40)) this.bounce(0, 0, Math.sign(-this.state.x), Math.sign(-this.state.z), 1);
    const sin = Math.sin(this.state.heading), cos = Math.cos(this.state.heading);
    for (const o of PROBES) {
      const px = this.state.x + sin * o, pz = this.state.z + cos * o, c = this.world.resolve(px, pz, RADIUS);
      if (c.hit) this.bounce(c.x - px, c.z - pz, c.nx, c.nz, 0.25);
    }
  }
  /** Moves the car out of an obstacle and removes velocity heading into it. */
  bounce(dx: number, dz: number, nx: number, nz: number, restitution: number) {
    const into = this.state.vx * nx + this.state.vz * nz, cut = into < 0 ? into * (1 + restitution) : 0;
    this.impact = Math.max(this.impact, -Math.min(0, into));
    this.state = { ...this.state, x: this.state.x + dx, z: this.state.z + dz, vx: (this.state.vx - nx * cut) * (cut ? 0.985 : 1), vz: (this.state.vz - nz * cut) * (cut ? 0.985 : 1) };
  }
  place(dt: number, night: number, extra: { braking?: boolean; siren?: boolean; time?: number; lightsOn?: boolean } = {}) {
    const s = this.state, [gx, gz] = this.field.slope(s.x, s.z), vf = forwardSpeed(s), accel = dt > 0 ? (vf - this.lastForward) / dt : 0;
    this.lastForward = vf;
    this.up.lerp(new THREE.Vector3(-gx, 1, -gz).normalize(), damp(12, dt)).normalize();
    this.model.root.quaternion.setFromUnitVectors(UP, this.up).multiply(new THREE.Quaternion().setFromAxisAngle(UP, s.heading));
    this.model.root.position.set(s.x, this.field.at(s.x, s.z) + 0.1, s.z);
    this.roll += (clamp(s.steer * vf * 0.012 + sideSpeed(s) * 0.012, -0.08, 0.08) - this.roll) * damp(7, dt);
    this.pitch += (clamp(-accel * 0.0045, -0.04, 0.05) - this.pitch) * damp(6, dt);
    this.model.update({ speed: vf, steer: s.steer, dt, night, roll: this.roll, pitch: this.pitch, ...extra });
  }
}
