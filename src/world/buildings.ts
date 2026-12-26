import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Vec2 } from '../core/math';
import type { CollisionWorld } from './collision';
import { swarm, type Swarm } from './instances';
import type { HeightField } from './heightField';
import type { Building, BuildingKind, Plot } from './mapData';
import { facadeMaterial, surface, type Facade } from './surfaces';
import { domeGeometry, drumGeometry, finialGeometry, minaretGeometry, mosqueTrim } from './landmarks/mosques';
import { createTown } from './town';

const CHUNK = 320, FLOOR = 3.5, PARAPET = 0.8, BAY = 4.2, AC_SHARE = 0.6;
const FACADE: Record<BuildingKind, Facade> = { villa: 'villa', mosque: 'villa', civic: 'campus', campus: 'campus', roof: 'warehouse', shed: 'warehouse', warehouse: 'warehouse', mud: 'mud', shop: 'villa', old: 'villa' };
const TINTS: Record<Facade, string[]> = {
  villa: ['#f3ecdf', '#efe2c8', '#e6d5b4', '#f7f3ea', '#e9d3bd', '#dcc7a2', '#f0dfd2'],
  campus: ['#ece3d2', '#e4d8c2', '#f0eadf'], warehouse: ['#dcd8cf', '#cfcac0', '#e6e1d6'], mud: ['#bdb09b', '#ab9d87', '#c9bda8', '#a29480'],
};

function buildingGeometry(b: Building, field: HeightField, tint: THREE.Color, seed: number) {
  const heights = b.p.map(([x, z]) => field.at(x, z)), ground = heights.reduce((a, h) => a + h, 0) / heights.length, base = Math.min(...heights) - 1, top = Math.max(...heights) + b.h;
  const roofY = top - PARAPET, floors = Math.max(1, Math.round((roofY - ground) / FLOOR)), pos: number[] = [], uv: number[] = [], col: number[] = [], wall: number[] = [];
  const area = b.p.reduce((s, [x, z], i) => { const [a, c] = b.p[(i + 1) % b.p.length]; return s + x * c - a * z; }, 0);
  const ring = area > 0 ? [...b.p].reverse() : b.p;
  const put = (x: number, y: number, z: number, u: number, bay: number, plain: boolean) => { pos.push(x, y, z); uv.push(u, ((y - ground) / (roofY - ground)) * floors); col.push(tint.r, tint.g, tint.b); wall.push(plain ? -1 : seed, y - ground, bay, 0); };
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), bays = Math.max(1, Math.round(len / BAY)), bay = len / bays, from = i * 7;
    for (const [y0, y1, plain] of [[base, roofY, len < 1.8], [roofY, top, true]] as const) {
      const at = (c: Vec2, y: number, u: number) => put(c[0], y, c[1], u, bay, plain), a = from, c = from + bays;
      at(p, y0, a); at(q, y0, c); at(q, y1, c); at(p, y0, a); at(q, y1, c); at(p, y1, a);
    }
  });
  for (const tri of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const [a, c, d] = tri.map((i) => ring[i]), up = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]) < 0;
    for (const [x, z] of up ? [a, c, d] : [a, d, c]) put(x, roofY, z, 0, 1, true);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['wall', wall, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.computeVertexNormals();
  return { g, top, ground };
}

function longestWall(p: readonly Vec2[]) {
  let best = 0, len = 0;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > len) { len = l; best = i; } });
  return [p[best], p[(best + 1) % p.length]] as const;
}

export interface NightLights { setNight(amount: number): void }

