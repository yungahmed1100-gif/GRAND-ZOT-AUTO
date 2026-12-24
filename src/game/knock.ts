import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Physics } from '../physics/engine';
import type { Loose } from '../world/instances';

const CELL = 12, MOVING = 36, LYING = 70, GRAVITY = 14, SETTLED = 0.35, DENSITY = 75, LIGHTEST = 3, HEAVIEST = 140, NEIGHBOUR = 0.55, SLEEPY = 1.2, LOST = 90;
interface Flyer { mesh: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; rest: boolean; life: number; still: number; body?: RAPIER.RigidBody; offset: THREE.Vector3; /** What it was before it was moved. */ thing?: Loose }
interface Shape { half: THREE.Vector3; centre: THREE.Vector3; mass: number }
const TURN = new THREE.Quaternion(), SHIFT = new THREE.Vector3();

/** Bins, cones, chairs, crates and lamp posts: they stand still until something moves them, then obey physics. */
export class Knockables {
  readonly group = new THREE.Group();
  /** Arrives after the first screen; until then things fly in a simple arc. */
  physics: Physics | null = null;
  private readonly cells = new Map<string, Loose[]>();
  private readonly flyers: Flyer[] = [];
  private readonly moved = new Set<Loose>();
  private readonly shapes = new Map<THREE.BufferGeometry, Shape>();
  constructor(things: readonly Loose[], private readonly heightAt: (x: number, z: number) => number) { for (const t of things) this.add(t); }
  private add(t: Loose) { const key = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`, list = this.cells.get(key); if (list) list.push(t); else this.cells.set(key, [t]); }
  /** Things moving right now. */
  get moving(): number { return this.flyers.filter((f) => !f.rest).length; }

  private near(x: number, z: number, r: number, power: number): Loose[] {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), out: Loose[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of this.cells.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(t.x - x, t.z - z) < t.r + r && power >= (t.firm ?? 0)) out.push(t);
    return out;
  }
  private take(t: Loose) { const key = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`; this.cells.set(key, (this.cells.get(key) ?? []).filter((o) => o !== t)); t.hide(); t.moved = true; this.moved.add(t); if (t.solid) t.solid.gone = true; }
  /** Tidies up a place: whatever was moved from there stands where it used to. */
  restore(x: number, z: number, r: number): void {
    for (const t of this.moved) {
      if (!t.show || Math.hypot(t.x - x, t.z - z) > r) continue;
      for (const f of this.flyers.filter((o) => o.thing?.place === t.place)) { this.flyers.splice(this.flyers.indexOf(f), 1); this.settle(f); f.mesh.removeFromParent(); }
      this.moved.delete(t); t.moved = false; t.show(); this.add(t);
    }
  }
  /** Sends everything touching the circle away with the speed that hit it. `power` is that speed as felt from a car of ordinary weight. Returns what was hit. */
  hit(x: number, z: number, r: number, vx: number, vz: number, power = Math.hypot(vx, vz)): Loose[] {
    const touched = this.near(x, z, r, power), behind = this.physics ? touched.flatMap((t) => this.near(t.x, t.z, NEIGHBOUR, 0)).filter((t) => !t.firm && !touched.includes(t)) : [];
    for (const t of touched) { this.take(t); this.launch(t, x, z, vx, vz); }
    for (const t of new Set(behind)) { this.take(t); this.launch(t, x, z, 0, 0); }
    return touched;
  }
  /** Nudged by somebody on foot. Heavy things ignore him. */
  nudge(x: number, z: number, vx: number, vz: number): number {
    if (!this.physics) return 0;
    const light = this.near(x, z, 0.3, 0).filter((t) => !t.firm && this.shapeOf(t).mass < 60); for (const t of light) { this.take(t); this.launch(t, x, z, vx * 0.5, vz * 0.5, false); } return light.length;
  }
  /** The nearest thing a man can lift, standing or lying. `inPlace` leaves out what has been moved. */
  closest(x: number, z: number, r: number, inPlace = false): Loose | null {
    const reachable = this.near(x, z, r, Infinity).filter((t) => t.name && !t.firm && !t.taken), lying = inPlace ? [] : this.flyers.filter((f) => f.thing?.name && Math.hypot(f.mesh.position.x - x, f.mesh.position.z - z) < r).map((f): Loose => ({ ...f.thing!, x: f.mesh.position.x, z: f.mesh.position.z, seat: undefined }));
    return [...reachable, ...lying].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z) || b.place.elements[13] - a.place.elements[13])[0] ?? null;
  }
  /** Takes the nearest liftable thing out of the world; the caller holds its mesh. Whatever stood on it falls. */
  pick(x: number, z: number, r: number): { mesh: THREE.Mesh; thing: Loose } | null {
    const t = this.closest(x, z, r); if (!t) return null;
    const flyer = this.flyers.find((f) => f.thing?.place === t.place); if (flyer) { this.flyers.splice(this.flyers.indexOf(flyer), 1); this.settle(flyer); return { mesh: flyer.mesh, thing: flyer.thing! }; }
    const above = this.near(t.x, t.z, 0.1, 0).filter((o) => o !== t && !o.firm && o.name); this.take(t); for (const o of above) { this.take(o); this.launch(o, t.x, t.z, 0, 0, false); }
    return { mesh: this.meshOf(t), thing: t };
  }
  /** Lets go of something that was picked up. */
  release(mesh: THREE.Mesh, thing: Loose, v: THREE.Vector3, spin: THREE.Vector3): void { this.throw(mesh, v, spin, this.shapeOf(thing), thing.shape, thing); }
  sizeOf(t: Loose): { half: THREE.Vector3; centre: THREE.Vector3 } { return this.shapeOf(t); }
  private shapeOf(t: Loose): Shape {
    const known = this.shapes.get(t.geometry); if (known) return known;
    t.geometry.computeBoundingBox(); const box = t.geometry.boundingBox!, half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5), centre = box.getCenter(new THREE.Vector3());
    const shape = { half: half.max(new THREE.Vector3(0.03, 0.03, 0.03)), centre, mass: t.mass ?? Math.min(HEAVIEST, Math.max(LIGHTEST, half.x * half.y * half.z * 8 * DENSITY)) }; this.shapes.set(t.geometry, shape); return shape;
  }
  private meshOf(t: Loose): THREE.Mesh {
    const mesh = new THREE.Mesh(t.geometry, t.material); mesh.castShadow = mesh.receiveShadow = true; if (t.tint) { mesh.material = (t.material as THREE.MeshStandardMaterial).clone(); (mesh.material as THREE.MeshStandardMaterial).color.copy(t.tint); }
    t.place.decompose(mesh.position, mesh.quaternion, mesh.scale); return mesh;
  }
  private launch(t: Loose, x: number, z: number, vx: number, vz: number, up = true) {
    const mesh = this.meshOf(t), speed = Math.hypot(vx, vz), dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) || 1, kick = up ? 1 : 0;
    const pole = t.shape === 'pole', v = pole ? new THREE.Vector3(vx * 0.25, 0.4, vz * 0.25) : new THREE.Vector3(vx * 0.8 + (dx / d) * speed * 0.3, kick * Math.min(6, 0.5 + speed * 0.2), vz * 0.8 + (dz / d) * speed * 0.3);
    this.throw(mesh, v, new THREE.Vector3(vz, (Math.random() - 0.5) * speed * kick, -vx).multiplyScalar(pole ? 0.055 : 0.3), this.shapeOf(t), t.shape, t);
  }
  /** Puts a loose piece into the world: a bumper, a bonnet, something dropped. */
  throw(mesh: THREE.Mesh, v: THREE.Vector3, spin: THREE.Vector3, shape: Shape = this.shapeOf({ geometry: mesh.geometry } as Loose), form: Loose['shape'] = 'box', thing?: Loose): void {
    const f: Flyer = { mesh, v, spin, thing, rest: false, life: 0, still: 0, offset: shape.centre.clone().multiply(mesh.scale) }, P = this.physics;
    if (P) {
      const { half: h } = shape, at = SHIFT.copy(f.offset).applyQuaternion(mesh.quaternion).add(mesh.position), D = P.R.ColliderDesc;
      const collider = form === 'round' || form === 'pole' ? D.cylinder(h.y, form === 'pole' ? 0.12 : Math.max(h.x, h.z)) : form === 'ball' ? D.ball(h.y) : D.cuboid(h.x, h.y, h.z);
      if (form === 'pole') { f.offset.set(0, h.y, 0); at.copy(f.offset).applyQuaternion(mesh.quaternion).add(mesh.position); }
      f.body = P.body(P.R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y + 0.04, at.z).setRotation(mesh.quaternion).setLinvel(v.x, v.y, v.z).setAngvel(spin).setAngularDamping(0.5).setLinearDamping(0.12).setCcdEnabled(v.length() > 12), collider.setMass(shape.mass).setFriction(0.75).setRestitution(form === 'ball' ? 0.6 : 0.18));
    }
    this.flyers.push(f); this.group.add(mesh); this.tidy();
  }
  /** Keeps the number of moving and lying things within bounds: the oldest go first. */
  private tidy() {
    const moving = this.flyers.filter((f) => !f.rest); for (const f of moving.slice(0, Math.max(0, moving.length - MOVING))) this.settle(f);
    while (this.flyers.length > LYING) { const f = this.flyers.shift()!; this.settle(f); f.mesh.removeFromParent(); }
  }
  private settle(f: Flyer) { f.rest = true; if (f.body) { this.physics?.free(f.body); f.body = undefined; } }

  update(dt: number): void {
    for (const f of this.flyers) { if (f.rest) continue; f.life += dt; if (f.body) this.follow(f, f.body, dt); else this.fall(f, dt); }
  }
  /** Wakes things that came to rest when a vehicle or a person reaches them again. */
  disturb(x: number, z: number, r: number, vx: number, vz: number): void {
    if (!this.physics || Math.hypot(vx, vz) < 0.6) return;
    for (const f of this.flyers) { if (!f.rest || Math.hypot(f.mesh.position.x - x, f.mesh.position.z - z) > r + 0.8) continue; const { mesh } = f; this.flyers.splice(this.flyers.indexOf(f), 1); this.throw(mesh, new THREE.Vector3(vx * 0.3, 0, vz * 0.3), new THREE.Vector3(), f.thing ? this.shapeOf(f.thing) : undefined, f.thing?.shape, f.thing); return; }
  }
  private follow(f: Flyer, body: RAPIER.RigidBody, dt: number) {
    const p = body.translation(), q = body.rotation(), v = body.linvel(); f.mesh.quaternion.copy(TURN.set(q.x, q.y, q.z, q.w)); f.mesh.position.set(p.x, p.y, p.z).sub(SHIFT.copy(f.offset).applyQuaternion(f.mesh.quaternion));
    f.still = body.isSleeping() || Math.hypot(v.x, v.y, v.z) < 0.08 ? f.still + dt : 0;
    if (f.still > SLEEPY || f.life > LOST) this.settle(f); else if (p.y < this.heightAt(p.x, p.z) - 3) { this.settle(f); f.mesh.visible = false; }
  }
  private fall(f: Flyer, dt: number) {
    f.v.y -= GRAVITY * dt; f.mesh.position.addScaledVector(f.v, dt);
    const turn = f.spin.length() * dt; if (turn > 1e-4) f.mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(f.spin.clone().normalize(), turn));
    const floor = this.heightAt(f.mesh.position.x, f.mesh.position.z) + 0.25;
    if (f.mesh.position.y < floor) { f.mesh.position.y = floor; f.v.set(f.v.x * 0.6, Math.abs(f.v.y) * 0.36, f.v.z * 0.6); f.spin.multiplyScalar(0.62); if (f.v.length() < SETTLED + 0.6 || f.life > 8) f.rest = true; }
  }
}
