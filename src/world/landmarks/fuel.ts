import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake } from '../bake';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { box, cylinder, sign, Site, standard } from '../kit';
import type { RoadGraph } from '../roadGraph';
import { surface } from '../surfaces';
import { parkedCar } from '../../entities/carModel';
import type { Lit } from './karak';
import { mesh } from './shapes';

const tyre = (): THREE.BufferGeometry => new THREE.TorusGeometry(0.26, 0.1, 8, 18).rotateX(Math.PI / 2).translate(0, 0.1, 0);

const WORKSHOP_FORWARD = 2.6;

/** The petrol station and, behind it, the workshop where the Cerato gets faster. */
export function fuelStation(field: HeightField, world: CollisionWorld, graph: RoadGraph): Site & Lit {
  const x = -717, z = -510, p = graph.snap(x, z), s = new Site(x, z, Math.atan2(p.x - x, p.z - z), field, world), g = s.group, white = standard('#eeeeea', { roughness: 0.45 }), accent = standard('#1f7a48', { roughness: 0.4 }), dark = standard('#1a1c1f', { roughness: 0.55 }), rubber = standard('#141414'), steel = standard('#a7abae', { metalness: 0.8, roughness: 0.35 }), plaster = surface('plaster', '#e6dfd0', 2.4), concrete = surface('plaster', '#b5b0a6', 3), glow = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f3f7ff', emissiveIntensity: 0.4 });
  g.add(box(18, 0.75, 9.4, white, 0, 5.1, 0), box(18.3, 0.3, 9.7, accent, 0, 5.3, 0), box(21, 0.14, 13, concrete, 0, -0.08, 0));
  for (const lx of [-6, 0, 6]) for (const lz of [-2, 2]) g.add(box(1.4, 0.04, 0.5, glow, lx, 5.07, lz));
  for (const a of [-5.5, 5.5]) {
    g.add(box(3.8, 0.2, 1.3, concrete, a, 0, 0), box(0.5, 5.1, 0.5, white, a - 1.4, 0, 0)); s.solid(a, 0, 3.8, 1.3, g.position.y + 2);
    for (const o of [0.1, 1.2]) {
      g.add(box(0.75, 1.75, 0.5, white, a + o, 0.2, 0), box(0.77, 0.4, 0.52, accent, a + o, 1.95, 0), box(0.5, 0.34, 0.54, dark, a + o, 1.45, 0));
      for (const side of [-1, 1]) { const hose = new THREE.CatmullRomCurve3([[0.39, 1.7, 0], [0.62, 1.1, 0.1], [0.55, 0.45, 0.12], [0.42, 1.1, 0.05]].map(([hx, hy, hz]) => new THREE.Vector3(a + o + side * hx, hy, hz))); g.add(mesh(new THREE.TubeGeometry(hose, 14, 0.022, 6), rubber), box(0.06, 0.22, 0.1, standard(side > 0 ? '#c62828' : '#2e7d32'), a + o + side * 0.43, 1, 0)); }
    }
    for (const b of [-2.2, 2.2]) g.add(cylinder(0.09, 0.09, 0.85, standard('#d9a514'), a + b, 0, 0, 10));
  }
  // Price board by the road.
  g.add(box(1.9, 5.2, 0.4, white, -10.6, 0, 5), box(1.95, 0.9, 0.44, accent, -10.6, 4.3, 5)); s.solid(-10.6, 5, 1.9, 0.5);
  g.add(sign('المحطة', 1.8, 0.8, '#1f7a48', '#fff', -10.6, 4.75, 5.18)); [['عادي', '٢٢٩'], ['ممتاز', '٢٣٩'], ['ديزل', '٢٥٨']].forEach(([name, price], i) => g.add(sign(`${name} ${price}`, 1.6, 0.6, '#14181b', '#ffd45c', -10.6, 3.6 - i * 0.75, 5.18)));
  g.add(sign('بترول', 3, 0.7, '#1f7a48', '#fff', 0, 5.47, 4.78));
  // Workshop: two open bays with a car up on the lift, and a shop with a glass front. It stands clear of the road behind.
  const w = new Site(...s.toWorld(0, WORKSHOP_FORWARD), s.yaw, field, world), yard = w.group;
  w.wall(20, 4.6, 0.3, plaster, 0, -16.4); for (const wx of [-9.85, -3, 3, 9.85]) w.wall(0.3, 4.6, 7, plaster, wx, -13); yard.add(box(20.4, 0.3, 7.6, plaster, 0, 4.5, -13), box(20, 1.2, 0.3, plaster, 0, 3.4, -9.6), box(20, 0.12, 8.4, concrete, 0, -0.06, -12.6));
  for (const wx of [-6.4, 0]) { const roll = box(6.2, 0.34, 0.34, steel, wx, 3.15, -9.75); yard.add(roll); for (const o of [-2.3, 2.3]) yard.add(box(0.25, 2.7, 0.35, standard('#2c5f9e'), wx + o * 0.62, 0, -13)); }
  w.solid(6.4, -9.6, 6.6, 0.3); yard.add(box(6.5, 3.3, 0.08, new THREE.MeshPhysicalMaterial({ color: '#26343a', roughness: 0.05, clearcoat: 1 }), 6.4, 0, -9.6)); for (let i = 0; i <= 4; i++) yard.add(box(0.08, 3.3, 0.14, steel, 3.2 + i * 1.6, 0, -9.58));
  const lifted = parkedCar('saloon'); if (lifted) { const at = new THREE.Matrix4().setPosition(-6.4, 1.35, -13); yard.add(mesh(lifted.paint.clone().applyMatrix4(at), new THREE.MeshPhysicalMaterial({ color: '#8c8069', roughness: 0.45, clearcoat: 0.6 }))); const rest = new THREE.Mesh(lifted.rest.clone().applyMatrix4(at), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })); yard.add(rest); w.solid(-6.4, -13, 2, 4.8); bake(g, [rest]); }
  yard.add(box(3.4, 0.9, 0.7, standard('#8e2b23', { metalness: 0.4, roughness: 0.4 }), 0, 0, -16)); for (let i = 0; i < 9; i++) yard.add(box(0.05, 0.3 + (i % 3) * 0.08, 0.03, steel, -1.4 + i * 0.35, 1.7, -16.2));
  const stacks: THREE.BufferGeometry[] = []; for (const [tx, tz, n] of [[-10.6, -9.2, 5], [-11.3, -9.5, 3], [-10.9, -8.5, 2], [2.4, -9.0, 4], [-3.2, -9.1, 3]]) { for (let i = 0; i < n; i++) stacks.push(tyre().translate(tx + (i % 2) * 0.03, i * 0.2, tz)); w.pillar(tx, tz, 0.38); } yard.add(mesh(mergeGeometries(stacks), rubber));
  for (const [bx, tint] of [[-12.2, '#1c4d86'], [-12.9, '#a5472a']] as const) { yard.add(cylinder(0.3, 0.3, 0.88, standard(tint, { metalness: 0.3, roughness: 0.55 }), bx, 0, -10.5, 16)); w.pillar(bx, -10.5, 0.32); }
  yard.add(sign('ورشة الأسطورة للسيارات', 9, 1, '#1d2b38', '#ffcf5c', -3.2, 4, -9.38), sign('بقالة المحطة', 5, 0.8, '#1f7a48', '#ffffff', 6.4, 4, -9.38));
  yard.position.set(0, 0, WORKSHOP_FORWARD); yard.rotation.set(0, 0, 0); g.add(yard);
  bake(g);
  return Object.assign(s, { setNight: (n: number) => { glow.emissiveIntensity = 0.4 + n * 9; } });
}
