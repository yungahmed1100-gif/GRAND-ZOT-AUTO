import * as THREE from 'three';
import { VIEW } from '../reach';

export interface Piece { geometry: THREE.BufferGeometry; place: THREE.Matrix4; range: number; tint?: THREE.Color }
const STRIDE = 6;

/** Thousands of small things of many shapes, drawn in a single call. Only those within their own range are drawn. */
export function heap(pieces: readonly Piece[], material: THREE.Material): { mesh: THREE.BatchedMesh; hide(i: number): void; show(i: number): void; update(x: number, z: number): void } {
  const shapes = [...new Set(pieces.map((p) => p.geometry))], vertices = shapes.reduce((n, g) => n + g.getAttribute('position').count, 0), mesh = new THREE.BatchedMesh(Math.max(1, pieces.length), Math.max(1, vertices), 0, material);
  const ids = new Map(shapes.map((g) => [g, mesh.addGeometry(g)] as const)), white = new THREE.Color('#ffffff'), gone = new Set<number>(), shown = new Uint8Array(pieces.length), at = { x: Infinity, z: Infinity };
  pieces.forEach((p, i) => { mesh.addInstance(ids.get(p.geometry)!); mesh.setMatrixAt(i, p.place); mesh.setColorAt(i, p.tint ?? white); mesh.setVisibleAt(i, false); });
  mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.perObjectFrustumCulled = false; mesh.frustumCulled = false;
  return { mesh, hide(i) { gone.add(i); shown[i] = 0; mesh.setVisibleAt(i, false); }, show(i) { gone.delete(i); at.x = Infinity; }, update(x, z) {
    if (Math.hypot(x - at.x, z - at.z) < STRIDE) return;
    at.x = x; at.z = z; pieces.forEach((p, i) => { const e = p.place.elements, near = !gone.has(i) && Math.hypot(e[12] - x, e[14] - z) < p.range * VIEW.reach; if (near !== Boolean(shown[i])) { shown[i] = near ? 1 : 0; mesh.setVisibleAt(i, near); } });
  } };
}
