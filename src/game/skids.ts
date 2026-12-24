import * as THREE from 'three';

const MAX = 1400, HALF = 0.1, STEP = 0.35, GAP = 1.6, LIFT = 0.1;
interface Trail { x: number; z: number; index: number }

/** Black tyre marks that stay on the road until newer ones take their place. */
export class Skids {
  readonly mesh: THREE.Mesh;
  private readonly position = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3);
  private readonly shade = new THREE.BufferAttribute(new Float32Array(MAX * 16), 4);
  private readonly trails: (Trail | null)[] = [null, null];
  private next = 0;
  constructor(private readonly heightAt: (x: number, z: number) => number) {
    const g = new THREE.BufferGeometry(), index: number[] = [];
    for (let i = 0; i < MAX; i++) index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    g.setAttribute('position', this.position); g.setAttribute('color', this.shade); g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -60 }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 40;
  }
  /** Lays rubber under one wheel, or lifts it when `strength` is 0. */
  mark(wheel: 0 | 1, x: number, z: number, strength: number) {
    const last = this.trails[wheel];
    if (strength <= 0) { this.trails[wheel] = null; return; }
    if (!last) { this.trails[wheel] = { x, z, index: -1 }; return; }
    const dx = x - last.x, dz = z - last.z, d = Math.hypot(dx, dz);
    if (d < STEP) return;
    if (d < GAP) {
      const i = this.next++ % MAX, nx = (-dz / d) * HALF, nz = (dx / d) * HALF, put = (k: number, px: number, pz: number, a: number) => { this.position.setXYZ(i * 4 + k, px, this.heightAt(px, pz) + LIFT, pz); this.shade.setXYZW(i * 4 + k, 0.03, 0.028, 0.025, a); };
      const from = last.index >= 0 ? strength : 0;
      put(0, last.x - nx, last.z - nz, from); put(1, last.x + nx, last.z + nz, from); put(2, x - nx, z - nz, strength); put(3, x + nx, z + nz, strength);
      this.position.addUpdateRange(i * 12, 12); this.shade.addUpdateRange(i * 16, 16); this.position.needsUpdate = this.shade.needsUpdate = true;
      this.trails[wheel] = { x, z, index: i };
    } else this.trails[wheel] = { x, z, index: -1 };
  }
}
