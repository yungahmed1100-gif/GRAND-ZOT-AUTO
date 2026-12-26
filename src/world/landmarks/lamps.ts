import * as THREE from 'three';
import { closestOnSegment, type Vec2 } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { coneMaterial, coneShape } from '../cones';
import { swarm, type Loose } from '../instances';
import { standard } from '../kit';
import type { MapData } from '../mapData';
import { inGateway } from '../plots';
import { canvasTexture } from '../textures';
import { lampGeometry } from '../town/streets';

/** Ground in front of hand-made places that must stay open: x, z, radius. */
const OPEN = [[-399, -53, 24], /* where the drive behind the gate forks: */ [-390, -31, 14], [-1015, -1115, 18], [-717, -512, 28], [-937, -1330, 16], /* the doors of the rooms: */ [-24.7, -2.5, 3.4], [-1012.6, -1115, 3.2], [-341.6, 88.4, 4]] as const;
export const keptOpen = (x: number, z: number): boolean => OPEN.some(([a, b, r]) => Math.hypot(a - x, b - z) < r);

/** Is this spot on the tarmac of any road, including ones that merely cross here? */
export const onRoad = (map: MapData, x: number, z: number, margin: number) => map.roads.some((r) => r.d && r.p.some((a, i) => {
  if (!i) return false;
  const [px, pz] = closestOnSegment(x, z, r.p[i - 1], a);
  return Math.hypot(px - x, pz - z) < r.w / 2 + margin;
}));

/** Poles step aside from yard gates: the first of these shifts along the street that is free, or none. */
const ASIDE = [0, 3.6, -3.6, 5.4, -5.4] as const;
export const poleSpot = (map: MapData, x: number, z: number, dx: number, dz: number, free: (x: number, z: number) => boolean): Vec2 | undefined =>
  ASIDE.map((a): Vec2 => [x + dx * a, z + dz * a]).find(([a, b]) => free(a, b) && !map.plots.some((p) => inGateway(p, a, b)));

/** Metres per second at which an ordinary car brings a lamp post down. */
const LAMP_FALLS = 11;
const POOL = 7.5, POOL_AHEAD = 2.4, POOL_LIFT = 0.17, POOL_GLOW = 0.62;
/** The light a lamp throws on the ground: a soft disc laid along the slope, so the scene needs no extra lights. */
function pools(lights: readonly THREE.Matrix4[], field: HeightField) {
  const map = canvasTexture(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.35, '#8a8a8a'); r.addColorStop(0.7, '#262626'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const glow = new THREE.MeshBasicMaterial({ map, color: '#ffb866', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -40 });
  const places = lights.map((m) => {
    const c = new THREE.Vector3(0, 0, POOL_AHEAD).applyMatrix4(m), h = (dx: number, dz: number) => field.at(c.x + dx, c.z + dz), r = POOL * 0.6;
    const x = new THREE.Vector3(2 * r, h(r, 0) - h(-r, 0), 0).normalize(), z = new THREE.Vector3(0, h(0, r) - h(0, -r), 2 * r).normalize(), y = z.clone().cross(x).normalize();
    return new THREE.Matrix4().makeBasis(x, y, z).setPosition(c.x, h(0, 0) + POOL_LIFT, c.z);
  });
  const discs = swarm(new THREE.CircleGeometry(POOL, 28).rotateX(-Math.PI / 2), glow, places, 260, { cell: 160 });
  discs.group.children.forEach((c) => { c.renderOrder = 8; c.receiveShadow = false; });
  return { ...discs, setNight(n: number) { glow.opacity = n * POOL_GLOW; discs.group.visible = n > 0.03; } };
}

/** Street lamps along the main road and one side of every side street. */
export function streetLamps(map: MapData, field: HeightField, world: CollisionWorld) {
  const solids: ReturnType<CollisionWorld['addCircle']>[] = [], lights: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const r of map.roads) {
    if (r.k !== 'primary') continue;
    let left = 10;
    for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (; left < len; left += 42) {
        const off = r.w / 2 + 1.6, spot = poleSpot(map, ax + dx * left + dz * off, az + dz * left - dx * off, dx, dz, (x, z) => !keptOpen(x, z) && !world.resolve(x, z, 0.5).hit && !onRoad(map, x, z, 1));
        if (!spot) continue;
        const [x, z] = spot;
        q.setFromAxisAngle(up, Math.atan2(-dz, dx));
        lights.push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), q, one));
        solids.push(world.addCircle(x, z, 0.2));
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
        const spot = poleSpot(map, ax + dx * left - dz * 1.9, az + dz * left + dx * 1.9, dx, dz, (x, z) => !keptOpen(x, z) && !world.resolve(x, z, 0.4).hit);
        if (!spot) continue;
        const [x, z] = spot;
        lights.push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), q.setFromAxisAngle(up, Math.atan2(dz, -dx)), one)); solids.push(world.addCircle(x, z, 0.2));
      }
      left -= len;
    }
  });
  const group = new THREE.Group();
  const steel = standard('#9a9da0', { metalness: 0.5, roughness: 0.5 }), lamp = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd08a', emissiveIntensity: 0 });
  const shape = lampGeometry(), posts = swarm(shape.pole, steel, lights, 420, { cell: 160, shadow: true }), lenses = swarm(shape.lens, lamp, lights, 900, { cell: 320 }); const discs = pools(lights, field), cones = swarm(coneShape(0.2, 3.1, 8.6).translate(0, 9.1, 2.32), coneMaterial('#ffb866', 0.075), lights, 130, { cell: 160 }); group.add(posts.group, lenses.group, discs.group, cones.group); cones.group.children.forEach((c) => { c.renderOrder = 50; c.receiveShadow = false; });
  const loose: Loose[] = lights.map((place, i) => ({ x: place.elements[12], z: place.elements[14], r: 0.25, geometry: shape.pole, material: steel, place, shape: 'pole', mass: 110, firm: LAMP_FALLS, solid: solids[i], hide() { posts.hide(i); lenses.hide(i); cones.hide(i); discs.hide(i); } }));
  return { group, loose, setNight(n: number) { lamp.emissiveIntensity = n * 6; discs.setNight(n); cones.group.visible = n > 0.05; }, update: (x: number, z: number) => { posts.update(x, z); lenses.update(x, z); discs.update(x, z); cones.update(x, z); } };
}

