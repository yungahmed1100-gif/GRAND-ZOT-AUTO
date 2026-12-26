import type { Vec2 } from '../core/math';
import type { HeightField } from './heightField';
import type { Kerb } from './mapData';
import { rampAt } from './ramps';

/** Height of the pavements over the ground, as `town/streets.ts` builds them. */
export const KERB_RISE = 0.11;
const CELL = 12, EDGE = 0.25;
interface Slab { a: Vec2; b: Vec2; w: number }

/** Where a shoe really stands: on the terrain, a pavement, or the planks of a ramp. */
export class Footing {
  private readonly cells = new Map<string, Slab[]>();
  constructor(private readonly field: HeightField, kerbs: readonly Kerb[]) {
    for (const k of kerbs) for (let i = 1; i < k.p.length; i++) {
      const a = k.p[i - 1], b = k.p[i], reach = k.w + EDGE, slab = { a, b, w: k.w };
      for (let x = Math.floor((Math.min(a[0], b[0]) - reach) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + reach) / CELL); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - reach) / CELL); z <= Math.floor((Math.max(a[1], b[1]) + reach) / CELL); z++) {
        const id = `${x},${z}`, list = this.cells.get(id); if (list) list.push(slab); else this.cells.set(id, [slab]);
      }
    }
  }
  private paved(x: number, z: number): boolean {
    return this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.some(({ a, b, w }) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1, along = ((x - a[0]) * dx + (z - a[1]) * dz) / len, out = ((x - a[0]) * -dz + (z - a[1]) * dx) / len;
      return along >= 0 && along <= len && out >= 0 && out <= w + 0.1;
    }) ?? false;
  }
  /** Metres that something built stands above the terrain here. */
  above(x: number, z: number): number { return Math.max(rampAt(x, z), this.paved(x, z) ? KERB_RISE : 0); }
  at(x: number, z: number): number { return this.field.at(x, z) + this.above(x, z); }
}
