import * as THREE from 'three';
import { createRng } from '../../core/math';
import type { HeightField } from '../heightField';
import type { Plot } from '../mapData';
import { toWorld } from '../plots';
import type { BoxBuilder } from './builder';
import { FLOOR, PARAPET, type FacadeBuilder, type Look } from './facade';

const WALLS = ['#f6f1e6', '#f3ecdc', '#efe4cb', '#fbf9f4', '#ecdcc0', '#e8cfb8', '#f1e6bf', '#fafaf7'].map((c) => new THREE.Color(c));
const TRIMS = ['#fbf8f0', '#fbf8f0', '#c98f6a', '#a5583c', '#d8c7a4'].map((c) => new THREE.Color(c)), STONE = new THREE.Color('#b99a78'), DARK = new THREE.Color('#4a4742');
const DOORS = ['#5b3a22', '#7a4a28', '#6d1f22', '#2f5d57', '#3d3d42'], PLINTH = 0.3, TERRACE_RAIL = 0.95;

/** Places for small repeated parts, each with its size as a scale. */
export interface Parts { balusters: THREE.Matrix4[]; columns: THREE.Matrix4[]; doors: THREE.Matrix4[]; tanks: THREE.Matrix4[]; dishes: THREE.Matrix4[]; coolers: THREE.Matrix4[] }
export const DOOR_COLORS = DOORS;
export const wallColor = (p: Plot) => WALLS[Math.floor(p.s * 997) % WALLS.length];

const UP = new THREE.Vector3(0, 1, 0);
export function placed(p: Plot, x: number, z: number, y: number, scale: readonly [number, number, number] = [1, 1, 1], turn = 0) {
  const [a, b] = toWorld(p, x, z);
  return new THREE.Matrix4().compose(new THREE.Vector3(a, y, b), new THREE.Quaternion().setFromAxisAngle(UP, p.a + turn), new THREE.Vector3(...scale));
}

