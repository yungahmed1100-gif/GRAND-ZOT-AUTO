import * as THREE from 'three';
import { createRng } from '../../core/math';
import type { HeightField } from '../heightField';
import type { Plot } from '../mapData';
import { toWorld } from '../plots';
import { canvasTexture } from '../textures';
import type { BoxBuilder } from './builder';
import type { FacadeBuilder } from './facade';
import { placed, wallColor } from './villas';

/** Shop names for the main road: [name, what it sells, background, lettering, interior]. */
const SIGNS: readonly (readonly [string, string, string, string, number])[] = [
  ['خفّف الجوانب', 'حلاقة رجالية', '#8c1d2c', '#ffe27a', 2], ['باكر جاهز', 'غسيل وكوي ملابس', '#154d63', '#ffffff', 1], ['ما عندي خردة', 'بقالة', '#1c6b3a', '#fff3c4', 0], ['القياس تقريبي', 'تفصيل دشاديش', '#efe7d4', '#6b2f1a', 1],
  ['شاشتك عندي', 'تصليح هواتف', '#1b2a6b', '#8fe3ff', 3], ['ترا بيمطر', 'مغسلة سيارات', '#0d7fa5', '#ffffff', 2], ['مندي عمي سيف', 'لحم ودجاج', '#7a3410', '#ffd38a', 2], ['آخر دقيقة', 'تصوير ملازم وبحوث', '#f2c21a', '#2a2118', 0],
  ['رجّعها مترّسة', 'تأجير سيارات', '#4b1220', '#ffffff', 3], ['لبان جدتي', 'بخور وعطور', '#4a2f5c', '#f3d9a4', 3], ['حلوى بو كيلو', 'حلوى عمانية', '#a3551a', '#fff0cf', 3], ['الكنبة القديمة', 'ستائر ومجالس', '#5b1f52', '#ffd7ef', 1],
  ['موجود باكر', 'قطع غيار', '#22262b', '#ff8a3c', 0], ['خذ بنادول', 'صيدلية', '#0f7a5a', '#ffffff', 0], ['غرفة تسع ستة', 'مكتب عقارات', '#20405c', '#ffe08a', 2], ['المكيف خربان', 'تصليح مكيفات', '#e9eef2', '#14508c', 0],
];
const UNIT = 5, SIGN_Y = 3.05, SIGN_H = 1.15, COLUMNS = 2, ROWS = SIGNS.length / COLUMNS, SHUTTER = new THREE.Color('#a9adaf'), FRAME = new THREE.Color('#3a3c3e'), STEP = new THREE.Color('#b7ada0');

/** All signs share one picture, so every shop on the road is drawn at once. */
export function signAtlas() {
  return canvasTexture(1024, 128 * ROWS, (g, w, h) => {
    const cw = w / COLUMNS, ch = h / ROWS; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    SIGNS.forEach(([name, trade, bg, fg], i) => {
      const x = (i % COLUMNS) * cw, y = Math.floor(i / COLUMNS) * ch;
      g.fillStyle = bg; g.fillRect(x, y, cw, ch); g.fillStyle = fg; g.globalAlpha = 0.16; g.beginPath(); g.moveTo(x, y + ch); g.lineTo(x + cw * 0.3, y); g.lineTo(x + cw * 0.42, y); g.lineTo(x + cw * 0.12, y + ch); g.fill(); g.globalAlpha = 1;
      g.font = '62px Lalezar, "IBM Plex Sans Arabic", sans-serif'; g.fillText(name, x + cw / 2, y + ch * 0.4, cw - 40); g.font = '600 27px "IBM Plex Sans Arabic", sans-serif'; g.fillText(trade, x + cw / 2, y + ch * 0.82, cw - 60);
    });
  }, false);
}

export interface ShopFronts { signs: { pos: number[]; uv: number[] }; /** Windows, grouped by what is inside. */ glass: THREE.Matrix4[][] }

/** A row of small shops: glass or shutters below, one deep band of signs above. */
export function buildShops(p: Plot, field: HeightField, facade: FacadeBuilder, trim: BoxBuilder, out: ShopFronts) {
  const rnd = createRng(3 + Math.floor(p.s * 1e6)), ground = field.at(p.x, p.z) + 0.2, low = ground - 1.8, tint = wallColor(p), tall = p.b.h > 6, units = Math.round(p.w / UNIT), front = p.d / 2, top = ground + (tall ? 7.6 : 4.3), base = { x: 0, z: 0, w: p.w, ground, seed: 0.1 + p.s * 0.2, look: 0 as const, tint };
  facade.block(p, { ...base, d: p.d, from: low, to: ground + 4.3, blind: [0, 1, 2, 3], parapet: tall ? 0.02 : 0.6 });
  if (tall) facade.block(p, { ...base, d: p.d, from: ground + 4.3, to: top });
  trim.box(p, 0, front + 0.9, p.w, 1.8, low, ground, STEP);
  trim.box(p, 0, front + 0.75, p.w + 0.3, 1.7, ground + SIGN_Y + SIGN_H, ground + SIGN_Y + SIGN_H + 0.12, tint, { under: true });
  const used = Math.floor(rnd() * SIGNS.length);
  for (let i = 0; i < units; i++) {
    const x = (i + 0.5) * UNIT - p.w / 2, k = (used + i * 5) % SIGNS.length, z = front + 0.36, col = k % COLUMNS, row = Math.floor(k / COLUMNS), y0 = ground + SIGN_Y, y1 = y0 + SIGN_H;
    const v = (lx: number, y: number) => { const [a, b] = toWorld(p, lx, z + 0.012); return [a, y, b]; }, l = x - UNIT / 2 + 0.12, r = x + UNIT / 2 - 0.12, u0 = col / COLUMNS, u1 = (col + 1) / COLUMNS, t1 = 1 - row / ROWS, t0 = 1 - (row + 1) / ROWS;
    for (const [q, u, t] of [[v(l, y0), u0, t0], [v(r, y0), u1, t0], [v(r, y1), u1, t1], [v(l, y0), u0, t0], [v(r, y1), u1, t1], [v(l, y1), u0, t1]] as const) { out.signs.pos.push(...q); out.signs.uv.push(u, t); }
    trim.box(p, x, front + 0.18, UNIT - 0.2, 0.36, y0 - 0.05, y1 + 0.05, FRAME, { under: true }); trim.box(p, x - UNIT / 2, front + 0.16, 0.34, 0.34, low, y0, tint);
    if (rnd() < 0.28) for (let s = 0; s < 14; s++) trim.box(p, x, front + 0.05 + (s % 2) * 0.03, UNIT - 0.5, 0.06, ground + s * 0.21, ground + (s + 1) * 0.21, SHUTTER);
    else { out.glass[SIGNS[k][4]].push(placed(p, x, front + 0.06, ground)); for (const o of [-1.45, 0.55, 1.45]) trim.box(p, x + o, front + 0.09, 0.07, 0.07, ground, y0, FRAME); trim.box(p, x, front + 0.09, UNIT - 0.4, 0.08, ground + 2.3, ground + 2.38, FRAME); }
  }
  trim.box(p, p.w / 2, front + 0.16, 0.34, 0.34, low, ground + SIGN_Y, tint);
}
