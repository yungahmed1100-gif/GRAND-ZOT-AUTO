import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake } from '../bake';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { box, Site, standard } from '../kit';
import type { RoadGraph } from '../roadGraph';
import { surface } from '../surfaces';
import { crest, lettering, mesh } from './shapes';

const HALF = 6.6, SPRING = 4.1, RISE = 1.9, TOP = 8.4, PIER = 5.2, DEEP = 2.6, GREEN = '#1c6b43', PANEL = 4.4, WALL = 2.5;

/** The university entrance: one wide, flattened arch across both lanes, with the name in green and an emblem on each side. */
export function campusGate(field: HeightField, world: CollisionWorld, graph: RoadGraph): Site {
  const p = graph.snap(-399, -53), s = new Site(p.x, p.z, p.heading, field, world), g = s.group, wall = surface('plaster', '#dcb9a0', 2.6), pale = surface('plaster', '#ead2bd', 2.6), iron = standard('#15161a', { metalness: 0.6, roughness: 0.45 }), wide = HALF + PIER;
  const face = new THREE.Shape(); face.moveTo(-wide, -1.5); face.lineTo(-HALF, -1.5); face.lineTo(-HALF, SPRING);
  for (let i = 1; i <= 24; i++) { const a = Math.PI - (i / 24) * Math.PI; face.lineTo(Math.cos(a) * HALF, SPRING + Math.sin(a) ** 0.75 * RISE); }
  face.lineTo(HALF, -1.5); face.lineTo(wide, -1.5); face.lineTo(wide, TOP - 0.7); face.lineTo(HALF * 0.86, TOP); face.lineTo(-HALF * 0.86, TOP); face.lineTo(-wide, TOP - 0.7); face.lineTo(-wide, -1.5);
  g.add(mesh(new THREE.ExtrudeGeometry(face, { depth: DEEP, bevelEnabled: false }).translate(0, 0, -DEEP / 2), wall));
  for (const side of [-1, 1]) { s.solid(side * (HALF + PIER / 2), 0, PIER, DEEP); for (const z of [-1, 1]) {
    const x = side * (HALF + PIER / 2), ring = mesh(new THREE.TorusGeometry(1.05, 0.12, 8, 40).translate(x, 5.4, z * (DEEP / 2 + 0.03)), standard(GREEN)), disc = mesh(new THREE.CircleGeometry(1, 40).rotateY(z > 0 ? 0 : Math.PI).translate(x, 5.4, z * (DEEP / 2 + 0.02)), pale);
    const book = mesh(mergeGeometries([-1, 1].map((k): THREE.BufferGeometry => new THREE.BoxGeometry(0.62, 0.08, 0.05).rotateZ(k * 0.35).translate(x + k * 0.32, 5.25, z * (DEEP / 2 + 0.05))).concat(new THREE.ConeGeometry(0.2, 0.75, 4).translate(x, 5.75, z * (DEEP / 2 + 0.05)))), standard(GREEN));
    const frame = [[3.7, 0.16, 0, 3.4], [3.7, 0.16, 0, 0.7], [0.16, 2.7, -1.77, 2.05], [0.16, 2.7, 1.77, 2.05]].map(([w, h, o, y]) => box(w, h, 0.14, pale, x + o, y - h / 2, z * (DEEP / 2 + 0.03)));
    g.add(ring, disc, book, ...frame);
  } }
  for (const z of [-1, 1]) { const name = lettering('جامعة نزوى', GREEN, 9, 1.7); name.position.set(0, 7.15, z * (DEEP / 2 + 0.03)); name.rotation.y = z > 0 ? 0 : Math.PI; g.add(name); g.add(mesh(crest([-HALF * 0.86, z * 1.05], [HALF * 0.86, z * 1.05], TOP, 0.95), pale), mesh(crest([-wide, z * 1.05], [-HALF * 0.9, z * 1.05], TOP - 0.62, 0.95), pale), mesh(crest([HALF * 0.9, z * 1.05], [wide, z * 1.05], TOP - 0.62, 0.95), pale)); }
  // Iron gates folded back against the piers.
  for (const side of [-1, 1]) { const bars = [new THREE.BoxGeometry(0.06, 0.08, 4), new THREE.BoxGeometry(0.06, 0.08, 4).translate(0, 2.6, 0)]; for (let i = 0; i <= 26; i++) bars.push(new THREE.BoxGeometry(0.035, 2.9, 0.035).translate(0, 1.35, -2 + i * 0.154)); g.add(mesh(mergeGeometries(bars).translate(side * (HALF - 0.2), 0.25, -DEEP / 2 - 2.1), iron)); }
  // Guard room.
  const gx = wide + 3.2; s.wall(4, 3.3, 4, wall, gx, 2.5); g.add(box(4.5, 0.2, 4.5, pale, gx, 3.3, 2.5), box(1.9, 1.1, 0.1, standard('#101b20', { roughness: 0.08 }), gx, 1.2, 4.52), box(0.1, 2.1, 0.9, standard('#4b3a2a'), gx - 2.02, 0, 2.6));
  // The boundary wall runs on in framed panels until something is in the way.
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const x = side * (wide + PANEL * (i + 0.5)) + (side > 0 ? 5.2 : 0), [a, b] = s.toWorld(x, 0), near = graph.snap(a, b); if (near.distance < 6.5 || world.resolve(a, b, 1.8).hit) break;
    const y = field.at(a, b) - g.position.y; g.add(box(PANEL, WALL + 1, 0.24, wall, x, y - 1, 0), box(PANEL + 0.02, 0.14, 0.42, pale, x, y + WALL, 0), box(0.5, WALL + 1.2, 0.46, pale, x + (side * PANEL) / 2, y - 1, 0));
    for (const z of [-0.15, 0.15]) g.add(box(PANEL - 1.3, 0.1, 0.06, pale, x, y + 0.5, z), box(PANEL - 1.3, 0.1, 0.06, pale, x, y + 1.95, z)); s.solid(x, 0, PANEL, 0.4, g.position.y + y + WALL);
  }
  bake(g);
  return s;
}
