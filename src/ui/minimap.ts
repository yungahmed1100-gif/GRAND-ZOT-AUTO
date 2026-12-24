import type { Vec2 } from '../core/math';
import type { MapData } from '../world/mapData';

export interface Blip { x: number; z: number; color: string; label?: string; edge?: boolean }
const SCALE = 0.7;

/** One pre-rendered map picture, reused by the corner radar and the full map. */
export class MapView {
  readonly radar = document.createElement('canvas');
  readonly full = document.createElement('canvas');
  private readonly base = document.createElement('canvas');
  private readonly x0: number;
  private readonly z0: number;

  constructor(map: MapData) {
    const { x0, z0, cell, nx, nz } = map.near;
    this.x0 = x0; this.z0 = z0;
    this.base.width = nx * cell * SCALE; this.base.height = nz * cell * SCALE;
    this.radar.width = this.radar.height = 420; this.radar.className = 'radar';
    this.full.height = 1150; this.full.width = Math.round((1150 * this.base.width) / this.base.height); this.full.className = 'full-map';
    const g = this.base.getContext('2d')!, path = (p: readonly Vec2[], close = false) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(...this.px(x, z)) : g.moveTo(...this.px(x, z)))); if (close) g.closePath(); };
    g.fillStyle = '#4b3b3a'; g.fillRect(0, 0, this.base.width, this.base.height);
    for (let j = 0; j < nz; j += 2) for (let i = 0; i < nx; i += 2) { const h = map.near.h[j * nx + i] / 100; if (h > 28) { g.fillStyle = `rgba(140,92,66,${Math.min(0.75, (h - 28) / 130)})`; g.fillRect(i * cell * SCALE, j * cell * SCALE, cell * 2 * SCALE + 1, cell * 2 * SCALE + 1); } }
    g.fillStyle = '#4f6b45'; for (const [x, z] of map.palms) { const [a, b] = this.px(x, z); g.fillRect(a - 3, b - 3, 6, 6); }
    g.fillStyle = '#7b6660'; for (const b of map.buildings) { path(b.p, true); g.fill(); }
    g.strokeStyle = '#5fc4bd'; g.lineWidth = 2; for (const f of map.falaj) { path(f); g.stroke(); }
    g.lineCap = g.lineJoin = 'round';
    for (const pass of [0, 1]) for (const r of map.roads) { if (!r.d) continue; g.strokeStyle = pass ? (r.k === 'primary' ? '#ffd9a0' : '#e9ddd6') : '#2c2023'; g.lineWidth = Math.max(3, r.w * SCALE) + (pass ? 0 : 3); path(r.p); g.stroke(); }
  }
  private px(x: number, z: number): [number, number] { return [(x - this.x0) * SCALE, (z - this.z0) * SCALE]; }

  private arrow(g: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number) {
    g.save(); g.translate(x, y); g.rotate(angle); g.fillStyle = '#fff'; g.strokeStyle = '#7d1630'; g.lineWidth = size / 5;
    g.beginPath(); g.moveTo(0, -size); g.lineTo(size * 0.7, size * 0.8); g.lineTo(0, size * 0.4); g.lineTo(-size * 0.7, size * 0.8); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  drawRadar(x: number, z: number, viewHeading: number, bodyHeading: number, blips: readonly Blip[], route: readonly Vec2[], zoom: number, search: { x: number; z: number; r: number; hot: boolean } | null = null) {
    const g = this.radar.getContext('2d')!, c = 210, [px, py] = this.px(x, z), up = Math.PI + viewHeading;
    g.clearRect(0, 0, 420, 420); g.save(); g.beginPath(); g.arc(c, c, c - 6, 0, 7); g.clip(); g.fillStyle = '#4b3b3a'; g.fillRect(0, 0, 420, 420);
    g.translate(c, c); g.rotate(up); g.scale(zoom, zoom); g.drawImage(this.base, -px, -py);
    if (search) { const [u, v] = this.px(search.x, search.z); g.fillStyle = search.hot ? 'rgba(255,70,80,0.3)' : 'rgba(90,150,255,0.34)'; g.strokeStyle = search.hot ? '#ff5a64' : '#8fb8ff'; g.lineWidth = 3; g.beginPath(); g.arc(u - px, v - py, search.r * SCALE, 0, 7); g.fill(); g.stroke(); }
    if (route.length) { g.strokeStyle = '#ff4f8b'; g.lineWidth = 9 / zoom + 3; g.lineCap = g.lineJoin = 'round'; g.beginPath(); route.forEach(([a, b], i) => { const [u, v] = this.px(a, b); if (i) g.lineTo(u - px, v - py); else g.moveTo(u - px, v - py); }); g.stroke(); }
    g.restore();
    for (const b of blips) {
      const [u, v] = this.px(b.x, b.z), dx = (u - px) * zoom, dy = (v - py) * zoom, cos = Math.cos(up), sin = Math.sin(up);
      let a = dx * cos - dy * sin, e = dx * sin + dy * cos; const d = Math.hypot(a, e), limit = c - 20;
      if (d > limit) { if (!b.edge) continue; a *= limit / d; e *= limit / d; }
      g.fillStyle = b.color; g.strokeStyle = '#1b1014'; g.lineWidth = 3; g.beginPath(); g.arc(c + a, c + e, b.edge ? 13 : 8, 0, 7); g.fill(); g.stroke();
    }
    this.arrow(g, c, c, Math.PI - bodyHeading + up, 17);
  }
  drawFull(x: number, z: number, heading: number, blips: readonly Blip[], route: readonly Vec2[]) {
    const g = this.full.getContext('2d')!, w = this.full.width, h = this.full.height, s = Math.min(w / this.base.width, h / this.base.height), ox = (w - this.base.width * s) / 2, oy = (h - this.base.height * s) / 2;
    const at = (a: number, b: number): [number, number] => { const [u, v] = this.px(a, b); return [ox + u * s, oy + v * s]; };
    g.fillStyle = '#4b3b3a'; g.fillRect(0, 0, w, h); g.drawImage(this.base, ox, oy, this.base.width * s, this.base.height * s);
    if (route.length) { g.strokeStyle = '#ff4f8b'; g.lineWidth = 5; g.beginPath(); route.forEach((p, i) => (i ? g.lineTo(...at(...p)) : g.moveTo(...at(...p)))); g.stroke(); }
    g.font = '600 19px "IBM Plex Sans Arabic"'; g.textAlign = 'center'; g.direction = 'rtl';
    for (const b of blips) { const [u, v] = at(b.x, b.z); g.fillStyle = b.color; g.strokeStyle = '#1b1014'; g.lineWidth = 3; g.beginPath(); g.arc(u, v, 8, 0, 7); g.fill(); g.stroke(); if (b.label) { g.lineWidth = 5; g.strokeText(b.label, u, v - 14); g.fillStyle = '#fff4e2'; g.fillText(b.label, u, v - 14); } }
    this.arrow(g, ...at(x, z), Math.PI - heading, 13);
  }
}
