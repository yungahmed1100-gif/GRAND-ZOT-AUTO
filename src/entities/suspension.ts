import { clamp } from '../core/math';

/**
 * What the body of a car does on its springs: four of them, one over each wheel, with dampers, stops and anti-roll bars.
 * It is seen and not felt: `stepCar` alone decides where a car goes, because every mission is balanced on it.
 */
export interface Chassis { /** Tonnes. */ mass: number; /** Axles along the car, and half the distance between left and right wheels. */ front: number; rear: number; half: number; /** Height of the middle of the weight. */ centre: number; /** Against an ordinary saloon. */ springs: number; /** Metres a wheel can move each way. */ travel: number }
export interface Wheel { /** Metres above its place at rest. */ up: number; v: number; /** Newtons pressing it down. */ load: number }
export interface Body { heave: number; heaveV: number; /** Positive with the nose down. */ pitch: number; pitchV: number; /** Positive with the left side (+x) up. */ roll: number; rollV: number; /** Front left, front right, rear left, rear right. */ wheels: readonly [Wheel, Wheel, Wheel, Wheel] }
export interface Ride { /** Height of the ground under each wheel, against the plane the car stands on. */ ground: readonly [number, number, number, number]; /** Acceleration along the car, and towards its left side. */ forward: number; sideways: number; airborne: boolean }

const G = 9.81, MAX_STEP = 1 / 120, MAX_TIME = 0.1;
/** Newtons per metre and per metre a second, for each tonne that a wheel carries a quarter of. */
const SPRING = 27000, DAMPER = 2300, ANTI_ROLL = 11000, STOP = 60000, TYRE_PACE = 34, DROOP_PACE = 9;
const MOST_FORWARD = 13, MOST_SIDEWAYS = 11;

export const restBody = (): Body => { const w = (): Wheel => ({ up: 0, v: 0, load: 0 }); return { heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, wheels: [w(), w(), w(), w()] }; };

function small(s: Body, c: Chassis, r: Ride, dt: number): Body {
  const quarter = c.mass / 4, k = SPRING * c.springs * c.mass / 1.35, d = DAMPER * Math.sqrt(c.springs) * c.mass / 1.35, weight = quarter * 1000 * G;
  const spots = [[c.half, c.front], [-c.half, c.front], [c.half, c.rear], [-c.half, c.rear]] as const;
  // Tyres follow the ground quickly; in the air the springs push them down to their stops.
  const wheels = s.wheels.map((w, i) => { const goal = r.airborne ? -c.travel * 0.8 : clamp(r.ground[i], -c.travel, c.travel), up = w.up + (goal - w.up) * (1 - Math.exp(-(r.airborne ? DROOP_PACE : TYRE_PACE) * dt)); return { up, v: (up - w.up) / dt }; });
  const press = wheels.map((w, i) => { const [x, z] = spots[i], over = s.heave + s.roll * x - s.pitch * z, overV = s.heaveV + s.rollV * x - s.pitchV * z; return w.up - over > 0 || !r.airborne ? (w.up - over) * k + (w.v - overV) * d : 0; });
  for (const [a, b] of [[0, 1], [2, 3]]) { const twist = (wheels[a].up - wheels[b].up - s.roll * 2 * c.half) * ANTI_ROLL * c.mass / 1.35; press[a] += twist; press[b] -= twist; }
  const kg = c.mass * 1000, length = c.front - c.rear, aboutZ = kg * (c.half * 2.1) ** 2 / 5, aboutX = kg * length ** 2 / 7;
  const lift = press.reduce((a, b) => a + b, 0), rolling = press.reduce((sum, f, i) => sum + f * spots[i][0], 0), pitching = press.reduce((sum, f, i) => sum - f * spots[i][1], 0);
  // The weight sits above the wheels, so it wants to go on when they slow down or turn.
  const onto = r.airborne ? 0 : kg * c.centre, forward = clamp(r.forward, -MOST_FORWARD, MOST_FORWARD), sideways = clamp(r.sideways, -MOST_SIDEWAYS, MOST_SIDEWAYS), stop = Math.abs(s.heave) > c.travel * 0.8 ? -Math.sign(s.heave) * (Math.abs(s.heave) - c.travel * 0.8) * STOP * c.mass : 0;
  const heaveV = s.heaveV + ((lift + stop) / kg) * dt, rollV = s.rollV + ((rolling + sideways * onto) / aboutZ) * dt, pitchV = s.pitchV + ((pitching - forward * onto) / aboutX) * dt;
  const heave = clamp(s.heave + heaveV * dt, -c.travel, c.travel), roll = clamp(s.roll + rollV * dt, -0.16, 0.16), pitch = clamp(s.pitch + pitchV * dt, -0.14, 0.14);
  return { heave, heaveV: Math.abs(heave) >= c.travel ? 0 : heaveV, roll, rollV: Math.abs(roll) >= 0.16 ? 0 : rollV, pitch, pitchV: Math.abs(pitch) >= 0.14 ? 0 : pitchV,
    wheels: wheels.map((w, i) => ({ ...w, load: Math.max(0, weight + press[i]) })) as unknown as Body['wheels'] };
}
/** Moves the body on. Long frames are cut into short steps, so the springs never run away. */
export function stepBody(s: Body, c: Chassis, r: Ride, dt: number): Body {
  let left = Math.min(dt, MAX_TIME), body = s; while (left > 1e-6) { const step = Math.min(left, MAX_STEP); body = small(body, c, r, step); left -= step; } return body;
}
