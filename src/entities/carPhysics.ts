import { clamp } from '../core/math';

export interface CarState { x: number; z: number; heading: number; vx: number; vz: number; steer: number }
export interface CarInput { throttle: number; steer: number; handbrake: boolean }
export interface CarSpec { power: number; topSpeed: number; grip: number; brake: number; /** Metres between the axles: longer turns wider. */ wheelbase?: number; /** 0 to 1: how easily full throttle spins the rear wheels. */ wild?: number }

const GRAVITY = 9.8, WHEELBASE = 2.7, MAX_STEER = 0.58, REVERSE_TOP = 9, ROLLING = 0.35, HANDBRAKE_GRIP = 0.34, SLIDE_GRIP = 0.62, SLIDE_ANGLE = 0.24, SPIN_SPEED = 24;

export const forwardSpeed = (s: CarState) => s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
export const sideSpeed = (s: CarState) => s.vx * Math.cos(s.heading) - s.vz * Math.sin(s.heading);
export const slipAngle = (s: CarState) => { const v = Math.hypot(s.vx, s.vz); return v < 4 ? 0 : Math.atan2(Math.abs(sideSpeed(s)), Math.abs(forwardSpeed(s))); };

/** Advances an arcade car one tick. Heading 0 faces +z. `slope` is the uphill gradient [dx, dz]. */
export function stepCar(s: CarState, input: CarInput, spec: CarSpec, dt: number, slope: readonly [number, number] = [0, 0]): CarState {
  const sin = Math.sin(s.heading), cos = Math.cos(s.heading);
  let vf = forwardSpeed(s), vs = sideSpeed(s);
  const speed = Math.abs(vf), slip = slipAngle(s);

  const reversing = input.throttle < 0 && vf <= 0.5, braking = input.throttle * vf < -0.2;
  if (braking) vf -= Math.sign(vf) * Math.min(speed, spec.brake * Math.abs(input.throttle) * dt);
  else if (reversing) vf += input.throttle * spec.power * 0.7 * Math.max(0, 1 - speed / REVERSE_TOP) * dt;
  else vf += input.throttle * spec.power * Math.max(0, 1 - (speed / spec.topSpeed) ** 2) * dt;
  if (input.handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), spec.brake * 0.42 * dt);
  const coast = (ROLLING + (input.throttle === 0 ? speed * 0.09 : 0)) * dt;
  vf = Math.abs(vf) <= coast && input.throttle === 0 ? 0 : vf - Math.sign(vf) * Math.min(Math.abs(vf), coast);
  const grade = slope[0] * sin + slope[1] * cos;
  if (Math.abs(vf) > 0.3 || Math.abs(grade) > 0.12) vf -= GRAVITY * 0.7 * grade * dt;

  const limit = MAX_STEER / (1 + speed * 0.052), target = input.steer * limit;
  const steer = s.steer + clamp(target - s.steer, -3.2 * dt, 3.2 * dt);
  const spinning = (spec.wild ?? 0) * Math.max(0, input.throttle) * clamp(1.15 - speed / SPIN_SPEED, 0, 1) * Math.min(1, Math.abs(steer) * 5);
  const grip = spec.grip * (1 - spinning * 0.6) * (input.handbrake ? HANDBRAKE_GRIP : slip > SLIDE_ANGLE ? SLIDE_GRIP : 1);
  const maxYaw = (grip * (1 + spinning * 1.5) * 3.6 * (input.handbrake ? 3.4 : 1.25)) / Math.max(4, speed);
  const yawRate = clamp((vf * Math.tan(steer)) / (spec.wheelbase ?? WHEELBASE) * (input.handbrake ? 1.5 : 1), -maxYaw, maxYaw);
  const heading = s.heading + yawRate * dt;

  // Velocity keeps its world direction while the body turns, which is what makes the car slide.
  const wx = sin * vf + cos * vs, wz = cos * vf - sin * vs, ns = Math.sin(heading), nc = Math.cos(heading);
  const nf = wx * ns + wz * nc;
  vs = (wx * nc - wz * ns) * Math.exp(-grip * dt);
  const vx = ns * nf + nc * vs, vz = nc * nf - ns * vs;
  return { x: s.x + vx * dt, z: s.z + vz * dt, heading, vx, vz, steer };
}
