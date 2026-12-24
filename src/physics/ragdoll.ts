import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Physics } from './engine';

interface Part { bone: string; to: string; radius: number; mass: number; joins?: string }
const side = (s: 'L' | 'R'): Part[] => [
  { bone: `${s}_UpperArm`, to: `${s}_Forearm`, radius: 0.05, mass: 2.5, joins: 'Spine2' }, { bone: `${s}_Forearm`, to: `${s}_Hand`, radius: 0.042, mass: 1.6, joins: `${s}_UpperArm` },
  { bone: `${s}_Thigh`, to: `${s}_Calf`, radius: 0.08, mass: 8, joins: 'Pelvis' }, { bone: `${s}_Calf`, to: `${s}_Foot`, radius: 0.055, mass: 4, joins: `${s}_Thigh` },
];
/** Ordered from the hips outwards, so parents are always posed before their children. */
const PARTS: readonly Part[] = [{ bone: 'Pelvis', to: 'Spine1', radius: 0.13, mass: 12 }, { bone: 'Spine2', to: 'Neck', radius: 0.14, mass: 18, joins: 'Pelvis' }, { bone: 'Head', to: '', radius: 0.11, mass: 5, joins: 'Spine2' }, ...side('L'), ...side('R')];
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Quaternion();

/** A person gone limp: a dozen joined pieces that carry the skeleton with them. */
export class Ragdoll {
  private readonly limbs: { bone: THREE.Object3D; body: RAPIER.RigidBody }[] = [];
  private constructor(private readonly physics: Physics) {}

  /** Starts from whatever pose the figure is in, moving at `v`. */
  static start(physics: Physics, figure: THREE.Object3D, v: THREE.Vector3, tumble: number): Ragdoll | null {
    const { R } = physics, doll = new Ragdoll(physics), bodies = new Map<string, { body: RAPIER.RigidBody; at: THREE.Vector3; q: THREE.Quaternion }>(), find = (n: string) => figure.getObjectByName(`Bip01_${n}`);
    figure.updateWorldMatrix(true, true); if (PARTS.some((p) => !find(p.bone))) return null;
    const across = new THREE.Vector3(v.z, 0, -v.x).normalize().multiplyScalar(tumble);
    for (const p of PARTS) {
      const bone = find(p.bone)!, at = bone.getWorldPosition(new THREE.Vector3()), q = bone.getWorldQuaternion(new THREE.Quaternion()), end = p.to ? find(p.to)?.getWorldPosition(new THREE.Vector3()) : at.clone().add(new THREE.Vector3(0, 0.1, 0)); if (!end) return null;
      const back = q.clone().invert(), along = end.clone().sub(at).applyQuaternion(back), length = along.length(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
      const shape = R.ColliderDesc.capsule(Math.max(0.01, length / 2 - p.radius * 0.6), p.radius).setTranslation(along.x / 2, along.y / 2, along.z / 2).setRotation(turn).setMass(p.mass).setFriction(0.9).setRestitution(0.05);
      const body = physics.body(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(q).setLinvel(v.x, v.y, v.z).setAngvel(across).setAngularDamping(3.2).setLinearDamping(0.25).setCcdEnabled(true), shape, true);
      const parent = p.joins ? bodies.get(p.joins) : undefined;
      if (parent) { const from = at.clone().sub(parent.at).applyQuaternion(parent.q.clone().invert()); physics.world.createImpulseJoint(R.JointData.spherical(from, { x: 0, y: 0, z: 0 }), parent.body, body, true); }
      bodies.set(p.bone, { body, at, q }); doll.limbs.push({ bone, body });
    }
    return doll;
  }
  /** Where the hips are. */
  get at(): { x: number; y: number; z: number } { return this.limbs[0].body.translation(); }
  get speed(): number { const v = this.limbs[0].body.linvel(); return Math.hypot(v.x, v.y, v.z); }
  /** Lays the skeleton over the pieces. */
  apply(): void {
    for (const [i, { bone, body }] of this.limbs.entries()) {
      const parent = bone.parent; if (!parent) continue;
      parent.updateWorldMatrix(true, false); parent.matrixWorld.decompose(V, P, W); const q = body.rotation();
      bone.quaternion.copy(P.invert()).multiply(Q.set(q.x, q.y, q.z, q.w));
      if (!i) { const p = body.translation(); bone.position.copy(parent.worldToLocal(V.set(p.x, p.y, p.z))); }
      bone.updateMatrix();
    }
  }
  end(): void { for (const l of this.limbs) this.physics.free(l.body); this.limbs.length = 0; }
}
