import type { Road } from './mapData';

const CELL = 2, SHOULDER = 1.2;
/** Answers "is this spot on tarmac?" fast enough to ask for every wheel on every step. */
export class RoadMask {
  private readonly x0: number; private readonly z0: number; private readonly width: number;
  private readonly cells: Uint8Array;
  constructor(roads: readonly Road[]) {
    const xs = roads.flatMap((r) => r.p.map((p) => p[0])), zs = roads.flatMap((r) => r.p.map((p) => p[1])), low = (v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity) - 20, high = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity) + 20;
    this.x0 = low(xs); this.z0 = low(zs); this.width = Math.ceil((high(xs) - this.x0) / CELL); const height = Math.ceil((high(zs) - this.z0) / CELL);
    this.cells = new Uint8Array(this.width * height);
    for (const r of roads) if (r.d) for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], steps = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL) || 1, reach = r.w / 2 + SHOULDER, n = Math.ceil(reach / CELL);
      for (let s = 0; s <= steps; s++) {
        const cx = Math.floor((ax + ((bx - ax) * s) / steps - this.x0) / CELL), cz = Math.floor((az + ((bz - az) * s) / steps - this.z0) / CELL);
        for (let i2 = -n; i2 <= n; i2++) for (let j = -n; j <= n; j++) if (Math.hypot(i2, j) * CELL <= reach) this.cells[(cz + j) * this.width + cx + i2] = 1;
      }
    }
  }
  has(x: number, z: number): boolean {
    const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL);
    return i >= 0 && i < this.width && this.cells[j * this.width + i] === 1;
  }
}
