import * as THREE from 'three';
import type { Vec2 } from '../../core/math';
import type { Plot } from '../mapData';
import { toWorld } from '../plots';

export const FLOOR = 3.5, PARAPET = 0.8, BAY = 4.2;
/** 0 plain windows, 1 groups of arches, 2 modern with dark frames and stone panels. */
export type Look = 0 | 1 | 2;
interface Block { x: number; z: number; w: number; d: number; from: number; to: number; seed: number; look: Look; tint: THREE.Color; ground: number; /** Sides without windows: 0 back, 1 right, 2 front, 3 left. */ blind?: readonly number[]; parapet?: number }

/** Collects walls for `facadeMaterial`, which draws the windows from these attributes. */
export class FacadeBuilder {
  private readonly pos: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly wall: number[] = [];

  /** A block in the plot's frame, with windows on every side that is not blind, a flat roof and a parapet around it. */
  block(plot: Plot, b: Block) {
    const ring: Vec2[] = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => toWorld(plot, b.x + (i * b.w) / 2, b.z + (j * b.d) / 2)), rim = b.to + (b.parapet ?? PARAPET);
    const put = (p: Vec2, y: number, u: number, bay: number, plain: boolean) => { this.pos.push(p[0], y, p[1]); this.uv.push(u, (y - b.ground) / FLOOR); this.color.push(b.tint.r, b.tint.g, b.tint.b); this.wall.push(plain ? -1 : b.seed, y - b.ground, bay, b.look); };
    ring.forEach((q, i) => {
      const p = ring[(i + 1) % 4], len = i % 2 ? b.d : b.w, bays = Math.max(1, Math.round(len / BAY)), bay = len / bays, u = i * 7;
      for (const [y0, y1, plain] of [[b.from, b.to, len < 1.8 || (b.blind ?? []).includes(i)], [b.to, rim, true]] as const) for (const [c, y, k] of [[p, y0, u], [q, y0, u + bays], [q, y1, u + bays], [p, y0, u], [q, y1, u + bays], [p, y1, u]] as const) put(c, y, k, bay, plain);
    });
    for (const i of [0, 2, 1, 0, 3, 2]) put(ring[i], b.to, 0, 1, true);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', this.pos, 3], ['uv', this.uv, 2], ['color', this.color, 3], ['wall', this.wall, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    g.computeVertexNormals();
    return g;
  }
}
