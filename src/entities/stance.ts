import * as THREE from 'three';
import { clamp } from '../core/math';
import { aim } from './fightPose';

type Dir = readonly [number, number, number];
type Limb = readonly [bones: readonly [string, string, string], upper: Dir, lower: Dir];
const ALONG = new THREE.Vector3(), WANTED = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), FACING = new THREE.Quaternion(), TURN = new THREE.Quaternion(), TILT = new THREE.Quaternion(), PARENT = new THREE.Quaternion(), WORLD = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3();
const arm = (s: 'L' | 'R', upper: Dir, fore: Dir): Limb => [[`Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`, `Bip01_${s}_Hand`], upper, fore];
const leg = (s: 'L' | 'R', thigh: Dir, calf: Dir): Limb => [[`Bip01_${s}_Thigh`, `Bip01_${s}_Calf`, `Bip01_${s}_Foot`], thigh, calf];

/** Leaving the ground: one knee up, arms swinging along. Coming down: both feet reach for it, arms out for balance. */
const LEAPING: readonly Limb[] = [leg('L', [0.08, -0.55, 0.8], [0.02, -0.95, -0.3]), leg('R', [-0.08, -0.95, -0.3], [-0.02, -0.75, -0.65]), arm('L', [0.45, -0.85, -0.2], [0.2, -0.35, 0.85]), arm('R', [-0.45, -0.75, 0.45], [-0.1, 0.1, 1])];
const LANDING: readonly Limb[] = [leg('L', [0.12, -0.9, 0.42], [0.03, -1, 0.02]), leg('R', [-0.12, -0.95, 0.22], [-0.03, -0.98, -0.18]), arm('L', [0.85, -0.45, 0.05], [0.6, -0.1, 0.6]), arm('R', [-0.85, -0.45, 0.05], [-0.6, -0.1, 0.6])];
/** Both palms against a wall. */
const BRACED: readonly Limb[] = [arm('L', [0.35, -0.8, 0.25], [-0.05, 0.85, 0.5]), arm('R', [-0.35, -0.8, 0.25], [0.05, 0.85, 0.5])];
/** Arms fly out when somebody is pushed. */
const REELING: readonly Limb[] = [arm('L', [0.8, -0.55, 0.15], [0.55, 0.15, 0.75]), arm('R', [-0.8, -0.55, 0.15], [-0.55, 0.15, 0.75])];

/** Turns a limb part of the way from where the clip has it to where it is wanted. */
function reach(figure: THREE.Object3D, [names, upper, lower]: Limb, other: Limb | null, mix: number, k: number): void {
  const [a, b, c] = names.map((n) => figure.getObjectByName(n)); if (!a || !b || !c) return;
  for (const [bone, child, i] of [[a, b, 1], [b, c, 2]] as const) {
    bone.updateWorldMatrix(false, true); ALONG.setFromMatrixPosition(child.matrixWorld).sub(A.setFromMatrixPosition(bone.matrixWorld)).normalize();
    WANTED.set(...(i === 1 ? upper : lower)); if (other) WANTED.lerp(B.set(...other[i]), mix); WANTED.normalize().applyQuaternion(FACING);
    aim(bone, child, ALONG.lerp(WANTED, k).normalize().clone());
  }
}
const lay = (root: THREE.Object3D, figure: THREE.Object3D, limbs: readonly Limb[], others: readonly Limb[] | null, mix: number, k: number): void => { root.updateWorldMatrix(true, true); root.getWorldQuaternion(FACING); limbs.forEach((l, i) => reach(figure, l, others ? others[i] : null, mix, k)); };

/** In the air at this vertical speed; `k` is how far he has left his walk behind. */
export const poseAir = (root: THREE.Object3D, figure: THREE.Object3D, rising: number, k: number): void => lay(root, figure, LEAPING, LANDING, clamp(0.5 - rising / 5, 0, 1), k);
export const poseBrace = (root: THREE.Object3D, figure: THREE.Object3D, k: number): void => lay(root, figure, BRACED, null, 0, k);
export const poseReel = (root: THREE.Object3D, figure: THREE.Object3D, k: number): void => lay(root, figure, REELING, null, 0, k);

/** Radians that a neck turns to the side and up or down, and the angle past which nobody bothers. */
const MOST_TURN = 1.05, MOST_NOD = 0.35, BEHIND = 1.9;
/** Where to turn the head to see a point, in the body's own frame; straight ahead for what lies behind. */
export function glance(heading: number, dx: number, dy: number, dz: number): readonly [turn: number, nod: number] {
  const turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - heading), Math.cos(Math.atan2(dx, dz) - heading)); if (Math.abs(turn) > BEHIND) return [0, 0];
  return [clamp(turn, -MOST_TURN, MOST_TURN), clamp(Math.atan2(dy, Math.hypot(dx, dz)), -MOST_NOD, MOST_NOD)];
}
/** Shares a turn of the head between neck and head. */
export function turnHead(root: THREE.Object3D, figure: THREE.Object3D, turn: number, nod: number): void {
  if (Math.abs(turn) + Math.abs(nod) < 0.01) return; root.updateWorldMatrix(true, false); root.getWorldQuaternion(FACING);
  for (const [name, share] of [['Bip01_Neck', 0.4], ['Bip01_Head', 0.6]] as const) {
    const bone = figure.getObjectByName(name); if (!bone?.parent) continue;
    bone.updateWorldMatrix(true, false); ACROSS.set(1, 0, 0).applyQuaternion(FACING); TURN.setFromAxisAngle(UP, turn * share).multiply(TILT.setFromAxisAngle(ACROSS, -nod * share));
    bone.getWorldQuaternion(WORLD).premultiply(TURN); bone.parent.getWorldQuaternion(PARENT); bone.quaternion.copy(PARENT.invert().multiply(WORLD)); bone.updateMatrixWorld(true);
  }
}
