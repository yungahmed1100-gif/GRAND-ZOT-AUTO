import { clamp, damp, wrapAngle } from '../core/math';
import { Character, HAIDOZO } from '../entities/character';
import type { CollisionWorld } from '../world/collision';
import type { Footing } from '../world/footing';
import type { HeightField } from '../world/heightField';
import { BODY } from './crowd';

const WALK = 2.1, RUN = 6.2, LIMP = 4.4, RADIUS = 0.34, HIPS = 0.5;
/** Up slowly and down quickly, with the same height and time in the air as one gravity of 12 and a leap of 4.4. */
const JUMP = 4, RISING = 9.9, FALLING = 14.9;
/** Seconds: knees bend before he leaves the ground, a key pressed too early still counts, and one pressed just after an edge. */
const CROUCH = 0.07, EARLY = 0.12, LATE = 0.1;
/** How quickly he changes speed and turns, on the ground and in the air. */
const GAIN = 9, TURN = 11, AIR_GAIN = 1.2, AIR_TURN = 0.6;
/** The highest step he takes without jumping, how quickly he is up, how far down is a fall, and how high he can pull himself up. */
const STEP_UP = 0.5, STEP_PACE = 14, DROP = 0.35, CLIMB = 0.32;
/** Share of his way that a wall leaves him below which he stops pushing, how quickly his body turns along it, and m/s that count as standing. */
const HEAD_ON = 0.3, VEER = 9, CREEP = 0.35;
/** m/s of a landing after which he staggers, and after which he goes down. */
const STAGGER = 5.6, SPRAWL = 8;

/** Haidozo on foot. */
export class Player {
  readonly body = new Character(HAIDOZO);
  x = 0; z = 0; heading = 0;
  /** Metres per second that he really covers. */
  speed = 0;
  lift = 0;
  /** Height of the seat he sits on; 0 while standing. */
  perch = 0;
  /** Seconds of limping left after a bad fall. */
  sore = 0;
  /** He leans on a wall that he cannot pass. */
  against = false;
  /** Metres per second at which he came down in this step. */
  sank = 0;
  /** Set when a landing was too hard to stay on his feet. */
  sprawled = false;
  private fall = 0;
  /** The speed he is trying for, which a wall may not let him have. */
  private drive = 0;
  /** A wall stood right in his way in the last step. */
  private blocked = false;
  private held = false; private wanted = 0; private crouch = 0; private grounded = 0;
  private veer = 0; private veering = 0;
  /** Metres that a pavement, a plank or a low wall holds him above the ground. */
  private raised = 0;
  private readonly under = (x: number, z: number): number => this.field.at(x, z) + this.above(x, z, STEP_UP);
  constructor(private readonly field: HeightField, private readonly world: CollisionWorld, private readonly footing: Footing) {}

  /** Metres that something holds a foot up here, if it is no more than `most` above him. */
  private above(x: number, z: number, most: number): number {
    const ground = this.field.at(x, z), up = this.footing.above(x, z), top = this.world.topAt(x, z, ground + this.raised + this.lift + most) - ground;
    return Math.max(up > this.raised + most ? this.raised : up, top);
  }
  /** Metres of his shoes above the bare ground. */
  get height(): number { return this.raised + this.lift; }
  /** Puts him on something this high. */
  stand(height: number): void { this.raised = height; }

