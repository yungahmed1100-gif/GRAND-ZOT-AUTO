import * as THREE from 'three';
import { closestOnSegment } from '../core/math';
import { bake } from './bake';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { box, cylinder, sign, Site, standard } from './kit';
import type { MapData } from './mapData';
import type { RoadGraph } from './roadGraph';
import { swarm } from './instances';
import { ribbon } from './terrain';
import { ranged } from './town/builder';
import { lampGeometry } from './town/streets';

const PLASTER = '#e0c096', SIGN_RANGE = 240;

function crenels(g: THREE.Group, material: THREE.Material, length: number, y: number, x: number, z: number, alongX: boolean) {
  const count = Math.floor(length / 1.1), geo = new THREE.CapsuleGeometry(0.3, 0.45, 3, 8).scale(1, 1, 0.55), mesh = new THREE.InstancedMesh(geo, material, count), m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) { const o = (i + 0.5) * 1.1 - length / 2; m.makeRotationY(alongX ? 0 : Math.PI / 2); m.setPosition(x + (alongX ? o : 0), y + 0.25, z + (alongX ? 0 : o)); mesh.setMatrixAt(i, m); }
  mesh.castShadow = true; g.add(mesh);
}

function castle(field: HeightField, world: CollisionWorld) {
  const s = new Site(-946, -1376, -Math.PI / 2 + 0.1, field, world), m = standard(PLASTER), g = s.group, dark = standard('#4b3524'), W = 74, D = 68;
  // Front wall with a gate opening, then the other three sides.
  for (const x of [-1, 1]) s.wall((W - 6) / 2, 4.6, 0.9, m, x * (W + 6) / 4, D / 2, -3);
  s.wall(W, 4.6, 0.9, m, 0, -D / 2, -3); s.wall(0.9, 4.6, D, m, -W / 2, 0, -3); s.wall(0.9, 4.6, D, m, W / 2, 0, -3);
  crenels(g, m, W, 4.6, 0, D / 2, true); crenels(g, m, W, 4.6, 0, -D / 2, true); crenels(g, m, D, 4.6, -W / 2, 0, false); crenels(g, m, D, 4.6, W / 2, 0, false);
  g.add(box(6.4, 1.2, 1, m, 0, 3.6, D / 2));
  s.wall(26, 10, 18, m, 6, -14, -3); crenels(g, m, 26, 10, 6, -5.2, true); crenels(g, m, 18, 10, -6.8, -14, false); crenels(g, m, 18, 10, 18.8, -14, false);
  for (let i = 0; i < 6; i++) g.add(box(0.8, 1.4, 0.2, dark, -4 + i * 4, 6, -4.95));
  g.add(box(2.6, 3.4, 0.2, standard('#5b3a22'), 6, 0, -4.95));
  g.add(cylinder(4, 4.5, 17, m, -9, -3, -7)); s.pillar(-9, -7, 4.6);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; g.add(box(0.8, 0.9, 0.5, m, -9 + Math.cos(a) * 3.8, 14, -7 + Math.sin(a) * 3.8)); }
  g.add(sign('حصن بيت الرديدة', 7, 1.4, '#5b3a22', '#ffe6bd', 11, 2.6, D / 2 + 0.6), ...flag(16, D / 2 + 5));
  return s;
}

function flag(x: number, z: number) {
  const pole = cylinder(0.06, 0.08, 9, standard('#d8d8d8', { metalness: 0.6 }), x, 0, z, 8);
  const strip = (c: string, y: number) => box(2, 0.42, 0.04, standard(c), x + 1.6, y, z);
  return [pole, strip('#f5f5f5', 8.4), strip('#c8102e', 7.98), strip('#0b7a3b', 7.56), box(0.6, 1.26, 0.05, standard('#c8102e'), x + 0.32, 7.56, z)];
}

