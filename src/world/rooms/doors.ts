import * as THREE from 'three';
import type { HeightField } from '../heightField';
import { sign, standard } from '../kit';
import { bake } from '../bake';
import { mesh } from '../landmarks/shapes';
import type { Vec2 } from '../../core/math';
import type { Stand } from './room';

/** How far in front of a wall somebody stands to go in. */
const STEP = 1.15;
/** The point on the nearest wall to `from`, and the way that wall faces towards it. */
export function nearestWall(outlines: readonly (readonly Vec2[])[], from: Vec2): { x: number; z: number; facing: number } {
  let best = Infinity, at = { x: from[0], z: from[1], facing: 0 };
  for (const p of outlines) for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 4) continue;
    const t = Math.max(1.6 / l, Math.min(1 - 1.6 / l, ((from[0] - ax) * dx + (from[1] - az) * dz) / (l * l))), x = ax + dx * t, z = az + dz * t, d = Math.hypot(from[0] - x, from[1] - z); if (d >= best) continue;
    const side = Math.sign((from[0] - x) * dz - (from[1] - z) * dx) || 1; best = d; at = { x, z, facing: Math.atan2((dz / l) * side, (-dx / l) * side) };
  }
  return at;
}
/** The place to stand in front of a wall. */
export const infront = (w: { x: number; z: number; facing: number }): Stand => ({ x: w.x + Math.sin(w.facing) * STEP, z: w.z + Math.cos(w.facing) * STEP, heading: w.facing });
/** A double door with a sign over it, set against a wall. */
export function doorway(w: { x: number; z: number; facing: number }, name: string, colour: string, bg: string, field: HeightField): THREE.Group {
  const g = new THREE.Group(), leaf = standard(colour, { roughness: 0.45 }), frame = standard('#d9d2c2'), steel = standard('#c9ccce', { metalness: 0.9, roughness: 0.3 }), part = (sx: number, sy: number, sz: number, x: number, y: number, z: number, m: THREE.Material) => g.add(mesh(new THREE.BoxGeometry(sx, sy, sz).translate(x, y + sy / 2, z), m));
  part(1.86, 2.4, 0.1, 0, -0.1, 0.03, frame); for (const s of [-1, 1]) { part(0.78, 2.12, 0.08, s * 0.41, 0, 0.08, leaf); part(0.04, 0.5, 0.06, s * 0.09, 0.85, 0.16, steel); part(0.44, 0.8, 0.02, s * 0.44, 1.1, 0.125, standard('#1b2a33', { roughness: 0.1 })); }
  part(2.2, 0.12, 1, 0, -0.1, 0.5, frame); part(2.4, 0.1, 1.1, 0, 2.55, 0.55, leaf); g.add(sign(name, 2, 0.42, bg, '#fff0c2', 0, 2.95, 0.2)); g.position.set(w.x, field.at(w.x + Math.sin(w.facing) * STEP, w.z + Math.cos(w.facing) * STEP) + 0.03, w.z); g.rotation.y = w.facing; g.updateMatrixWorld(true); bake(g); return g;
}
