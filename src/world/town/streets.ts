import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../../core/math';
import type { HeightField } from '../heightField';
import type { Kerb } from '../mapData';
import { kerbMaterial, pavementMaterial } from '../surfaces';
import { Squares, ranged } from './builder';

const RISE = 0.11, KERB = 0.16, PAINTED_ENDS = 7, SQUARE = 200, RANGE = 420;
interface Strip { pos: number[]; normal: number[]; lane: number[] }
const strip = (): Strip => ({ pos: [], normal: [], lane: [] });

/** Splits long stretches so the pavement follows the ground. */
function dense(points: readonly Vec2[], step: number) {
  const out: { x: number; z: number; s: number }[] = []; let s = 0;
  points.forEach((p, i) => {
    const q = points[i + 1]; if (!q) { out.push({ x: p[0], z: p[1], s }); return; }
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) out.push({ x: p[0] + ((q[0] - p[0]) * k) / n, z: p[1] + ((q[1] - p[1]) * k) / n, s: s + (len * k) / n });
    s += len;
  });
  return out;
}

/** Kerbstones and block paving beside the built-up streets. */
export function createPavements(kerbs: readonly Kerb[], field: HeightField) {
  const squares = new Squares(SQUARE, () => ({ kerb: strip(), pave: strip() })), group = new THREE.Group();
  for (const k of kerbs) {
    const line = dense(k.p, 2.5), end = line[line.length - 1].s, across = line.map((c, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / len, (b.x - a.x) / len] as const; });
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], [ax, az] = across[i - 1], [bx, bz] = across[i], to = squares.at(b.x, b.z), painted = k.main || a.s < PAINTED_ENDS || end - b.s < PAINTED_ENDS ? 1 : 0;
      const at = (c: typeof a, n: readonly [number, number], o: number, up: number) => { const x = c.x + n[0] * o, z = c.z + n[1] * o; return [x, field.at(x, z) + up, z]; };
      const quad = (into: Strip, o0: number, u0: number, o1: number, u1: number, n: readonly number[], lane: (o: number, s: number) => number[]) => {
        const p = [at(a, [ax, az], o0, u0), at(b, [bx, bz], o0, u0), at(b, [bx, bz], o1, u1), at(a, [ax, az], o1, u1)], l = [lane(o0, a.s), lane(o0, b.s), lane(o1, b.s), lane(o1, a.s)];
        for (const j of [0, 2, 1, 0, 3, 2]) { into.pos.push(...p[j]); into.normal.push(...n); into.lane.push(...l[j]); }
      };
      const stone = (_: number, s: number) => [0, painted, s], blocks = (o: number, s: number) => [o, k.w, s];
      quad(to.kerb, 0, -0.3, 0, RISE, [-ax, 0, -az], stone); quad(to.kerb, 0, RISE, KERB, RISE, [0, 1, 0], stone);
      quad(to.pave, KERB, RISE - 0.01, k.w + 0.1, RISE - 0.02, [0, 1, 0], blocks); quad(to.pave, k.w + 0.1, RISE - 0.02, k.w + 0.25, -0.2, [ax, 0.3, az], blocks);
    }
  }
  const kerb = kerbMaterial(), pave = pavementMaterial(), items: Parameters<typeof ranged>[0][number][] = [];
  kerb.side = pave.side = THREE.DoubleSide;
  for (const s of squares.values()) for (const [data, material] of [[s.value.kerb, kerb], [s.value.pave, pave]] as const) {
    const g = new THREE.BufferGeometry(); for (const n of ['pos', 'normal', 'lane'] as const) g.setAttribute(n === 'pos' ? 'position' : n, new THREE.Float32BufferAttribute(data[n], 3));
    const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; group.add(mesh); items.push({ object: mesh, x: s.x, z: s.z, range: RANGE });
  }
  return { group, update: ranged(items) };
}

/** A tall street lamp with a swan neck and the half ring behind its head. The lens is separate because it glows. */
export function lampGeometry() {
  const neck = new THREE.CatmullRomCurve3([[0, 0], [0, 4], [0, 7.4], [0.25, 8.5], [1.0, 9.1], [2.1, 9.25]].map(([z, y]) => new THREE.Vector3(0, y, z)));
  const pole = mergeGeometries([new THREE.TubeGeometry(neck, 22, 0.065, 7), new THREE.CylinderGeometry(0.1, 0.13, 1.2, 8).translate(0, 0.6, 0), new THREE.CylinderGeometry(0.22, 0.24, 0.12, 8).translate(0, 0.06, 0), new THREE.TorusGeometry(0.75, 0.035, 6, 18, Math.PI).rotateZ(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 8.4, 0.1), new THREE.SphereGeometry(0.3, 10, 6).scale(0.62, 0.32, 1.25).translate(0, 9.24, 2.3)]);
  return { pole, lens: new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12).scale(1, 1, 1.6).translate(0, 9.14, 2.32) };
}
