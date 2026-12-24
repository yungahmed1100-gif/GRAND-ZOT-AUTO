import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { swarm, type Loose } from '../instances';
import type { MapData } from '../mapData';
import { canvasTexture } from '../textures';
import { b, painted, tube } from '../things/shapes';
import { keptOpen, onRoad, poleSpot } from './lamps';

/** Metres between two cameras, and how high the lens sits. */
export const RADAR_GAP = 620, LENS_HEIGHT = 2.55;
const FIRST = 160, STEP = 20, ASIDE = 2.1, SEEN = 330, FALLS = 9;
export interface Radar { readonly x: number; readonly z: number; readonly y: number; readonly yaw: number; /** False once somebody has driven it down. */ working: boolean }

/** Camera post: a grey box with a window on both faces, since it photographs in both directions. */
const post = () => painted([[tube(0.2, 0.1), '#77787a'], [tube(0.075, 2.1, 0, 0.08), '#8f9396'], [b(0.56, 0.78, 0.44, 0, 2.12), '#c9ccca'], [b(0.62, 0.05, 0.5, 0, 2.9), '#8f9396'], ...[-1, 1].flatMap((s): [THREE.BufferGeometry, string][] => [[b(0.42, 0.3, 0.02, 0, 2.4, s * 0.225), '#15181c'], [b(0.42, 0.16, 0.02, 0, 2.18, s * 0.225), '#e0a521']])]);
const limitSign = () => canvasTexture(128, 128, (g) => {
  g.fillStyle = '#c4202f'; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); g.fillStyle = '#f7f5ef'; g.beginPath(); g.arc(64, 64, 49, 0, 7); g.fill();
  g.fillStyle = '#17181b'; g.font = '700 62px "IBM Plex Sans Arabic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('٨٠', 64, 68);
});

/** Free spots along the main road, on the right-hand side as one drives past. */
export function radarSpots(map: MapData, field: HeightField, world: CollisionWorld): Radar[] {
  const radars: Radar[] = [];
  for (const r of map.roads) {
    if (r.k !== 'primary') continue;
    let left = FIRST;
    for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, off = r.w / 2 + ASIDE;
      for (; left < len; left += STEP) {
        const spot = poleSpot(map, ax + dx * left - dz * off, az + dz * left + dx * off, dx, dz, (x, z) => !keptOpen(x, z) && !world.resolve(x, z, 0.7).hit && !onRoad(map, x, z, 1));
        if (!spot || radars.some((o) => Math.hypot(o.x - spot[0], o.z - spot[1]) < RADAR_GAP)) continue;
        radars.push({ x: spot[0], z: spot[1], y: field.at(...spot), yaw: Math.atan2(dx, dz), working: true });
      }
      left -= len;
    }
  }
  return radars;
}

export function speedCameras(map: MapData, field: HeightField, world: CollisionWorld): { group: THREE.Group; radars: Radar[]; loose: Loose[]; update(x: number, z: number): void } {
  const radars = radarSpots(map, field, world), solids = radars.map((r) => world.addCircle(r.x, r.z, 0.25)), up = new THREE.Vector3(0, 1, 0);
  const places = radars.map((r) => new THREE.Matrix4().compose(new THREE.Vector3(r.x, r.y, r.z), new THREE.Quaternion().setFromAxisAngle(up, r.yaw), new THREE.Vector3(1, 1, 1)));
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), shape = post(), posts = swarm(shape, paint, places, SEEN, { cell: 300, shadow: true });
  const plate = new THREE.CircleGeometry(0.34, 28).translate(0, 3.36, 0), signs = swarm(plate, new THREE.MeshStandardMaterial({ map: limitSign(), roughness: 0.5, side: THREE.FrontSide }), places.flatMap((m) => [m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.02)), m.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI))]), SEEN, { cell: 300 });
  const group = new THREE.Group(); group.add(posts.group, signs.group);
  const loose = places.map((place, i): Loose => ({ x: radars[i].x, z: radars[i].z, r: 0.3, geometry: shape, material: paint, place, shape: 'pole', mass: 90, firm: FALLS, solid: solids[i], hide() { posts.hide(i); signs.hide(i * 2); signs.hide(i * 2 + 1); radars[i].working = false; } }));
  return { group, radars, loose, update(x, z) { posts.update(x, z); signs.update(x, z); } };
}