function campusGate(field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const p = graph.snap(-399, -53), s = new Site(p.x, p.z, p.heading, field, world), m = standard('#cfa98c'), g = s.group;
  for (const x of [-1, 1]) { s.wall(5, 6, 5, m, x * 7.5, 0); crenels(g, m, 5, 6, x * 7.5, 2.4, true); s.wall(9, 2.6, 0.5, m, x * 14.5, 0); g.add(cylinder(1.4, 1.6, 8.5, m, x * 5.6, 0, 2.2)); s.pillar(x * 5.6, 2.2, 1.6); }
  g.add(box(10.4, 1.7, 4, m, 0, 5.8, 0)); crenels(g, m, 10, 7.5, 0, 2, true);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 24, 12, 0, 7, 0, Math.PI / 2), standard('#d8b698')); dome.position.set(0, 7.5, 0); g.add(dome);
  g.add(sign('جامعة نزوى', 7.4, 1.4, '#0f4c5c', '#fff3d6', 0, 6.65, 2.1), sign('جامعة نزوى', 7.4, 1.4, '#0f4c5c', '#fff3d6', 0, 6.65, -2.1));
  return s;
}

function karakShop(field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const x = -1015, z = -1121, p = graph.snap(x, z), s = new Site(x, z, Math.atan2(p.x - x, p.z - z), field, world), g = s.group;
  s.wall(10, 3.8, 6, standard('#f3e2c4'), 0, -2);
  g.add(sign('كرك ٧٧', 8, 1.5, '#c8451b', '#fff0c2', 0, 3.3, 1.15), box(3.4, 1.3, 0.1, standard('#2f3e46', { roughness: 0.2 }), -2, 1.1, 1.05), box(3.8, 0.12, 0.7, standard('#5b3a22'), -2, 1, 1.35), box(1.2, 2.2, 0.1, standard('#5b3a22'), 3, 0, 1.05));
  const awning = box(9.4, 0.08, 2.4, standard('#c8451b'), 0, 2.55, 2.1); awning.rotation.x = 0.16; g.add(awning);
  for (const tx of [-5, 5.5]) { g.add(cylinder(0.6, 0.6, 0.06, standard('#efe9dc'), tx, 0.72, 4.4), cylinder(0.05, 0.05, 0.72, standard('#444'), tx, 0, 4.4, 8)); s.pillar(tx, 4.4, 0.6); for (const c of [-1, 1]) g.add(box(0.42, 0.45, 0.42, standard('#c4212b'), tx + c, 0, 4.4)); }
  return s;
}

function fuelStation(field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const x = -717, z = -510, p = graph.snap(x, z), s = new Site(x, z, Math.atan2(p.x - x, p.z - z), field, world), g = s.group, white = standard('#f4f4f1'), accent = standard('#1f8a4c');
  g.add(box(18, 0.9, 9, white, 0, 5, 0), box(18.2, 0.35, 9.2, accent, 0, 5.2, 0));
  for (const a of [-6, 6]) { g.add(cylinder(0.25, 0.25, 5, white, a, 0, 0, 10), box(0.8, 1.7, 0.6, accent, a + 1.2, 0, 0)); s.pillar(a, 0, 0.4); s.solid(a + 1.2, 0, 0.8, 0.6); }
  s.wall(20, 4.4, 7, standard('#e9e3d6'), 0, -13);
  for (const a of [-6, 0]) g.add(box(4.6, 3.3, 0.1, standard('#8b939b', { metalness: 0.5, roughness: 0.4 }), a, 0, -9.45));
  g.add(sign('ورشة الأسطورة للسيارات', 9, 1, '#1d2b38', '#ffcf5c', -3, 3.9, -9.35), sign('بترول', 3, 0.8, '#1f8a4c', '#fff', 0, 5.45, 4.65));
  return s;
}

function watchtower(x: number, z: number, field: HeightField, world: CollisionWorld) {
  const s = new Site(x, z, 0.4, field, world), m = standard('#b98f62');
  s.group.add(cylinder(3, 3.6, 13, m, 0, -4, 0)); s.pillar(0, 0, 3.6);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; s.group.add(box(0.9, 0.9, 0.5, m, Math.cos(a) * 2.7, 9, Math.sin(a) * 2.7)); }
  return s;
}

