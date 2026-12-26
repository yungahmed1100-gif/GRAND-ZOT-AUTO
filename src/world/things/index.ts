import * as THREE from 'three';
import { createRng, type Vec2 } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import type { Loose } from '../instances';
import { keptOpen, onRoad } from '../landmarks/lamps';
import type { MapData, Plot } from '../mapData';
import { frontDepth, gateSpots, toWorld } from '../plots';
import { heap, type Piece } from './heap';
import { painted, thingOf, type ThingId } from './shapes';

/** One thing in a small scene: what, where in the scene's frame, how high, and which way it faces. */
type Bit = readonly [id: ThingId, x: number, z: number, y?: number, turn?: number];
type Scene = readonly Bit[];
const tea: Scene = [['table', 0, 0], ['chair', 0.75, 0.1, 0, -1.6], ['chair', -0.72, 0.2, 0, 1.7], ['chair', 0.1, -0.78, 0, 0.1]];
const stack = (id: ThingId, n: number, x: number, z: number, high: number): Bit[] => Array.from({ length: n }, (_, i) => [id, x + (i % 2) * 0.02, z, i * high, i * 0.4] as const);
/** What stands in front of shops. */
const SHOP: readonly Scene[] = [
  [...stack('oranges', 2, -0.9, 0, 0.23).map((q) => [q[0], q[1], q[2], q[3], 0] as Bit), ['tomatoes', -0.3, 0.02], ['limes', 0.3, 0], ['tomatoes', 0.3, 0, 0.23], ['sack', 1, 0.05]],
  [['water', -0.6, 0], ['water', -0.28, 0.04], ['water', 0.04, -0.02], ['water', 0.36, 0.03], ['water', -0.44, 0.3], ['water', -0.12, 0.31]],
  [...stack('tyre', 4, -0.7, 0, 0.19), ...stack('tyre', 3, 0.1, 0.05, 0.19), ['toolbox', 0.9, 0]], tea, [['snacks', -0.5, -0.1], ['icebox', 0.4, 0]], [['gas', -0.4, 0], ['gas', 0, 0.05], ['gas', 0.4, -0.02], ['trolley', 1.3, 0.1, 0, 1.4]], [['trolley', -0.4, 0, 0, 1.5], ['chair', 0.7, 0]],
];
/** What families leave in their front yards. */
const YARD: readonly Scene[] = [
  tea, [['grill', 0, 0], ['icebox', 0.9, 0.2], ['chair', -0.8, 0.5, 0, 2.6], ['chair', 0.2, 1.1, 0, 3.1]], [['washing', 0, 0], ['slippers', 0.4, 0.7]], [['ball', 0.6, 0.4], ['bicycle', -0.4, 0, 0, 0.7]], [['rug', 0, 0], ['slippers', 1.2, 0.3, 0, 0.5], ['slippers', 1.25, -0.2, 0, 1.2], ['water', -1.2, 0]],
  [['pot', -0.7, 0], ['pot', 0, 0], ['pot', 0.7, 0]], [['bicycle', 0, 0, 0, 1.8], ['pot', 1.1, 0.2]], [['sack', 0, 0], ['dates', 0.7, 0], ['dates', 0.7, 0, 0.25]],
];
/** What lies under the palms. */
const FARM: readonly Scene[] = [
  [['dates', 0, 0], ['dates', 0.6, 0.05], ['dates', 0.05, 0, 0.25], ['ladder', -0.9, 0, 0, 0.3]], [['hay', 0, 0], ['hay', 0.05, 0.5], ['hay', 0, 0.25, 0.43]], [['pipes', 0, 0], ['water', 0.8, 0.2]], [['rug', 0, 0], ['icebox', 1.3, 0.2], ['slippers', -1.2, 0.4]], [['sack', 0, 0], ['sack', 0.6, 0.2], ['toolbox', 0.2, 0.8]],
];
/** The corner by the pitch where the car boys meet. */
export const MEET: Vec2 = [-243, -326];
const MEETING: Scene = [...stack('tyre', 5, -4, 0, 0.19), ...stack('tyre', 5, -4.8, 0.1, 0.19), ...stack('tyre', 3, 4.2, 0.4, 0.19), ['speaker', -2.4, -0.2, 0, 0.2], ['speaker', 2.4, -0.2, 0, -0.2], ['toolbox', 1.2, 0.3], ['toolbox', 3.3, 1], ['icebox', -1.1, 0.2], ['chair', -0.3, 0.1], ['chair', 0.4, 0.1], ['chair', -1.7, 0.6, 0, 0.6], ['snacks', 5.3, -0.2], ...[-5, -3, -1, 1, 3, 5].map((x): Bit => ['cone', x, 4.5]), ['ball', 0, 2]];
const CHAIR_COLOURS = ['#f4f3ef', '#f4f3ef', '#b8322b', '#2b5f9e', '#3f7f4e'].map((c) => new THREE.Color(c)), SHOP_UNIT = 5, YARDS = 0.78, GROVES = 0.007, STEP_UP = 0.2;

