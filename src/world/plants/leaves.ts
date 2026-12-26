import * as THREE from 'three';
import { createRng } from '../../core/math';
import { canvasTexture } from '../textures';
import { THROUGH, leafGlow } from '../through';
import { sway, type Sway } from '../wind';

/** One frond of a date palm: stiff, narrow leaflets in two ranks on a pale rib, which turns into bare spines towards its foot. */
export const dateFrond = () => canvasTexture(512, 1024, (g, w, h) => {
  g.clearRect(0, 0, w, h); const rnd = createRng(31), LEAFLETS = 118, mid = w / 2;
  for (const layer of [0, 1]) for (let i = 0; i < LEAFLETS; i++) for (const s of [-1, 1]) {
    const t = (i + rnd() * 0.7) / LEAFLETS, y = h * (0.99 - t * 0.95), spine = t < 0.1, reach = (spine ? 40 : (mid - 8) * Math.sin(Math.PI * (0.16 + t * 0.76)) ** 0.62) * (0.86 + rnd() * 0.16), rise = (spine ? 20 : 52 + 70 * t) + (rnd() - 0.5) * 34 + layer * 12, wide = spine ? 1.6 : 3.4 + rnd() * 1.6;
    const x1 = mid + s * reach, y1 = y - rise, light = (layer ? 48 : 33) + rnd() * 13, dry = rnd() < 0.05 || t > 0.965, shade = g.createLinearGradient(mid, 0, x1, 0);
    shade.addColorStop(0, `hsl(${dry ? 42 : 82} ${dry ? 32 : 17}% ${light - 8}%)`); shade.addColorStop(0.7, `hsl(${dry ? 40 : 86} ${dry ? 34 : 16}% ${light}%)`); shade.addColorStop(1, `hsl(44 30% ${light + 8}%)`); g.fillStyle = shade;
    const bx = mid + s * reach * 0.45, by = y - rise * 0.4; g.beginPath(); g.moveTo(mid, y + wide); g.quadraticCurveTo(bx, by + wide, x1, y1); g.quadraticCurveTo(bx, by - wide, mid, y - wide); g.fill();
    if (layer && !spine) { g.strokeStyle = 'rgba(214,216,180,.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(mid, y); g.quadraticCurveTo(bx, by, x1, y1); g.stroke(); }
  }
  const rib = g.createLinearGradient(0, h, 0, 0); rib.addColorStop(0, '#c4ab74'); rib.addColorStop(0.5, '#a9a56e'); rib.addColorStop(1, '#8c9862'); g.fillStyle = rib;
  g.beginPath(); g.moveTo(mid - 13, h); g.lineTo(mid + 13, h); g.lineTo(mid + 2, 14); g.lineTo(mid - 2, 14); g.fill();
}, false);

/** The foot of every old frond stays on the trunk: ragged wedges in a spiral, with dark fibre between them. */
export const dateBark = () => canvasTexture(512, 512, (g, w, h) => {
  const rnd = createRng(12); g.fillStyle = '#5a4b3a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { g.strokeStyle = `hsl(30 ${16 + rnd() * 14}% ${16 + rnd() * 22}%)`; g.lineWidth = 0.6 + rnd(); const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 16, y + 8 + rnd() * 20); g.stroke(); }
  const ROWS = 8, COLS = 5, tall = h / ROWS, wide = w / COLS;
  for (let row = ROWS; row >= -1; row--) for (let k = -1; k <= COLS; k++) {
    const seed = ((row + ROWS) % ROWS) * 7 + ((k + COLS) % COLS) * 13, one = createRng(100 + seed), x = (k + (row % 2 ? 0.5 : 0) + 0.5) * wide + (one() - 0.5) * 10, y = row * tall + (one() - 0.5) * 9, top = wide * (0.25 + one() * 0.12), foot = wide * (0.44 + one() * 0.08), long = tall * (1.1 + one() * 0.25), tone = 27 + one() * 17;
    g.fillStyle = 'rgba(38,28,19,.5)'; g.beginPath(); g.moveTo(x - top - 4, y - 4); g.lineTo(x + top + 4, y - 4); g.lineTo(x + foot + 3, y + long); g.lineTo(x - foot - 3, y + long); g.fill();
    const face = g.createLinearGradient(0, y, 0, y + long); face.addColorStop(0, `hsl(33 15% ${tone + 27}%)`); face.addColorStop(0.18, `hsl(32 17% ${tone + 16}%)`); face.addColorStop(1, `hsl(30 19% ${tone - 3}%)`); g.fillStyle = face;
    g.beginPath(); g.moveTo(x - top, y + one() * 5); for (let j = 1; j <= 5; j++) g.lineTo(x - top + (j / 5) * top * 2, y + one() * 9); g.lineTo(x + foot, y + long); g.lineTo(x - foot, y + long); g.fill();
    for (let j = 0; j < 12; j++) { const u = one() * 2 - 1; g.strokeStyle = `rgba(${one() < 0.5 ? '30,20,12' : '196,172,138'},.22)`; g.lineWidth = 0.8 + one(); g.beginPath(); g.moveTo(x + u * top, y + 4); g.lineTo(x + u * foot, y + long - 3); g.stroke(); }
  }
});

/** A pleated fan with drooping threads, for the palms of front gardens. */
export const fanLeaf = () => canvasTexture(512, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); const rnd = createRng(8), n = 46, cx = w / 2, cy = h * 0.8;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 4, long = h * (0.6 + 0.14 * Math.cos((i / n - 0.5) * 3)) * (0.94 + rnd() * 0.08), tip = [cx + Math.cos(a) * long, cy + Math.sin(a) * long], half = 0.05, green = 33 + (i % 2) * 11 + rnd() * 5;
    g.fillStyle = `hsl(74 28% ${green}%)`; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - half) * long * 0.66, cy + Math.sin(a - half) * long * 0.66); g.lineTo(tip[0], tip[1]); g.lineTo(cx + Math.cos(a + half) * long * 0.66, cy + Math.sin(a + half) * long * 0.66); g.fill();
    g.strokeStyle = 'rgba(214,198,150,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(tip[0], tip[1]); g.quadraticCurveTo(tip[0] + (rnd() - 0.5) * 20, tip[1] + 14, tip[0] + (rnd() - 0.5) * 16, tip[1] + 30); g.stroke();
  }
  g.fillStyle = '#a39a5e'; g.fillRect(cx - 5, cy, 10, h - cy);
}, false);

