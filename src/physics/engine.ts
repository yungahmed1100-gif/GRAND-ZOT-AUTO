import type RAPIER from '@dimforge/rapier3d-compat';
import type { Obstacle } from '../entities/vehicleKinds';
import type { CollisionWorld, Solid } from '../world/collision';
import type { HeightField } from '../world/heightField';

type Rapier = typeof RAPIER;
/** Half the side of the ground around the action, and how far it may drift before new ground is laid. */
const HALF = 60, DRIFT = 26, WALL = 5, ROAD_LIFT = 0.07, MOVER_RANGE = 30, SLOWEST = 1 / 30, FASTEST = 1 / 240;
/** Collision groups: what a thing is, and what it touches. */
const GROUND = 0x0001ffff, MOVING = 0x00020001 | 0x0004, LOOSE = 0x0004ffff, LIMB = 0x00080007;

/** Something with an engine or feet, which shoves things aside and is not shoved itself. */
export interface Shover { key: object; circles: readonly Obstacle[]; y: number; height: number }

/** A small physics world that exists only around whatever is falling, rolling or tumbling. */
export class Physics {
  readonly world: RAPIER.World;
  private readonly still: RAPIER.RigidBody;
  private ground: RAPIER.Collider | null = null;
  private centre = { x: Infinity, z: Infinity };
  private readonly walls = new Map<Solid, RAPIER.Collider>();
  private readonly shovers = new Map<object, RAPIER.RigidBody>();
  /** Bodies in use. Nothing is computed while it is zero. */
  awake = 0;

  private constructor(readonly R: Rapier, private readonly field: HeightField, private readonly solids: CollisionWorld) {
    this.world = new R.World({ x: 0, y: -9.81, z: 0 }); this.still = this.world.createRigidBody(R.RigidBodyDesc.fixed());
  }
  /** Fetches the engine after the game is on screen. The game works without it, only simpler. */
  static async load(field: HeightField, solids: CollisionWorld): Promise<Physics | null> {
    try { const { default: R } = await import('@dimforge/rapier3d-compat'); await R.init(); return new Physics(R, field, solids); }
    catch (e) { console.warn('Physics engine unavailable; using simple movement', e); return null; }
  }

  /** A body of the game's own: `limb` parts of one person do not touch each other. */
  body(desc: RAPIER.RigidBodyDesc, shape: RAPIER.ColliderDesc, limb = false): RAPIER.RigidBody {
    const b = this.world.createRigidBody(desc); this.world.createCollider(shape.setCollisionGroups(limb ? LIMB : LOOSE), b); this.awake++; return b;
  }
  free(b: RAPIER.RigidBody): void { this.world.removeRigidBody(b); this.awake--; }

  private layGround(x: number, z: number) {
    const { cell, x0, z0 } = this.field.grid, i0 = Math.floor((x - HALF - x0) / cell), j0 = Math.floor((z - HALF - z0) / cell), n = Math.ceil((HALF * 2) / cell) + 1, points = new Float32Array(n * n * 3), index: number[] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const px = x0 + (i0 + i) * cell, pz = z0 + (j0 + j) * cell, k = j * n + i; points.set([px, this.field.at(px, pz) + ROAD_LIFT, pz], k * 3);
      if (i && j) index.push(k - n - 1, k - 1, k - n, k - n, k - 1, k);
    }
    if (this.ground) this.world.removeCollider(this.ground, false);
    this.ground = this.world.createCollider(this.R.ColliderDesc.trimesh(points, new Uint32Array(index)).setCollisionGroups(GROUND).setFriction(0.9), this.still);
    this.centre = { x, z }; this.raiseWalls(x, z);
  }
  private raiseWalls(x: number, z: number) {
    for (const c of this.walls.values()) this.world.removeCollider(c, false); this.walls.clear();
    for (const s of this.solids.within(x, z, HALF)) {
      const shape = s.poly ? this.prism(s) : this.R.ColliderDesc.cylinder(WALL / 2, Math.max(0.08, s.r)).setTranslation(s.x, this.field.at(s.x, s.z) + WALL / 2, s.z);
      if (shape) this.walls.set(s, this.world.createCollider(shape.setCollisionGroups(GROUND), this.still));
    }
  }
  private prism(s: Solid): RAPIER.ColliderDesc | null {
    const base = Math.min(...s.poly!.map(([a, b]) => this.field.at(a, b))) - 0.5, top = Math.min(s.top, base + WALL);
    return this.R.ColliderDesc.convexHull(new Float32Array(s.poly!.flatMap(([a, b]) => [a, base, b, a, Math.max(top, base + 0.7), b])));
  }

  /** One step. `x` and `z` are where things are happening. */
  step(dt: number, x: number, z: number, shovers: readonly Shover[]): void {
    if (!this.awake || dt <= 0) return;
    if (Math.hypot(x - this.centre.x, z - this.centre.z) > DRIFT) this.layGround(x, z);
    for (const [solid, c] of this.walls) if (solid.gone) { this.world.removeCollider(c, true); this.walls.delete(solid); }
    this.shove(shovers.filter(({ circles: [c] }) => c && Math.hypot(c.x - x, c.z - z) < MOVER_RANGE));
    this.world.timestep = Math.min(SLOWEST, Math.max(FASTEST, dt)); this.world.step();
  }
  private shove(list: readonly Shover[]) {
    const seen = new Set<object>();
    for (const s of list) {
      seen.add(s.key); const mid = s.circles.reduce((m, c) => ({ x: m.x + c.x / s.circles.length, z: m.z + c.z / s.circles.length }), { x: 0, z: 0 }), a = s.circles[0], b = s.circles[s.circles.length - 1];
      const turn = a === b ? 0 : Math.atan2(a.x - b.x, a.z - b.z), at = { x: mid.x, y: s.y + s.height / 2 + 0.12, z: mid.z }, spin = { x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) }, known = this.shovers.get(s.key);
      if (known) { const p = known.translation(); if (Math.hypot(p.x - at.x, p.z - at.z) < 4) { known.setNextKinematicTranslation(at); known.setNextKinematicRotation(spin); } else { known.setTranslation(at, false); known.setRotation(spin, false); } continue; }
      const body = this.world.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x, at.y, at.z).setRotation(spin)), long = Math.hypot(a.x - b.x, a.z - b.z) / 2 + a.r;
      this.world.createCollider(this.R.ColliderDesc.cuboid(a.r * 0.96, s.height / 2, long).setCollisionGroups(MOVING).setFriction(0.3), body); this.shovers.set(s.key, body);
    }
    for (const [key, body] of this.shovers) if (!seen.has(key)) { this.world.removeRigidBody(body); this.shovers.delete(key); }
  }
}
