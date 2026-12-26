import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import { aim } from './fightPose';

const H = new THREE.Vector3(), K = new THREE.Vector3(), A = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), N = new THREE.Vector3(), FORE = new THREE.Vector3(), ACROSS = new THREE.Vector3();
const FACING = new THREE.Quaternion(), SHOE = new THREE.Quaternion(), TILT = new THREE.Quaternion(), PARENT = new THREE.Quaternion();
/** Metres a foot may be moved, how far the hips may sink, how steep a shoe may stand, and how fast both follow. */
const MOST = 0.42, DEEPEST = 0.3, STEEPEST = 0.55, FOLLOW = 16, HIPS = 10, SHOE_LENGTH = 0.12, LIFTED = 0.14, FORWARD = 0.08, STILL = 0.004;

/** Where the knee goes when the foot is to stand at `foot`: in the plane it already bends in, and never backwards. */
export function bendKnee(hip: THREE.Vector3, knee: THREE.Vector3, foot: THREE.Vector3, thigh: number, calf: number, forward: THREE.Vector3): THREE.Vector3 {
  U.subVectors(foot, hip); const far = clamp(U.length(), Math.abs(thigh - calf) + 0.01, (thigh + calf) * 0.999); U.normalize();
  N.subVectors(knee, hip).addScaledVector(forward, FORWARD); N.addScaledVector(U, -N.dot(U)).normalize(); // the push keeps an almost straight knee from folding backwards
  const along = (thigh * thigh + far * far - calf * calf) / (2 * far); return new THREE.Vector3().copy(hip).addScaledVector(U, along).addScaledVector(N, Math.sqrt(Math.max(0, thigh * thigh - along * along)));
}
interface Leg { thigh: THREE.Object3D; calf: THREE.Object3D; foot: THREE.Object3D; /** Metres its ground lies above the middle of his stance. */ up: number; tilt: number; /** Height of the ankle when the shoe is flat. */ rest: number }

/** Puts both feet on the ground they are over, whatever the captured step expected, and lowers the hips to the lower one. */
export class Footwork {
  private readonly legs: Leg[] = [];
  private readonly pelvis?: THREE.Object3D;
  private sink = 0;
  private dip = 0;
  private dipping = 0;
  constructor(private readonly root: THREE.Object3D, figure: THREE.Object3D) {
    this.pelvis = figure.getObjectByName('Bip01_Pelvis'); root.updateWorldMatrix(true, true);
    for (const s of ['L', 'R']) { const [thigh, calf, foot] = ['Thigh', 'Calf', 'Foot'].map((b) => figure.getObjectByName(`Bip01_${s}_${b}`)); if (thigh && calf && foot) this.legs.push({ thigh, calf, foot, up: 0, tilt: 0, rest: A.setFromMatrixPosition(foot.matrixWorld).y - root.getWorldPosition(H).y }); }
  }
  /** The knees give when he lands. */
  thud(speed: number): void { this.dipping += Math.min(2.4, speed * 0.42); }
  update(ground: (x: number, z: number) => number, dt: number): void {
    const { pelvis, root } = this; if (!pelvis || this.legs.length < 2) return;
    root.updateWorldMatrix(true, true); const base = root.matrixWorld.elements[13], k = damp(FOLLOW, dt), middle = ground(root.matrixWorld.elements[12], root.matrixWorld.elements[14]); root.getWorldQuaternion(FACING); FORE.set(0, 0, 1).applyQuaternion(FACING); ACROSS.set(1, 0, 0).applyQuaternion(FACING);
    for (const leg of this.legs) {
      A.setFromMatrixPosition(leg.foot.matrixWorld); leg.up += (clamp(ground(A.x, A.z) - middle, -MOST, MOST) - leg.up) * k;
      const raised = clamp((A.y - base - leg.rest) / LIFTED, 0, 1), slope = Math.atan2(ground(A.x + FORE.x * SHOE_LENGTH, A.z + FORE.z * SHOE_LENGTH) - ground(A.x - FORE.x * SHOE_LENGTH, A.z - FORE.z * SHOE_LENGTH), SHOE_LENGTH * 2);
      leg.tilt += (clamp(slope, -STEEPEST, STEEPEST) * (1 - raised) - leg.tilt) * k;
    }
    const step = Math.min(dt, 1 / 30); this.dipping -= (this.dip * 150 + this.dipping * 17) * step; this.dip = clamp(this.dip + this.dipping * step, 0, 0.26);
    this.sink += (Math.max(-DEEPEST, Math.min(0, ...this.legs.map((l) => l.up))) - this.sink) * damp(HIPS, dt); const lower = this.sink - this.dip;
    if (Math.abs(lower) < STILL && this.legs.every((l) => Math.abs(l.up) < STILL && Math.abs(l.tilt) < 0.02)) return;
    const goals = this.legs.map((l) => new THREE.Vector3().setFromMatrixPosition(l.foot.matrixWorld).setY(l.foot.matrixWorld.elements[13] + l.up));
    H.setFromMatrixPosition(pelvis.matrixWorld); H.y += lower; pelvis.parent!.worldToLocal(H); pelvis.position.copy(H); pelvis.updateMatrixWorld(true);
    this.legs.forEach((l, i) => this.place(l, goals[i]));
  }
  private place(l: Leg, goal: THREE.Vector3): void {
    l.foot.getWorldQuaternion(SHOE); H.setFromMatrixPosition(l.thigh.matrixWorld); K.setFromMatrixPosition(l.calf.matrixWorld); A.setFromMatrixPosition(l.foot.matrixWorld);
    const knee = bendKnee(H, K, goal, H.distanceTo(K), K.distanceTo(A), FORE); aim(l.thigh, l.calf, T.subVectors(knee, H).normalize()); K.setFromMatrixPosition(l.calf.matrixWorld); aim(l.calf, l.foot, T.subVectors(goal, K).normalize());
    // The shoe keeps the turn it had in the step, and follows the slope.
    TILT.setFromAxisAngle(ACROSS, -l.tilt); l.foot.parent!.getWorldQuaternion(PARENT); l.foot.quaternion.copy(PARENT.invert().multiply(TILT).multiply(SHOE)); l.foot.updateMatrixWorld(true);
  }
}

const LEAN_IN = 0.55, MOST_LEAN = 0.26, G = 9.81, SETTLE = 7;
/** Leaning into turns and into a start, away from a stop. */
export class Lean {
  forward = 0; aside = 0;
  private last: { heading: number; speed: number } | null = null;
  update(heading: number, speed: number, dt: number): void {
    if (dt <= 0) return; const { last } = this, turned = last ? Math.atan2(Math.sin(heading - last.heading), Math.cos(heading - last.heading)) / dt : 0, gained = last ? (speed - last.speed) / dt : 0; this.last = { heading, speed };
    const k = damp(SETTLE, dt); this.aside += (clamp((-speed * clamp(turned, -5, 5) * LEAN_IN) / G, -MOST_LEAN, MOST_LEAN) - this.aside) * k; this.forward += (clamp(gained * 0.012 + Math.max(0, speed - 2.5) * 0.016, -0.14, 0.17) - this.forward) * k;
  }
}