export interface Spray { seed: number; twigs: number; leaves: number; /** Length and width of one leaf in pixels. */ leaf: readonly [number, number]; /** How far leaves stand from their twig. */ spread: number; hue: number; tint: number; light: number; /** Twigs hang down rather than radiate. */ hang?: boolean; /** Small round fruit or blossom. */ dots?: readonly [string, number, number] }
/** A handful of leafy twigs with gaps for the sky, drawn once for each kind of tree. */
export const spray = (o: Spray) => canvasTexture(512, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.lineCap = 'round'; const rnd = createRng(o.seed);
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < o.twigs; i++) {
    const from = o.hang ? [w * (0.12 + 0.76 * rnd()), h * (0.02 + rnd() * 0.22)] : [w / 2 + (rnd() - 0.5) * 60, h / 2 + (rnd() - 0.5) * 60], a = o.hang ? Math.PI / 2 + (rnd() - 0.5) * 0.9 : (i / o.twigs) * Math.PI * 2 + rnd() * 0.6, long = (o.hang ? 0.68 : 0.44) * w * (0.7 + rnd() * 0.3), curl = (rnd() - 0.5) * 0.9;
    const at = (t: number) => [from[0] + Math.cos(a + curl * t) * long * t, from[1] + Math.sin(a + curl * t) * long * t + (o.hang ? 0 : 26 * t * t)];
    g.strokeStyle = '#6a5842'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(from[0], from[1]); for (let t = 0.1; t <= 1; t += 0.1) { const [x, y] = at(t); g.lineTo(x, y); } g.stroke();
    for (let k = 0; k < o.leaves; k++) {
      const t = 0.08 + rnd() * 0.92, [x, y] = at(t), side = k % 2 ? 1 : -1, dir = a + curl * t + side * (0.7 + rnd() * 0.5), off = o.spread * rnd(), lx = x + Math.cos(dir) * off, ly = y + Math.sin(dir) * off, L = o.leaf[0] * (0.75 + rnd() * 0.5), W = o.leaf[1] * (0.8 + rnd() * 0.4), light = o.light + (layer ? 9 : -4) + (rnd() - 0.5) * 12;
      g.save(); g.translate(lx, ly); g.rotate(dir); g.fillStyle = `hsl(${o.hue + (rnd() - 0.5) * 16} ${o.tint}% ${light}%)`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, -W, L, 0); g.quadraticCurveTo(L * 0.45, W, 0, 0); g.fill();
      if (L > 16) { g.strokeStyle = 'rgba(225,230,190,.28)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.92, 0); g.stroke(); } g.restore();
    }
  }
  if (o.dots) for (let i = 0; i < o.dots[1]; i++) { g.fillStyle = o.dots[0]; g.beginPath(); g.arc(w * (0.15 + 0.7 * rnd()), h * (0.15 + 0.7 * rnd()), o.dots[2] * (0.7 + rnd() * 0.5), 0, 7); g.fill(); }
}, false);

