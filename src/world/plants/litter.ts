import * as THREE from 'three';
import { createRng } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import type { RoadMask } from '../roadMask';
import { VIEW } from '../reach';
import type { Part } from './impostor';

/** Something small that lies everywhere: how many to a square, how far it is seen, and its size. */
export interface Litter { part: Part; per: number; range: number; size: readonly [number, number]; sink: number; /** Grows in patches rather than evenly. */ patchy?: boolean }
const SQUARE = 16, SQUARES_PER_FRAME = 3, UP = new THREE.Vector3(0, 1, 0), STEEP = 0.55;

/** Tufts and pebbles around the player only. Each square of ground always grows the same ones, so nothing changes when he comes back. */
export function createLitter(kinds: readonly Litter[], field: HeightField, world: CollisionWorld, tarmac: RoadMask, closed: (x: number, z: number) => boolean) {
  const group = new THREE.Group(), known = new Map<string, THREE.Matrix4[][]>(), reach = Math.max(...kinds.map((k) => k.range));
  const layers = kinds.map((k) => { const room = Math.ceil(((2 * k.range) / SQUARE + 2) ** 2 * k.per * 0.6), mesh = new THREE.InstancedMesh(k.part.geometry, k.part.material, room); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh); return { ...k, mesh, room }; });
  const patch = (x: number, z: number) => 0.5 + 0.5 * Math.sin(x * 0.071 + Math.sin(z * 0.043) * 2.1) * Math.cos(z * 0.083 + Math.sin(x * 0.037) * 1.7);
  const grow = (i: number, j: number): THREE.Matrix4[][] => {
    const rnd = createRng(((i * 73856093) ^ (j * 19349663)) & 0x7fffffff);
    return kinds.map((k) => { const out: THREE.Matrix4[] = []; for (let n = 0; n < k.per; n++) {
      const x = (i + rnd()) * SQUARE, z = (j + rnd()) * SQUARE, keep = rnd(), size = k.size[0] + rnd() ** 2 * (k.size[1] - k.size[0]), turn = rnd() * 6.3, tall = 0.75 + rnd() * 0.5;
      if ((k.patchy ? patch(x, z) ** 1.6 : 0.65) < keep || !field.contains(x, z, 20) || tarmac.has(x, z) || world.resolve(x, z, 0.15).hit || closed(x, z)) continue;
      const [gx, gz] = field.slope(x, z); if (Math.hypot(gx, gz) > STEEP) continue;
      out.push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) - k.sink * size, z), new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn)), new THREE.Vector3(size, size * tall, size)));
    } return out; });
  };
  let shown = '', stale = true;
  return {
    group,
    update(x: number, z: number) {
      const ci = Math.floor(x / SQUARE), cj = Math.floor(z / SQUARE), n = Math.ceil((reach * VIEW.reach) / SQUARE), here = `${ci},${cj},${VIEW.reach}`; if (here !== shown) { shown = here; stale = true; } if (!stale) return;
      const wanted: { key: string; i: number; j: number; d: number }[] = []; for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const d = Math.hypot((i + 0.5) * SQUARE - x, (j + 0.5) * SQUARE - z); if (d < reach * VIEW.reach) wanted.push({ key: `${i},${j}`, i, j, d }); }
      const missing = wanted.filter((w) => !known.has(w.key)).sort((a, b) => a.d - b.d), all = !known.size; for (const w of missing.slice(0, all ? missing.length : SQUARES_PER_FRAME)) known.set(w.key, grow(w.i, w.j));
      const keep = new Set(wanted.map((w) => w.key)); if (known.size > wanted.length * 4) for (const k of known.keys()) if (!keep.has(k)) known.delete(k);
      layers.forEach((l, k) => { let c = 0; for (const w of wanted) { if (w.d > l.range * VIEW.reach) continue; for (const m of known.get(w.key)?.[k] ?? []) if (c < l.room) l.mesh.setMatrixAt(c++, m); } l.mesh.count = c; l.mesh.instanceMatrix.needsUpdate = true; });
      stale = missing.length > SQUARES_PER_FRAME && !all;
    },
  };
}