/** One Omani villa: a main block, a projecting entrance under a balcony, mouldings, a roof room and the usual clutter on top. */
export function buildVilla(p: Plot, field: HeightField, facade: FacadeBuilder, trim: BoxBuilder, parts: Parts) {
  const rnd = createRng(1 + Math.floor(p.s * 1e6)), b = p.b, tint = wallColor(p), look: Look = p.s < 0.3 ? 0 : p.s < 0.72 ? 1 : 2, edge = look === 2 ? DARK : TRIMS[Math.floor(rnd() * TRIMS.length)];
  const [cx, cz] = toWorld(p, b.x, b.z), ground = field.at(cx, cz) + PLINTH, floors = b.h > 6 ? 2 : 1, seed = 0.02 + p.s * 0.96, front = b.z + b.d / 2, low = ground - 1.8;
  const stepped = floors === 2 && rnd() < 0.36, wide = b.w > 12, block = { ground, seed, look, tint };
  const roofs: { x: number; z: number; w: number; d: number; y: number }[] = [];
  /** Moulding along the top of a block and, on taller ones, between the floors. */
  const mould = (x: number, z: number, w: number, d: number, top: number, from: number) => {
    const cap = (y: number, h: number, out: number) => { for (const [ox, oz, ow, od] of [[0, d / 2, w + out * 2, out * 2], [0, -d / 2, w + out * 2, out * 2], [w / 2, 0, out * 2, d], [-w / 2, 0, out * 2, d]]) trim.box(p, x + ox, z + oz, ow, od, y, y + h, edge, { under: true }); };
    cap(top + PARAPET - 0.14, 0.2, 0.13);
    if (look !== 2) { cap(top - 0.12, 0.16, 0.09); if (top - from > FLOOR + 1) cap(from + FLOOR - 0.1, 0.14, 0.06); }
  };
  const solid = (x: number, z: number, w: number, d: number, from: number, to: number, blind: number[] = [], parapet = PARAPET) => { facade.block(p, { ...block, x, z, w, d, from, to, blind, parapet }); };
  const rail = (x: number, z: number, length: number, along: boolean, y: number) => {
    trim.box(p, x, z, along ? length : 0.18, along ? 0.18 : length, y + TERRACE_RAIL - 0.1, y + TERRACE_RAIL, edge, { under: true }); trim.box(p, x, z, along ? length : 0.18, along ? 0.18 : length, y, y + 0.12, edge);
    const n = Math.floor(length / 0.3); for (let i = 0; i < n; i++) { const o = (i + 0.5) * (length / n) - length / 2; parts.balusters.push(placed(p, x + (along ? o : 0), z + (along ? 0 : o), y + 0.12)); }
  };

  const top = ground + floors * FLOOR;
  if (stepped) {
    // The upper floor covers part of the house; the rest is a terrace behind a balustrade.
    const uw = b.w * (0.58 + rnd() * 0.14), side = rnd() < 0.5 ? -1 : 1, ux = b.x + (side * (b.w - uw)) / 2, tw = b.w - uw, tx = b.x - (side * (b.w - tw)) / 2, y = ground + FLOOR;
    solid(b.x, b.z, b.w, b.d, low, y, [], 0.02); solid(ux, b.z, uw, b.d, y, top); mould(ux, b.z, uw, b.d, top, y);
    rail(tx, front - 0.12, tw, true, y); rail(b.x - side * (b.w / 2 - 0.12), b.z, b.d - 0.3, false, y); rail(tx, b.z - b.d / 2 + 0.12, tw, true, y);
    roofs.push({ x: ux, z: b.z, w: uw, d: b.d, y: top });
  } else { solid(b.x, b.z, b.w, b.d, low, top); mould(b.x, b.z, b.w, b.d, top, ground); roofs.push({ x: b.x, z: b.z, w: b.w, d: b.d, y: top }); }
  trim.box(p, b.x, b.z, b.w + 0.24, b.d + 0.24, low, ground + 0.12, look === 2 ? STONE : edge);

  // The entrance stands forward of the house, in the middle or at one end.
  const ew = 3.6 + rnd() * 1.4, reach = 1.1 + rnd() * 0.8, ex = b.x + (rnd() < 0.4 ? 0 : (rnd() < 0.5 ? -1 : 1) * (b.w / 2 - ew / 2 - (wide ? 1.4 : 0.4))), tall = ground + floors * FLOOR + (look === 2 ? 0.9 : 0.35), style = floors === 1 ? 'porch' : rnd() < 0.55 ? 'balcony' : 'bay';
  let doorZ = front;
  if (style === 'bay') { solid(ex, front + reach / 2, ew, reach + 0.2, low, tall, [0, 1, 3]); mould(ex, front + reach / 2, ew, reach + 0.2, tall, ground); doorZ = front + reach + 0.1; }
  else {
    const depth = style === 'balcony' ? 2.6 : 2.1, y = ground + FLOOR - 0.35, z = front + depth / 2;
    trim.box(p, ex, z, ew + 0.5, depth, y, y + 0.36, edge, { under: true });
    for (const s of [-1, 1]) { parts.columns.push(placed(p, ex + s * (ew / 2 - 0.05), front + depth - 0.3, ground, [1, (y - ground) / 3, 1])); }
    if (style === 'balcony') { rail(ex, front + depth - 0.12, ew + 0.4, true, y + 0.36); for (const s of [-1, 1]) rail(ex + s * (ew / 2 + 0.13), z, depth - 0.3, false, y + 0.36); }
    else trim.box(p, ex, front + depth - 0.1, ew + 0.5, 0.2, y + 0.36, y + 0.8, tint);
  }
  for (const [i, h] of [[0, 0.3], [1, 0.15]] as const) trim.box(p, ex, doorZ + 0.45 + i * 0.35, 2.6 + i * 0.5, 0.9 + i * 0.35, low, ground - 0.3 + h, STONE);
  // A stone frame around the door hides whatever window the wall drew behind it.
  trim.box(p, ex, doorZ + 0.03, 2.5, 0.14, ground - 0.1, ground + 3.05, look === 2 ? STONE : edge); parts.doors.push(placed(p, ex, doorZ + 0.12, ground));

  // Stair room, tanks, dishes and coolers.
  const roof = roofs[0];
  if (rnd() < 0.62 && roof.w > 7) {
    const tw = 3.2 + rnd(), td = 3.6 + rnd(), tx = roof.x + (rnd() < 0.5 ? -1 : 1) * (roof.w / 2 - tw / 2 - 0.05), tz = roof.z - roof.d / 2 + td / 2 + (rnd() < 0.4 ? roof.d - td - 0.05 : 0.05);
    solid(tx, tz, tw, td, roof.y, roof.y + 2.7, [0, 1, 2, 3], 0.4); trim.box(p, tx, tz, tw + 0.3, td + 0.3, roof.y + 3.05, roof.y + 3.2, edge, { under: true });
  }
  parts.tanks.push(placed(p, roof.x + (rnd() - 0.5) * roof.w * 0.5, roof.z - rnd() * roof.d * 0.3, roof.y));
  if (rnd() < 0.5) parts.dishes.push(placed(p, roof.x + (rnd() - 0.5) * roof.w * 0.7, roof.z + rnd() * roof.d * 0.3, roof.y, [1, 1, 1], rnd() * 6));
  for (let f = 0; f < floors; f++) for (const s of [-1, 1]) if (rnd() < 0.55 && !stepped) parts.coolers.push(placed(p, b.x + s * (b.w / 2 + 0.24), b.z + (rnd() - 0.5) * b.d * 0.12, ground + f * FLOOR + 2.7, [1, 1, 1], (s * Math.PI) / 2));
}
