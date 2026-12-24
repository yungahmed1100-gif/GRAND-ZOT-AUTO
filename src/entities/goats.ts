import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp, dist, wrapAngle, type Vec2 } from '../core/math';
import type { Mover } from '../game/people';
import type { GameWorld } from '../world/createWorld';

/** Where the herds graze: near the hostel, below the fort and by the workshop. */
const HERDS: readonly Vec2[] = [[46, -40], [-1075, -1330], [-655, -545]], HERD = 7, ROAM = 13, SEEN = 130, PACE = 0.55, TROT = 2.6, SMELL = 45, HOP = 6.5, HIPS = 0.44;
const COATS = ['#2a211c', '#f0e8da', '#5c4030', '#3b2c22', '#b9a283'];
const LEGS = [[0.085, 0.23], [-0.085, 0.23], [0.085, -0.25], [-0.085, -0.25]] as const;
interface Goat { x: number; z: number; heading: number; tx: number; tz: number; wait: number; step: number; hop: number; dx: number; dz: number; size: number; home: Vec2; eager?: boolean }

function bodyGeometry(): THREE.BufferGeometry {
  const ball = (rx: number, ry: number, rz: number, x: number, y: number, z: number, tilt = 0) => new THREE.SphereGeometry(1, 12, 9).scale(rx, ry, rz).rotateX(tilt).translate(x, y, z);
  const tube = (points: [number, number, number][], thick: number, thin: number) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 8, 1, 8), at = g.attributes.position, mid = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    for (let i = 0; i < at.count; i++) { const t = Math.floor(i / 9) / 8, c = mid.getPointAt(t), r = thick + (thin - thick) * t; at.setXYZ(i, c.x + (at.getX(i) - c.x) * r, c.y + (at.getY(i) - c.y) * r, c.z + (at.getZ(i) - c.z) * r); }
    g.computeVertexNormals(); return g;
  };
  const horn = (s: number) => tube([[s * 0.035, 0.98, 0.47], [s * 0.06, 1.1, 0.42], [s * 0.09, 1.12, 0.31], [s * 0.12, 1.05, 0.25]], 0.022, 0.006);
  const ear = (s: number) => ball(0.02, 0.095, 0.034, s * 0.085, 0.86, 0.47, 0.2);
  const haunch = (s: number, z: number) => ball(0.075, 0.17, 0.1, s * 0.09, 0.5, z);
  const parts = [ball(0.155, 0.17, 0.33, 0, 0.61, 0), ball(0.14, 0.17, 0.15, 0, 0.62, 0.2), ball(0.14, 0.165, 0.15, 0, 0.62, -0.2), tube([[0, 0.62, 0.24], [0, 0.74, 0.36], [0, 0.93, 0.45]], 0.125, 0.07), tube([[0, 0.95, 0.42], [0, 0.93, 0.54], [0, 0.85, 0.67]], 0.074, 0.042), ball(0.044, 0.042, 0.05, 0, 0.85, 0.665), ball(0.014, 0.06, 0.014, 0, 0.77, 0.63), tube([[0, 0.7, -0.32], [0, 0.78, -0.38], [0, 0.79, -0.44]], 0.032, 0.012), horn(1), horn(-1), ear(1), ear(-1), haunch(1, 0.23), haunch(-1, 0.23), haunch(1, -0.24), haunch(-1, -0.24)];
  return shade(mergeGeometries(parts));
}
/** One leg hanging from the hip, with a knee and a dark hoof. */
function legGeometry(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[0.022, -HIPS], [0.024, -HIPS + 0.045], [0.014, -HIPS + 0.07], [0.0155, -0.27], [0.021, -0.22], [0.02, -0.17], [0.045, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 8), at = g.attributes.position;
  return g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: at.count * 3 }, (_, i) => (at.getY(Math.floor(i / 3)) < -HIPS + 0.05 ? 0.2 : 0.85)), 3));
}
/** Darker underneath and streaked like real hair; each goat's own colour multiplies this. */
function shade(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const at = g.attributes.position, colors = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i), v = (0.62 + Math.min(1, Math.max(0, (y - 0.4) / 0.35)) * 0.38) * (0.9 + 0.1 * Math.sin(z * 47 + x * 31) * Math.sin(y * 39)); colors.set([v, v, v], i * 3); }
  return g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Goats that ignore horns, police and people. The one thing they do is hop out of a car's way. */
export class Goats {
  readonly group = new THREE.Group();
  private readonly herd: Goat[] = [];
  private readonly bodies: THREE.InstancedMesh; private readonly legs: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4(); private readonly leg = new THREE.Matrix4(); private readonly spin = new THREE.Matrix4();

