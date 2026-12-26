import * as THREE from 'three';
import { dist, type Vec2 } from '../core/math';
import type { PlanarMirror } from '../world/mirror';
import type { Game } from './game';

const UP = new THREE.Vector3(0, 1, 0), WATER_REACH = 40, ROOM_REACH = 20, REFRESH = 0.3, POINT = new THREE.Vector3(), FRUSTUM = new THREE.Frustum(), SEEN = new THREE.Matrix4(), BALL = new THREE.Sphere();
/** Metres of water that are looked at together, and how far apart the points along the falaj are. */
const BIT = 5, STEP = 4;
/** Metres beyond which nothing is worth its place in the water. The tilted near plane of a mirror spoils the far one, so distant palms would all be drawn. */
const SHOWN = 55;
interface Still { mesh: THREE.Object3D; x: number; z: number; r: number }
/** Everything in the town that never moves, with the circle it stands in. */
export function stillParts(groups: readonly THREE.Object3D[]): Still[] {
  const list: Still[] = [], ball = new THREE.Sphere();
  for (const g of groups) g.traverse((o) => {
    const mesh = o as THREE.InstancedMesh; if (!mesh.isMesh) return;
    if (mesh.isInstancedMesh) { if (!mesh.boundingSphere) mesh.computeBoundingSphere(); ball.copy(mesh.boundingSphere!); } else { if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere(); ball.copy(mesh.geometry.boundingSphere!); }
    ball.applyMatrix4(mesh.matrixWorld); if (Number.isFinite(ball.radius) && ball.radius >= 0) list.push({ mesh, x: ball.center.x, z: ball.center.z, r: ball.radius });
  });
  return list;
}
/** Those of them that stand too far from here. */
export const tooFar = (parts: readonly Still[], x: number, z: number, most = SHOWN): THREE.Object3D[] => parts.filter((p) => p.mesh.visible && dist(p.x, p.z, x, z) - p.r > most).map((p) => p.mesh);
/** Decides which mirror is drawn: at most one, only when it is near and in view. */
export class Mirrors {
  private readonly water: Vec2[] = [];
  private nearest?: Vec2; private clock = 0; private odd = false; private drawn = false;
  private still?: Still[]; private far: THREE.Object3D[] = [];
  /** Metres within which mirrors work; 0 switches them off. */
  reach = 0;
  constructor(private readonly g: Game) {
    for (const line of g.world.map.falaj) for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.ceil(dist(a[0], a[1], b[0], b[1]) / STEP)); for (let k = 0; k < n; k++) this.water.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  }
  /** Runs after everything has its place and before the picture is drawn. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number): void {
    const { g } = this, room = g.indoors.room, falaj = g.world.landmarks.falaj; falaj.mirror.uniforms.uMirrorOn.value = 0; if (room?.mirror) room.mirror.glass.uniforms.uMirrorOn.value = 0;
    if (!this.reach || room || !this.nearest) this.drawn = false;
    if (!this.reach) return;
    camera.updateMatrixWorld(); FRUSTUM.setFromProjectionMatrix(SEEN.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (room) { const m = room.mirror; if (m) this.show(m.glass, renderer, scene, camera, m.at, m.normal, ROOM_REACH, [m.mesh], 0.8); return; }
    if ((this.clock -= dt) <= 0) { this.clock = REFRESH; const { x, z } = camera.position; this.nearest = this.water.reduce<Vec2 | undefined>((best, p) => { const d = dist(p[0], p[1], x, z); return d < this.reach && (!best || d < dist(best[0], best[1], x, z)) ? p : best; }, undefined); }
    if (!this.nearest) return;
    if (this.clock === REFRESH) { const w = g.world, moving: THREE.Object3D[] = [w.weathering.group, w.birds.group, w.aircraft.group]; this.still ??= stillParts(w.town.filter((o) => !moving.includes(o))); this.far = tooFar(this.still, camera.position.x, camera.position.z); }
    // The picture is drawn every other frame and remembers where it was seen from, so nobody notices.
    this.odd = !this.odd; if (this.odd && this.drawn) { falaj.mirror.uniforms.uMirrorOn.value = 1; return; }
    const [x, z] = this.nearest; this.show(falaj.mirror, renderer, scene, camera, POINT.set(x, g.world.field.at(x, z) + falaj.level, z), UP, WATER_REACH, [falaj.group, g.effects.mesh, ...this.far], BIT);
  }
  private show(m: PlanarMirror, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, at: THREE.Vector3, normal: THREE.Vector3, far: number, hidden: readonly THREE.Object3D[], size: number): void {
    this.drawn = false;
    if (!FRUSTUM.intersectsSphere(BALL.set(at, size)) || !m.draw(renderer, scene, camera, at, normal, far, hidden)) return;
    m.uniforms.uMirrorOn.value = 1; this.drawn = true;
  }
}
