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
export function aim(bone: THREE.Object3D, child: THREE.Object3D, wanted: THREE.Vector3) {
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

type Limb = readonly [bones: readonly [string, string, string], upper: Dir, lower: Dir];
/** Hands on the bars, knees around the tank, feet on the pegs. */
const RIDER: readonly Limb[] = ([[1, 'L'], [-1, 'R']] as const).flatMap(([s, side]): Limb[] => [
  [['UpperArm', 'Forearm', 'Hand'].map((b) => `Bip01_${side}_${b}`) as unknown as Limb[0], [s * 0.35, -0.62, 0.75], [s * 0.02, -0.12, 1]],
  [['Thigh', 'Calf', 'Foot'].map((b) => `Bip01_${side}_${b}`) as unknown as Limb[0], [s * 0.34, -0.3, 0.88], [s * -0.06, -0.95, -0.32]],
]);
export function poseRider(root: THREE.Object3D, figure: THREE.Object3D): void {
  root.updateWorldMatrix(true, true); const facing = root.getWorldQuaternion(new THREE.Quaternion());
  for (const [names, upper, lower] of RIDER) {
    const bones = names.map((n) => figure.getObjectByName(n)); if (bones.some((b) => !b)) return;
    aim(bones[0]!, bones[1]!, WANTED.set(...upper).normalize().applyQuaternion(facing)); aim(bones[1]!, bones[2]!, WANTED.set(...lower).normalize().applyQuaternion(facing));
  }
}

/** Both arms under whatever he carries. */
const CARRY: readonly (readonly [side: string, upper: Dir, fore: Dir])[] = [['L', [0.2, -0.72, 0.55], [-0.12, 0.1, 1]], ['R', [-0.2, -0.72, 0.55], [0.12, 0.1, 1]]];
export function poseCarry(root: THREE.Object3D, figure: THREE.Object3D): void {
  root.updateWorldMatrix(true, true); const facing = root.getWorldQuaternion(new THREE.Quaternion());
  for (const [side, upper, fore] of CARRY) {
    const bones = ['UpperArm', 'Forearm', 'Hand'].map((b) => figure.getObjectByName(`Bip01_${side}_${b}`)); if (bones.some((b) => !b)) return;
    aim(bones[0]!, bones[1]!, WANTED.set(...upper).normalize().applyQuaternion(facing)); aim(bones[1]!, bones[2]!, WANTED.set(...fore).normalize().applyQuaternion(facing));
  }
}

/** Work for the hands while the legs stand still. */
export type Chore = 'sweep' | 'photo' | 'traffic';
export function poseChore(root: THREE.Object3D, figure: THREE.Object3D, chore: Chore, time: number): void {
  root.updateWorldMatrix(true, true); const facing = root.getWorldQuaternion(new THREE.Quaternion()), sway = chore === 'sweep' ? Math.sin(time * 2.6) * 0.45 : Math.sin(time * 0.8) * 0.03;
  const beckon = 0.5 + 0.5 * Math.sin(time * 4.2); // one arm keeps the other road waiting, the other hurries this one along
  const arms: readonly (readonly [side: string, upper: Dir, fore: Dir])[] = chore === 'traffic' ? [['L', [1, 0.02 + sway, 0.1], [0.95, 0.12 + sway, 0.2]], ['R', [-0.35, -0.3, 0.85], [0.15 - beckon * 0.5, 0.95 - beckon * 0.45, 0.35 + beckon * 0.5]]] : chore === 'photo' ? [['L', [0.3, -0.25, 0.75], [-0.3, 0.6, 0.62]], ['R', [-0.3, -0.25, 0.75], [0.3, 0.6, 0.62]]] : [['L', [0.1 + sway, -0.75, 0.5], [-0.35 + sway, -0.3, 0.8]], ['R', [-0.25 + sway, -0.7, 0.45], [0.3 + sway, 0.15, 0.8]]];
  for (const [side, upper, fore] of arms) {
    const bones = ['UpperArm', 'Forearm', 'Hand'].map((b) => figure.getObjectByName(`Bip01_${side}_${b}`)); if (bones.some((b) => !b)) return;
    aim(bones[0]!, bones[1]!, WANTED.set(...upper).normalize().applyQuaternion(facing)); aim(bones[1]!, bones[2]!, WANTED.set(...fore).normalize().applyQuaternion(facing));
  }
}

/** A big man in a chair: the arms go round his middle, and the hands rest on top of his knees. */
export function poseBroadSeat(root: THREE.Object3D, figure: THREE.Object3D): void {
  root.updateWorldMatrix(true, true); const facing = root.getWorldQuaternion(new THREE.Quaternion());
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const bones = ['UpperArm', 'Forearm', 'Hand'].map((b) => figure.getObjectByName(`Bip01_${side}_${b}`)); if (bones.some((b) => !b)) return;
    aim(bones[0]!, bones[1]!, WANTED.set(s * 0.52, -0.72, 0.46).normalize().applyQuaternion(facing)); aim(bones[1]!, bones[2]!, WANTED.set(s * -0.22, -0.16, 0.96).normalize().applyQuaternion(facing));
  }
}

