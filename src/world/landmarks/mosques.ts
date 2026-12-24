import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../../core/math';
import { crest, merlon } from './shapes';

const lathe = (points: readonly (readonly [number, number])[], sides: number): THREE.BufferGeometry => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const flat = (list: readonly THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list.map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; }));

/** One metre in radius, standing on its drum at y = 0. */
export const domeGeometry = (): THREE.BufferGeometry => lathe([[1.02, 0], [1.04, 0.12], [1.07, 0.32], [1.02, 0.55], [0.88, 0.8], [0.64, 1.02], [0.34, 1.2], [0.12, 1.33], [0, 1.42]], 32);
export const drumGeometry = (): THREE.BufferGeometry => flat([lathe([[1.12, -0.5], [1.12, -0.08], [1.18, -0.04], [1.18, 0.04], [1, 0.05]], 32), ...Array.from({ length: 12 }, (_, i) => new THREE.BoxGeometry(0.16, 0.3, 0.05).translate(0, -0.28, 1.12).rotateY((i / 12) * Math.PI * 2))]);
/** Brass finial for domes and minarets, one metre tall. */
export const finialGeometry = (): THREE.BufferGeometry => flat([lathe([[0.03, 0], [0.12, 0.12], [0.03, 0.24], [0.09, 0.36], [0.02, 0.46], [0.015, 0.7]], 10), new THREE.TorusGeometry(0.11, 0.02, 6, 16, Math.PI * 1.6).rotateZ(-Math.PI * 0.3 + Math.PI).translate(0, 0.84, 0)]);
/** Square base, eight-sided shaft, two balconies on stepped brackets and a small dome. */
export function minaretGeometry(): THREE.BufferGeometry {
  const ring = (y: number, r: number): THREE.BufferGeometry[] => [lathe([[r - 0.55, y - 0.75], [r - 0.3, y - 0.5], [r - 0.28, y - 0.3], [r, y - 0.06], [r, y + 0.1], [r - 0.6, y + 0.1]], 16), ...Array.from({ length: 16 }, (_, i) => new THREE.BoxGeometry(0.09, 0.85, 0.09).translate(0, y + 0.5, r - 0.1).rotateY((i / 16) * Math.PI * 2)), new THREE.TorusGeometry(r - 0.1, 0.06, 5, 24).rotateX(Math.PI / 2).translate(0, y + 0.95, 0)];
  const shaft = (low: number, high: number, r0: number, r1: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r1, r0, high - low, 8).translate(0, (low + high) / 2, 0);
  const arches = Array.from({ length: 4 }, (_, i) => new THREE.BoxGeometry(0.9, 2.1, 0.12).translate(0, 4, 1.42).rotateY((i * Math.PI) / 2));
  return flat([new THREE.BoxGeometry(2.8, 7.5, 2.8).translate(0, 2.75, 0), new THREE.BoxGeometry(3.1, 0.3, 3.1).translate(0, 6.55, 0), ...arches, shaft(6.5, 14, 1.25, 1.12), ...ring(14, 1.85), shaft(14, 19, 0.98, 0.9), ...ring(19, 1.55), shaft(19, 21.6, 0.7, 0.66), lathe([[0.78, 21.6], [0.84, 21.9], [0.76, 22.4], [0.5, 22.95], [0.18, 23.4], [0, 23.6]], 16)]);
}
/** Battlements along the roof line and a tall arched frame on each long wall. */
export function mosqueTrim(outline: readonly Vec2[], ground: number, top: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], small = merlon(0.62, 0.7, 0.26), cx = outline.reduce((s, p) => s + p[0], 0) / outline.length, cz = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1.2) return;
    const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; parts.push(crest(a, b, top, 0.86, small), new THREE.BoxGeometry(len + 0.3, 0.22, 0.5).rotateY(yaw).translate(mx, top - 0.75, mz));
    if (len < 9) return;
    // The entrance bay: a projecting slab with an arch cut through it.
    const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len, out = (mx - cx) * nx + (mz - cz) * nz > 0 ? 1 : -1, high = top - ground + 0.9, s = new THREE.Shape();
    s.moveTo(-2.3, -1); s.lineTo(-1.35, -1); s.lineTo(-1.35, high * 0.5); s.quadraticCurveTo(-1.3, high * 0.72, 0, high * 0.8); s.quadraticCurveTo(1.3, high * 0.72, 1.35, high * 0.5); s.lineTo(1.35, -1); s.lineTo(2.3, -1); s.lineTo(2.3, high); s.lineTo(-2.3, high); s.lineTo(-2.3, -1);
    parts.push(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.25).rotateY(yaw).translate(mx + nx * out * 0.2, ground, mz + nz * out * 0.2));
  });
  return flat(parts);
}
