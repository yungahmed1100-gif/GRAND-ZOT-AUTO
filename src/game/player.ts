import { clamp, damp, wrapAngle } from '../core/math';
import { Character, HAIDOZO } from '../entities/character';
import type { CollisionWorld } from '../world/collision';
import type { Footing } from '../world/footing';
import type { HeightField } from '../world/heightField';

const WALK = 2.1, RUN = 6.2, LIMP = 4.4, JUMP = 4.4, GRAVITY = 12, RADIUS = 0.34, HIPS = 0.5;
/** The highest step he takes without jumping, and how quickly he is up. */
const STEP_UP = 0.5, STEP_PACE = 14;

/** Haidozo on foot. */
export class Player {
  readonly body = new Character(HAIDOZO);
  x = 0; z = 0; heading = 0; speed = 0;
  lift = 0;
  /** Height of the seat he sits on; 0 while standing. */
  perch = 0;
  /** Seconds of limping left after a bad fall. */
  sore = 0;
  private fall = 0;
  /** Metres per second at which he came down in this step. */
  sank = 0;
  /** Metres that a pavement or a plank holds him above the ground. */
  private raised = 0;
  private readonly under = (x: number, z: number): number => { const up = this.footing.above(x, z); return this.field.at(x, z) + (up > this.raised + STEP_UP ? this.raised : up); };
  constructor(private readonly field: HeightField, private readonly world: CollisionWorld, private readonly footing: Footing) {}

  teleport(x: number, z: number, heading = this.heading) { Object.assign(this, { x, z, heading, speed: 0, lift: 0, fall: 0 }); }
  move(dt: number, side: number, forward: number, viewHeading: number, run: boolean, jump: boolean) {
    this.sore = Math.max(0, this.sore - dt); const moving = side !== 0 || forward !== 0, target = moving ? (run ? (this.sore ? LIMP : RUN) : WALK) * Math.min(1, Math.hypot(side, forward)) : 0;
    this.speed += (target - this.speed) * damp(9, dt);
    if (moving) this.heading += wrapAngle(viewHeading + Math.atan2(-side, forward) - this.heading) * damp(11, dt);
    if (jump && this.lift === 0) this.fall = JUMP;
    this.fall -= GRAVITY * dt; const aloft = this.lift > 0; this.lift = Math.max(0, this.lift + this.fall * dt); if (this.lift === 0) { if (aloft) { this.sank = -this.fall; this.body.thud(this.sank); } this.fall = 0; }
    const [gx, gz] = this.field.slope(this.x, this.z), climb = clamp(1 - Math.max(0, gx * Math.sin(this.heading) + gz * Math.cos(this.heading)) * 0.9, 0.12, 1);
    const nx = this.x + Math.sin(this.heading) * this.speed * climb * dt, nz = this.z + Math.cos(this.heading) * this.speed * climb * dt;
    const c = this.world.resolve(nx, nz, RADIUS);
    if (this.field.allows(this.x, this.z, c.x, c.z, 25)) { this.x = c.x; this.z = c.z; }
  }
  pushFrom(x: number, z: number, r: number) { const dx = this.x - x, dz = this.z - z, d = Math.hypot(dx, dz) || 1; if (d < r) { this.x = x + (dx / d) * r; this.z = z + (dz / d) * r; } }
  /** Lying on the ground after a fall. */
  get down(): boolean { return this.body.fallen !== null; }
  place(dt: number) {
    const lying = this.body.fallen; if (lying) { this.x = lying.x; this.z = lying.z; this.speed = 0; this.body.animate(0, dt); return; }
    const up = this.footing.above(this.x, this.z); if (up <= this.raised + STEP_UP) this.raised += (up - this.raised) * damp(STEP_PACE, dt); else this.raised = 0;
    this.body.footing = this.perch ? undefined : this.under;
    this.body.root.position.set(this.x, this.field.at(this.x, this.z) + (this.perch ? 0 : this.raised) + this.lift + (this.perch ? this.perch - HIPS : 0) + 0.02, this.z); this.body.root.rotation.y = this.heading;
    this.body.animate(this.speed, dt, this.lift > 0.05);
  }
}
