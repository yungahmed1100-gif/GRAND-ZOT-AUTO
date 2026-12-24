import * as THREE from 'three';
import { createRng } from '../../core/math';
import type { HeightField } from '../heightField';
import { swarm, type Swarm } from '../instances';
import type { MapData } from '../mapData';
import type { CollisionWorld } from '../collision';
import { leafMaterial, treeGeometry } from '../town/trees';
import { keptOpen, onRoad } from './lamps';

/** The university's own streets. tools/build-map.mjs plants palms along the same ones. */
const CAMPUS = { x0: -412, x1: -300, z0: -36, z1: 96 }, STEP = 3.1, FROM_EDGE = 1.5, RANGE = 210;
const PETALS = ['#a3286a', '#b83f80', '#5f7038', '#4e5f30', '#6d7a45', '#55652f'];

/** Bougainvillea in a low hedge along the campus streets. */
export function campusHedges(map: MapData, field: HeightField, world: CollisionWorld): Swarm {
  const rnd = createRng(66), places: THREE.Matrix4[] = [], up = new THREE.Vector3(0, 1, 0);
  for (const r of map.roads) {
    if (r.k !== 'service' || !r.d) continue;
    for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let t = STEP / 2; t < len; t += STEP) for (const side of [-1, 1]) {
        const off = r.w / 2 + FROM_EDGE, x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side;
        if (x < CAMPUS.x0 || x > CAMPUS.x1 || z < CAMPUS.z0 || z > CAMPUS.z1 || rnd() < 0.3 || keptOpen(x, z) || world.resolve(x, z, 0.9).hit || onRoad(map, x, z, 0.9)) continue;
        const size = 0.75 + rnd() * 0.4;
        places.push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) - 0.25, z), new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.3), new THREE.Vector3(size, size * (0.85 + rnd() * 0.3), size)));
      }
    }
  }
  return swarm(treeGeometry({ seed: 7, height: 1.35, reach: 1.15, spread: 0.8, tufts: 44 }).crown, leafMaterial(PETALS), places, RANGE, { cell: 140, shadow: true });
}
