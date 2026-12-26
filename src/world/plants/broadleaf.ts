import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math';
import { geometryOf } from './palm';

/** How a tree grows. Lengths are metres. */
export interface Habit { seed: number; /** Stems from the ground, and how far they lean. */ stems: number; lean: number; /** Height where branches begin, and of the whole tree. */ fork: number; height: number; reach: number; thick: number; /** Forks on the way to the leaves. */ order: number; /** Leaf cards at each branch end, and their size. */ cards: number; card: number; /** Below 1 the crown is a flat umbrella. */ dome: number; /** Cards hang rather than lie at any angle. */ hang?: boolean }

const UP = new THREE.Vector3(0, 1, 0);
function limb(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, sides: number) {
  // A little longer at both ends than it need be, or light shows through the outside of every bend.
  const along = to.clone().sub(from), lap = r0 * 0.5, long = along.length() + 2 * lap, g = new THREE.CylinderGeometry(r1, r0, long, sides, 1, true).translate(0, long / 2 - lap, 0), uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * long * 0.7);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.normalize())).translate(from.x, from.y, from.z);
}

/** Wood that forks until it is thin, with leaves only where a branch ends, so the sky shows between them. */
export function broadleaf(h: Habit): { crown: THREE.BufferGeometry; trunk: THREE.BufferGeometry } {
  const rnd = createRng(h.seed), wood: THREE.BufferGeometry[] = [], tips: THREE.Vector3[] = [], middle = new THREE.Vector3(0, h.fork + (h.height - h.fork) * 0.35, 0);
  const grow = (from: THREE.Vector3, aim: THREE.Vector3, r: number, left: number) => {
    // Every branch bends once on its way, as wood does.
    const elbow = from.clone().lerp(aim, 0.5).add(new THREE.Vector3((rnd() - 0.5) * 0.35, (rnd() - 0.3) * 0.3, (rnd() - 0.5) * 0.35).multiplyScalar(from.distanceTo(aim) * 0.4)), sides = r > 0.09 ? 7 : r > 0.04 ? 5 : 3;
    wood.push(limb(from, elbow, r, r * 0.82, sides), limb(elbow, aim, r * 0.82, r * 0.64, sides)); if (!left) { tips.push(aim); return; }
    const n = left > 1 ? 3 : 2 + Math.floor(rnd() * 2), turn = rnd() * 6.3, share = 1 / (left + 0.6);
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.7, out = h.reach * share * (0.55 + rnd() * 0.45), x = aim.x + Math.cos(a) * out, z = aim.z + Math.sin(a) * out, r2 = Math.min(1, Math.hypot(x, z) / h.reach), roof = h.fork + (h.height - h.fork) * (1 - h.dome * (1 - Math.sqrt(1 - r2 * r2 * 0.95)));
      grow(aim, new THREE.Vector3(x, aim.y + (roof - aim.y) * (left > 1 ? 0.45 + rnd() * 0.2 : 0.55 + rnd() * 0.45), z), r * 0.6, left - 1);
    }
  };
  for (let s = 0; s < h.stems; s++) { const a = (s / h.stems) * 6.3 + rnd(), l = h.lean * (0.6 + rnd() * 0.5); grow(new THREE.Vector3(Math.cos(a) * 0.1 * (h.stems - 1), -0.3, Math.sin(a) * 0.1 * (h.stems - 1)), new THREE.Vector3(Math.cos(a) * l, h.fork * (0.85 + rnd() * 0.3), Math.sin(a) * l), h.thick / Math.sqrt(h.stems), h.order); }

  const pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [];
  for (const tip of tips) for (let i = 0; i < h.cards; i++) {
    const c = tip.clone().add(new THREE.Vector3(rnd() - 0.5, (rnd() - 0.45) * 0.7, rnd() - 0.5).multiplyScalar(h.card * 1.5)), size = h.card * (0.75 + rnd() * 0.5), a = rnd() * 6.3, face = h.hang ? new THREE.Vector3(Math.cos(a), (rnd() - 0.5) * 0.4, Math.sin(a)) : new THREE.Vector3(rnd() - 0.5, rnd() * 0.9 + 0.15, rnd() - 0.5); face.normalize();
    const u = new THREE.Vector3().crossVectors(face, UP).normalize(), v = new THREE.Vector3().crossVectors(u, face).normalize(); if (!h.hang) { const spin = rnd() * 6.3, x = u.clone(); u.multiplyScalar(Math.cos(spin)).addScaledVector(v, Math.sin(spin)); v.multiplyScalar(Math.cos(spin)).addScaledVector(x, -Math.sin(spin)); }
    const n = c.clone().sub(middle).normalize().multiplyScalar(0.7).add(c.clone().sub(tip).normalize().multiplyScalar(0.4)).add(new THREE.Vector3(0, 0.25, 0)).normalize(), deep = Math.min(1, Math.hypot(c.x / h.reach, (c.y - middle.y) / (h.height - middle.y + 0.1))), light = (0.5 + 0.5 * deep) * (0.85 + rnd() * 0.25);
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const at = c.clone().addScaledVector(u, p * size).addScaledVector(v, q * size); pos.push(at.x, at.y, at.z); normal.push(n.x, n.y, n.z); uv.push((p + 1) / 2, (q + 1) / 2); color.push(light, light, light * 0.96); }
  }
  return { crown: geometryOf({ position: [pos, 3], normal: [normal, 3], uv: [uv, 2], color: [color, 3] }), trunk: mergeGeometries(wood) };
}

