import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Collapses the static meshes under `root` into one mesh per material. Subtrees in `keep` stay separate because they animate. */
export function bake(root: THREE.Object3D, keep: readonly THREE.Object3D[] = []) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), groups = new Map<THREE.Material, { parts: THREE.BufferGeometry[]; shadow: boolean }>(), used: THREE.Mesh[] = [];
  const visit = (node: THREE.Object3D) => {
    if (keep.includes(node)) return;
    if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh) && !Array.isArray(node.material)) {
      const source = node.geometry as THREE.BufferGeometry, part = source.index ? source.toNonIndexed() : source.clone();
      for (const name of Object.keys(part.attributes)) if (!['position', 'normal', 'uv'].includes(name)) part.deleteAttribute(name);
      if (!part.attributes.uv) part.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(part.attributes.position.count * 2), 2));
      part.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, node.matrixWorld));
      const entry = groups.get(node.material) ?? { parts: [], shadow: false };
      entry.parts.push(part); entry.shadow ||= node.castShadow; groups.set(node.material, entry); used.push(node);
    }
    node.children.forEach(visit);
  };
  visit(root);
  for (const m of used) m.removeFromParent();
  for (const [material, { parts, shadow }] of groups) { const mesh = new THREE.Mesh(mergeGeometries(parts), material); mesh.castShadow = shadow; mesh.receiveShadow = true; root.add(mesh); }
}
