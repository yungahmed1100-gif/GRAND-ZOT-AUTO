import * as THREE from 'three';
import { createRng } from '../../core/math';
import type { CollisionWorld, Solid } from '../collision';
import type { HeightField } from '../heightField';
import type { Plot } from '../mapData';
import { CAR_GATE, DOOR_GATE, gateSpots, toWorld } from '../plots';
import type { BoxBuilder } from './builder';
import { placed, wallColor } from './villas';

export const GATE_HEIGHT = 2.15;
const THICK = 0.2, SECTION = 4.2, SUNK = 0.9;
export const GATE_COLORS = ['#5a3323', '#2f6b4a', '#7d1620', '#d9d5cb', '#3c3f44', '#6b4a2a'];
const BLOCK = ['#8f8b84', '#d39a8d', '#9a958c'].map((c) => new THREE.Color(c)), GREEN = new THREE.Color('#1d5b43');

/** The car gate has its own solid, so it can open for a car that leaves. */
export interface Gates { car: { m: THREE.Matrix4; color: number; solid: Solid }[]; door: { m: THREE.Matrix4; color: number }[] }
/** Blank arches in relief on the outside of some plaster walls, each in the colour of its posts. */
export interface Relief { arches: THREE.Matrix4[]; tints: THREE.Color[] }
/** Which side of a wall the neighbours see. */
const outside = (along: boolean, x: number, z: number): number => Math.sign(along ? z : x);
export type WallKind = 'plaster' | 'block';
export const wallKind = (p: Plot): WallKind => ((p.s * 53) % 1 < 0.2 ? 'block' : 'plaster');

/** The wall around a house: stepped along the slope, with posts, a car gate and a door facing the street. */
export function buildCompound(p: Plot, field: HeightField, world: CollisionWorld, walls: BoxBuilder, gates: Gates, { arches, tints }: Relief) {
  const rnd = createRng(7 + Math.floor(p.s * 1e6)), raw = wallKind(p) === 'block', high = 1.85 + rnd() * 0.45, color = raw ? BLOCK[Math.floor(rnd() * BLOCK.length)] : wallColor(p), post = raw ? color : color.clone().multiplyScalar(0.94), canopy = !raw && rnd() < 0.12, posts = rnd() < 0.7, own = (p.s * 7919) % 1, blind = !raw && !canopy && own < 0.3, gatehouse = !raw && own > 0.78, w = p.w - THICK, d = p.d - THICK;
  const heightAt = (x: number, z: number) => { const [a, b] = toWorld(p, x, z); return field.at(a, b); };
  const run = (x: number, z: number, length: number, along: boolean) => {
    if (length < 0.15) return;
    const n = Math.max(1, Math.round(length / SECTION)), step = length / n;
    for (let i = 0; i < n; i++) {
      const o = (i + 0.5) * step - length / 2, px = x + (along ? o : 0), pz = z + (along ? 0 : o), y = heightAt(px, pz);
      walls.box(p, px, pz, along ? step + 0.01 : THICK, along ? THICK : step + 0.01, y - SUNK, y + high, color, { ground: y });
      if (blind && step > 2.4) for (const s of [-1, 1]) if (outside(along, x, z) === s || (along && s > 0 && z > 0)) arches.push(placed(p, px + (along ? 0 : s * (THICK / 2 + 0.005)), pz + (along ? s * (THICK / 2 + 0.005) : 0), y + 0.35, [step * 0.62, (high - 0.62) / 1.6, 1], along ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2)), tints.push(post);
      walls.box(p, px, pz, along ? step + 0.02 : THICK + 0.12, along ? THICK + 0.12 : step + 0.02, y + high, y + high + 0.07, post, { under: true });
      if (posts) { const e = o - step / 2; walls.box(p, x + (along ? e : 0), z + (along ? 0 : e), 0.36, 0.36, y - SUNK, y + high + 0.18, post); }
      if (canopy) walls.box(p, px, pz, along ? step : 0.9, along ? 0.9 : step, y + high + 0.2, y + high + 0.62, GREEN, { under: true, taper: along ? 0.04 : 0.1 });
    }
  };
  run(0, -d / 2, w, true); run(-w / 2, 0, d, false); run(w / 2, 0, d, false);
  const { carX, doorX } = gateSpots(p), tone = Math.floor(rnd() * GATE_COLORS.length);
  const cuts = [[carX - CAR_GATE / 2, carX + CAR_GATE / 2], [doorX - DOOR_GATE / 2, doorX + DOOR_GATE / 2]].sort((a, b) => a[0] - b[0]);
  let from = -w / 2;
  for (const [a, b] of [...cuts, [w / 2, w / 2]]) { run((from + a) / 2, d / 2, a - from, true); from = b; }
  const top = heightAt(0, 0) + high, front = (a: number, b: number) => world.addBox(...toWorld(p, (a + b) / 2, d / 2), b - a, 0.34, p.a, top);
  for (const [x, wide] of [[carX, CAR_GATE], [doorX, DOOR_GATE]] as const) {
    const y = heightAt(x, d / 2);
    const m = placed(p, x, d / 2, y); if (wide === CAR_GATE) gates.car.push({ m, color: tone, solid: front(x - wide / 2, x + wide / 2) }); else gates.door.push({ m, color: tone });
    for (const s of [-1, 1]) walls.box(p, x + s * (wide / 2 + 0.2), d / 2, 0.42, 0.46, y - SUNK, y + high + 0.5, post);
    if (wide === DOOR_GATE && gatehouse) {
      for (const s of [-1, 1]) walls.box(p, x + s * (wide / 2 + 0.24), d / 2 - 0.3, 0.44, 1.5, y - SUNK, y + 2.75, post);
      walls.box(p, x, d / 2 - 0.3, wide + 1.3, 1.9, y + 2.75, y + 2.95, color, { under: true }); walls.box(p, x, d / 2 - 0.3, wide + 0.9, 1.5, y + 2.95, y + 3.3, post, { taper: 0.45 });
    } else if (wide === DOOR_GATE && rnd() < 0.4) walls.box(p, x, d / 2, wide + 1.2, 1.1, y + high + 0.5, y + high + 0.66, post, { under: true });
  }
  front(-p.w / 2, carX - CAR_GATE / 2); front(carX + CAR_GATE / 2, p.w / 2);
  for (const [x, z, sw, sd] of [[0, -d / 2, p.w, 0.34], [w / 2, 0, 0.34, p.d], [-w / 2, 0, 0.34, p.d]]) world.addBox(...toWorld(p, x, z), sw, sd, p.a, top);
}
