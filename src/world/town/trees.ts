import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math';
import { canvasTexture } from '../textures';
import { sway } from '../wind';

/** `spread` flattens and widens the crown: a sidr is round, an acacia is an umbrella. */
export interface TreeShape { seed: number; height: number; reach: number; spread: number; tufts: number }
export const SIDR: TreeShape = { seed: 5, height: 5.2, reach: 2.5, spread: 0.75, tufts: 70 }, ACACIA: TreeShape = { seed: 11, height: 4.6, reach: 3.1, spread: 0.28, tufts: 64 };

/** A spray of small leaves on thin twigs, with gaps that let the sky through. */
const GREENS = ['#4d5a31', '#5d6b3a', '#6d7a45', '#7b8650', '#46522d'];
export const leafTexture = (tones: readonly string[] = GREENS) => canvasTexture(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); const rnd = createRng(4);
  for (let twig = 0; twig < 9; twig++) {
    const a = (twig / 9) * Math.PI * 2 + rnd() * 0.5, len = 70 + rnd() * 50;
    g.strokeStyle = '#5b4a36'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * len, h / 2 + Math.sin(a) * len); g.stroke();
    for (let i = 0; i < 34; i++) { const t = 0.12 + rnd() * 0.9, x = w / 2 + Math.cos(a) * len * t + (rnd() - 0.5) * 44, y = h / 2 + Math.sin(a) * len * t + (rnd() - 0.5) * 44; g.fillStyle = tones[Math.floor(rnd() * tones.length)]; g.beginPath(); g.ellipse(x, y, 8 + rnd() * 4, 3.6 + rnd() * 2, rnd() * 6.3, 0, 6.3); g.fill(); }
  }
}, false);

function limb(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) {
  const along = to.clone().sub(from), g = new THREE.CylinderGeometry(r1, r0, along.length(), 6, 1, true).translate(0, along.length() / 2, 0);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize())).translate(from.x, from.y, from.z);
}

/** Trunk with forking limbs, and a crown made of leaf cards whose normals point outwards so it shades like a solid mass. */
export function treeGeometry(t: TreeShape) {
  const rnd = createRng(t.seed), wood: THREE.BufferGeometry[] = [], fork = new THREE.Vector3((rnd() - 0.5) * 0.5, t.height * 0.32, (rnd() - 0.5) * 0.5), middle = new THREE.Vector3(0, t.height * 0.74, 0);
  wood.push(limb(new THREE.Vector3(0, -0.3, 0), fork, 0.2, 0.15));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd(), out = t.reach * (0.45 + rnd() * 0.2), elbow = new THREE.Vector3(Math.cos(a) * out, t.height * (0.58 + rnd() * 0.1), Math.sin(a) * out); wood.push(limb(fork, elbow, 0.1, 0.055));
    for (const s of [-0.5, 0.5]) wood.push(limb(elbow, new THREE.Vector3(Math.cos(a + s) * t.reach * 0.86, t.height * 0.8, Math.sin(a + s) * t.reach * 0.86), 0.05, 0.02));
  }
  const pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < t.tufts; i++) {
    const a = i * 2.39996, r = t.reach * Math.sqrt((i + 0.5) / t.tufts), dome = Math.sqrt(Math.max(0, 1 - (r / t.reach) ** 2)), level = (rnd() * 1.5 - 0.5) * dome * t.reach * t.spread, c = new THREE.Vector3(Math.cos(a) * r, middle.y + level, Math.sin(a) * r), size = 0.62 + rnd() * 0.42;
    const face = new THREE.Vector3(rnd() - 0.5, rnd() * 0.9 + 0.1, rnd() - 0.5).normalize(), u = new THREE.Vector3().crossVectors(face, up).normalize().multiplyScalar(size), v = new THREE.Vector3().crossVectors(u, face).normalize().multiplyScalar(size), n = c.clone().sub(middle).setY((c.y - middle.y) * 2.2 + t.reach * 0.5).normalize(), light = 0.55 + 0.45 * THREE.MathUtils.clamp((level / (t.reach * t.spread) + 0.5) / 1.4, 0, 1);
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const at = c.clone().addScaledVector(u, p).addScaledVector(v, q); pos.push(at.x, at.y, at.z); normal.push(n.x, n.y, n.z); uv.push((p + 1) / 2, (q + 1) / 2); color.push(light, light, light * 0.95); }
  }
  const crown = new THREE.BufferGeometry(); for (const [name, data, size] of [['position', pos, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]] as const) crown.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  return { crown, trunk: mergeGeometries(wood) };
}

export function leafMaterial(tones?: readonly string[]) {
  const m = new THREE.MeshStandardMaterial({ map: leafTexture(tones), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 });
  // Both faces of a card use the crown's outward normal, so no card turns black from behind.
  m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );'); };
  m.customProgramCacheKey = () => 'tree-leaf';
  return sway(m, 'leaves');
}
