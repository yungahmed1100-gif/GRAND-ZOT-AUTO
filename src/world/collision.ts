import { closestOnSegment, pointInPolygon, type Vec2 } from '../core/math';

export interface Solid { gone?: boolean; /** Its top is level and really where `top` says, so that he may stand on it. */ flat?: boolean; poly?: readonly Vec2[]; x: number; z: number; r: number; top: number }
export interface Contact { x: number; z: number; nx: number; nz: number; hit: boolean }
const CELL = 20;
/** How often a walker is pushed out of walls in one step, and the overlap that counts as none. */
const PASSES = 5, TIGHT = 0.002;
const keyOf = (i: number, j: number) => i * 100003 + j;

/** Static obstacles in a spatial hash; movers are treated as circles. */
export class CollisionWorld {
  private readonly cells = new Map<number, Solid[]>();

  addPolygon(poly: readonly Vec2[], top = 1e3): Solid {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    return this.insert({ poly, x: 0, z: 0, r: 0, top }, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  addCircle(x: number, z: number, r: number, top = 1e3): Solid {
    return this.insert({ x, z, r, top }, x - r, z - r, x + r, z + r);
  }
  addBox(cx: number, cz: number, width: number, depth: number, yaw: number, top = 1e3): Solid {
    const c = Math.cos(yaw), s = Math.sin(yaw), w = width / 2, d = depth / 2;
    return this.addPolygon(([[-w, -d], [w, -d], [w, d], [-w, d]] as const).map(([a, b]) => [cx + a * c + b * s, cz - a * s + b * c] as const), top);
  }
  private insert(solid: Solid, x0: number, z0: number, x1: number, z1: number): Solid {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const list = this.cells.get(keyOf(i, j));
      if (list) list.push(solid); else this.cells.set(keyOf(i, j), [solid]);
    }
    return solid;
  }
  private *around(x: number, z: number, r: number) {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
      const list = this.cells.get(keyOf(i, j));
      if (list) for (const s of list) if (!s.gone) yield s;
    }
  }

  /** Every solid whose cells lie in the square around a point. */
  within(x: number, z: number, half: number): Set<Solid> { return new Set(this.around(x, z, half)); }
  /** For things that get driven away or knocked over. */
  remove(solid: Solid) { solid.gone = true; }

  /** Pushes a circle out of every solid it overlaps. Whoever stands at height `feet` passes over flat ones below it. */
  resolve(x: number, z: number, r: number, feet = -Infinity): Contact {
    const out: Contact = { x, z, nx: 0, nz: 0, hit: false };
    for (const s of this.around(x, z, r)) {
      if (s.flat && s.top <= feet) continue;
      let px = s.x, pz = s.z, reach = s.r + r, sign = 1;
      if (s.poly) {
        let best = Infinity;
        for (let i = 0; i < s.poly.length; i++) {
          const [a, b] = closestOnSegment(out.x, out.z, s.poly[i], s.poly[(i + 1) % s.poly.length]);
          const d = Math.hypot(out.x - a, out.z - b);
          if (d < best) { best = d; px = a; pz = b; }
        }
        reach = r;
        if (pointInPolygon(out.x, out.z, s.poly)) sign = -1;
      }
      const dx = out.x - px, dz = out.z - pz, d = Math.hypot(dx, dz);
      if (sign > 0 && d >= reach) continue;
      const nx = d > 1e-5 ? (dx / d) * sign : 1, nz = d > 1e-5 ? (dz / d) * sign : 0;
      Object.assign(out, { x: px + nx * reach, z: pz + nz * reach, nx, nz, hit: true });
    }
    return out;
  }

  /** For somebody on foot: pushes him out of corners too, where one wall presses him into the next. Without any room he stays at `from`. */
  slide(from: { x: number; z: number }, x: number, z: number, r: number, feet?: number): Contact {
    let c = this.resolve(x, z, r, feet); const hit = c.hit;
    for (let i = 1; i < PASSES && c.hit; i++) { const next = this.resolve(c.x, c.z, r, feet), moved = Math.hypot(next.x - c.x, next.z - c.z); c = next; if (moved < TIGHT) return { ...c, hit }; }
    if (!c.hit || this.resolve(from.x, from.z, r - TIGHT, feet).hit) return { ...c, hit };
    return { ...c, x: from.x, z: from.z, hit };
  }
  /** Height of the highest flat thing here that is no higher than `most`, or -Infinity. */
  topAt(x: number, z: number, most: number): number {
    let top = -Infinity; for (const s of this.around(x, z, 0)) if (s.flat && s.poly && s.top <= most && s.top > top && pointInPolygon(x, z, s.poly)) top = s.top;
    return top;
  }

  /** Is a point (e.g. the camera) inside something taller than y? */
  blocks(x: number, z: number, y: number) {
    for (const s of this.around(x, z, 0.4)) if (s.poly && y < s.top && pointInPolygon(x, z, s.poly)) return true;
    return false;
  }
}
