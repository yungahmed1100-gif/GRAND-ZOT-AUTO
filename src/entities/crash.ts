import type { Vec2 } from '../core/math';

export interface Colliding { vx: number; vz: number; heading: number; mass: number; /** Bumper to centre, for how easily it spins. */ half: number }
export interface Crash { /** Metres per second at which they met; 0 when already parting. */ closing: number; a: Change; b: Change }
interface Change { vx: number; vz: number; /** Radians per second. */ spin: number; /** How hard this one was hit, as if by a car of its own weight. */ felt: number }
const BOUNCE = 0.18, MAX_SPIN = 2.6, SPIN_SHARE = 0.55, NOTHING: Change = { vx: 0, vz: 0, spin: 0, felt: 0 };

/** Two vehicles meet: momentum is shared by weight, and a hit away from the middle turns them. `n` points from b to a; `atA` and `atB` are metres from each centre towards its nose. */
export function collide(a: Colliding, b: Colliding, n: Vec2, atA: number, atB: number): Crash {
  const closing = -((a.vx - b.vx) * n[0] + (a.vz - b.vz) * n[1]); if (closing <= 0) return { closing: 0, a: NOTHING, b: NOTHING };
  const push = ((1 + BOUNCE) * closing) / (1 / a.mass + 1 / b.mass);
  const share = (c: Colliding, at: number, sign: number, other: Colliding): Change => {
    const jx = n[0] * push * sign, jz = n[1] * push * sign, arm = at * (Math.cos(c.heading) * jx - Math.sin(c.heading) * jz), inertia = (c.mass * (c.half * 2) ** 2) / 12;
    return { vx: jx / c.mass, vz: jz / c.mass, spin: Math.max(-MAX_SPIN, Math.min(MAX_SPIN, (arm / inertia) * SPIN_SHARE)), felt: (closing * 2 * other.mass) / (a.mass + b.mass) };
  };
  return { closing, a: share(a, atA, 1, b), b: share(b, atB, -1, a) };
}
