import * as THREE from 'three';
import { VIEW, seen } from '../reach';
import type { Plot } from '../mapData';
import { toWorld } from '../plots';

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
/** What rain splashes up from the ground does to the colour of a wall, and how high it gets: never the same along the street, but without a step between two pieces of wall. */
const DIRT = new THREE.Color(0.1, 0.03, 0), stain = new THREE.Color(), rise = (x: number, z: number) => 0.55 + 0.28 * Math.sin(x * 0.37 + z * 0.21) + 0.17 * Math.sin(x * 1.13 - z * 0.94);
/** Collects coloured boxes placed in a plot's own frame and turns them into one mesh. Undersides are left out because nobody sees them. */
export class BoxBuilder {
  private readonly pos: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];

  private quad(points: readonly (readonly number[])[], n: readonly number[], c: THREE.Color, /** Of the first two corners. */ foot = c) {
    const first = this.pos.length / 3;
    for (const [i, p] of points.entries()) { const t = i < 2 ? foot : c; this.pos.push(p[0], p[1], p[2]); this.normal.push(n[0] * 127, n[1] * 127, n[2] * 127); this.color.push(t.r * 255, t.g * 255, t.b * 255); }
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  /** `x, z` is the middle in the plot's frame; `y0` and `y1` are world heights. `taper` narrows the top. */
  box(plot: Pick<Plot, 'x' | 'z' | 'a'>, x: number, z: number, w: number, d: number, y0: number, y1: number, color: THREE.Color, o: { under?: boolean; taper?: number; /** Height of the ground, from which dirt rises up the two long sides. */ ground?: number } = {}) {
    const k = 1 - (o.taper ?? 0), at = (i: number, y: number, s = 1) => { const [a, b] = toWorld(plot, x + (CORNERS[i][0] * w * s) / 2, z + (CORNERS[i][1] * d * s) / 2); return [a, y, b]; };
    const low = [0, 1, 2, 3].map((i) => at(i, y0)), high = [0, 1, 2, 3].map((i) => at(i, y1, k)), c = Math.cos(plot.a), s = Math.sin(plot.a);
    const sides = [[-s, 0, -c], [c, 0, -s], [s, 0, c], [-c, 0, s]];
    const { ground } = o, soiled = ground === undefined ? null : [0, 1, 2, 3].map((i) => at(i, ground + rise(low[i][0], low[i][2])));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, long = i % 2 ? d > w : w > d;
      if (soiled && long) { this.quad([low[j], low[i], soiled[i], soiled[j]], sides[i], color, stain.copy(color).multiply(DIRT)); this.quad([soiled[j], soiled[i], high[i], high[j]], sides[i], color); } else this.quad([low[j], low[i], high[i], high[j]], sides[i], color);
    }
    this.quad([high[3], high[2], high[1], high[0]], [0, 1, 0], color);
    if (o.under) this.quad([low[0], low[1], low[2], low[3]], [0, -1, 0], color);
  }
  get empty() { return !this.pos.length; }
  /** Normals and colours are stored as bytes: a whole town of walls is large. */
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.normal), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.color), 3, true));
    g.setIndex(this.index);
    return g;
  }
}

/** One value per square of ground, made on first use, so far-away squares can be skipped as a whole. */
export class Squares<T> {
  private readonly all = new Map<string, { value: T; x: number; z: number }>();
  constructor(readonly size: number, private readonly make: () => T) {}
  at(x: number, z: number): T {
    const i = Math.floor(x / this.size), j = Math.floor(z / this.size), key = `${i},${j}`;
    let s = this.all.get(key);
    if (!s) { s = { value: this.make(), x: (i + 0.5) * this.size, z: (j + 0.5) * this.size }; this.all.set(key, s); }
    return s.value;
  }
  values() { return this.all.values(); }
}

/** Reaches past the corner of the widest square. */
const WIDEST = 215;
/** Shows each mesh only while its square is within `range` metres. */
export function ranged(items: readonly { object: THREE.Object3D; x: number; z: number; range: number; /** Its shadow is left out on weak devices. */ fine?: boolean }[]) {
  return (x: number, z: number) => { for (const i of items) { i.object.visible = Math.hypot(i.x - x, i.z - z) < seen(i.range, WIDEST); if (i.fine) i.object.castShadow = VIEW.fineShadows; } };
}
