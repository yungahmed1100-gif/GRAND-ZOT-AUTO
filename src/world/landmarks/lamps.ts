import * as THREE from 'three';
import { closestOnSegment } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { swarm } from '../instances';
import { standard } from '../kit';
import type { MapData } from '../mapData';
import { lampGeometry } from '../town/streets';

/** Ground in front of hand-made places that must stay open: x, z, radius. */
const OPEN = [[-399, -53, 24], [-1015, -1115, 18], [-717, -512, 28], [-937, -1330, 16]] as const;
export const keptOpen = (x: number, z: number): boolean => OPEN.some(([a, b, r]) => Math.hypot(a - x, b - z) < r);

/** Is this spot on the tarmac of any road, including ones that merely cross here? */
export const onRoad = (map: MapData, x: number, z: number, margin: number) => map.roads.some((r) => r.d && r.p.some((a, i) => {
  if (!i) return false;
  const [px, pz] = closestOnSegment(x, z, r.p[i - 1], a);
  return Math.hypot(px - x, pz - z) < r.w / 2 + margin;
}));

/** Street lamps along the main road and one side of every side street. */
export function streetLamps(map: MapData, field: HeightField, world: CollisionWorld) {
  const lights: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const r of map.roads) {
    if (r.k !== 'primary') continue;
    let left = 10;
    for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (; left < len; left += 42) {
        const off = r.w / 2 + 1.6, x = ax + dx * left + dz * off, z = az + dz * left - dx * off;
        if (world.resolve(x, z, 0.5).hit || onRoad(map, x, z, 1)) continue;
        q.setFromAxisAngle(up, Math.atan2(-dz, dx));
        lights.push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), q, one));
        world.addCircle(x, z, 0.2);
      }
      left -= len;
    }
  }
  // Side streets are lit from one pavement only.
  map.kerbs.forEach((k, n) => {
    if (k.main || n % 2) return;
    let left = 14;
    for (let i = 0; i + 1 < k.p.length; i++) {
      const [ax, az] = k.p[i], [bx, bz] = k.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (; left < len; left += 46) {
        const x = ax + dx * left - dz * 1.9, z = az + dz * left + dx * 1.9;
        if (world.resolve(x, z, 0.4).hit) continue;
        lights.push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), q.setFromAxisAngle(up, Math.atan2(dz, -dx)), one)); world.addCircle(x, z, 0.2);
      }
      left -= len;
    }
  });
  const group = new THREE.Group();
  const steel = standard('#9a9da0', { metalness: 0.5, roughness: 0.5 }), lamp = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd08a', emissiveIntensity: 0 });
  const shape = lampGeometry(), posts = swarm(shape.pole, steel, lights, 420, { cell: 160, shadow: true }), lenses = swarm(shape.lens, lamp, lights, 900, { cell: 320 }); group.add(posts.group, lenses.group);
  return { group, lamp, update: (x: number, z: number) => { posts.update(x, z); lenses.update(x, z); } };
}

