import * as THREE from 'three';
import type { Loose } from '../world/instances';

const CELL = 12, FLYING = 20, GRAVITY = 14, SETTLED = 0.35;
interface Flyer { mesh: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; rest: boolean; life: number }

/** Bins, cones, sofas and barriers: they stand still until a car sends them flying. */
export class Knockables {
  readonly group = new THREE.Group();
  private readonly cells = new Map<string, Loose[]>();
  private readonly flyers: Flyer[] = [];
  constructor(things: readonly Loose[], private readonly heightAt: (x: number, z: number) => number) {
    for (const t of things) { const key = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`; this.cells.set(key, [...(this.cells.get(key) ?? []), t]); }
  }
  /** Sends everything touching the circle away with the speed that hit it. Returns how many things were hit. */
  hit(x: number, z: number, r: number, vx: number, vz: number): number {
    let count = 0; const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const key = `${i + a},${j + b}`, list = this.cells.get(key), touched = list?.filter((t) => Math.hypot(t.x - x, t.z - z) < t.r + r);
      if (!list || !touched?.length) continue;
      this.cells.set(key, list.filter((t) => !touched.includes(t)));
      for (const t of touched) { t.hide(); this.launch(t, x, z, vx, vz); count++; }
    }
    return count;
  }
  private launch(t: Loose, x: number, z: number, vx: number, vz: number) {
    const mesh = new THREE.Mesh(t.geometry, t.material), speed = Math.hypot(vx, vz), dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) || 1; mesh.castShadow = true;
    t.place.decompose(mesh.position, mesh.quaternion, mesh.scale);
    this.flyers.push({ mesh, v: new THREE.Vector3(vx * 0.85 + (dx / d) * speed * 0.35, 1.6 + speed * 0.24, vz * 0.85 + (dz / d) * speed * 0.35), spin: new THREE.Vector3(vz, (Math.random() - 0.5) * speed, -vx).multiplyScalar(0.35), rest: false, life: 0 });
    this.group.add(mesh);
    if (this.flyers.length > FLYING) this.flyers.shift()!.mesh.removeFromParent();
  }
  update(dt: number) {
    for (const f of this.flyers) {
      if (f.rest) continue;
      f.life += dt; f.v.y -= GRAVITY * dt; f.mesh.position.addScaledVector(f.v, dt);
      const turn = f.spin.length() * dt; if (turn > 1e-4) f.mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(f.spin.clone().normalize(), turn));
      const floor = this.heightAt(f.mesh.position.x, f.mesh.position.z) + 0.25;
      if (f.mesh.position.y < floor) { f.mesh.position.y = floor; f.v.set(f.v.x * 0.6, Math.abs(f.v.y) * 0.36, f.v.z * 0.6); f.spin.multiplyScalar(0.62); if (f.v.length() < SETTLED + 0.6 || f.life > 8) f.rest = true; }
    }
  }
}
