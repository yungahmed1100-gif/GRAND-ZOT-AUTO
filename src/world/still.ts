import type * as THREE from 'three';

/** How deep to look for hidden branches before handing over to three.js: scene, group, person or car. */
const DEPTH = 3;

/** Marks a finished part of the world as never moving, so its hundreds of positions are worked out only once. */
export function freeze(root: THREE.Object3D): void { root.updateMatrixWorld(true); root.userData.still = true; }

/** Updates positions once per frame, skipping whatever is frozen or hidden. The renderer's own update is switched off. */
export function refreshPositions(node: THREE.Object3D, depth = DEPTH): void {
  if (node.userData.still || !node.visible) return;
  if (!depth) { node.updateMatrixWorld(true); return; }
  if (node.matrixAutoUpdate) node.updateMatrix();
  if (node.parent) node.matrixWorld.multiplyMatrices(node.parent.matrixWorld, node.matrix); else node.matrixWorld.copy(node.matrix);
  node.matrixWorldNeedsUpdate = false;
  for (const child of node.children) refreshPositions(child, depth - 1);
}