export function createBuildings(buildings: readonly Building[], plots: readonly Plot[], field: HeightField, world: CollisionWorld): Pick<Swarm, 'group' | 'update'> & NightLights & Pick<ReturnType<typeof createTown>, 'parked' | 'loose' | 'trees'> {
  const group = new THREE.Group(), rnd = createRng(12), chunks = new Map<string, THREE.BufferGeometry[]>(), materials = {} as Record<Facade, THREE.MeshStandardMaterial>;
  const night = { value: 0 };
  for (const f of ['villa', 'campus', 'warehouse', 'mud'] as const) materials[f] = facadeMaterial(f, night);
  const doors: THREE.Matrix4[] = [], oldFronts: THREE.Matrix4[] = [], tanks: THREE.Matrix4[] = [], domes: THREE.Matrix4[] = [], minarets: THREE.Matrix4[] = [], finials: THREE.Matrix4[] = [], trims: THREE.BufferGeometry[] = [], coolers: THREE.Matrix4[] = [], m = new THREE.Matrix4(), quat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const b of buildings) {
    if (b.i !== undefined) continue; // houses and shops on plots are built by the town
    const facade = FACADE[b.k], tint = new THREE.Color(TINTS[facade][Math.floor(rnd() * TINTS[facade].length)]);
    if (b.k === 'mosque') tint.set('#faf6ec');
    const { g, top, ground } = buildingGeometry(b, field, tint, rnd()), cx = b.p.reduce((s, p) => s + p[0], 0) / b.p.length, cz = b.p.reduce((s, p) => s + p[1], 0) / b.p.length;
    const key = `${facade}|${Math.floor(cx / CHUNK)}|${Math.floor(cz / CHUNK)}`;
    chunks.set(key, [...(chunks.get(key) ?? []), g]);
    world.addPolygon(b.p, top);
    const [p, q] = longestWall(b.p), len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (b.k === 'villa' || b.k === 'mud') {
      const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
      quat.setFromAxisAngle(up, -Math.atan2(q[1] - p[1], q[0] - p[0]));
      if (b.k === 'mud') oldFronts.push(m.compose(new THREE.Vector3(x, field.at(x, z), z), quat, new THREE.Vector3(1, 1, 1)).clone());
      else doors.push(m.compose(new THREE.Vector3(x, field.at(x, z) + 1.15, z), quat, new THREE.Vector3(1.1, 1, 1)).clone());
    }
    if (b.k === 'villa' || b.k === 'civic' || b.k === 'campus') b.p.forEach((a, i) => {
      const c = b.p[(i + 1) % b.p.length], wall = Math.hypot(c[0] - a[0], c[1] - a[1]), bays = Math.max(1, Math.round(wall / BAY));
      if (wall < 4 || rnd() > AC_SHARE) return;
      // Split units hang between two windows, a little off the wall on its outer side.
      const t = bays > 2 && bays % 2 ? (rnd() < 0.5 ? 1 : bays - 1) / bays : 0.1 + 0.3 / wall, dx = (c[0] - a[0]) / wall, dz = (c[1] - a[1]) / wall, x = a[0] + dx * wall * t, z = a[1] + dz * wall * t, side = (x - cx) * -dz + (z - cz) * dx > 0 ? 1 : -1;
      quat.setFromAxisAngle(up, Math.atan2(-dz * side, dx * side));
      coolers.push(m.compose(new THREE.Vector3(x - dz * side * 0.24, ground + 2.95 + (rnd() < 0.4 && top - ground > 7 ? FLOOR : 0), z + dx * side * 0.24), quat, new THREE.Vector3(1, 1, 1)).clone());
    });
    if (b.k === 'villa' && len > 9) tanks.push(m.makeTranslation(cx + rnd() * 4 - 2, top + 0.2, cz + rnd() * 4 - 2).clone());
    if (b.k === 'mosque') {
      const r = Math.min(5.5, len * 0.22), corner = b.p[0], away = Math.hypot(corner[0] - cx, corner[1] - cz), base: Vec2 = [corner[0] - ((corner[0] - cx) / away) * 1.9, corner[1] - ((corner[1] - cz) / away) * 1.9];
      domes.push(m.compose(new THREE.Vector3(cx, top + r * 0.35, cz), new THREE.Quaternion(), new THREE.Vector3(r, r, r)).clone());
      minarets.push(m.makeTranslation(base[0], ground, base[1]).clone()); trims.push(mosqueTrim(b.p, ground, top));
      for (const [x, y, z, size] of [[cx, top + r * 1.75, cz, 1.8], [base[0], ground + 23.5, base[1], 1.3]]) finials.push(m.makeScale(size, size, size).setPosition(x, y, z).clone());
    }
  }
  for (const [key, parts] of chunks) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), materials[key.split('|')[0] as Facade]);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((x, i) => mesh.setMatrixAt(i, x));
    mesh.castShadow = true; mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  const swarms: Swarm[] = [], near = (...args: Parameters<typeof swarm>) => { const s = swarm(...args); swarms.push(s); group.add(s.group); };
  const doorColors = ['#5b3a22', '#7a4a28', '#8b1f24', '#2f5d57', '#3d3d42'];
  near(new THREE.BoxGeometry(1.3, 2.3, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.6 }), doors, 380, { color: () => new THREE.Color(doorColors[Math.floor(rnd() * doorColors.length)]) });
  // Old quarter: a low painted door in a white plaster frame, and palm trunks that carry the upper floor poking out of the wall.
  const oldColors = ['#2f8c8a', '#2f8c8a', '#3f7f9c', '#4d7a4a', '#6b4326'];
  near(new THREE.BoxGeometry(1.05, 1.85, 0.22).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ roughness: 0.75 }), oldFronts, 260, { color: () => new THREE.Color(oldColors[Math.floor(rnd() * oldColors.length)]) });
  near(new THREE.BoxGeometry(1.55, 2.3, 0.14).translate(0, 1, 0), surface('plaster', '#e9dfcc', 2), oldFronts, 260);
  near(mergeGeometries(Array.from({ length: 7 }, (_, i) => new THREE.CylinderGeometry(0.075, 0.085, 0.9, 7).rotateX(Math.PI / 2).translate((i - 3) * 0.72, 3.05, 0))), new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 0.95 }), oldFronts, 200);
  const unit = mergeGeometries([new THREE.BoxGeometry(0.86, 0.6, 0.32), new THREE.CylinderGeometry(0.23, 0.23, 0.02, 20).rotateX(Math.PI / 2).translate(-0.14, 0, 0.17), new THREE.BoxGeometry(0.04, 0.05, 0.5).translate(-0.3, -0.33, -0.02), new THREE.BoxGeometry(0.04, 0.05, 0.5).translate(0.3, -0.33, -0.02), new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6).translate(0.46, -0.9, -0.16)]);
  near(unit, new THREE.MeshStandardMaterial({ color: '#d9d6cd', roughness: 0.55 }), coolers, 190);
  near(new THREE.CylinderGeometry(0.7, 0.7, 1.6, 18), new THREE.MeshStandardMaterial({ color: '#e8e8e4', roughness: 0.7 }), tanks, 520, { cell: 180 });
  const white = surface('plaster', '#f4eee0', 2.4), brass = new THREE.MeshStandardMaterial({ color: '#c79a3c', metalness: 0.9, roughness: 0.3 });
  instanced(domeGeometry(), new THREE.MeshStandardMaterial({ color: '#2f7d74', roughness: 0.3, metalness: 0.15 }), domes); instanced(drumGeometry(), white, domes); instanced(minaretGeometry(), white, minarets); instanced(finialGeometry(), brass, finials);
  if (trims.length) { const trim = new THREE.Mesh(mergeGeometries(trims), white); trim.castShadow = trim.receiveShadow = true; group.add(trim); }
  const town = createTown(plots, field, world, materials.villa); group.add(town.group);
  return { group, parked: town.parked, loose: town.loose, trees: town.trees, setNight: (n) => { night.value = n; town.setNight(n); }, update: (x, z) => { town.update(x, z); for (const s of swarms) s.update(x, z); } };
}
