import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { cylinder, sign, Site, standard } from '../kit';
import type { MapData } from '../mapData';
import type { RoadGraph } from '../roadGraph';
import { onRoad } from './lamps';

const SIGNED = new Set(['cafe', 'restaurant', 'fast_food', 'bank', 'school', 'hospital', 'place_of_worship', 'hotel']);

/** Named places from the map get a board by the road. */
export function placeSigns(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const group = new THREE.Group();
  for (const p of map.places) {
    if (!SIGNED.has(p.k) || !/[؀-ۿ]/.test(p.n) || p.n.includes('كرك')) continue;
    const r = graph.snap(p.x, p.z);
    if (r.distance > 70) continue;
    const away = r.distance || 1, x = r.x + ((p.x - r.x) / away) * 5.6, z = r.z + ((p.z - r.z) / away) * 5.6;
    if (world.resolve(x, z, 0.6).hit || onRoad(map, x, z, 1)) continue;
    const s = new Site(x, z, r.heading, field, world);
    s.group.add(cylinder(0.07, 0.07, 3, standard('#7c7f82'), 0, 0, 0, 8), sign(p.n, 3.4, 0.85, p.k === 'place_of_worship' ? '#1f6f5c' : p.k === 'cafe' ? '#6b3a1e' : '#1f4e79', '#fff', 0, 3, 0));
    s.pillar(0, 0, 0.12); group.add(s.group);
  }
  return group;
}

