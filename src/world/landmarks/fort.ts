import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../../core/math';
import { bake } from '../bake';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { standard } from '../kit';
import { surface } from '../surfaces';
import { battered, crest, mesh, roundTower } from './shapes';

/** Plan of حصن بيت الرديدة: the walled yard beside the main road, its gate to the south and the keep at the north end. */
export const FORT = {
  corners: [[-981, -1422], [-921, -1427], [-893, -1341], [-969, -1335]] as readonly Vec2[],
  gate: -939, gateHalf: 2.3, keep: { x: -946, z: -1399, w: 28, d: 33, turn: 0.166 },
} as const;
const WALL = 5.2, KEEP = 10.4, PINK = '#d9b197', PALE = '#e5c4a9', WOOD = '#5a3a24';
/** Low buildings inside the yard: x, z, width, depth. */
const ROOMS: readonly (readonly [number, number, number, number])[] = [[-956, -1343.5, 12, 8.5], [-925, -1345, 11, 7.5], [-912, -1348.5, 13, 9], [-914, -1373, 9, 17]];

const along = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function fort(field: HeightField, world: CollisionWorld): THREE.Group {
  const group = new THREE.Group(), pink = surface('plaster', PINK, 2.6), pale = surface('plaster', PALE, 2.6), stone = surface('block', '#cdb49c', 1.6), dark = standard('#1d1510'), wood = standard(WOOD, { roughness: 0.75 }), holes: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => group.add(mesh(g, m));
  const [nw, ne, se, sw] = FORT.corners, level = Math.max(...FORT.corners.map(([x, z]) => field.at(x, z)));

  const wall = (a: Vec2, b: Vec2, h = WALL, solid = true) => {
    const ground = Math.min(field.at(...a), field.at(...b)) - 1.5, top = level + h, step = top - h * 0.34, dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    add(battered(a, b, ground, step, 0.62, 0.42), pink); add(battered(a, b, step, top, 0.52, 0.46), pale); add(battered(a, b, ground, Math.min(field.at(...a), field.at(...b)) + 1.1, 0.74, 0.66), stone); add(crest(a, b, top), pale);
    for (let s = 1.5; s < len - 1; s += 2.6) for (const y of [step + 0.55, step - 1.3]) holes.push(new THREE.BoxGeometry(0.2, 0.2, 1.12).rotateY(Math.atan2(-dz, dx)).translate(a[0] + (dx * s) / len, y, a[1] + (dz * s) / len));
    if (solid) world.addPolygon([[a[0] + nx * 0.7, a[1] + nz * 0.7], [b[0] + nx * 0.7, b[1] + nz * 0.7], [b[0] - nx * 0.7, b[1] - nz * 0.7], [a[0] - nx * 0.7, a[1] - nz * 0.7]], top);
  };
  for (const [a, b] of [[nw, ne], [ne, se], [sw, nw]] as const) for (let i = 0; i < 5; i++) wall(along(a, b, i / 5), along(a, b, (i + 1) / 5));
  const span = se[0] - sw[0], left = along(sw, se, (FORT.gate - FORT.gateHalf - sw[0]) / span), right = along(sw, se, (FORT.gate + FORT.gateHalf - sw[0]) / span);
  wall(sw, left); wall(right, se);

  const tower = (x: number, z: number, h: number, low: number, high: number, base = field.at(x, z)) => { const t = roundTower(x, z, base, h, low, high); add(t.body, pink); add(t.crown, pale); holes.push(t.holes); world.addCircle(x, z, low, base + h); };
  tower(...nw, 7.4 + level - field.at(...nw), 3.1, 2.7);

  // Gatehouse: a deep arch with its heavy doors folded back, so you can walk in.
  const mid = along(left, right, 0.5), y = field.at(...mid);
  for (const [p, s] of [[left, -1], [right, 1]] as const) { add(new THREE.BoxGeometry(2.6, 9, 5).translate(p[0] + s * 1.2, level + 2.1, p[1] - 1.6), pink); world.addBox(p[0] + s * 1.2, p[1] - 1.6, 2.6, 5, 0, level + 6.6); }
  const arch = new THREE.Shape(); arch.moveTo(-2.6, 2.4); arch.absarc(0, 2.4, FORT.gateHalf, Math.PI, 0, true); arch.lineTo(2.6, 2.4); arch.lineTo(2.6, 6.6); arch.lineTo(-2.6, 6.6); arch.lineTo(-2.6, 2.4);
  add(new THREE.ExtrudeGeometry(arch, { depth: 5, bevelEnabled: false, curveSegments: 12 }).translate(mid[0], level, mid[1] - 4.1), pale);
  for (const z of [0.9, -4.1]) add(crest([mid[0] - 5, mid[1] + z - 0.2], [mid[0] + 5, mid[1] + z - 0.2], level + 6.6), pale);
  for (const s of [-1, 1]) {
    const leaf = [new THREE.BoxGeometry(0.12, 3.3, 2.1)]; for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) leaf.push(new THREE.BoxGeometry(0.2, 0.09, 0.09).translate(0, -1.3 + i * 0.65, -0.8 + k * 0.54));
    add(mergeGeometries(leaf).translate(mid[0] + s * 2.05, y + 1.7, mid[1] - 3.4), wood);
  }

  // The keep: a tall block with a round tower on two opposite corners.
  const k = FORT.keep, base = field.at(k.x, k.z), c = Math.cos(k.turn), s = Math.sin(k.turn), at = (lx: number, lz: number): Vec2 => [k.x + lx * c + lz * s, k.z - lx * s + lz * c], w = k.w / 2, d = k.d / 2;
  const ring = [at(-w, -d), at(w, -d), at(w, d), at(-w, d)] as const, roof = base + KEEP;
  ring.forEach((a, i) => { const b = ring[(i + 1) % 4]; add(battered(a, b, base - 3, roof - 3.2, 0.75, 0.45), pink); add(battered(a, b, roof - 3.2, roof, 0.56, 0.5), pale); add(crest(a, b, roof), pale); });
  add(new THREE.BoxGeometry(k.w - 0.6, 0.4, k.d - 0.6).rotateY(k.turn).translate(k.x, roof - 1, k.z), pale);
  const upper = at(1, -3); add(new THREE.BoxGeometry(13, 3.2, 14).rotateY(k.turn).translate(upper[0], roof + 0.8, upper[1]), pink);
  world.addPolygon(ring, roof); tower(...at(w - 0.6, -d + 0.6), 14.6, 4.3, 3.6, base); tower(...at(-w + 0.6, d - 0.6), 15.4, 4.6, 3.8, base);
  const windows = [new THREE.Shape()].map((sh) => { sh.moveTo(-0.42, 0); sh.lineTo(0.42, 0); sh.lineTo(0.42, 1); sh.absarc(0, 1, 0.42, 0, Math.PI, false); sh.lineTo(-0.42, 0); return new THREE.ShapeGeometry(sh, 8); })[0];
  for (const [side, len] of [[0, k.w], [1, k.d], [2, k.w], [3, k.d]] as const) for (let u = -len / 2 + 3.4; u < len / 2 - 2; u += 3.6) for (const [h, size] of [[base + 7.6, 1], [base + 4.3, 0.8]] as const) {
    const out = (side % 2 ? w : d) + (h > base + 7 ? 0.6 : 0.68), [x, z] = side === 0 ? at(u, -out) : side === 1 ? at(out, u) : side === 2 ? at(u, out) : at(-out, u), turn = k.turn + [Math.PI, Math.PI / 2, 0, -Math.PI / 2][side];
    if (side === 2 && Math.abs(u) < 2 && h < base + 5) continue;
    add(windows.clone().scale(size * 1.35, size * 1.25, 1).rotateY(turn).translate(x, h - 0.12, z), pale); holes.push(windows.clone().scale(size, size, 1).translate(0, 0, 0.03).rotateY(turn).translate(x, h, z));
  }
  const door = at(0, d + 0.75); add(new THREE.BoxGeometry(2.5, 3.3, 0.24).rotateY(k.turn).translate(door[0], base + 1.6, door[1]), wood);
  for (let i = 0; i < 4; i++) { const p = at(0, d + 1.2 + i * 0.42); add(new THREE.BoxGeometry(4.4, 0.18, 2.6 - i * 0.4).rotateY(k.turn).translate(p[0], base + 0.55 - i * 0.18, p[1]), stone); }

  for (const [x, z, rw, rd] of ROOMS) {
    const g = field.at(x, z), top = g + 4.1, r: Vec2[] = [[x - rw / 2, z - rd / 2], [x + rw / 2, z - rd / 2], [x + rw / 2, z + rd / 2], [x - rw / 2, z + rd / 2]];
    add(new THREE.BoxGeometry(rw, 5.6, rd).translate(x, top - 2.8, z), pink); r.forEach((a, i) => add(crest(a, r[(i + 1) % 4], top, 1.3), pale)); world.addPolygon(r, top);
    add(new THREE.BoxGeometry(1.3, 2.3, 0.2).translate(x, g + 1.15, z - rd / 2 - 0.05), wood);
  }
  // Paved walk from the gate to the keep.
  const walk: number[] = [], normal: number[] = [], from: Vec2 = [mid[0], mid[1] + 3], to = at(0, d + 2.6), steps = 24;
  for (let i = 0; i < steps; i++) { const p = along(from, to, i / steps), q = along(from, to, (i + 1) / steps), v = ([x, z]: Vec2, o: number) => [x + o, field.at(x + o, z) + 0.06, z]; for (const t of [v(p, -1.7), v(p, 1.7), v(q, 1.7), v(p, -1.7), v(q, 1.7), v(q, -1.7)]) { walk.push(...t); normal.push(0, 1, 0); } }
  add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(walk, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)), stone);

  add(mergeGeometries(holes.map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; })), dark);
  bake(group);
  return group;
}

/** برج الشريعة, the squat white watchtower on the hill above the falaj. */
export function hillTower(x: number, z: number, field: HeightField, world: CollisionWorld): THREE.Group {
  const group = new THREE.Group(), pale = surface('plaster', '#ddd0bd', 2.6), base = field.at(x, z), t = roundTower(x, z, base, 9.5, 6.4, 5.7);
  group.add(mesh(t.body, pale), mesh(t.crown, surface('plaster', '#e9dfce', 2.6)), mesh(t.holes, standard('#1d1510'))); world.addCircle(x, z, 6.4, base + 9.5);
  bake(group);
  return group;
}