/** Fissured grey-brown bark. */
export const bark = (hue: number, light: number) => canvasTexture(256, 512, (g, w, h) => {
  const rnd = createRng(hue + light); g.fillStyle = `hsl(${hue} 18% ${light}%)`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 520; i++) { const x = rnd() * w, y = rnd() * h, long = 20 + rnd() * 60; g.strokeStyle = rnd() < 0.55 ? `hsla(${hue} 22% ${light * 0.45}% / .55)` : `hsla(${hue} 14% ${light * 1.5}% / .35)`; g.lineWidth = 1 + rnd() * 3.4; for (const wrap of [0, -h]) { g.beginPath(); g.moveTo(x, y + wrap); g.quadraticCurveTo(x + (rnd() - 0.5) * 12, y + long / 2 + wrap, x + (rnd() - 0.5) * 9, y + long + wrap); g.stroke(); } }
});
/** Dry straw or green blades standing up from the bottom edge. */
export const blades = (hue: number, tint: number, light: number, count = 80) => canvasTexture(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); const rnd = createRng(count + hue); g.lineCap = 'round';
  for (let i = 0; i < count; i++) { const u = rnd() * 2 - 1, x = w / 2 + u * w * 0.2, tall = h * (0.45 + rnd() * 0.5) * (1 - Math.abs(u) * 0.35); g.strokeStyle = `hsl(${hue + (rnd() - 0.5) * 14} ${tint}% ${light + (rnd() - 0.5) * 24}%)`; g.lineWidth = 1.4 + rnd() * 2; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + u * 14, h - tall * 0.6, x + u * w * 0.3 + (rnd() - 0.5) * 30, h - tall); g.stroke(); }
}, false);
/** A banana leaf: broad, with a pale rib and tears from the wind. */
export const bananaLeaf = () => canvasTexture(256, 1024, (g, w, h) => {
  g.clearRect(0, 0, w, h); const rnd = createRng(5), mid = w / 2, wide = (t: number) => (mid - 8) * Math.min(1, Math.sin(Math.PI * Math.min(0.97, 0.05 + t * 0.93)) ** 0.45);
  for (const s of [-1, 1]) for (let y = 10; y < h - 60;) { const strip = 16 + rnd() * 60, t = 1 - y / h, light = 32 + rnd() * 9; g.fillStyle = `hsl(88 38% ${light}%)`; g.beginPath(); g.moveTo(mid, y + 12); g.lineTo(mid + s * wide(t), y - 12); g.lineTo(mid + s * wide(t), y - 12 + strip); g.lineTo(mid, y + strip + 12); g.fill(); g.strokeStyle = 'rgba(210,220,150,.22)'; for (let k = 0; k < strip; k += 7) { g.beginPath(); g.moveTo(mid, y + 12 + k); g.lineTo(mid + s * wide(t), y - 12 + k); g.stroke(); } y += strip + (rnd() < 0.35 ? 5 : 0); }
  g.fillStyle = '#b7bf74'; g.beginPath(); g.moveTo(mid - 7, h); g.lineTo(mid + 7, h); g.lineTo(mid + 1.5, 10); g.lineTo(mid - 1.5, 10); g.fill();
}, false);

/** How little of the sun's shine leaves throw back. With normals that all point outwards, a low sun would turn whole crowns white. */
const SHEEN = 0.18;
/** Leaves that take light on both faces, let some of it through and move with the wind. */
export function foliage(map: THREE.Texture, kind: Sway | null, alphaTest = 0.4): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );').replace('#include <common>', '#include <common>\nuniform float uThrough;')
      .replace('#include <lights_fragment_maps>', `${leafGlow}\n#include <lights_fragment_maps>`).replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.directSpecular *= ${SHEEN}; reflectedLight.indirectSpecular *= ${SHEEN};`);
    Object.assign(shader.uniforms, THROUGH);
  };
  m.customProgramCacheKey = () => 'foliage';
  return kind ? sway(m, kind) : m;
}