/** Crossed cards that stand on the ground: grass, alfalfa and dry tufts. */
export function tuft(cards: number, wide: number, tall: number, spread = 0, seed = 3): THREE.BufferGeometry {
  const rnd = createRng(seed), pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [];
  for (let i = 0; i < cards; i++) {
    const a = (i / cards) * Math.PI + rnd() * 0.5, c = Math.cos(a) * wide * 0.5, s = Math.sin(a) * wide * 0.5, x = (rnd() - 0.5) * spread, z = (rnd() - 0.5) * spread, h = tall * (0.75 + rnd() * 0.45), tipX = (rnd() - 0.5) * tall * 0.35, tipZ = (rnd() - 0.5) * tall * 0.35, light = 0.85 + rnd() * 0.25;
    for (const [p, q] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { pos.push(x + c * p + tipX * q, q * h - 0.03, z + s * p + tipZ * q); normal.push(tipX * 0.4, 1, tipZ * 0.4); uv.push((p + 1) / 2, q); const k = light * (0.55 + 0.45 * q); color.push(k, k, k); }
  }
  return geometryOf({ position: [pos, 3], normal: [normal, 3], uv: [uv, 2], color: [color, 3] });
}

/** A clump of banana plants: thick green stems and long leaves that fold over. */
export function banana(leaves = 17): { crown: THREE.BufferGeometry; trunk: THREE.BufferGeometry } {
  const rnd = createRng(9), pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], stems = [[0, 0, 1.9], [0.75, 0.3, 1.4], [-0.35, 0.7, 1.1]], SEG = 5;
  for (let i = 0; i < leaves; i++) {
    const [sx, sz, top] = stems[i % 3], a = i * 2.39996, long = 1.5 + rnd() * 0.7, lift = 1.25 - rnd() * 0.75, half = 0.27, spine: THREE.Vector3[] = [new THREE.Vector3(sx, top, sz)];
    for (let k = 1; k <= SEG; k++) { const e = lift - 1.9 * (k / SEG) ** 1.5, l = long / SEG, q = spine[k - 1]; spine.push(new THREE.Vector3(q.x + Math.cos(a) * Math.cos(e) * l, q.y + Math.sin(e) * l, q.z + Math.sin(a) * Math.cos(e) * l)); }
    const light = 0.8 + rnd() * 0.3; for (let k = 0; k < SEG; k++) for (const s of [-1, 1]) for (const [d, edge] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const p = spine[k + d]; pos.push(p.x - Math.sin(a) * half * edge * s, p.y - edge * 0.06, p.z + Math.cos(a) * half * edge * s); normal.push(Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4); uv.push(0.5 + s * edge * 0.5, (k + d) / SEG); color.push(light, light, light); }
  }
  return { crown: geometryOf({ position: [pos, 3], normal: [normal, 3], uv: [uv, 2], color: [color, 3] }), trunk: mergeGeometries(stems.map(([x, z, t]) => new THREE.CylinderGeometry(0.07, 0.13, t + 0.3, 8, 1, true).translate(x, t / 2 - 0.1, z))) };
}
