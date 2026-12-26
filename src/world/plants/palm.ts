import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math';

const GOLDEN_ANGLE = 2.39996;
/** `src/world/wind.ts` bends trunks of this height. */
export const PALM_HEIGHT = 6.5;
export interface Crown { fronds: number; segments: number; /** Dry fronds that hang against the trunk. */ hanging: number; seed: number; breadth?: number; height?: number; length?: number }

export function geometryOf(data: Record<string, readonly [number[], number]>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); for (const [name, [values, size]] of Object.entries(data)) g.setAttribute(name, new THREE.Float32BufferAttribute(values, size)); return g;
}

/**
 * A full date palm crown. Young fronds stand up in the middle, older ones arch over, and the oldest hang against the trunk.
 * Each frond is a shallow V of two strips, coloured from fresh grey-green to straw.
 */
export function palmCrown({ fronds, segments, hanging, seed, breadth = 1, height = PALM_HEIGHT, length: size = 1 }: Crown): THREE.BufferGeometry {
  const rnd = createRng(seed), pos: number[] = [], uv: number[] = [], normal: number[] = [], tint: number[] = [], fresh = new THREE.Color('#eef2e2'), old = new THREE.Color('#f0dca4'), dead = new THREE.Color('#b9966a');
  for (let f = 0; f < fronds + hanging; f++) {
    const isDead = f >= fronds, age = isDead ? 1 : f / fronds, yaw = f * GOLDEN_ANGLE + rnd() * 0.3, c = Math.cos(yaw), s = Math.sin(yaw), lift = isDead ? -0.95 - rnd() * 0.45 : 1.42 - age * 1.5 + (rnd() - 0.5) * 0.18, length = size * (isDead ? 1.9 + rnd() * 1.1 : 3.6 + rnd() * 0.9 - (1 - age) * 0.6), bend = isDead ? 0.3 : 0.95 + age * 0.55 + rnd() * 0.3;
    const colour = isDead ? dead : fresh.clone().lerp(old, Math.max(0, age - 0.6) * 1.0), dim = 0.8 + rnd() * 0.3; let r = 0.12, y = height - age * 0.4; const spine = [[r, y, lift]];
    for (let i = 1; i <= segments; i++) { const angle = lift - bend * (i / segments) ** 1.4; r += (Math.cos(angle) * length) / segments; y += (Math.sin(angle) * length) / segments; spine.push([r, y, angle]); }
    for (let i = 0; i < segments; i++) for (const side of [-1, 1]) {
      const point = (k: number, edge: number) => {
        const [pr, py, angle] = spine[k], half = edge * 0.56 * breadth * size, fold = edge * 0.26 * size, out = pr - Math.sin(angle) * fold, n = new THREE.Vector3(c * (0.45 - Math.sin(angle) * 0.6) - s * side * edge * 0.25, 0.85, s * (0.45 - Math.sin(angle) * 0.6) + c * side * edge * 0.25).normalize(), depth = dim * (0.42 + 0.58 * Math.min(1, pr / (1.7 * size)));
        pos.push(c * out - s * half * side, py + Math.cos(angle) * fold, s * out + c * half * side); uv.push(0.5 + side * edge * 0.5, k / segments); normal.push(n.x, n.y, n.z); tint.push(colour.r * depth, colour.g * depth, colour.b * depth);
      };
      point(i, 0); point(i, 1); point(i + 1, 1); point(i, 0); point(i + 1, 1); point(i + 1, 0);
    }
  }
  return geometryOf({ position: [pos, 3], normal: [normal, 3], uv: [uv, 2], color: [tint, 3] });
}