  teleport(x: number, z: number, heading = this.heading) { Object.assign(this, { x, z, heading, speed: 0, drive: 0, lift: 0, fall: 0, crouch: 0, wanted: 0, raised: 0, veer: 0, veering: 0, against: false }); }
  move(dt: number, side: number, forward: number, viewHeading: number, run: boolean, jump: boolean) {
    this.sore = Math.max(0, this.sore - dt); const aloft = this.lift > 0, moving = side !== 0 || forward !== 0, target = moving ? (run ? (this.sore ? LIMP : RUN) : WALK) * Math.min(1, Math.hypot(side, forward)) : 0;
    if (this.speed === 0 && !this.blocked) this.drive = 0; // something else has stopped him
    if (!aloft || moving) this.drive += (target - this.drive) * damp(aloft ? AIR_GAIN : GAIN, dt);
    if (moving) this.heading += wrapAngle(viewHeading + Math.atan2(-side, forward) - this.heading) * damp(aloft ? AIR_TURN : TURN, dt);
    this.leap(dt, jump); this.advance(dt, moving);
  }
  /** Up and down. */
  private leap(dt: number, jump: boolean): void {
    this.wanted = jump && !this.held ? EARLY : Math.max(0, this.wanted - dt); this.held = jump;
    this.grounded = this.lift > 0 ? this.grounded - dt : LATE;
    if (this.wanted > 0 && this.grounded > 0 && !this.crouch && this.fall <= 0) { this.wanted = 0; this.crouch = CROUCH; this.body.thud(1.4); }
    if (this.crouch && (this.crouch -= dt) <= 0) { this.crouch = 0; this.grounded = 0; this.fall = JUMP; }
    if (this.lift === 0 && this.fall <= 0) { this.fall = 0; return; }
    this.fall -= (this.fall > 0 ? RISING : FALLING) * dt; this.lift += this.fall * dt; if (this.lift > 0) return;
    this.sank = -this.fall; this.lift = 0; this.fall = 0; this.body.thud(this.sank);
    if (this.sank > STAGGER) { this.drive *= 0.45; this.body.balance.push(0.9, 0); } if (this.sank > SPRAWL) this.sprawled = true;
  }
  /** Along the ground, around walls, and up or down edges. */
  private advance(dt: number, moving: boolean): void {
    const [gx, gz] = this.field.slope(this.x, this.z), sin = Math.sin(this.heading), cos = Math.cos(this.heading), climb = this.raised > 0 ? 1 : clamp(1 - Math.max(0, gx * sin + gz * cos) * 0.9, 0.12, 1), step = this.drive * climb * dt, ground = this.field.at(this.x, this.z);
    const c = this.world.slide(this, this.x + sin * step, this.z + cos * step, RADIUS, ground + this.height + (this.lift > 0 ? CLIMB : STEP_UP)), dx = c.x - this.x, dz = c.z - this.z, far = Math.hypot(dx, dz), share = step > 1e-6 ? far / step : 1;
    this.against = this.blocked = false; this.speed = this.drive; let along = 0, still = false;
    if (c.hit && step > 1e-6) {
      this.speed = Math.min(this.drive, far / dt / climb);
      if (share < HEAD_ON) { this.blocked = true; this.against = moving && this.lift === 0; this.drive = Math.min(this.drive, WALK); still = far / dt < CREEP; if (still) this.speed = 0; } else along = wrapAngle(Math.atan2(dx, dz) - this.heading);
    }
    this.veering = clamp(along, -1.3, 1.3); if (still) { this.edge(dt, ground); return; }
    if (this.field.allows(this.x, this.z, c.x, c.z, 25)) { this.x = c.x; this.z = c.z; } else this.speed = 0;
    this.edge(dt, ground);
  }
  /** What holds him up changes under his feet: a small step is climbed, a big one is a fall. */
  private edge(dt: number, before: number): void {
    const up = this.above(this.x, this.z, this.lift > 0 ? CLIMB : STEP_UP), high = this.height;
    if (this.lift > 0) { this.raised = up; this.lift = high + before - this.field.at(this.x, this.z) - up; if (this.lift <= 0) { this.lift = 0; this.sank = Math.max(0, -this.fall); this.body.thud(this.sank); this.fall = 0; } return; }
    if (this.raised - up > DROP) { this.lift = this.raised - up; this.raised = up; this.fall = 0; this.grounded = LATE; return; }
    this.raised += (up - this.raised) * damp(STEP_PACE, dt);
  }
  /** Somebody or something moves him; walls still hold. */
  shove(dx: number, dz: number): void { const c = this.world.slide(this, this.x + dx, this.z + dz, RADIUS, this.field.at(this.x, this.z) + this.height + STEP_UP); this.x = c.x; this.z = c.z; }
  /** Loses the part of his speed that goes towards (nx, nz). Returns how fast that was. */
  lose(nx: number, nz: number): number { const into = this.drive * Math.max(0, Math.sin(this.heading) * nx + Math.cos(this.heading) * nz); this.drive = Math.max(0, this.drive - into * 0.6); this.speed = Math.min(this.speed, this.drive); return into; }
  pushFrom(x: number, z: number, r: number) { const dx = this.x - x, dz = this.z - z, d = Math.hypot(dx, dz) || 1; if (d < r) this.shove((dx / d) * (r - d), (dz / d) * (r - d)); }
  /** Lying on the ground after a fall. */
  get down(): boolean { return this.body.fallen !== null; }
  get radius(): number { return BODY; }
  place(dt: number) {
    const lying = this.body.fallen; if (lying) { this.x = lying.x; this.z = lying.z; this.speed = 0; this.raised = 0; this.body.animate(0, dt); return; }
    if (this.speed < 0.3) this.veering = 0; this.veer += (this.veering - this.veer) * damp(VEER, dt);
    this.body.footing = this.perch ? undefined : this.under; this.body.bracing = this.against && !this.perch;
    this.body.root.position.set(this.x, this.field.at(this.x, this.z) + (this.perch ? this.perch - HIPS : this.raised) + this.lift + 0.02, this.z); this.body.root.rotation.y = this.heading + this.veer;
    this.body.animate(this.speed, dt, this.lift > 0.05 ? this.fall : undefined);
  }
}
