import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math';
import { canvasTexture } from '../textures';
import { CAR_GATE } from '../plots';
import { GATE_HEIGHT } from './compounds';

const bar = (w: number, h: number, d: number, x: number, y: number, z = 0, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z);
const lathe = (profile: readonly (readonly [number, number])[], sides: number) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

/** A pressed-steel gate with raised panels, diamonds and spikes. Light enough to repeat along a whole street. */
export function gateGeometry(width: number, leaves: number) {
  const parts: THREE.BufferGeometry[] = [], leaf = width / leaves, h = GATE_HEIGHT;
  for (let l = 0; l < leaves; l++) {
    const x = (l + 0.5) * leaf - width / 2, inner = leaf - 0.2;
    parts.push(bar(leaf - 0.02, h - 0.06, 0.04, x, h / 2 + 0.03));
    for (const s of [-1, 1]) parts.push(bar(0.08, h - 0.04, 0.1, x + s * (leaf / 2 - 0.05), h / 2 + 0.03));
    for (const y of [0.09, h * 0.36, h * 0.7, h - 0.03]) parts.push(bar(leaf - 0.04, 0.08, 0.1, x, y));
    for (const [y, tall] of [[h * 0.225, h * 0.2], [h * 0.53, h * 0.26], [h * 0.835, h * 0.18]] as const) {
      parts.push(bar(inner - 0.16, tall, 0.075, x, y)); const size = tall * 0.5;
      for (let i = 0, n = Math.max(1, Math.round(inner / 0.8)); i < n; i++) parts.push(bar(size, size, 0.12, x + ((i + 0.5) / n - 0.5) * inner, y, 0, Math.PI / 4));
    }
  }
  for (let x = -width / 2 + 0.08; x < width / 2; x += 0.2) parts.push(new THREE.ConeGeometry(0.03, 0.2, 4).translate(x, h + 0.1, 0));
  return mergeGeometries(parts.map((p) => p.toNonIndexed()));
}
export const carGate = () => gateGeometry(CAR_GATE, 2);

export const balusterGeometry = () => lathe([[0.05, 0], [0.05, 0.06], [0.075, 0.24], [0.035, 0.5], [0.05, 0.74]], 5);
/** Three metres tall; stretched to fit the porch. */
export const columnGeometry = () => lathe([[0.3, 0], [0.3, 0.16], [0.21, 0.26], [0.19, 1.5], [0.17, 2.66], [0.24, 2.76], [0.3, 2.86], [0.3, 3]], 12);
/** A carved double door with a glazed arch of light above. */
export function doorGeometry() {
  const parts = [bar(1.8, 2.62, 0.08, 0, 1.31)];
  for (const s of [-1, 1]) for (const [y, h] of [[0.5, 0.66], [1.36, 0.8], [2.18, 0.56]] as const) parts.push(bar(0.62, h, 0.13, s * 0.45, y), bar(0.4, h - 0.22, 0.17, s * 0.45, y));
  parts.push(bar(0.05, 2.62, 0.15, 0, 1.31), bar(0.04, 0.3, 0.24, 0.12, 1.2), bar(0.04, 0.3, 0.24, -0.12, 1.2));
  return mergeGeometries(parts);
}
export const tankGeometry = () => mergeGeometries([new THREE.CylinderGeometry(0.62, 0.62, 1.25, 16).translate(0, 1.05, 0), new THREE.CylinderGeometry(0.22, 0.6, 0.2, 16).translate(0, 1.77, 0), new THREE.CylinderGeometry(0.64, 0.64, 0.05, 16).translate(0, 0.8, 0), new THREE.CylinderGeometry(0.64, 0.64, 0.05, 16).translate(0, 1.3, 0), new THREE.BoxGeometry(1.3, 0.42, 1.3).translate(0, 0.21, 0)]);
export const dishGeometry = () => mergeGeometries([new THREE.SphereGeometry(0.95, 16, 5, 0, Math.PI * 2, 0, 0.55).rotateX(-2.1).translate(0, 1.35, 0.55), new THREE.CylinderGeometry(0.035, 0.05, 0.95, 6).translate(0, 0.47, 0), new THREE.CylinderGeometry(0.012, 0.012, 0.8, 4).rotateX(1.05).translate(0, 1.35, 0.35)]);
export const coolerGeometry = () => mergeGeometries([new THREE.BoxGeometry(0.86, 0.6, 0.32), new THREE.CylinderGeometry(0.23, 0.23, 0.02, 16).rotateX(Math.PI / 2).translate(-0.14, 0, 0.17), new THREE.BoxGeometry(0.04, 0.05, 0.5).translate(-0.3, -0.33, -0.02), new THREE.BoxGeometry(0.04, 0.05, 0.5).translate(0.3, -0.33, -0.02)]);