/** Trunk with a swollen foot and a thicker head where the frond stubs are still fresh. */
export function palmTrunk(around: number, up: number, height = PALM_HEIGHT, thick = 1): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(Array.from({ length: up + 1 }, (_, i) => { const t = i / up; return new THREE.Vector2(thick * (0.2 + 0.15 * Math.exp(-t * 9) + 0.07 * Math.max(0, t - 0.84) * 6 + (up > 6 && i % 2 ? 0.012 : 0)), t * height - 0.15); }), around), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * (height / 0.95));
  return g;
}

/** Bunches of dates on bent orange stalks below the crown. */
export function dates(bunches = 7): THREE.BufferGeometry {
  const rnd = createRng(17), parts: THREE.BufferGeometry[] = [], tint = (g: THREE.BufferGeometry, colour: string) => { const n = g.getAttribute('position').count, c = new THREE.Color(colour); g.deleteAttribute('uv'); return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); };
  for (let i = 0; i < bunches; i++) {
    const a = i * GOLDEN_ANGLE, out = 0.62 + rnd() * 0.3, c = Math.cos(a), s = Math.sin(a), top = PALM_HEIGHT - 0.1, low = top - 0.75 - rnd() * 0.35, curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(c * 0.15, top, s * 0.15), new THREE.Vector3(c * out, top + 0.22, s * out), new THREE.Vector3(c * out, low + 0.3, s * out)), colour = ['#b06a1f', '#c78a2a', '#8e3f1c'][i % 3];
    parts.push(tint(new THREE.TubeGeometry(curve, 5, 0.022, 4), '#d08a34'));
    for (let k = 0; k < 15; k++) { const t = k / 15, r = 0.2 * Math.sin(Math.PI * (0.2 + t * 0.7)), b = k * GOLDEN_ANGLE; parts.push(tint(new THREE.IcosahedronGeometry(0.085, 0).scale(1, 1.35, 1).translate(c * out + Math.cos(b) * r, low + 0.34 - t * 0.7, s * out + Math.sin(b) * r), colour)); }
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** A fan palm for front gardens: round crown of pleated fans and a skirt of straw. */
export function fanCrown(fans: number, dry: number, height: number): THREE.BufferGeometry {
  const rnd = createRng(41), pos: number[] = [], uv: number[] = [], normal: number[] = [], tint: number[] = [];
  for (let f = 0; f < fans + dry; f++) {
    const dead = f >= fans, age = dead ? 1 : f / fans, yaw = f * GOLDEN_ANGLE, lift = dead ? -1.05 - rnd() * 0.25 : 1.3 - age * 1.7, stalk = dead ? 0.5 : 0.85 + rnd() * 0.3, size = 0.85 + rnd() * 0.2, dir = new THREE.Vector3(Math.cos(yaw) * Math.cos(lift), Math.sin(lift), Math.sin(yaw) * Math.cos(lift)), side = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)), root = new THREE.Vector3(0, height, 0).addScaledVector(dir, stalk), droop = new THREE.Vector3(0, -0.35, 0), c = dead ? [0.8, 0.62, 0.4] : [1, 1, 1], dim = 0.75 + rnd() * 0.3;
    const at = (u: number, v: number) => root.clone().addScaledVector(side, (u - 0.5) * 1.9 * size).addScaledVector(dir, (v - 0.2) * 1.7 * size).addScaledVector(droop, (v * v + Math.abs(u - 0.5)) * size).add(new THREE.Vector3(0, Math.abs(u - 0.5) * 0.3, 0));
    for (const [u0, u1] of [[0, 0.5], [0.5, 1]]) for (const [v0, v1] of [[0, 0.5], [0.5, 1]]) for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]) { const p = at(u, v), n = p.clone().setY(p.y - height + 0.6).normalize(); pos.push(p.x, p.y, p.z); uv.push(u, v); normal.push(n.x, n.y, n.z); const k = dim * (0.6 + 0.4 * v); tint.push(c[0] * k, c[1] * k, c[2] * k); }
  }
  return geometryOf({ position: [pos, 3], normal: [normal, 3], uv: [uv, 2], color: [tint, 3] });
}
