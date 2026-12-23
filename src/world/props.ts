import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { models } from '../core/assets';
import { standard } from './kit';
import { canvasTexture } from './textures';

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
/** A slab with softened edges, standing on y. */
const slab = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.012) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y + h / 2, z);

/** Old enamel on sheet steel: faded towards the bottom, with rust creeping up from the ground and drips below the joints. */
const rusted = (tint: string) => {
  const map = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = (i * 97) % w, y = h - ((i * 53) % 90) ** 1.02, r = 1 + (i % 5); g.fillStyle = i % 3 ? 'rgba(96,48,22,.32)' : 'rgba(60,30,16,.35)'; g.beginPath(); g.ellipse(x, y, r, r * 1.7, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 26; i++) { const x = (i * 61) % w, y = (i * 137) % (h * 0.8), drip = g.createLinearGradient(0, y, 0, y + 70); drip.addColorStop(0, 'rgba(92,46,22,.4)'); drip.addColorStop(1, 'rgba(92,46,22,0)'); g.fillStyle = drip; g.fillRect(x, y, 2 + (i % 3), 70); }
    const dust = g.createLinearGradient(0, h, 0, h * 0.6); dust.addColorStop(0, 'rgba(190,165,130,.5)'); dust.addColorStop(1, 'rgba(190,165,130,0)'); g.fillStyle = dust; g.fillRect(0, 0, w, h);
  });
  return new THREE.MeshStandardMaterial({ map, metalness: 0.35, roughness: 0.55 });
};
const steel = standard('#8d8f90', { metalness: 0.9, roughness: 0.35 }), dark = standard('#1d1e20', { roughness: 0.6 });

/** The pressed-steel doors and compound gates seen all over Oman: framed leaves with raised panels, diamonds and a row of spikes. */
export function steelGate(width: number, height: number, tint: string, leaves = 1, spikes = false) {
  const group = new THREE.Group(), paint = rusted(tint), leaf = width / leaves;
  for (const s of [-1, 1]) group.add(slab(0.07, height + 0.06, 0.13, paint, s * (width / 2 + 0.035), 0, 0));
  group.add(slab(width + 0.14, 0.07, 0.13, paint, 0, height, 0));
  for (let l = 0; l < leaves; l++) {
    const cx = -width / 2 + leaf * (l + 0.5), inner = leaf - 0.16, rows = [[0.12, height * 0.3], [height * 0.3 + 0.2, height * 0.26], [height * 0.56 + 0.28, height * 0.44 - 0.4]];
    group.add(slab(leaf - 0.015, height - 0.03, 0.035, paint, cx, 0.02, 0));
    for (const [y, h] of rows) {
      group.add(slab(inner, h, 0.055, paint, cx, y, 0.008), slab(inner - 0.12, h - 0.12, 0.075, paint, cx, y + 0.06, 0.01, 0.02));
      const size = Math.min(inner, h) * 0.3, diamond = mesh(new RoundedBoxGeometry(size, size, 0.1, 2, 0.02), paint, cx, y + h / 2, 0.012); diamond.rotation.z = Math.PI / 4; group.add(diamond);
    }
    const side = leaves > 1 && l === 0 ? 1 : -1;
    group.add(slab(0.03, 0.2, 0.03, steel, cx + side * (leaf / 2 - 0.07), height * 0.46, 0.075), slab(0.05, 0.09, 0.02, steel, cx + side * (leaf / 2 - 0.07), height * 0.38, 0.035));
    for (const y of [0.25, height - 0.35]) group.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 10), steel, cx - side * (leaf / 2 - 0.005), y, 0.035));
  }
  if (spikes) for (let x = -width / 2 + 0.1; x < width / 2; x += 0.16) group.add(mesh(new THREE.ConeGeometry(0.022, 0.16, 6), paint, x, height + 0.15, 0));
  return group;
}