export const SHOP_GLASS = [4.5, 3] as const;
/** A black wheeled bin with a sloping lid. */
export const binGeometry = () => mergeGeometries([new THREE.CylinderGeometry(0.42, 0.34, 0.95, 4, 1).rotateY(Math.PI / 4).translate(0, 0.55, 0), new THREE.BoxGeometry(0.66, 0.07, 0.68).rotateX(0.1).translate(0, 1.05, 0.01), new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10).rotateZ(Math.PI / 2).translate(0, 0.1, -0.26)]);

/** 0 shelves, 1 clothes on rails, 2 a counter with chairs, 3 glass display cases. */
export const INTERIORS = 4;
/** What shows through a shop window. Four shops share one picture, one in each quarter. */
export const shopInterior = () => canvasTexture(1024, 680, (g, w, h) => {
  const goods = ['#8f4a38', '#a88a44', '#48697d', '#6d7a4a', '#b5ae9d', '#5a4a62', '#94603c'], cw = w / 2, ch = h / 2, rnd = createRng(9);
  for (let k = 0; k < INTERIORS; k++) {
    g.save(); g.translate((k % 2) * cw, Math.floor(k / 2) * ch); g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
    const back = g.createLinearGradient(0, 0, 0, ch); back.addColorStop(0, '#77715f'); back.addColorStop(0.7, '#4a453a'); back.addColorStop(1, '#26231f'); g.fillStyle = back; g.fillRect(0, 0, cw, ch); g.filter = 'blur(2px)';
    const colour = () => { g.fillStyle = goods[Math.floor(rnd() * goods.length)]; };
    if (k === 0) for (let row = 0; row < 4; row++) { const y = 96 + row * 54; for (let x = 0; x < cw;) { const run = 3 + Math.floor(rnd() * 5), wide = 6 + rnd() * 9, tall = 14 + rnd() * 22; colour(); for (let i = 0; i < run; i++, x += wide + 1) { g.beginPath(); g.roundRect(x, y - tall, wide, tall, 3); g.fill(); } x += rnd() * 12; } g.fillStyle = '#7d7768'; g.fillRect(0, y, cw, 4); }
    if (k === 1) { g.fillStyle = '#8b8b88'; g.fillRect(20, 84, cw - 40, 4); for (let x = 26; x < cw - 40; x += 15 + rnd() * 6) { const long = 120 + rnd() * 26; g.fillStyle = rnd() < 0.65 ? ['#c9c5b8', '#b9b6ab', '#d3cfc2'][Math.floor(rnd() * 3)] : goods[Math.floor(rnd() * 7)]; g.beginPath(); g.moveTo(x + 6, 88); g.lineTo(x + 17, 104); g.lineTo(x + 15, 88 + long); g.lineTo(x - 3, 88 + long); g.lineTo(x - 5, 104); g.fill(); } }
    if (k === 2) { g.fillStyle = '#8d9aa0'; for (const x of [50, 210, 370]) { g.fillRect(x, 84, 96, 110); g.fillStyle = '#29241f'; g.beginPath(); g.roundRect(x + 24, 190, 50, 74, 8); g.fill(); g.fillStyle = '#8d9aa0'; } g.fillStyle = '#5d4632'; g.fillRect(0, 262, cw, 80); }
    if (k === 3) for (let row = 0; row < 2; row++) { const y = 150 + row * 110; g.fillStyle = 'rgba(190,205,210,.35)'; g.fillRect(24, y - 56, cw - 48, 74); for (let x = 36; x < cw - 50; x += 22) { colour(); g.fillRect(x, y - 16 - rnd() * 18, 12, 22); } g.fillStyle = '#6a5a48'; g.fillRect(24, y + 18, cw - 48, 34); }
    g.filter = 'none'; g.fillStyle = 'rgba(255,250,235,.8)'; for (const x of [0.14, 0.56]) g.fillRect(cw * x, 24, cw * 0.3, 5);
    const shine = g.createLinearGradient(0, 0, cw, ch); shine.addColorStop(0.2, 'rgba(190,212,230,.05)'); shine.addColorStop(0.42, 'rgba(190,212,230,.24)'); shine.addColorStop(0.56, 'rgba(190,212,230,.05)'); g.fillStyle = shine; g.fillRect(0, 0, cw, ch); g.restore();
  }
}, false);
/** A window onto one quarter of the picture. */
export function shopGlass(kind: number) {
  const g = new THREE.PlaneGeometry(...SHOP_GLASS).translate(0, SHOP_GLASS[1] / 2, 0), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + (kind % 2)) / 2, (uv.getY(i) + 1 - Math.floor(kind / 2)) / 2);
  return g;
}