  constructor(private readonly world: GameWorld) {
    const hair = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.6, vertexColors: true }), count = HERDS.length * HERD;
    this.bodies = new THREE.InstancedMesh(bodyGeometry(), hair, count); this.legs = new THREE.InstancedMesh(legGeometry(), hair, count * LEGS.length);
    for (const home of HERDS) for (let k = 0; k < HERD; k++) {
      const [x, z] = this.spot(home), i = this.herd.length, coat = new THREE.Color(COATS[(i * 3 + k) % COATS.length]);
      this.herd.push({ x, z, tx: x, tz: z, heading: Math.random() * 6.3, wait: Math.random() * 8, step: 0, hop: 0, dx: 0, dz: 0, size: k < 2 ? 0.62 : 0.92 + Math.random() * 0.2, home });
      this.bodies.setColorAt(i, coat); LEGS.forEach((_, j) => this.legs.setColorAt(i * 4 + j, coat));
    }
    for (const mesh of [this.bodies, this.legs]) { mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false; this.group.add(mesh); }
  }
  private spot([x, z]: Vec2): [number, number] { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * ROAM; return this.world.free(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.5); }
  /** Something edible landed here. Returns how many goats are on their way. */
  lure(x: number, z: number): number {
    const hungry = this.herd.filter((g) => dist(g.x, g.z, x, z) < SMELL);
    for (const g of hungry) { const a = Math.random() * 6.3; Object.assign(g, { tx: x + Math.cos(a) * 0.9, tz: z + Math.sin(a) * 0.9, wait: 0, eager: true }); }
    return hungry.length;
  }
  /** How far away the closest goat is. */
  nearest(x: number, z: number): number { return Math.min(...this.herd.map((g) => dist(g.x, g.z, x, z))); }

  update(dt: number, player: { x: number; z: number }, cars: readonly Mover[]): void {
    const seen = HERDS.some(([x, z]) => dist(x, z, player.x, player.z) < SEEN);
    this.bodies.visible = this.legs.visible = seen; if (!seen || !dt) return;
    this.herd.forEach((g, i) => { if (dist(g.x, g.z, player.x, player.z) < SEEN * 1.3) this.live(g, dt, cars); this.pose(g, i); });
    this.bodies.instanceMatrix.needsUpdate = this.legs.instanceMatrix.needsUpdate = true;
  }
  private live(g: Goat, dt: number, cars: readonly Mover[]): void {
    for (const c of cars) {
      const v = Math.hypot(c.vx, c.vz), ux = v ? c.vx / v : 0, uz = v ? c.vz / v : 0, dx = g.x - c.x, dz = g.z - c.z, ahead = dx * ux + dz * uz, across = dx * uz - dz * ux;
      if (v < 1 || g.hop > 0 || ahead < -2 || ahead > 3 + v * 0.7 || Math.abs(across) > 1.6) continue;
      const side = across >= 0 ? 1 : -1; g.hop = 0.5; g.dx = uz * side; g.dz = -ux * side; g.heading = Math.atan2(g.dx, g.dz);
      if (ahead < 3) { g.x += g.dx * (1.6 - Math.abs(across)); g.z += g.dz * (1.6 - Math.abs(across)); }
    }
    let pace = 0;
    if (g.hop > 0) { g.hop -= dt; pace = HOP; }
    else if (g.wait > 0) g.wait -= dt;
    else if (dist(g.x, g.z, g.tx, g.tz) < 0.5) { [g.tx, g.tz] = this.spot(g.home); g.wait = (g.eager ? 14 : 2) + Math.random() * 9; g.eager = false; }
    else { pace = g.eager ? TROT : PACE; g.heading += wrapAngle(Math.atan2(g.tx - g.x, g.tz - g.z) - g.heading) * damp(2, dt); }
    if (!pace) { g.step = 0; return; }
    const c = this.world.collision.resolve(g.x + Math.sin(g.heading) * pace * dt, g.z + Math.cos(g.heading) * pace * dt, 0.3);
    g.x = c.x; g.z = c.z; g.step += pace * dt * 7; if (c.hit) { g.tx = g.x; g.tz = g.z; }
  }
  private pose(g: Goat, i: number): void {
    const up = g.hop > 0 ? Math.sin((g.hop / 0.5) * Math.PI) * 0.55 : 0;
    this.m.makeRotationY(g.heading).scale(new THREE.Vector3(g.size, g.size, g.size)).setPosition(g.x, this.world.field.at(g.x, g.z) + up, g.z); this.bodies.setMatrixAt(i, this.m);
    LEGS.forEach(([x, z], j) => { this.spin.makeRotationX(Math.sin(g.step + (j % 3 ? Math.PI : 0)) * (g.step ? 0.5 : 0)).setPosition(x, HIPS + 0.03, z); this.legs.setMatrixAt(i * 4 + j, this.leg.multiplyMatrices(this.m, this.spin)); });
  }
}
