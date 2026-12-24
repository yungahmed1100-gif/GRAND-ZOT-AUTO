import type { Vec2 } from '../core/math';
import type { Plot } from './mapData';

/** A point in the plot's own frame, where +z faces the street, as world coordinates. */
export function toWorld(p: Pick<Plot, 'x' | 'z' | 'a'>, lx: number, lz: number): [number, number] {
  const c = Math.cos(p.a), s = Math.sin(p.a);
  return [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
}
/** Corners of the house or shop row that stands on a plot. */
export const footprint = (p: Plot): Vec2[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => toWorld(p, p.b.x + (a * p.b.w) / 2, p.b.z + (b * p.b.d) / 2));

export const CAR_GATE = 3.7, DOOR_GATE = 1.15, GATEWAY = 9;
/** Where the car gate and the door stand along the front wall. `side` is the end of the wall the cars use; tools/build-map.mjs repeats this rule to plant palms at the other end. */
export function gateSpots(p: Pick<Plot, 's' | 'w'>) {
  const side = (p.s * 31) % 1 < 0.5 ? -1 : 1, carX = side * (p.w / 2 - CAR_GATE / 2 - 1.5);
  return { side, carX, doorX: carX - side * (CAR_GATE / 2 + 0.55 + DOOR_GATE / 2) };
}
/** Is this spot where a car drives out of the yard? Nothing solid may stand there. */
export function inGateway(p: Plot, x: number, z: number): boolean {
  if (p.t !== 'villa') return false;
  const dx = x - p.x, dz = z - p.z, c = Math.cos(p.a), s = Math.sin(p.a), out = dx * s + dz * c - p.d / 2;
  return out > -1 && out < GATEWAY && Math.abs(dx * c - dz * s - gateSpots(p).carX) < CAR_GATE / 2 + 0.5;
}
/** Metres of yard between the house and the front wall. */
export const frontDepth = (p: Plot) => p.d / 2 - (p.b.z + p.b.d / 2);
