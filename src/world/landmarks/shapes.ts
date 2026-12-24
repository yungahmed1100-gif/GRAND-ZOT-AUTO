import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../../core/math';
import { canvasTexture } from '../textures';

export const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

/** A straight wall between two ground points that leans inwards as it rises, like every old mud wall here. */
export function battered(a: Vec2, b: Vec2, y0: number, y1: number, low: number, high: number, shift = 0): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.BoxGeometry(len, 1, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setY(i, top ? y1 : y0); p.setZ(i, Math.sign(p.getZ(i)) * (top ? high : low) + shift); }
  g.computeVertexNormals();
  return g.rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0])).translate((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
}

/** One round-topped battlement, standing on y = 0 and facing z. */
export function merlon(width = 0.8, height = 0.95, depth = 0.38): THREE.BufferGeometry {
  const s = new THREE.Shape(), r = width / 2; s.moveTo(-r, -0.1); s.lineTo(r, -0.1); s.lineTo(r, height - r); s.absarc(0, height - r, r, 0, Math.PI, false); s.lineTo(-r, -0.1);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -depth / 2); g.deleteAttribute('uv');
  return g;
}
/** A row of battlements along a wall top. */
export function crest(a: Vec2, b: Vec2, y: number, gap = 1.12, one = merlon()): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.floor(len / gap)), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  return mergeGeometries(Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return one.clone().rotateY(yaw).translate(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t); }));
}

/** A round tower with a paler, set-forward crown and battlements. */
export function roundTower(x: number, z: number, ground: number, height: number, low: number, high: number): { body: THREE.BufferGeometry; crown: THREE.BufferGeometry; holes: THREE.BufferGeometry } {
  const collar = height * 0.68, lathe = (pts: readonly (readonly [number, number])[]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 36);
  const radius = (y: number) => low + ((high - low) * y) / height, n = Math.round((high * Math.PI * 2) / 1.12), one = merlon();
  const teeth = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return one.clone().translate(0, height, high - 0.12).rotateY(a); });
  const crown = [lathe([[radius(collar) - 0.05, collar - 0.14], [radius(collar) + 0.13, collar], [high + 0.1, height], [high - 0.45, height], [high - 0.45, height - 1], [0, height - 1]]), ...teeth].map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; });
  const slots = Array.from({ length: 10 }, (_, i) => new THREE.BoxGeometry(0.22, 0.6, 0.3).translate(0, collar + 1.1, radius(collar + 1.1) + 0.02).rotateY((i / 10) * Math.PI * 2));
  return { body: lathe([[low + 0.25, -4], [low, 0], [radius(collar), collar]]).translate(x, ground, z), crown: mergeGeometries(crown).translate(x, ground, z), holes: mergeGeometries(slots).translate(x, ground, z) };
}

/** Letters fixed straight onto a wall, without a board behind them. */
export function lettering(text: string, colour: string, width: number, height: number, font = 'Lalezar'): THREE.Mesh {
  const w = 1024, h = Math.round((1024 * height) / width), map = canvasTexture(w, h, (g) => {
    g.clearRect(0, 0, w, h); g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; let size = h * 0.8;
    do { g.font = `${size}px ${font}, "IBM Plex Sans Arabic", sans-serif`; size -= 4; } while (g.measureText(text).width > w * 0.96 && size > 12);
    g.fillText(text, w / 2, h / 2 + size * 0.05);
  }, false);
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.6 }));
}
