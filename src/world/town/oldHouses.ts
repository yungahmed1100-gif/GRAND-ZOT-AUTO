import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import type { Plot } from '../mapData';
import { toWorld } from '../plots';
import type { BoxBuilder } from './builder';
import type { FacadeBuilder } from './facade';
import { placed, type Parts } from './villas';
import { park, type Yard } from './yards';

/** Small parts that only old houses have: arched windows with a grille, arched doorways and spouts for rain. */
export interface OldParts { windows: THREE.Matrix4[]; doors: THREE.Matrix4[]; spouts: THREE.Matrix4[] }
export const emptyOldParts = (): OldParts => ({ windows: [], doors: [], spouts: [] });
export const OLD_DOORS = ['#2f7a55', '#6b4526', '#2c6a78', '#7c2a22', '#8a5a30'];

const CLAY = ['#d6bb9c', '#cdb091', '#dccab0', '#e9dfcb', '#c9ab8e', '#efe9da'].map((c) => new THREE.Color(c));
const WALL = 3.7, RIM = 0.45, MERLON = 0.42, STEP = 0.95, PLINTH = 0.12, WINDOW_GAP = 2.7, PARKED = 0.34;
const WHITE = '#f3efe6', PANE = '#23262a', IRON = '#d8d2c4';

function arch(wide: number, tall: number, inset = 0): THREE.Shape {
  const s = new THREE.Shape(), r = wide / 2 - inset; s.moveTo(-r, inset); s.lineTo(r, inset); s.lineTo(r, tall - wide / 2); s.absarc(0, tall - wide / 2, r, 0, Math.PI, false); s.closePath(); return s;
}
const tinted = (g: THREE.BufferGeometry, colour: string) => { const plain = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colour), n = plain.getAttribute('position').count; plain.deleteAttribute('uv'); return plain.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); };
const frame = (wide: number, tall: number, edge: number, deep: number) => { const s = arch(wide, tall); s.holes.push(arch(wide, tall, edge)); return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 5 }); };
const bar = (w: number, h: number, x: number, y: number) => new THREE.BoxGeometry(w, h, 0.03).translate(x, y, 0.07);

/** A narrow arched window: white frame, dark glass and a square grille. Its foot is at the origin and it faces +z. */
export const oldWindow = () => mergeGeometries([
  tinted(frame(0.92, 1.5, 0.11, 0.1), WHITE), tinted(new THREE.ShapeGeometry(arch(0.8, 1.42), 5).translate(0, 0.04, 0.02), PANE),
  ...[-0.22, 0, 0.22].map((x) => tinted(bar(0.025, 1.2, x, 0.7), IRON)), ...[0.3, 0.55, 0.8, 1.05].map((y) => tinted(bar(0.72, 0.025, 0, y), IRON)),
]);
/** An iron door with raised squares in an arched white surround. White vertex colours take the tint of each door. */
export const oldDoor = () => mergeGeometries([
  tinted(new THREE.BoxGeometry(1.1, 2.05, 0.06).translate(0, 1.03, 0.04), '#ffffff'),
  ...[-0.27, 0.27].flatMap((x) => [0.4, 0.95, 1.5].map((y) => tinted(new THREE.BoxGeometry(0.36, 0.36, 0.04).rotateZ(Math.PI / 4).scale(0.8, 1, 1).translate(x, y, 0.08), '#dddddd'))),
  tinted(new THREE.BoxGeometry(0.03, 2, 0.05).translate(0, 1.03, 0.08), '#888888'),
]);
export const oldDoorway = () => tinted(frame(1.5, 2.65, 0.2, 0.12), WHITE);
/** An arch in relief without anything in it, one metre wide, for walls. */
export const blankArch = () => { const g = frame(1, 1.6, 0.05, 0.045); g.deleteAttribute('uv'); return g; };
export const spout = () => new THREE.CylinderGeometry(0.07, 0.06, 0.62, 6, 1, true).rotateX(Math.PI / 2 + 0.12).translate(0, 0, 0.26);

/** An old house without a yard: clay-coloured walls right on the street, small battlements and one floor. */
export function buildOldHouse(p: Plot, field: HeightField, world: CollisionWorld, facade: FacadeBuilder, trim: BoxBuilder, parts: Parts, old: OldParts, yard: Yard) {
  const rnd = createRng(23 + Math.floor(p.s * 1e6)), b = p.b, tint = CLAY[Math.floor(rnd() * CLAY.length)], corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => field.at(...toWorld(p, (i * b.w) / 2, (j * b.d) / 2)));
  const ground = Math.max(...corners) + PLINTH, low = Math.min(...corners) - 0.8, roof = ground + WALL, front = b.d / 2, rim = roof + RIM;
  facade.block(p, { x: 0, z: 0, w: b.w, d: b.d, from: low, to: roof, seed: 0.5, look: 0, tint, ground, blind: [0, 1, 2, 3], parapet: RIM });
  // Battlements along the street and both sides; nobody sees the back.
  const crenel = (x: number, z: number) => trim.box(p, x, z, MERLON, MERLON * 0.6, rim, rim + 0.3, tint);
  if (rnd() < 0.72) { for (let x = -b.w / 2 + 0.25; x < b.w / 2; x += STEP) crenel(x, front - 0.13); for (let z = -front + 0.4; z < front - 0.8; z += STEP * 1.5) for (const s of [-1, 1]) crenel(s * (b.w / 2 - 0.22), z); }
  else trim.box(p, 0, front - 0.05, b.w + 0.1, 0.3, rim - 0.04, rim + 0.12, tint, { under: true });
  const doorX = (rnd() < 0.5 ? -1 : 1) * (b.w / 2 - 1.5 - rnd() * 1.2);
  old.doors.push(placed(p, doorX, front, ground)); trim.box(p, doorX, front + 0.25, 1.9, 0.6, low, ground, tint);
  for (let x = -b.w / 2 + 1.2; x < b.w / 2 - 0.9; x += WINDOW_GAP) if (Math.abs(x - doorX) > 1.5) old.windows.push(placed(p, x, front, ground + 0.8));
  for (const s of [-1, 1]) for (let z = -front + 1.8; z < front - 1; z += WINDOW_GAP * 1.4) if (rnd() < 0.55) old.windows.push(placed(p, (s * b.w) / 2, z, ground + 0.8, [1, 1, 1], (s * Math.PI) / 2));
  for (let x = -b.w / 2 + 2.2; x < b.w / 2 - 1; x += 3.1) old.spouts.push(placed(p, x, front, roof - 0.2));
  if (rnd() < 0.7) parts.coolers.push(placed(p, (rnd() - 0.5) * b.w * 0.5, front + 0.18, ground + 2.75));
  parts.tanks.push(placed(p, (rnd() - 0.5) * b.w * 0.5, -b.d * 0.25, roof)); if (rnd() < 0.4) parts.dishes.push(placed(p, (rnd() - 0.5) * b.w * 0.6, 0, roof, [1, 1, 1], rnd() * 6));
  if (rnd() < PARKED) park(p, -Math.sign(doorX) * b.w * 0.16, front + 1.35, (rnd() < 0.5 ? 1 : -1) * (Math.PI / 2), field, world, yard, rnd);
}
