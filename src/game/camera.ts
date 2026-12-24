import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';

const SENSITIVITY = 0.0025, RECENTRE_DELAY = 1.4;
/** Metres behind him inside a room, and how far below the ceiling the camera stays. */
const STEPS = 12, INDOORS = 2.7, HEADROOM = 0.18;

/** Third-person orbit camera that drifts back behind the car while driving. */
export class ChaseCamera {
  yaw = 0; pitch = 0.2;
  /** How fast it follows the mouse, from the settings. */
  look = 1;
  private distance = 5;
  private wanted = 1;
  private idle = 9;
  private jolt = 0;
  private readonly focus = new THREE.Vector3();
  constructor(readonly camera: THREE.PerspectiveCamera, private readonly field: HeightField, private readonly world: CollisionWorld) {}
  snap(x: number, z: number, heading: number) { this.yaw = heading; this.pitch = 0.16; this.focus.set(x, this.field.at(x, z) + 1.5, z); }
  /** A knock that dies away within half a second. */
  shake(amount: number) { this.jolt = Math.min(0.5, Math.max(this.jolt, amount)); }
  update(dt: number, o: { x: number; z: number; heading: number; speed: number; inCar: boolean; seat?: readonly [back: number, up: number]; lookX: number; lookY: number; zoom: number }) {
    if (o.lookX || o.lookY) { const turn = SENSITIVITY * this.look; this.yaw -= o.lookX * turn; this.pitch = clamp(this.pitch + o.lookY * turn, -0.25, 1.2); this.idle = 0; } else this.idle += dt;
    this.wanted = clamp(this.wanted + o.zoom * 0.12, 0.6, 2.2);
    if (o.inCar && this.idle > RECENTRE_DELAY && o.speed > 2) { this.yaw += wrapAngle(o.heading - this.yaw) * damp(2.6, dt); this.pitch += (0.17 - this.pitch) * damp(1.5, dt); }
    const [back, up] = o.seat ?? [6.3, 1.25], roof = this.field.roof(o.x, o.z), goal = (o.inCar ? back + o.speed * 0.045 : roof < Infinity ? INDOORS : 4.1) * this.wanted;
    this.distance += (goal - this.distance) * damp(5, dt);
    const ground = this.field.at(o.x, o.z), target = new THREE.Vector3(o.x, ground + (o.inCar ? up : 1.55), o.z);
    this.focus.lerp(target, o.inCar ? 1 : damp(18, dt)); this.focus.x = o.x; this.focus.z = o.z;
    const cp = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    let d = this.distance;
    for (let s = 1; s <= STEPS; s++) { const t = (this.distance * s) / STEPS, p = this.focus.clone().addScaledVector(dir, t); if (this.world.blocks(p.x, p.z, p.y)) { d = Math.max(0.9, t - this.distance / STEPS); break; } }
    const pos = this.focus.clone().addScaledVector(dir, d);
    pos.y = Math.max(pos.y, this.field.at(pos.x, pos.z) + 0.45); if (roof < Infinity) pos.y = Math.min(pos.y, roof - HEADROOM);
    this.jolt *= 1 - damp(6, dt);
    if (this.jolt > 0.002) pos.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.jolt));
    this.camera.position.copy(pos); this.camera.lookAt(this.focus.x, this.focus.y + (o.inCar ? 0.35 : 0.12), this.focus.z);
    const fov = 58 + (o.inCar ? clamp(o.speed * 0.42, 0, 19) : 0);
    if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * damp(4, dt); this.camera.updateProjectionMatrix(); }
  }
}
