import * as THREE from 'three';

const MAX = 1400, HALF = 0.1, STEP = 0.35, GAP = 1.6, LIFT = 0.1;
interface Trail { x: number; z: number; index: number }

/** Rubber is black, a track in sand is only its darker, pressed ground. */
const RUBBER = [0.03, 0.028, 0.025] as const, SAND = [0.09, 0.055, 0.03] as const, SHOE = { long: 0.13, wide: 0.05, lift: 0.025, depth: 0.5 };
/** Cuts a print to a heel and a ball with a narrow waist between them. */
const cutSoles: THREE.Material['onBeforeCompile'] = (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sole; varying vec2 vSole;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSole = sole;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSole;').replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
    float ball = length( vec2( vSole.x, ( vSole.y - 0.38 ) / 0.6 ) ), heel = length( vec2( vSole.x / 0.78, ( vSole.y + 0.64 ) / 0.34 ) );
    diffuseColor.a *= 1.0 - smoothstep( 0.7, 1.0, min( ball, heel ) ) * step( 0.0001, dot( vSole, vSole ) );`);
};
/** Black tyre marks, tracks in sand and footprints that stay on the road until newer ones take their place. */
export class Skids {
  readonly mesh: THREE.Mesh;
  private readonly position = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3);
  private readonly shade = new THREE.BufferAttribute(new Float32Array(MAX * 16), 4);
  /** Where a corner lies on a shoe sole, -1 to 1 both ways; 0 for tyre marks. */
  private readonly sole = new THREE.BufferAttribute(new Float32Array(MAX * 8), 2);
  private readonly trails: (Trail | null)[] = [null, null];
  private next = 0;
  constructor(private readonly heightAt: (x: number, z: number) => number) {
    const g = new THREE.BufferGeometry(), index: number[] = [];
    for (let i = 0; i < MAX; i++) index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    g.setAttribute('position', this.position); g.setAttribute('color', this.shade); g.setAttribute('sole', this.sole); g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -60 }));
    (this.mesh.material as THREE.Material).onBeforeCompile = cutSoles;
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 40;
  }
  /** Lays rubber under one wheel, or lifts it when `strength` is 0. */
  mark(wheel: 0 | 1, x: number, z: number, strength: number, sand = false) {
    const last = this.trails[wheel];
    if (strength <= 0) { this.trails[wheel] = null; return; }
    if (!last) { this.trails[wheel] = { x, z, index: -1 }; return; }
    const dx = x - last.x, dz = z - last.z, d = Math.hypot(dx, dz);
    if (d < STEP) return;
    if (d < GAP) {
      const tone = sand ? SAND : RUBBER, lift = sand ? SHOE.lift : LIFT, i = this.next++ % MAX, nx = (-dz / d) * HALF, nz = (dx / d) * HALF, put = (k: number, px: number, pz: number, a: number) => { this.position.setXYZ(i * 4 + k, px, this.heightAt(px, pz) + lift, pz); this.shade.setXYZW(i * 4 + k, tone[0], tone[1], tone[2], a); };
      const from = last.index >= 0 ? strength : 0;
      put(0, last.x - nx, last.z - nz, from); put(1, last.x + nx, last.z + nz, from); put(2, x - nx, z - nz, strength); put(3, x + nx, z + nz, strength);
      for (let k = 0; k < 4; k++) this.sole.setXY(i * 4 + k, 0, 0);
      this.changed(i);
      this.trails[wheel] = { x, z, index: i };
    } else this.trails[wheel] = { x, z, index: -1 };
  }
  private changed(i: number) { this.position.addUpdateRange(i * 12, 12); this.shade.addUpdateRange(i * 16, 16); this.sole.addUpdateRange(i * 8, 8); this.position.needsUpdate = this.shade.needsUpdate = this.sole.needsUpdate = true; }
  /** One shoe pressed into sand. */
  print(x: number, z: number, heading: number) {
    const i = this.next++ % MAX, fx = Math.sin(heading), fz = Math.cos(heading), { long, wide, lift, depth } = SHOE;
    ([[-long, -wide], [-long, wide], [long, -wide], [long, wide]] as const).forEach(([a, b], k) => { const px = x + fx * (a + 0.05) + fz * b, pz = z + fz * (a + 0.05) - fx * b; this.position.setXYZ(i * 4 + k, px, this.heightAt(px, pz) + lift, pz); this.shade.setXYZW(i * 4 + k, SAND[0], SAND[1], SAND[2], k < 2 ? depth : depth * 0.75); this.sole.setXY(i * 4 + k, Math.sign(b), Math.sign(a)); });
    this.changed(i);
  }
}
