import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Vec2 } from '../core/math';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import type { Building, BuildingKind } from './mapData';
import { facadeTexture } from './textures';

type Facade = 'villa' | 'campus' | 'warehouse' | 'mud';
const CHUNK = 320, FLOOR = 3.5, PARAPET = 0.8;
const FACADE: Record<BuildingKind, Facade> = { villa: 'villa', mosque: 'villa', civic: 'campus', campus: 'campus', roof: 'warehouse', shed: 'warehouse', warehouse: 'warehouse', mud: 'mud' };
const TINTS: Record<Facade, string[]> = {
  villa: ['#f3ecdf', '#efe2c8', '#e6d5b4', '#f7f3ea', '#e9d3bd', '#dcc7a2', '#f0dfd2'],
  campus: ['#ece3d2', '#e4d8c2', '#f0eadf'], warehouse: ['#dcd8cf', '#cfcac0', '#e6e1d6'], mud: ['#b98f62', '#a97f54', '#c49c70', '#9c744c'],
};

function buildingGeometry(b: Building, field: HeightField, tint: THREE.Color) {
  const heights = b.p.map(([x, z]) => field.at(x, z)), ground = heights.reduce((a, h) => a + h, 0) / heights.length, base = Math.min(...heights) - 1, top = Math.max(...heights) + b.h;
  const floors = Math.max(1, Math.round((top - ground) / FLOOR)), pos: number[] = [], uv: number[] = [], col: number[] = [];
  const area = b.p.reduce((s, [x, z], i) => { const [a, c] = b.p[(i + 1) % b.p.length]; return s + x * c - a * z; }, 0);
  const ring = area > 0 ? [...b.p].reverse() : b.p;
  const put = (x: number, y: number, z: number, u: number, v: number, shade: number) => { pos.push(x, y, z); uv.push(u, v); col.push(tint.r * shade, tint.g * shade, tint.b * shade); };
  const vOf = (y: number) => ((y - ground) / (top - PARAPET - ground)) * floors * 0.5;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), u = Math.max(1, Math.round(len / 4.2)) * 0.5, off = (i % 2) * 0.5, roofY = top - PARAPET;
    for (const [y0, y1, plain] of [[base, roofY, false], [roofY, top, true]] as const) {
      const v0 = plain ? 0.96 : vOf(y0), v1 = plain ? 0.99 : vOf(y1), a = off, c = plain ? off + 0.02 : off + u;
      put(p[0], y0, p[1], a, v0, 1); put(q[0], y0, q[1], c, v0, 1); put(q[0], y1, q[1], c, v1, 1);
      put(p[0], y0, p[1], a, v0, 1); put(q[0], y1, q[1], c, v1, 1); put(p[0], y1, p[1], a, v1, 1);
    }
  });
  for (const tri of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const [a, c, d] = tri.map((i) => ring[i]), up = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]) < 0;
    for (const [x, z] of up ? [a, c, d] : [a, d, c]) put(x, top - PARAPET, z, 0.02, 0.98, 0.86);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return { g, top, ground };
}

function longestWall(p: readonly Vec2[]) {
  let best = 0, len = 0;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > len) { len = l; best = i; } });
  return [p[best], p[(best + 1) % p.length]] as const;
}

export interface NightLights { setNight(amount: number): void }

export function createBuildings(buildings: readonly Building[], field: HeightField, world: CollisionWorld): { group: THREE.Group } & NightLights {
  const group = new THREE.Group(), rnd = createRng(12), chunks = new Map<string, THREE.BufferGeometry[]>(), materials = {} as Record<Facade, THREE.MeshStandardMaterial>;
  for (const f of ['villa', 'campus', 'warehouse', 'mud'] as const) materials[f] = new THREE.MeshStandardMaterial({ map: facadeTexture(f, false), emissiveMap: facadeTexture(f, true), emissive: '#ffb45e', emissiveIntensity: 0, vertexColors: true, roughness: 0.94, side: THREE.DoubleSide });
  const doors: THREE.Matrix4[] = [], tanks: THREE.Matrix4[] = [], domes: THREE.Matrix4[] = [], minarets: THREE.Matrix4[] = [], m = new THREE.Matrix4(), quat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const b of buildings) {
    const facade = FACADE[b.k], tint = new THREE.Color(TINTS[facade][Math.floor(rnd() * TINTS[facade].length)]);
    if (b.k === 'mosque') tint.set('#faf6ec');
    const { g, top, ground } = buildingGeometry(b, field, tint), cx = b.p.reduce((s, p) => s + p[0], 0) / b.p.length, cz = b.p.reduce((s, p) => s + p[1], 0) / b.p.length;
    const key = `${facade}|${Math.floor(cx / CHUNK)}|${Math.floor(cz / CHUNK)}`;
    chunks.set(key, [...(chunks.get(key) ?? []), g]);
    world.addPolygon(b.p, top);
    const [p, q] = longestWall(b.p), len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (b.k === 'villa' || b.k === 'mud') {
      const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
      quat.setFromAxisAngle(up, -Math.atan2(q[1] - p[1], q[0] - p[0]));
      doors.push(m.compose(new THREE.Vector3(x, field.at(x, z) + 1.15, z), quat, new THREE.Vector3(b.k === 'mud' ? 0.8 : 1.1, 1, 1)).clone());
    }
    if (b.k === 'villa' && len > 9) tanks.push(m.makeTranslation(cx + rnd() * 4 - 2, top + 0.2, cz + rnd() * 4 - 2).clone());
    if (b.k === 'mosque') {
      const r = Math.min(5.5, len * 0.22);
      domes.push(m.compose(new THREE.Vector3(cx, top - 0.6, cz), new THREE.Quaternion(), new THREE.Vector3(r, r * 1.15, r)).clone());
      minarets.push(m.makeTranslation(b.p[0][0], ground, b.p[0][1]).clone());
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
  const doorMesh = instanced(new THREE.BoxGeometry(1.3, 2.3, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.6 }), doors), doorColors = ['#5b3a22', '#7a4a28', '#8b1f24', '#2f5d57', '#3d3d42'];
  doors.forEach((_, i) => doorMesh.setColorAt(i, new THREE.Color(doorColors[Math.floor(rnd() * doorColors.length)])));
  instanced(new THREE.CylinderGeometry(0.7, 0.7, 1.6, 10), new THREE.MeshStandardMaterial({ color: '#e8e8e4', roughness: 0.7 }), tanks);
  instanced(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3f8f86', roughness: 0.35, metalness: 0.2 }), domes);
  const tower = mergeGeometries([new THREE.CylinderGeometry(1.1, 1.4, 17, 12).translate(0, 8.5, 0), new THREE.CylinderGeometry(1.9, 1.5, 0.8, 12).translate(0, 17, 0), new THREE.CylinderGeometry(0.85, 0.95, 4, 12).translate(0, 19.4, 0), new THREE.SphereGeometry(1.1, 12, 8).scale(1, 1.4, 1).translate(0, 22, 0)]);
  instanced(tower, new THREE.MeshStandardMaterial({ color: '#f6f0e2', roughness: 0.8 }), minarets);
  return { group, setNight: (n) => { for (const f of Object.values(materials)) f.emissiveIntensity = n * 1.3; } };
}
