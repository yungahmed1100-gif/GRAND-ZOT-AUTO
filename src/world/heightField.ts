import { clamp } from '../core/math';
import type { HeightGrid } from './mapData';

const CM = 0.01;
/** A square of level floor around (x, z) with its ceiling, both as heights. */
export interface Floor { x: number; z: number; half: number; y: number; ceiling: number }

/** Height lookup that matches the rendered triangles exactly (diagonal runs from +x to +z). */
export class HeightField {
  /** Flat floors of the rooms, which lie beyond the eastern edge of the map. */
  private readonly floors: Floor[] = [];
  private readonly edge: number;
  constructor(readonly grid: HeightGrid) { this.edge = grid.x0 + (grid.nx - 1) * grid.cell + 100; }

  addFloor(floor: Floor): void { this.floors.push(floor); }
  private floorAt(x: number, z: number): Floor | undefined { return x < this.edge ? undefined : this.floors.find((f) => Math.abs(x - f.x) < f.half && Math.abs(z - f.z) < f.half); }
  /** Height of the ceiling over a point; endless outside. */
  roof(x: number, z: number): number { return this.floorAt(x, z)?.ceiling ?? Infinity; }

  at(x: number, z: number) {
    const floor = this.floorAt(x, z); if (floor) return floor.y;
    const { x0, z0, cell, nx, nz, h } = this.grid;
    const fx = clamp((x - x0) / cell, 0, nx - 1.001), fz = clamp((z - z0) / cell, 0, nz - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    const b = h[k + 1], c = h[k + nx];
    const y = u + v <= 1 ? h[k] + u * (b - h[k]) + v * (c - h[k]) : h[k + nx + 1] + (1 - u) * (c - h[k + nx + 1]) + (1 - v) * (b - h[k + nx + 1]);
    return y * CM;
  }

  /** Uphill gradient (rise per metre) along x and z. */
  slope(x: number, z: number): [number, number] {
    const d = 1.5;
    return [(this.at(x + d, z) - this.at(x - d, z)) / (2 * d), (this.at(x, z + d) - this.at(x, z - d)) / (2 * d)];
  }

  /** May he step from one point to the other? Inside the margin always; from a place already past it, only when that leads no further out. */
  allows(fromX: number, fromZ: number, x: number, z: number, margin: number): boolean { return this.contains(x, z, margin) || this.beyond(x, z, margin) <= this.beyond(fromX, fromZ, margin); }
  /** Metres past the margin. */
  private beyond(x: number, z: number, margin: number): number {
    if (this.contains(x, z, margin)) return 0;
    const { x0, z0, cell, nx, nz } = this.grid, over = (v: number, from: number, count: number) => Math.max(0, from + margin - v, v - (from + (count - 1) * cell - margin));
    return over(x, x0, nx) + over(z, z0, nz);
  }

  contains(x: number, z: number, margin: number) {
    if (this.floorAt(x, z)) return true;
    const { x0, z0, cell, nx, nz } = this.grid;
    return x > x0 + margin && z > z0 + margin && x < x0 + (nx - 1) * cell - margin && z < z0 + (nz - 1) * cell - margin;
  }
}