/** Chairs, crates, tyres and everything else that is waiting to be knocked over. */
export function createThings(map: MapData, field: HeightField, world: CollisionWorld): { group: THREE.Group; loose: Loose[]; update(x: number, z: number): void } {
  const rnd = createRng(5150), pieces: Piece[] = [], ids: ThingId[] = [], shapes = new Map<ThingId, THREE.BufferGeometry>(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
  const shapeOf = (id: ThingId) => { let g = shapes.get(id); if (!g) shapes.set(id, (g = painted(thingOf(id).parts))); return g; };
  const put = (scene: Scene, x: number, z: number, yaw: number, floor?: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), spots = scene.map(([id, lx, lz, y = 0, turn = 0]) => ({ id, x: x + lx * c + lz * s, z: z - lx * s + lz * c, y, turn, r: thingOf(id).r })), tint = pick(CHAIR_COLOURS);
    for (const o of spots) {
      if (world.resolve(o.x, o.z, o.r * 0.7).hit || onRoad(map, o.x, o.z, 0.5) || keptOpen(o.x, o.z)) continue;
      pieces.push({ geometry: shapeOf(o.id), range: thingOf(o.id).range, tint: ['chair', 'table', 'bicycle'].includes(o.id) ? tint : undefined, place: new THREE.Matrix4().compose(new THREE.Vector3(o.x, (floor ?? field.at(o.x, o.z) + 0.06) + o.y, o.z), new THREE.Quaternion().setFromAxisAngle(up, yaw + o.turn + (rnd() - 0.5) * 0.12), one) }); ids.push(o.id);
    }
  };
  for (const p of map.plots) if (p.t === 'shop') shopFront(p); else if (p.t === 'villa' && rnd() < YARDS) frontYard(p);
  function shopFront(p: Plot) { const units = Math.round(p.w / SHOP_UNIT), floor = field.at(p.x, p.z) + STEP_UP; for (let i = 0; i < units; i++) if (rnd() < 0.62) { const [x, z] = toWorld(p, (i + 0.5) * SHOP_UNIT - p.w / 2 + (rnd() - 0.5), p.d / 2 + 1.15); put(pick(SHOP), x, z, p.a, floor); } }
  function frontYard(p: Plot) { const deep = frontDepth(p), { side } = gateSpots(p); if (deep < 3.4) return; const [x, z] = toWorld(p, -side * p.w * (0.05 + rnd() * 0.2), p.d / 2 - deep + 1.3 + rnd() * 0.6); put(pick(YARD), x, z, p.a); }
  for (const [x, z] of map.palms) if (rnd() < GROVES) put(pick(FARM), x + 1.3, z + 0.9, rnd() * 6.3);
  put(MEETING, MEET[0], MEET[1], -Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.06 }), all = heap(pieces, material), group = new THREE.Group().add(all.mesh);
  const loose = pieces.map((p, i): Loose => { const t = thingOf(ids[i]); return { x: p.place.elements[12], z: p.place.elements[14], r: t.r, geometry: p.geometry, material, place: p.place, shape: t.shape, mass: t.mass, tint: p.tint, name: t.name, seat: t.seat, hide: () => all.hide(i), show: () => all.show(i) }; });
  return { group, loose, update: all.update };
}
