import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Vec2 } from '../core/math';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { frondTexture } from './textures';

const CHUNK = 160, HIGH_DETAIL = 130, MAX_DISTANCE = 950;

function crown(fronds: number, segments: number, seed: number) {
  const rnd = createRng(seed), pos: number[] = [], uv: number[] = [];
  for (let f = 0; f < fronds; f++) {
    const yaw = f * 2.39996, lift = 1.15 - (f / fronds) * 1.35, length = 3.3 + rnd() * 0.9, c = Math.cos(yaw), s = Math.sin(yaw);
    const spine = Array.from({ length: segments + 1 }, (_, i) => { const t = i / segments; return [Math.cos(lift) * length * t * (1 - 0.12 * t), 6.4 + Math.sin(lift) * length * t - 2.1 * t * t] as const; });
    for (let i = 0; i < segments; i++) for (const side of [-1, 1]) {
      const v = (k: number, edge: number): number[] => { const [r, y] = spine[k], w = edge * 0.85; return [c * r - s * w * side, y - edge * 0.28, s * r + c * w * side]; };
      pos.push(...v(i, 0), ...v(i, 1), ...v(i + 1, 1), ...v(i, 0), ...v(i + 1, 1), ...v(i + 1, 0));
      const e = 0.5 + side * 0.5, a = i / segments, b = (i + 1) / segments;
      uv.push(0.5, a, e, a, e, b, 0.5, a, e, b, 0.5, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const n = g.getAttribute('normal'); // bend normals upward so crowns light softly
  for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(n.getX(i) * 0.3, 1, n.getZ(i) * 0.3).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

export function createPalms(spots: readonly Vec2[], field: HeightField, world: CollisionWorld) {
  const group = new THREE.Group(), rnd = createRng(8), byChunk = new Map<string, Vec2[]>();
  for (const p of spots) { const k = `${Math.floor(p[0] / CHUNK)},${Math.floor(p[1] / CHUNK)}`; const l = byChunk.get(k); if (l) l.push(p); else byChunk.set(k, [p]); world.addCircle(p[0], p[1], 0.32); }
  const leaf = new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85 }), bark = new THREE.MeshStandardMaterial({ color: '#7d6549', roughness: 1 });
  const high = crown(24, 4, 3), low = crown(9, 2, 4), trunk = new THREE.CylinderGeometry(0.2, 0.32, 6.6, 7).translate(0, 3.2, 0), stub = mergeGeometries([new THREE.CylinderGeometry(0.22, 0.3, 6.6, 3).translate(0, 3.2, 0)]);
  const chunks = [...byChunk].map(([, list]) => {
    const near = new THREE.Group(), far = new THREE.Group(), matrices = list.map(([x, z]) => {
      const s = 0.72 + rnd() * 0.6;
      return new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) - 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.12, rnd() * 6.3, (rnd() - 0.5) * 0.12)), new THREE.Vector3(s, s * (0.8 + rnd() * 0.5), s));
    });
    const add = (to: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, shadow: boolean) => { const mesh = new THREE.InstancedMesh(g, m, matrices.length); matrices.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.castShadow = shadow; mesh.computeBoundingSphere(); to.add(mesh); };
    add(near, high, leaf, true); add(near, trunk, bark, true); add(far, low, leaf, false); add(far, stub, bark, false);
    group.add(near, far);
    return { near, far, x: list.reduce((a, p) => a + p[0], 0) / list.length, z: list.reduce((a, p) => a + p[1], 0) / list.length };
  });
  return {
    group,
    update(x: number, z: number) {
      for (const c of chunks) { const d = Math.hypot(c.x - x, c.z - z); c.near.visible = d < HIGH_DETAIL; c.far.visible = !c.near.visible && d < MAX_DISTANCE; }
    },
  };
}
