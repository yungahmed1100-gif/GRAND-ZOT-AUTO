import * as THREE from 'three';
import { createRng, pointInPolygon, type Vec2 } from '../core/math';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import type { Plot } from './mapData';
import { swarm, type Swarm } from './instances';
import { prop, type PropName } from './props';
import type { RoadGraph } from './roadGraph';

/** What lies on open ground: how many, how big, how close to a road, and whether it stops a car. */
const KINDS: readonly { name: PropName; count: number; size: readonly [number, number]; verge: number; range: number; solid?: number; /** How many more lie in the bed of the wadi. */ wadi?: number; shadow?: boolean }[] = [
  { name: 'boulder', count: 1300, size: [0.35, 1.15], verge: 13, wadi: 420, range: 260, solid: 0.75, shadow: true },
  { name: 'rocks', count: 14000, size: [0.8, 2.6], verge: 5.5, wadi: 5200, range: 75 },
  { name: 'stones', count: 14000, size: [0.8, 2], verge: 4.6, wadi: 5200, range: 50 },
  { name: 'shrub', count: 4200, size: [0.55, 1.35], verge: 7, range: 170, shadow: true },
];
const BED = 17, CHUNK = 50, SPREAD = 95, KEEP_CLEAR = 26, SUNK = 0.04;

/** Scatters stones and desert shrubs around the roads, away from buildings and mission spots. */
export function createScatter(graph: RoadGraph, field: HeightField, world: CollisionWorld, keepClear: readonly (readonly [number, number])[], plots: readonly Plot[], wadi: readonly (readonly Vec2[])[], pitches: readonly (readonly Vec2[])[]) {
  // Shop forecourts are paved right up to the road.
  const shops = plots.filter((p) => p.t === 'shop'), paved = (x: number, z: number) => shops.some((p) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.a), s = Math.sin(p.a), across = dx * c - dz * s, out = dx * s + dz * c; return Math.abs(across) < p.w / 2 + 2 && out > 0 && out < p.d / 2 + 10; });
  const group = new THREE.Group(), rnd = createRng(77), up = new THREE.Vector3(0, 1, 0), swarms: Swarm[] = [];
  for (const kind of KINDS) {
    const model = prop(kind.name), places: THREE.Matrix4[] = [];
    if (!model) continue;
    const place = (x: number, z: number, large: number) => {
      const size = kind.size[0] + rnd() ** 2 * (kind.size[1] - kind.size[0]) * large;
      if (!field.contains(x, z, 30) || world.resolve(x, z, 0.6).hit || paved(x, z) || keepClear.some(([a, b]) => Math.hypot(a - x, b - z) < KEEP_CLEAR) || graph.snap(x, z).distance < kind.verge || pitches.some((p) => pointInPolygon(x, z, p))) return;
      const [gx, gz] = field.slope(x, z), lie = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.3));
      places.push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) - size * SUNK, z), lie, new THREE.Vector3(size, size * (0.8 + rnd() * 0.4), size)));
      if (kind.solid) world.addCircle(x, z, kind.solid * size);
    };
    for (let i = 0; i < kind.count; i++) {
      const node = graph.nodes[Math.floor(rnd() * graph.nodes.length)], angle = rnd() * Math.PI * 2, away = kind.verge + rnd() ** 1.6 * SPREAD, x = node.x + Math.cos(angle) * away, z = node.z + Math.sin(angle) * away;
      place(x, z, 1);
    }
    if (kind.wadi) for (let i = 0; i < kind.wadi; i++) {
      const bed = wadi[Math.floor(rnd() * wadi.length)], k = Math.floor(rnd() * (bed.length - 1)), [a, b] = [bed[k], bed[k + 1]], t = rnd(), off = (rnd() + rnd() - 1) * BED;
      place(a[0] + (b[0] - a[0]) * t + off, a[1] + (b[1] - a[1]) * t + (rnd() - 0.5) * BED, 1.35);
    }
    const s = swarm(model.geometry, model.material, places, kind.range, { cell: CHUNK, shadow: kind.shadow });
    group.add(s.group); swarms.push(s);
  }
  return { group, update(x: number, z: number) { for (const s of swarms) s.update(x, z); } };
}
