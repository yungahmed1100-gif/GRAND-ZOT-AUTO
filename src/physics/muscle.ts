import { clamp } from '../core/math';

const REFLEX = 0.1, BRACED = 0.2, LIMP = 0.12, FAST = 4, HOLD = 0.7, FADE = 0.6, GATHER = 3.2, WAKING = 0.8, AWAKE = 0.55;
/** How hard somebody who falls works his muscles, 0 to 1: nothing for the first moment, then he shields himself while he still moves fast, goes limp, and gathers himself before he gets up. */
export function muscle(time: number, speed: number): number {
  const brace = clamp((time - REFLEX) / BRACED, 0, 1) * Math.max(clamp(1 - (time - HOLD) / FADE, 0, 1), clamp(speed / FAST, 0, 1) * 0.6), waking = clamp((time - GATHER) / WAKING, 0, 1) * AWAKE;
  return time <= REFLEX ? 0 : clamp(Math.max(LIMP, brace, waking), 0, 1);
}
