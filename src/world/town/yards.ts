import * as THREE from 'three';
import { createRng } from '../../core/math';
import type { CollisionWorld, Solid } from '../collision';
import type { HeightField } from '../heightField';
import type { Plot } from '../mapData';
import { CAR_GATE, frontDepth, gateSpots, toWorld } from '../plots';
import type { Spot } from '../plants/forest';
import type { PlantKind } from '../plants/species';
import { placed } from './villas';

export type ParkedKind = 'saloon' | 'suv' | 'pickup' | 'echo' | 'patrol' | 'royal' | 'van';
/** What stands in front of houses there, the commonest most often. */
export const PARKED_KINDS: readonly ParkedKind[] = ['saloon', 'saloon', 'saloon', 'pickup', 'pickup', 'suv', 'suv', 'echo', 'echo', 'patrol', 'royal', 'van'];
export const PARKED_PAINT = ['#f2f1ec', '#f2f1ec', '#e6e4dd', '#a9adb0', '#4d5154', '#23262a', '#6b1f22', '#8c8069', '#2b3d55'];
interface Parked { kind: ParkedKind; gate?: number; m: THREE.Matrix4; paint: number; yaw: number; solid: Solid }
export interface Yard { cars: Parked[]; trees: Spot[]; bins: THREE.Matrix4[]; /** Index of the car gate of the yard being furnished. */ gate?: number }
export const emptyYard = (): Yard => ({ cars: [], trees: [], bins: [] });

/** What families plant behind the wall, the commonest most often. */
const GARDEN: readonly PlantKind[] = ['sidr', 'neem', 'neem', 'lime', 'lime', 'mango', 'fan', 'fan', 'acacia', 'sidr'];
const CAR = { w: 1.95, d: 4.9 }, PAVED = 0.07, CELL = 2.4, TREE_SHARE = 0.5, DRIVE = 1.3;
export interface Strip { pos: number[]; normal: number[]; lane: number[] }

/** Block paving that follows the ground, in a rectangle of the plot's frame. */
export function pave(p: Plot, x: number, z: number, w: number, d: number, field: HeightField, out: Strip) {
  const nx = Math.max(1, Math.ceil(w / CELL)), nz = Math.max(1, Math.ceil(d / CELL)), at = (i: number, j: number) => { const lx = x - w / 2 + (w * i) / nx, lz = z - d / 2 + (d * j) / nz, [a, b] = toWorld(p, lx, lz); return { pos: [a, field.at(a, b) + PAVED, b], lane: [lx, w, lz] }; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const v = at(i + a, j + b); out.pos.push(...v.pos); out.normal.push(0, 1, 0); out.lane.push(...v.lane); }
}

/** Slopes with the ground under it, so no wheel hangs in the air. */
export function park(p: Plot, x: number, z: number, turn: number, field: HeightField, world: CollisionWorld, yard: Yard, rnd: () => number) {
  const [a, b] = toWorld(p, x, z), yaw = p.a + turn, [gx, gz] = field.slope(a, b), lie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  const kind = PARKED_KINDS[Math.floor(rnd() * PARKED_KINDS.length)], solid = world.addBox(a, b, CAR.w, CAR.d, yaw, field.at(a, b) + 1.6);
  yard.cars.push({ kind, gate: yard.gate, yaw, solid, m: new THREE.Matrix4().compose(new THREE.Vector3(a, field.at(a, b) + PAVED, b), lie, new THREE.Vector3(1, 1, 1)), paint: Math.floor(rnd() * PARKED_PAINT.length) });
}

/** What fills a front yard: a paved drive, a family car, a shade tree, and a bin outside. */
export function furnishYard(p: Plot, field: HeightField, world: CollisionWorld, yard: Yard, paving: Strip) {
  const rnd = createRng(11 + Math.floor(p.s * 1e6)), { carX, side } = gateSpots(p), deep = frontDepth(p), front = p.d / 2;
  pave(p, carX, front - deep / 2 + DRIVE / 2, CAR_GATE + 0.5, deep + DRIVE, field, paving);
  if (rnd() < 0.45) pave(p, -side * 1.2, front - deep / 2, p.w - CAR_GATE - 3.4, deep - 0.6, field, paving);
  if (deep > 6.6 && rnd() < 0.5) park(p, carX, front - 3.3, rnd() < 0.5 ? 0 : Math.PI, field, world, yard, rnd);
  if (rnd() < 0.24) park(p, -side * (p.w * 0.2), front + 1.15, (rnd() < 0.5 ? 1 : -1) * (Math.PI / 2), field, world, yard, rnd);
  if (deep > 5 && (p.s * 71) % 1 < TREE_SHARE) {
    const x = -side * (p.w / 2 - 2.6), z = front - 2.7, size = 0.75 + rnd() * 0.5, [a, b] = toWorld(p, x, z);
    yard.trees.push({ kind: GARDEN[Math.floor(rnd() * GARDEN.length)], place: placed(p, x, z, field.at(a, b), [size, size * (0.9 + rnd() * 0.25), size], rnd() * 6) }); world.addCircle(a, b, 0.25);
  }
  if (rnd() < 0.3) { const x = carX - side * 4.6, [a, b] = toWorld(p, x, front + 0.55); yard.bins.push(placed(p, x, front + 0.55, field.at(a, b) + PAVED, [1, 1, 1], (rnd() - 0.5) * 0.5)); }
}

/** Parking bays in front of a shop row, about half full. */
export function furnishForecourt(p: Plot, field: HeightField, world: CollisionWorld, yard: Yard, paving: Strip) {
  const rnd = createRng(17 + Math.floor(p.s * 1e6)), front = p.d / 2;
  pave(p, 0, front + 5, p.w + 1, 6.8, field, paving);
  for (let x = -p.w / 2 + 1.7; x < p.w / 2 - 1; x += 3) if (rnd() < 0.45) park(p, x, front + 4.7, rnd() < 0.75 ? Math.PI : 0, field, world, yard, rnd);
}
