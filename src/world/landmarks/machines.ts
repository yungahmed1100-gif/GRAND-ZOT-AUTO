import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake } from '../bake';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { box, cylinder, Site, standard } from '../kit';
import type { RoadGraph } from '../roadGraph';
import { mesh } from './shapes';

const rubber = standard('#161616'), glass = standard('#10181c', { roughness: 0.08 }), grey = standard('#4d4f50', { metalness: 0.4, roughness: 0.6 });
const wheel = (r: number, w: number, x: number, z: number): THREE.Object3D[] => [mesh(new THREE.CylinderGeometry(r, r, w, 20).rotateZ(Math.PI / 2).translate(x, r, z), rubber), mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.02, 14).rotateZ(Math.PI / 2).translate(x, r, z), grey)];

/** A tracked excavator with its bucket resting on the ground. */
function digger(g: THREE.Group, x: number, z: number, turn: number) {
  const o = new THREE.Group(), yellow = standard('#c98a12', { roughness: 0.5, metalness: 0.2 }); o.position.set(x, 0, z); o.rotation.y = turn;
  for (const s of [-1, 1]) o.add(mesh(new THREE.CapsuleGeometry(0.42, 2.7, 6, 14).rotateX(Math.PI / 2).scale(0.62, 1, 1).translate(s * 1.05, 0.45, 0), rubber));
  o.add(box(1.7, 0.4, 2, grey, 0, 0.6, 0), box(2.5, 1.05, 2.6, yellow, 0, 1, -0.6), box(1, 1.6, 1.5, yellow, -0.72, 1, 0.7), box(1.04, 0.9, 1.2, glass, -0.72, 1.6, 0.75), box(2.4, 0.9, 0.7, grey, 0, 1.05, -2));
  const arm = (y0: number, z0: number, y1: number, z1: number, w: number) => { const len = Math.hypot(y1 - y0, z1 - z0), a = mesh(new THREE.BoxGeometry(0.34, w, len), yellow); a.position.set(0.35, (y0 + y1) / 2, (z0 + z1) / 2); a.rotation.x = -Math.atan2(y1 - y0, z1 - z0); o.add(a); };
  arm(1.5, 0.6, 4, 2.6, 0.55); arm(4, 2.6, 3.2, 4.4, 0.5); arm(3.4, 4.3, 0.9, 5, 0.36); o.add(box(1, 0.75, 0.7, grey, 0.35, 0.1, 4.8)); g.add(o);
}
/** A tipper truck, the kind that is always parked near the station. */
function truck(g: THREE.Group, x: number, z: number, turn: number, tint: string) {
  const o = new THREE.Group(), paint = standard(tint, { roughness: 0.42 }), bed = standard('#8b8f90', { roughness: 0.6, metalness: 0.3 }); o.position.set(x, 0, z); o.rotation.y = turn;
  o.add(box(2.4, 2.1, 1.9, paint, 0, 0.95, 3), box(2.2, 0.95, 0.06, glass, 0, 1.95, 3.97), box(2.44, 0.7, 1, glass, 0, 2, 3.1), box(2.42, 0.4, 0.3, grey, 0, 0.55, 3.95), box(1, 0.35, 7.2, grey, 0, 0.75, 0), box(2.5, 0.12, 5, bed, 0, 1.2, -0.9), box(2.5, 1.2, 0.1, bed, 0, 1.3, 1.6), box(2.5, 1.2, 0.1, bed, 0, 1.3, -3.4));
  for (const s of [-1, 1]) { o.add(box(0.1, 1.2, 5, bed, s * 1.22, 1.3, -0.9)); for (let i = 0; i < 5; i++) o.add(box(0.1, 1.2, 0.12, bed, s * 1.3, 1.3, -3 + i * 1.05)); for (const wz of [2.8, -1.6, -2.75]) o.add(...wheel(0.5, 0.34, s * 1.05, wz)); }
  g.add(o);
}

/** Diggers and tippers on the open ground across from the petrol station, as in the real yard. */
export function machineYard(x: number, z: number, field: HeightField, world: CollisionWorld, graph: RoadGraph): THREE.Group {
  const p = graph.snap(x, z), s = new Site(x, z, Math.atan2(p.x - x, p.z - z), field, world), g = s.group;
  const spots = [[-15, 0, 0.3, 'red'], [-9, -3, -0.4, 'dig'], [-3, 1, 0.2, 'white'], [3, -3, 2.6, 'dig'], [9, 0, 0.1, 'white'], [15, -2, 0.9, 'dig']] as const;
  for (const [lx, lz, turn, kind] of spots) {
    const [a, b] = s.toWorld(lx, lz), near = graph.snap(a, b); if (near.distance < 8 || world.resolve(a, b, 3).hit) continue;
    const holder = new THREE.Group(); holder.position.y = field.at(a, b) - g.position.y; g.add(holder);
    if (kind === 'dig') digger(holder, lx, lz, turn); else truck(holder, lx, lz, turn, kind === 'red' ? '#8f1f1c' : '#dcdcd6'); s.solid(lx, lz, 2.9, 7.4);
  }
  bake(g);
  return g;
}

/** The giant basket of dates on its plinth beside the falaj junction. */
export function dateBasket(x: number, z: number, field: HeightField, world: CollisionWorld): THREE.Group {
  const s = new Site(x, z, 0.2, field, world), g = s.group, stone = standard('#b39a7c'), palm = standard('#c8ab78', { roughness: 0.95 }), rope = standard('#8d6d42'), dates: THREE.BufferGeometry[] = [];
  g.add(box(1.7, 0.55, 1.7, stone, 0, 0, 0), box(1.5, 0.1, 1.5, stone, 0, 0.55, 0), cylinder(0.42, 0.62, 0.65, palm, 0, 0.65, 0, 28));
  for (let i = 0; i < 9; i++) { const y = 1.25 + i * 0.085, r = 0.72 + i * 0.035; g.add(mesh(new THREE.TorusGeometry(r, 0.055, 6, 40).rotateX(Math.PI / 2).translate(0, y, 0), i % 3 === 1 ? rope : palm)); }
  g.add(cylinder(1, 0.7, 0.7, palm, 0, 1.24, 0, 36));
  for (let i = 0; i < 240; i++) { const a = i * 2.39996, r = Math.sqrt(i / 240) * 0.98; dates.push(new THREE.SphereGeometry(0.085, 6, 5).scale(1, 0.8, 1.5).rotateY(a * 3).translate(Math.cos(a) * r, 1.98 + (1 - r * r) * 0.42, Math.sin(a) * r)); }
  g.add(mesh(mergeGeometries(dates), standard('#7c2f20', { roughness: 0.38 }))); s.solid(0, 0, 1.8, 1.8);
  bake(g);
  return g;
}