/** Is this spot on the tarmac of any road, including ones that merely cross here? */
const onRoad = (map: MapData, x: number, z: number, margin: number) => map.roads.some((r) => r.d && r.p.some((a, i) => {
  if (!i) return false;
  const [px, pz] = closestOnSegment(x, z, r.p[i - 1], a);
  return Math.hypot(px - x, pz - z) < r.w / 2 + margin;
}));

function streetFurniture(map: MapData, field: HeightField, world: CollisionWorld) {
  const lights: THREE.Matrix4[] = [], poles: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const r of map.roads) {
    const lit = r.k === 'primary', powered = r.k === 'residential' && r.p.some(([x, z]) => Math.hypot(x, z) < 130);
    if (!lit && !powered) continue;
    let left = 10;
    for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (; left < len; left += 42) {
        const off = r.w / 2 + (powered ? 5 : 1.6), x = ax + dx * left + dz * off, z = az + dz * left - dx * off;
        if (world.resolve(x, z, 0.5).hit || onRoad(map, x, z, 1)) continue;
        q.setFromAxisAngle(up, Math.atan2(-dz, dx));
        (lit ? lights : poles).push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), q, one));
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
  const group = new THREE.Group(), put = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => { const mesh = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.computeBoundingSphere(); group.add(mesh); };
  const steel = standard('#9a9da0', { metalness: 0.5, roughness: 0.5 }), lamp = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd08a', emissiveIntensity: 0 });
  const shape = lampGeometry(), posts = swarm(shape.pole, steel, lights, 420, { cell: 160, shadow: true }), lenses = swarm(shape.lens, lamp, lights, 900, { cell: 320 }); group.add(posts.group, lenses.group);
  put(new THREE.CylinderGeometry(0.11, 0.16, 8, 7).translate(0, 4, 0), standard('#6b4f36'), poles); put(new THREE.BoxGeometry(0.12, 0.12, 1.8).translate(0, 7.6, 0), standard('#6b4f36'), poles);
  const wire: number[] = [];
  for (let i = 0; i + 1 < poles.length; i++) for (const o of [-0.8, 0, 0.8]) {
    const a = new THREE.Vector3(0, 7.7, o).applyMatrix4(poles[i]), b = new THREE.Vector3(0, 7.7, o).applyMatrix4(poles[i + 1]);
    if (a.distanceTo(b) > 60) continue;
    for (let s = 0; s < 8; s++) for (const t of [s / 8, (s + 1) / 8]) { const p = a.clone().lerp(b, t); wire.push(p.x, p.y - Math.sin(t * Math.PI) * 0.9, p.z); }
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ color: '#1d1a18' })));
  return { group, lamp, update: (x: number, z: number) => { posts.update(x, z); lenses.update(x, z); } };
}

const SIGNED = new Set(['cafe', 'restaurant', 'fast_food', 'bank', 'school', 'hospital', 'place_of_worship', 'hotel']);

function placeSigns(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph) {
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

export function createLandmarks(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const group = new THREE.Group(), sites = { castle: castle(field, world), gate: campusGate(field, world, graph), karak: karakShop(field, world, graph), fuel: fuelStation(field, world, graph) };
  for (const s of [...Object.values(sites), watchtower(-560, -960, field, world), watchtower(-120, -1490, field, world)]) { bake(s.group); group.add(s.group); }
  const furniture = streetFurniture(map, field, world), names = placeSigns(map, field, world, graph), readable = ranged(names.children.map((object) => ({ object, x: object.position.x, z: object.position.z, range: SIGN_RANGE }))), water = new THREE.MeshStandardMaterial({ color: '#3fa7a0', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 }), rim = standard('#a98a62', { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 });
  for (const f of map.falaj) group.add(new THREE.Mesh(ribbon(f, 2, field, 0.12), rim), new THREE.Mesh(ribbon(f, 1.1, field, 0.17), water));
  group.add(furniture.group, names);
  return { group, sites, update: (x: number, z: number) => { furniture.update(x, z); readable(x, z); }, setNight: (n: number) => { furniture.lamp.emissiveIntensity = n * 6; } };
}
