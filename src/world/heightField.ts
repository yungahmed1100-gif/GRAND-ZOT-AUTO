import { clamp } from '../core/math';
import type { HeightGrid } from './mapData';

const CM = 0.01;

/** Height lookup that matches the rendered triangles exactly (diagonal runs from +x to +z). */
export class HeightField {
  constructor(readonly grid: HeightGrid) {}

  at(x: number, z: number) {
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

  contains(x: number, z: number, margin: number) {
    const { x0, z0, cell, nx, nz } = this.grid;
    return x > x0 + margin && z > z0 + margin && x < x0 + (nx - 1) * cell - margin && z < z0 + (nz - 1) * cell - margin;
  }
}
