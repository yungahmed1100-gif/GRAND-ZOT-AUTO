import { clamp } from '../core/math';

/** The camera has weight too: it hangs on springs, so it lags when the car leaps, swings out in bends and sinks when he lands. */
export interface RigInput { /** Acceleration along the way he faces and towards his left, m/s². */ forward: number; sideways: number; /** Metres per second lost in a landing, for one frame. */ drop: number; speed: number; /** Metres walked, for the step in the picture. */ stride: number; driving: boolean }
interface Spring { at: number; v: number }
export interface Rig { springs: { back: Spring; side: Spring; up: Spring; roll: Spring }; /** Metres further away, to the left and up, and radians of tilt. */ back: number; side: number; up: number; roll: number }

const STEP = 1 / 120, LONGEST = 0.1, STIFF = 70, SOFT = 12.5, MOST = 14;
/** Rest positions per m/s² of acceleration. */
const LAG = 0.055, SWING = 0.024, TILT = 0.0035, SINK = 0.35;
const FOOT_BOB = 0.022, STRIDE = 1.45, FULL_BOB = 5;

const rest = (): Spring => ({ at: 0, v: 0 });
export const restRig = (): Rig => ({ springs: { back: rest(), side: rest(), up: rest(), roll: rest() }, back: 0, side: 0, up: 0, roll: 0 });
function pull(s: Spring, goal: number, dt: number): Spring {
  let { at, v } = s; for (let left = Math.min(dt, LONGEST); left > 1e-6; left -= STEP) { const h = Math.min(left, STEP); v += ((goal - at) * STIFF - v * SOFT) * h; at += v * h; } return { at, v };
}
export function stepRig(r: Rig, i: RigInput, dt: number): Rig {
  const forward = clamp(i.forward, -MOST, MOST), sideways = clamp(i.sideways, -MOST, MOST), scale = i.driving ? 1 : 0.35, { springs: s } = r;
  const springs = { back: pull(s.back, forward * LAG * scale, dt), side: pull(s.side, -sideways * SWING * scale, dt), up: pull({ at: s.up.at, v: s.up.v - Math.min(i.drop, 8) * SINK }, 0, dt), roll: pull(s.roll, -sideways * TILT * scale, dt) };
  // Two small dips for each double step, only on foot.
  const bob = i.driving ? 0 : Math.sin((i.stride / STRIDE) * Math.PI * 2) * FOOT_BOB * clamp(i.speed / FULL_BOB, 0, 1);
  return { springs, back: springs.back.at, side: springs.side.at, up: clamp(springs.up.at, -0.6, 0.6) + bob, roll: springs.roll.at };
}
