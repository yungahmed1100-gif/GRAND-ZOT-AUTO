import * as THREE from 'three';
import { dist } from '../core/math';
import { canvasTexture } from '../world/textures';

export interface Aim { x: number; z: number; name: string; /** How close counts as there. */ r: number }
const COUNT = 3, SEGMENTS = 72, BAND = 0.5, LIFT = 0.12, BEAM_HEIGHT = 70, BEAM_GONE = 1.5, /** From inside, the beam would paint the whole screen. */ CAMERA_ROOM = 3, SMALL = 4;

/** Marks where to go: a circle on the ground, as large as the area that counts, and a beam seen from far away. */
export class Beacons {
  readonly group = new THREE.Group();
  private readonly marks: { ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: string }[] = [];
  constructor(private readonly ground: (x: number, z: number) => number) {
    const fade = canvasTexture(4, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); }, false);
    const paint = (opacity: number) => new THREE.MeshBasicMaterial({ map: fade, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false }), shaft = new THREE.CylinderGeometry(0.55, 0.55, BEAM_HEIGHT, 16, 1, true).translate(0, BEAM_HEIGHT / 2, 0);
    for (let i = 0; i < COUNT; i++) { const ring = new THREE.Mesh(circle(), paint(0.85)), beam = new THREE.Mesh(shaft, paint(0.5)); ring.visible = beam.visible = false; this.marks.push({ ring, beam, at: '' }); this.group.add(ring, beam); }
  }
  update(time: number, aims: readonly Aim[], from: { x: number; z: number }, eye: { x: number; z: number }, color: string): void {
    this.marks.forEach((m, i) => {
      const t = aims[i]; m.ring.visible = Boolean(t); m.beam.visible = Boolean(t) && dist(t.x, t.z, from.x, from.z) > t.r * BEAM_GONE && dist(t.x, t.z, eye.x, eye.z) > CAMERA_ROOM; if (!t) return;
      const at = `${t.x.toFixed(1)},${t.z.toFixed(1)},${t.r}`; if (at !== m.at) { m.at = at; this.lay(m.ring.geometry, t); m.ring.position.set(t.x, 0, t.z); m.beam.position.set(t.x, this.ground(t.x, t.z), t.z); }
      m.ring.material.color.set(color); m.beam.material.color.set(color); m.ring.material.opacity = 0.75 + Math.sin(time * 3) * 0.2;
    });
  }
  /** Drapes the circle over the ground. */
  private lay(g: THREE.BufferGeometry, { x, z, r }: Aim): void {
    const p = g.attributes.position as THREE.BufferAttribute, wall = r < SMALL ? 0.7 : 1.6; let low = Infinity, high = -Infinity;
    for (let i = 0; i <= SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), inner = r - BAND, y = this.ground(x + s * r, z + c * r) + LIFT;
      p.setXYZ(i * 3, s * inner, this.ground(x + s * inner, z + c * inner) + LIFT, c * inner); p.setXYZ(i * 3 + 1, s * r, y, c * r); p.setXYZ(i * 3 + 2, s * r, y + wall, c * r); low = Math.min(low, y); high = Math.max(high, y + wall);
    }
    p.needsUpdate = true; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (low + high) / 2, 0), r + high - low);
  }
}
/** A flat band and a low wall that fades upwards. */
function circle(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = SEGMENTS + 1, uv = new Float32Array(n * 6), index: number[] = [];
  for (let i = 0; i < n; i++) { uv.set([0.5, 0.6, 0.5, 0, 0.5, 1], i * 6); if (i < SEGMENTS) for (const k of [0, 1]) { const a = i * 3 + k; index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }
  return g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 9), 3)).setAttribute('uv', new THREE.BufferAttribute(uv, 2)).setIndex(index);
}
