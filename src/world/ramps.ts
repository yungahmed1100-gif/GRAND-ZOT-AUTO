import * as THREE from 'three';
import { bake } from './bake';
import type { HeightField } from './heightField';
import { box, cylinder, standard } from './kit';
import { surface } from './surfaces';

export interface Ramp { x: number; z: number; heading: number; name: string }
/** Open gravel with a clear run-up and a clear landing. The heading is the way a car flies. */
export const RAMPS: readonly Ramp[] = [
  { x: 0, z: -225, heading: 0, name: 'قفزة الجيران' }, { x: -600, z: -225, heading: 2.36, name: 'قفزة المحاضرة' }, { x: -525, z: -450, heading: 0.79, name: 'قفزة البنزين' },
  { x: -900, z: -625, heading: 5.5, name: 'قفزة الوادي' }, { x: -1300, z: -75, heading: 5.5, name: 'قفزة آخر الدنيا' },
];
export const LENGTH = 8, WIDTH = 4.6, HEIGHT = 1.45;

/** How high the planks are above the ground here; 0 beside the ramp. The top curves up like a wave. */
export function rampHeight(r: Ramp, x: number, z: number): number {
  const dx = x - r.x, dz = z - r.z, along = dx * Math.sin(r.heading) + dz * Math.cos(r.heading) + LENGTH / 2, across = dx * Math.cos(r.heading) - dz * Math.sin(r.heading);
  return along < 0 || along > LENGTH || Math.abs(across) > WIDTH / 2 ? 0 : HEIGHT * (along / LENGTH) ** 1.35;
}
export const rampAt = (x: number, z: number): number => RAMPS.reduce((h, r) => Math.max(h, rampHeight(r, x, z)), 0);

/** Old planks on a heap of sand, held up by oil drums. */
export function createRamps(field: HeightField) {
  const group = new THREE.Group(), wood = [standard('#8a6a45', { roughness: 0.9 }), standard('#7a5b3a', { roughness: 0.9 }), standard('#a07d52', { roughness: 0.9 })], drum = standard('#b5451f', { roughness: 0.55, metalness: 0.4 }), sand = surface('plaster', '#c9a877', 3), flag = standard('#c4202f');
  for (const r of RAMPS) {
    const g = new THREE.Group(), base = field.at(r.x, r.z), ground = (lx: number, lz: number) => field.at(r.x + lx * Math.cos(r.heading) + lz * Math.sin(r.heading), r.z - lx * Math.sin(r.heading) + lz * Math.cos(r.heading)) - base, high = (t: number) => HEIGHT * t ** 1.35, n = 16, step = LENGTH / n;
    for (let i = 0; i < n; i++) {
      const lz = -LENGTH / 2 + (i + 0.5) * step, h = high((i + 0.5) / n), plank = box(WIDTH + (i % 3) * 0.09, 0.07, step * 0.95, wood[i % 3], (i % 2) * 0.05, 0, 0);
      plank.position.set(0, ground(0, lz) + h, lz); plank.rotation.x = -Math.atan2(high((i + 1) / n) - high(i / n), step); g.add(plank);
      if (h > 0.12) { const fill = box(WIDTH - 0.5, h + 0.3, step, sand, 0, 0, 0); fill.position.set(0, ground(0, lz) + (h - 0.3) / 2 - 0.05, lz); g.add(fill); }
    }
    for (const s of [-1, 1]) {
      for (const [lz, h] of [[LENGTH / 2 - 0.35, 0.9], [LENGTH / 2 - 1.8, 0.85]] as const) { const d = cylinder(0.29, 0.29, h, drum, 0, 0, 0, 14); d.position.set(s * (WIDTH / 2 + 0.36), ground(s * 2.7, lz) + h / 2, lz); g.add(d); }
      const pole = cylinder(0.025, 0.025, 2.6, wood[1], 0, 0, 0, 6), cloth = box(0.6, 0.36, 0.02, flag, 0, 0, 0); pole.position.set(s * (WIDTH / 2 + 0.36), ground(s * 2.7, -3) + 1.3, -LENGTH / 2); cloth.position.set(s * (WIDTH / 2 + 0.36) + 0.3, ground(s * 2.7, -3) + 2.4, -LENGTH / 2); g.add(pole, cloth);
    }
    g.position.set(r.x, base, r.z); g.rotation.y = r.heading; bake(g); group.add(g);
  }
  return group;
}