/** The right hand goes up and scratches the head: his tell before a lie. The elbow is worked out, so the hand lands on the hair whatever the body is doing. */
export function poseScratch(root: THREE.Object3D, figure: THREE.Object3D, time: number): void {
  root.updateWorldMatrix(true, true); const facing = root.getWorldQuaternion(new THREE.Quaternion()), size = root.getWorldScale(new THREE.Vector3()).y, head = figure.getObjectByName('Bip01_Head'), bones = ['UpperArm', 'Forearm', 'Hand'].map((b) => figure.getObjectByName(`Bip01_R_${b}`)); if (!head || bones.some((b) => !b)) return;
  const [shoulder, elbow, hand] = bones.map((b) => b!.getWorldPosition(new THREE.Vector3())), upper = shoulder.distanceTo(elbow), fore = elbow.distanceTo(hand);
  const wrist = head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-0.15 + Math.sin(time * 13) * 0.012, 0.13, -0.02).multiplyScalar(size).applyQuaternion(facing)), reach = wrist.clone().sub(shoulder), far = Math.min(reach.length(), (upper + fore) * 0.98); reach.normalize();
  const along = (upper * upper - fore * fore + far * far) / (2 * far), out = new THREE.Vector3(-1, 0.1, 0.35).applyQuaternion(facing); out.addScaledVector(reach, -out.dot(reach)).normalize();
  const bend = shoulder.clone().addScaledVector(reach, along).addScaledVector(out, Math.sqrt(Math.max(0, upper * upper - along * along)));
  aim(bones[0]!, bones[1]!, WANTED.copy(bend).sub(shoulder).normalize()); aim(bones[1]!, bones[2]!, WANTED.copy(shoulder).addScaledVector(reach, far).sub(bend).normalize());
}

/** Asking for forgiveness, in four degrees. */
export interface Plea { act: 'beg' | 'cry' | 'mercy' | 'salute'; time: number }
const PLEAS: Record<Plea['act'], { left: Arms['left']; right: Arms['right']; bow: number; bob: number; pace: number }> = {
  beg: { left: [[0.12, -0.8, 0.5], [-0.42, 0.62, 0.62]], right: [[-0.12, -0.8, 0.5], [0.42, 0.62, 0.62]], bow: 0.38, bob: 0.2, pace: 5 },
  cry: { left: [[0.2, -0.72, 0.6], [-0.34, 0.9, 0.1]], right: [[-0.2, -0.72, 0.6], [0.34, 0.9, 0.1]], bow: 0.5, bob: 0.05, pace: 17 },
  mercy: { left: [[0.7, 0.35, 0.4], [0.1, 0.95, 0.25]], right: [[-0.7, 0.35, 0.4], [-0.1, 0.95, 0.25]], bow: -0.12, bob: 0.1, pace: 7 },
  salute: { left: [[0.85, 0.12, 0.35], [-0.72, 0.62, 0.05]], right: [[-0.1, -1, 0], [-0.03, -1, 0.05]], bow: -0.06, bob: 0.015, pace: 24 },
};
/** Bends the back, shakes, and arranges the hands, on top of the standing motion. */
export function posePlea(root: THREE.Object3D, figure: THREE.Object3D, { act, time }: Plea): void {
  const p = PLEAS[act], bow = p.bow + Math.sin(time * p.pace) * p.bob; root.updateWorldMatrix(true, true); const facing = root.getWorldQuaternion(new THREE.Quaternion());
  const spine = figure.getObjectByName('Bip01_Spine1'), neck = figure.getObjectByName('Bip01_Neck'); if (spine && neck) aim(spine, neck, WANTED.set(0, Math.cos(bow), Math.sin(bow)).applyQuaternion(facing));
  for (const [side, [upper, fore]] of [['L', p.left], ['R', p.right]] as const) {
    const bones = ['UpperArm', 'Forearm', 'Hand'].map((b) => figure.getObjectByName(`Bip01_${side}_${b}`)); if (bones.some((b) => !b)) return;
    aim(bones[0]!, bones[1]!, WANTED.set(...upper).normalize().applyQuaternion(facing)); aim(bones[1]!, bones[2]!, WANTED.set(...fore).normalize().applyQuaternion(facing));
  }
}
