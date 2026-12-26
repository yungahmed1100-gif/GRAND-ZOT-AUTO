/** What happens when somebody walks into somebody else. Pure rules; `People` and `Player` apply them. */

/** Radius of a person, and the share of an overlap that a bystander gives way by. */
export const BODY = 0.27, YIELDS = 0.65;
/** Closing speeds, m/s: below the first they only slide past each other, from the second on it hurts his pride. */
const BRUSH = 1.4, KNOCK = 4.2;
/** How far ahead people see somebody running at them, how narrow a miss they accept, and how slow he may be. */
const SEES = 1.9, MISS = 0.62, RUNNING = 3;

export interface Body { x: number; z: number }
export type Impact = 'none' | 'brush' | 'knock';
export interface Contact2 { /** Unit vector from him to the other. */ nx: number; nz: number; /** Metres they overlap. */ deep: number }

/** Two circles that overlap, or null. Two people on one spot are parted along +x. */
export function touch(a: Body, b: Body, reach = BODY * 2): Contact2 | null {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= reach) return null;
  return d < 1e-4 ? { nx: 1, nz: 0, deep: reach } : { nx: dx / d, nz: dz / d, deep: reach - d };
}
/** How hard he runs into somebody who stands there. */
export const impactOf = (closing: number): Impact => closing < BRUSH ? 'none' : closing < KNOCK ? 'brush' : 'knock';
/** The way out for somebody whom he is about to run into, or null when he will miss. */
export function sidestep(n: Body, him: Body, vx: number, vz: number): { dx: number; dz: number } | null {
  const v = Math.hypot(vx, vz); if (v < RUNNING) return null;
  const ux = vx / v, uz = vz / v, dx = n.x - him.x, dz = n.z - him.z, ahead = dx * ux + dz * uz, across = dx * uz - dz * ux;
  if (ahead < 0 || ahead > SEES || Math.abs(across) > MISS) return null;
  const side = across >= 0 ? 1 : -1; return { dx: uz * side, dz: -ux * side };
}

/** Upright again after a push: how far a body tips forwards and sideways, in radians. */
export class Balance {
  forward = 0; aside = 0;
  private vf = 0; private va = 0;
  /** A push towards `forward` and `aside` in his own frame, about 1 for a run-in. */
  push(forward: number, aside: number): void { this.vf += forward * 3.4; this.va += aside * 3.4; }
  update(dt: number): void {
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60); this.vf -= (this.forward * 70 + this.vf * 9) * h; this.va -= (this.aside * 70 + this.va * 9) * h;
      this.forward += this.vf * h; this.aside += this.va * h;
    }
  }
  get steady(): boolean { return Math.abs(this.forward) + Math.abs(this.aside) + Math.abs(this.vf) + Math.abs(this.va) < 0.01; }
}
