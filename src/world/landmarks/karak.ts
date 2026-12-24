import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake } from '../bake';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import type { Seat } from '../instances';
import { box, cylinder, sign, Site, standard } from '../kit';
import { plasticChair } from '../props';
import type { RoadGraph } from '../roadGraph';
import { surface } from '../surfaces';
import { mesh } from './shapes';

export interface Lit { setNight(n: number): void }

/** How far in front of the shop the light poles stand: clear of cars that stop and turn round. */
const POLES = 5.1;
/** كرك ٧٧: an open-fronted tea shop with its kettles on the counter, tables on the pavement and a string of bulbs. */
export function karakShop(field: HeightField, world: CollisionWorld, graph: RoadGraph): Site & Lit & { seats: Seat[] } {
  const x = -1015, z = -1121, p = graph.snap(x, z), s = new Site(x, z, Math.atan2(p.x - x, p.z - z), field, world), g = s.group;
  const cream = surface('plaster', '#f0e0c2', 2.4), tile = standard('#b8422a', { roughness: 0.35 }), wood = standard('#5b3a22', { roughness: 0.65 }), steel = standard('#c9ccce', { metalness: 0.9, roughness: 0.22 }), paper = standard('#f4efe2'), floor = surface('plaster', '#b9ae9c', 3), glow = new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: '#ffc873', emissiveIntensity: 0.6 }), inside = new THREE.MeshStandardMaterial({ color: '#d9b98a', emissive: '#ffb45c', emissiveIntensity: 0.12, roughness: 0.9 });
  // Shell: back, sides, a wing wall by the door, and a deep lintel for the sign.
  s.wall(10, 4.1, 0.25, cream, 0, -5); s.wall(0.25, 4.1, 6, cream, -4.9, -2); s.wall(0.25, 4.1, 6, cream, 4.9, -2); s.solid(-1, 0.75, 7.6, 0.8); s.wall(1.1, 4.1, 0.3, cream, 4.4, 0.95);
  g.add(box(10.4, 0.3, 6.5, cream, 0, 3.95, -2), box(10.2, 1.5, 0.3, cream, 0, 2.7, 0.98), box(12.4, 0.16, 11, floor, 0, -0.1, 1), box(9.5, 2.8, 0.05, inside, 0, 0.05, -4.84));
  g.add(sign('كرك ٧٧', 8.4, 1.5, '#b8371a', '#fff0c2', 0, 3.5, 1.2));
  // Counter with the kettles, stacked cups and the card reader nobody uses.
  g.add(box(7.4, 1.02, 0.7, tile, -1, 0, 0.75), box(7.7, 0.07, 0.95, steel, -1, 1.02, 0.78));
  const kettle = new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.19, 0.05], [0.15, 0.24], [0.06, 0.32], [0.05, 0.36], [0, 0.38]].map(([r, y]) => new THREE.Vector2(r, y)), 18), spout = new THREE.CylinderGeometry(0.018, 0.03, 0.22, 8).rotateZ(-0.8).translate(0.21, 0.19, 0), grip = new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI).translate(0, 0.34, 0), pot = mergeGeometries([kettle, spout, grip]);
  for (const [kx, size] of [[-3.8, 1.5], [-3.2, 1.2], [-2.7, 1]]) g.add(mesh(pot.clone().scale(size, size, size).translate(kx, 1.09, 0.7), steel));
  for (let i = 0; i < 6; i++) g.add(cylinder(0.045, 0.035, 0.34, paper, -1.9 + i * 0.13, 1.09, 0.62, 10));
  g.add(box(0.5, 0.36, 0.34, standard('#26282b'), 1.6, 1.09, 0.7), box(1.2, 0.5, 0.45, new THREE.MeshPhysicalMaterial({ color: '#cfe0e4', roughness: 0.05, transparent: true, opacity: 0.35 }), 0.2, 1.09, 0.75)); for (let i = 0; i < 8; i++) g.add(cylinder(0.07, 0.07, 0.05, standard('#c98a3c'), -0.25 + (i % 4) * 0.28, 1.12 + Math.floor(i / 4) * 0.18, 0.75, 10));
  // Shelves of tins, a fridge and a menu board.
  for (const y of [1.5, 2.05]) { g.add(box(5.6, 0.05, 0.35, wood, -1.6, y, -4.6)); for (let i = 0; i < 16; i++) g.add(box(0.2, 0.26, 0.2, standard(['#a53327', '#d8a53a', '#2f6d5a', '#315b85'][i % 4]), -4.2 + i * 0.34, y + 0.05, -4.6)); }
  g.add(box(0.95, 2, 0.75, standard('#e8ebec', { roughness: 0.3 }), 3, 0, -4.4), box(0.8, 1.6, 0.03, standard('#1b3c4b', { roughness: 0.05 }), 3, 0.25, -4.01), box(1.3, 0.85, 0.05, standard('#20352b'), 4.35, 1.4, 1.13));
  const menu = sign('كرك · خبز رخال · كرك ثاني', 1.24, 0.8, '#20352b', '#f3e9d2', 4.35, 1.82, 1.17); g.add(menu);
  // Striped awning on two posts.
  for (let i = 0; i < 12; i++) { const strip = box(0.8, 0.05, 3, i % 2 ? paper : tile, -4.4 + i * 0.8, 2.62, 2.55); strip.rotation.x = 0.17; g.add(strip); }
  for (const px of [-4.6, 4.6]) { g.add(cylinder(0.045, 0.045, 2.42, steel, px, 0, 3.95, 10)); s.pillar(px, 3.95, 0.1); }
  for (const [tx, tz, tint] of [[-5, 4.8, '#f1efe9'], [5.4, 4.6, '#b3262b'], [-5.3, 1.6, '#f1efe9']] as const) {
    g.add(cylinder(0.5, 0.5, 0.04, paper, tx, 0.72, tz, 24), cylinder(0.05, 0.05, 0.72, steel, tx, 0, tz, 8), cylinder(0.26, 0.28, 0.03, steel, tx, 0, tz, 16), cylinder(0.035, 0.028, 0.09, paper, tx + 0.15, 0.76, tz - 0.1, 8), cylinder(0.035, 0.028, 0.09, paper, tx - 0.2, 0.76, tz + 0.12, 8)); s.pillar(tx, tz, 0.5);
    for (const [cx, turn] of [[-0.95, Math.PI / 2], [0.95, -Math.PI / 2]] as const) { const chair = plasticChair(tint); chair.position.set(tx + cx, 0.06, tz); chair.rotation.y = turn; g.add(chair); }
  }
  for (const gx of [-5.35, -5.7]) g.add(cylinder(0.17, 0.17, 0.85, standard('#8c2f24', { roughness: 0.5 }), gx, 0.05, -1.2, 14), cylinder(0.08, 0.12, 0.14, steel, gx, 0.9, -1.2, 10));
  // Bulbs hang between the shop front and the two outer poles.
  const bulbs: THREE.BufferGeometry[] = [], wire: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) { g.add(cylinder(0.04, 0.05, 3.4, wood, side * 6.2, 0, POLES, 8)); s.pillar(side * 6.2, POLES, 0.12); }
  for (const [a, b] of [[[-4.9, 3.9, 1.2], [-6.2, 3.35, POLES]], [[-6.2, 3.35, POLES], [6.2, 3.35, POLES]], [[4.9, 3.9, 1.2], [6.2, 3.35, POLES]]]) { const from = new THREE.Vector3(...(a as [number, number, number])), to = new THREE.Vector3(...(b as [number, number, number])), n = Math.round(from.distanceTo(to) / 0.75), pts = Array.from({ length: n + 1 }, (_, i) => from.clone().lerp(to, i / n).setY(THREE.MathUtils.lerp(from.y, to.y, i / n) - Math.sin((i / n) * Math.PI) * 0.35)); wire.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.008, 4)); for (const q of pts.slice(1, -1)) bulbs.push(new THREE.SphereGeometry(0.055, 8, 6).translate(q.x, q.y - 0.07, q.z)); }
  g.add(mesh(mergeGeometries(bulbs), glow), mesh(mergeGeometries(wire), standard('#1b1b1b')));
  bake(g);
  const seats = [[-5, 4.8], [5.4, 4.6], [-5.3, 1.6]].flatMap(([tx, tz]) => [[-0.95, Math.PI / 2], [0.95, -Math.PI / 2]].map(([cx, turn]): Seat => { const [x, z] = s.toWorld(tx + cx, tz); return { x, z, seat: 0.44, place: new THREE.Matrix4().makeRotationY(s.yaw + turn).setPosition(x, field.at(s.x, s.z) + 0.06, z) }; }));
  return Object.assign(s, { seats, setNight: (n: number) => { glow.emissiveIntensity = 0.6 + n * 7; inside.emissiveIntensity = 0.12 + n * 1.5; } });
}
