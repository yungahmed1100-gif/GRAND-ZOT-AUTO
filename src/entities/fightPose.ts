import * as THREE from 'three';
import type { FighterPose, Move } from '../game/fight';

type Dir = readonly [number, number, number];
interface Arms { left: readonly [upper: Dir, fore: Dir]; right: readonly [upper: Dir, fore: Dir]; lean: number }
/** Arm directions in the person's own frame: +x is his left, +z is forward. */
const GUARD: Arms = { left: [[0.25, -0.8, 0.5], [-0.25, 0.75, 0.6]], right: [[-0.3, -0.85, 0.35], [0.3, 0.8, 0.5]], lean: 0.08 };
const TARGETS: Record<Move, Arms> = {
  guard: GUARD,
  punchLeft: { left: [[-0.05, 0, 1], [-0.12, 0.05, 1]], right: GUARD.right, lean: 0.2 },
  punchRight: { left: GUARD.left, right: [[0.05, 0, 1], [0.12, 0.05, 1]], lean: 0.2 },
  block: { left: [[0.2, -0.25, 0.9], [-0.4, 0.95, 0.15]], right: [[-0.2, -0.25, 0.9], [0.4, 0.95, 0.15]], lean: 0.02 },
  parry: { left: [[0.2, -0.25, 0.9], [-0.4, 0.95, 0.15]], right: [[-0.2, -0.25, 0.9], [0.4, 0.95, 0.15]], lean: -0.05 },
  dodge: { left: GUARD.left, right: GUARD.right, lean: -0.38 },
  stagger: { left: [[0.7, -0.5, 0.3], [0.3, 0.2, 0.9]], right: [[-0.7, -0.5, 0.3], [-0.3, 0.2, 0.9]], lean: -0.3 },
  yield: { left: [[0.75, 0.35, 0.3], [-0.1, 1, 0.1]], right: [[-0.75, 0.35, 0.3], [0.1, 1, 0.1]], lean: -0.05 },
};
const ALONG = new THREE.Vector3(), WANTED = new THREE.Vector3(), A = new THREE.Vector3(), TURN = new THREE.Quaternion(), WORLD = new THREE.Quaternion(), PARENT = new THREE.Quaternion();

/** How far a move has unfolded: punches fly out late and snap back, the rest eases in and out. */
const reach = ({ move, t }: FighterPose) => move === 'guard' || move === 'block' || move === 'yield' ? 1 : Math.sin(Math.PI * Math.min(1, move.startsWith('punch') ? t ** 1.3 : t));

/** Turns a bone until its child lies in the wanted direction, whatever way the skeleton was drawn. */
function aim(bone: THREE.Object3D, child: THREE.Object3D, wanted: THREE.Vector3) {
  bone.updateWorldMatrix(false, true); ALONG.setFromMatrixPosition(child.matrixWorld).sub(A.setFromMatrixPosition(bone.matrixWorld)).normalize();
  TURN.setFromUnitVectors(ALONG, wanted); bone.getWorldQuaternion(WORLD).premultiply(TURN); bone.parent!.getWorldQuaternion(PARENT); bone.quaternion.copy(PARENT.invert().multiply(WORLD)); bone.updateMatrixWorld(true);
}
/** Puts both arms of a captured skeleton into a fighting pose, on top of whatever the legs are doing. Returns the lean of the body. */
export function poseFighter(root: THREE.Object3D, figure: THREE.Object3D, pose: FighterPose): number {
  const target = TARGETS[pose.move], k = reach(pose); root.updateWorldMatrix(true, true); const facing = root.getWorldQuaternion(new THREE.Quaternion());
  for (const [side, from, to] of [['L', GUARD.left, target.left], ['R', GUARD.right, target.right]] as const) {
    const bones = ['UpperArm', 'Forearm', 'Hand'].map((b) => figure.getObjectByName(`Bip01_${side}_${b}`)); if (bones.some((b) => !b)) return 0;
    for (const i of [0, 1] as const) aim(bones[i]!, bones[i + 1]!, WANTED.set(...from[i]).lerp(A.set(...to[i]), k).normalize().applyQuaternion(facing));
  }
  return GUARD.lean + (target.lean - GUARD.lean) * k;
}
