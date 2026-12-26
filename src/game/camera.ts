import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import type { HeightField } from '../world/heightField';
import { restRig, stepRig } from './cameraRig';

const SENSITIVITY = 0.0025, RECENTRE_DELAY = 1.4;
/** Metres behind him inside a room, and how far below the ceiling the camera stays. */
const CUT = 14, STEPS = 12, INDOORS = 2.7, HEADROOM = 0.18;

/** The shot over one person's shoulder at the face of another: metres back, aside and up, the height it looks at, and its lens. */
const SHOULDER = { back: 1.0, side: 0.56, up: 1.66, look: 1.1, fov: 42 };
/** The same with a wall right behind him. */
const TIGHT = { back: 0.25, side: 0.72 };
export interface Shot { from: { x: number; z: number }; to: { x: number; z: number; /** Lower for somebody on a chair. */ drop: number } }

/** Third-person orbit camera that drifts back behind the car while driving. */
export class ChaseCamera {
  yaw = 0; pitch = 0.2;
  /** How fast it follows the mouse, from the settings. */
  look = 1;
  private distance = 5;
  private wanted = 1;
  private idle = 9;
  private jolt = 0;
  /** Holds the picture still for people whom a moving camera makes ill. */
  calm = false;
  private rig = restRig();
  private stride = 0;
  private paceWas = 0;
  /** 1 while the conversation shot has the picture. */
  private close = 0;
  private cut = false;
  private readonly shotAt = new THREE.Vector3();
  private readonly shotTo = new THREE.Vector3();
  private side = 1;
  private readonly focus = new THREE.Vector3();
  constructor(readonly camera: THREE.PerspectiveCamera, private readonly field: HeightField, private readonly world: CollisionWorld) {}
  snap(x: number, z: number, heading: number) { this.yaw = heading; this.pitch = 0.16; this.focus.set(x, this.field.at(x, z) + 1.5, z); }
  /** A knock that dies away within half a second. */
  shake(amount: number) { this.jolt = Math.min(0.5, Math.max(this.jolt, amount)); }
  /** Works out the conversation shot; false where a wall leaves no room for it. */
  private frame({ from, to }: Shot): boolean {
    const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz); if (d < 0.4) return false;
    const ux = dx / d, uz = dz / d, base = this.field.at(from.x, from.z), y = base + SHOULDER.up - to.drop * 0.3;
    for (const [side, back, out] of [[this.side, SHOULDER.back, SHOULDER.side], [-this.side, SHOULDER.back, SHOULDER.side], [this.side, TIGHT.back, TIGHT.side], [-this.side, TIGHT.back, TIGHT.side]]) {
      const x = from.x - ux * back + uz * out * side, z = from.z - uz * back - ux * out * side;
      if ([0.4, 0.75, 1.15].some((t) => this.world.blocks(from.x + (x - from.x) * t, from.z + (z - from.z) * t, y))) continue;
      this.side = side; this.shotAt.set(x, Math.max(y, this.field.at(x, z) + 0.6), z); this.shotTo.set(to.x, this.field.at(to.x, to.z) + SHOULDER.look - to.drop, to.z); return true;
    }
    return false;
  }
  /** Lets the springs of the rig take up what happened since the last frame. */
  private weigh(dt: number, o: { speed: number; inCar: boolean; push?: { forward: number; sideways: number }; drop?: number }) {
    if (dt <= 0) return; if (!o.inCar) this.stride += o.speed * dt; const gained = (o.speed - this.paceWas) / dt; this.paceWas = o.speed;
    this.rig = stepRig(this.rig, { forward: o.push?.forward ?? gained, sideways: o.push?.sideways ?? 0, drop: o.drop ?? 0, speed: o.speed, stride: this.stride, driving: o.inCar }, dt);
  }
  update(dt: number, o: { x: number; z: number; heading: number; speed: number; inCar: boolean; seat?: readonly [back: number, up: number]; lookX: number; lookY: number; zoom: number; /** How the car is being pushed, m/s², and how hard something just came down. */ push?: { forward: number; sideways: number }; drop?: number; talk?: Shot | null }) {
    if (o.lookX || o.lookY) { const turn = SENSITIVITY * this.look; this.yaw -= o.lookX * turn; this.pitch = clamp(this.pitch + o.lookY * turn, -0.25, 1.2); this.idle = 0; } else this.idle += dt;
    this.wanted = clamp(this.wanted + o.zoom * 0.12, 0.6, 2.2);
    if (o.inCar && this.idle > RECENTRE_DELAY && o.speed > 2) { this.yaw += wrapAngle(o.heading - this.yaw) * damp(2.6, dt); this.pitch += (0.17 - this.pitch) * damp(1.5, dt); }
    const [back, up] = o.seat ?? [6.3, 1.25], roof = this.field.roof(o.x, o.z), goal = (o.inCar ? back + o.speed * 0.045 : roof < Infinity ? INDOORS : 4.1) * this.wanted;
    this.distance += (goal - this.distance) * damp(5, dt);
    const ground = this.field.at(o.x, o.z), target = new THREE.Vector3(o.x, ground + (o.inCar ? up : 1.55), o.z);
    this.focus.lerp(target, o.inCar ? 1 : damp(18, dt)); this.focus.x = o.x; this.focus.z = o.z;
    this.weigh(dt, o); const { rig } = this, still = this.calm ? 0 : 1 - this.close, reach = Math.max(1, this.distance + rig.back * still);
    const cp = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    let d = reach;
    for (let s = 1; s <= STEPS; s++) { const t = (reach * s) / STEPS, p = this.focus.clone().addScaledVector(dir, t); if (this.world.blocks(p.x, p.z, p.y)) { d = Math.max(0.9, t - reach / STEPS); break; } }
    const pos = this.focus.clone().addScaledVector(dir, d), room = (d / reach) * still; // no swinging into a wall
    pos.x += Math.cos(this.yaw) * rig.side * room; pos.z -= Math.sin(this.yaw) * rig.side * room; pos.y += rig.up * room;
    pos.y = Math.max(pos.y, this.field.at(pos.x, pos.z) + 0.45); if (roof < Infinity) pos.y = Math.min(pos.y, roof - HEADROOM);
    this.jolt *= 1 - damp(6, dt);
    if (this.jolt > 0.002) pos.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.jolt));
    const look = new THREE.Vector3(this.focus.x, this.focus.y + (o.inCar ? 0.35 : 0.12), this.focus.z), talking = o.talk ? this.frame(o.talk) : false;
    // Somebody watched from afar: cut to him and back, or the picture would fly through the houses.
    const far = talking && this.shotAt.distanceTo(pos) > CUT; if (far || this.cut) this.close = talking ? 1 : 0; this.cut = far;
    this.close += ((talking ? 1 : 0) - this.close) * damp(7, dt); if (this.close < 0.002) this.close = 0;
    if (this.close) { pos.lerp(this.shotAt, this.close); look.lerp(this.shotTo, this.close); }
    this.camera.position.copy(pos); this.camera.lookAt(look); if (still) this.camera.rotateZ(rig.roll * still);
    const fov = talking ? SHOULDER.fov : 58 + (o.inCar ? clamp(o.speed * 0.42, 0, 19) : 0);
    if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * damp(4, dt); this.camera.updateProjectionMatrix(); }
  }
}