/** An aluminium sliding window set back in the wall, behind painted bars. */
export function barredWindow(width: number, height: number) {
  const group = new THREE.Group(), frame = standard('#d9d9d4', { metalness: 0.4, roughness: 0.4 }), glass = new THREE.MeshPhysicalMaterial({ color: '#1b2529', roughness: 0.06, clearcoat: 1 });
  group.add(slab(width, height, 0.02, glass, 0, 0, 0.012), slab(width + 0.16, 0.05, 0.16, standard('#c9c4b8'), 0, -0.05, 0.05));
  for (const [w, h, x, y] of [[width, 0.05, 0, 0], [width, 0.05, 0, height - 0.05], [0.05, height, -width / 2, 0], [0.05, height, width / 2, 0], [0.04, height, 0, 0]]) group.add(slab(w, h, 0.05, frame, x, y, 0.03));
  for (let x = -width / 2 + 0.08; x < width / 2; x += 0.12) group.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, height, 6), dark, x, height / 2, 0.09));
  for (const y of [0.12, height - 0.12]) group.add(slab(width, 0.018, 0.012, dark, 0, y, 0.09));
  return group;
}

/** The one-piece plastic garden chair. */
export function plasticChair(tint: string) {
  const group = new THREE.Group(), plastic = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const seat = slab(0.46, 0.028, 0.44, plastic, 0, 0.42, 0.01, 0.014); seat.rotation.x = 0.05; group.add(seat, slab(0.5, 0.05, 0.03, plastic, 0, 0.39, 0.225));
  const back = new THREE.Group(); back.position.set(0, 0.45, -0.2); back.rotation.x = -0.2;
  for (let i = 0; i < 5; i++) back.add(slab(0.055, 0.36, 0.018, plastic, (i - 2) * 0.08, 0, -0.02 - Math.abs(i - 2) * -0.008, 0.008));
  back.add(slab(0.5, 0.09, 0.028, plastic, 0, 0.34, -0.018, 0.014)); group.add(back);
  for (const s of [-1, 1]) {
    back.add(slab(0.05, 0.4, 0.03, plastic, s * 0.225, 0, -0.01));
    for (const [z, lean] of [[0.2, -0.07], [-0.2, 0.12]]) { const leg = mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.43, 4), plastic, s * 0.225, 0.212, z + (z > 0 ? 0.012 : -0.022)); leg.rotation.set(-lean, Math.PI / 4, 0); group.add(leg); }
    group.add(slab(0.055, 0.025, 0.42, plastic, s * 0.255, 0.64, 0.01, 0.012)); const post = slab(0.045, 0.24, 0.04, plastic, s * 0.25, 0.41, 0.19); group.add(post);
  }
  return group;
}

/** Taped cartons that never got unpacked. */
export function carton(w: number, h: number, d: number) {
  const card = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(256, 256, (g, s) => {
    g.fillStyle = '#a98357'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(70,45,20,.07)'; for (let x = 0; x < s; x += 6) g.fillRect(x, 0, 2, s);
    g.fillStyle = 'rgba(214,190,140,.75)'; g.fillRect(0, s * 0.44, s, 26); g.strokeStyle = 'rgba(50,30,15,.7)'; g.lineWidth = 4; g.strokeRect(28, 176, 44, 50); g.beginPath(); g.moveTo(50, 216); g.lineTo(50, 186); g.lineTo(42, 196); g.moveTo(50, 186); g.lineTo(58, 196); g.stroke();
  }, false) });
  return slab(w, h, d, card, 0, 0, 0, 0.01);
}

export type PropName = 'sofa' | 'boulder' | 'rocks' | 'stones' | 'shrub';
/** Geometry and material of a scanned prop, or null when the file did not load. */
export function prop(name: PropName): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } | null {
  let found: THREE.Mesh | undefined;
  models.props?.scene.getObjectByName(name)?.traverse((o) => { if (!found && o instanceof THREE.Mesh) found = o; });
  return found ? { geometry: found.geometry, material: found.material as THREE.MeshStandardMaterial } : null;
}
