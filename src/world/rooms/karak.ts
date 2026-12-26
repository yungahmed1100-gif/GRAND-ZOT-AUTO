import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { canvasTexture, signTexture } from '../textures';
import { b, tube, type Part } from '../things/shapes';
import { chair, counter, cup, fan, pot, roundTable, shelf, stove, television, tins } from './furniture';
import { daylight, RoomBuilder, soft, type Room, type Stand } from './room';

/** The match on the wall: two teams, one ball, always nil-nil. */
function match(): { texture: THREE.CanvasTexture; draw(time: number): void } {
  const W = 256, H = 144, texture = canvasTexture(W, H, () => undefined, false) as THREE.CanvasTexture, g = (texture.image as HTMLCanvasElement).getContext('2d')!; let last = -1;
  return { texture, draw(time) {
    const step = Math.floor(time * 8); if (step === last) return; last = step;
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2f8a46' : '#37994f'; g.fillRect(i * 32, 0, 32, H); }
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5; g.strokeRect(8, 14, W - 16, H - 22); g.beginPath(); g.moveTo(W / 2, 14); g.lineTo(W / 2, H - 8); g.stroke(); g.beginPath(); g.arc(W / 2, H / 2 + 3, 18, 0, 7); g.stroke();
    const bx = W / 2 + Math.sin(time * 0.6) * 90, by = H / 2 + Math.sin(time * 0.93) * 44;
    for (let i = 0; i < 14; i++) { const hx = 26 + ((i * 47) % 204), hy = 26 + ((i * 31) % 100), k = 0.35 + (i % 3) * 0.1; g.fillStyle = i % 2 ? '#c4202f' : '#f2f2ee'; g.fillRect(hx + (bx - hx) * k + Math.sin(time * 2 + i) * 4, hy + (by - hy) * k, 4, 7); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by + 3, 2.2, 0, 7); g.fill();
    g.fillStyle = 'rgba(10,14,30,0.8)'; g.fillRect(6, 3, 98, 14); g.fillStyle = '#fff'; g.font = '700 10px "IBM Plex Sans Arabic"'; g.textAlign = 'left'; g.direction = 'rtl'; g.fillText('بركة ٠ - ٠ إزكي', 100, 14); texture.needsUpdate = true;
  } };
}
/** The painting everybody's uncle has: a fort, palms and a sun of the wrong size. */
const fortPainting = () => canvasTexture(320, 200, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#e8a35c'); sky.addColorStop(1, '#f6dfae'); g.fillStyle = sky; g.fillRect(0, 0, w, h); g.fillStyle = '#fff2c4'; g.beginPath(); g.arc(230, 60, 34, 0, 7); g.fill();
  g.fillStyle = '#a5784f'; g.beginPath(); g.moveTo(0, 120); g.lineTo(70, 70); g.lineTo(150, 115); g.lineTo(240, 80); g.lineTo(w, 125); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#c99a63'; g.fillRect(105, 88, 110, 62); g.fillRect(95, 66, 32, 84); g.fillRect(196, 74, 30, 76); g.fillStyle = '#8f6236'; for (let i = 0; i < 8; i++) g.fillRect(98 + i * 16, 60 + (i > 1 && i < 6 ? 22 : 0), 8, 8); g.fillRect(150, 118, 18, 32);
  for (const x of [30, 62, 262, 296]) { g.fillStyle = '#6b4a2c'; g.fillRect(x, 110, 5, 50); g.fillStyle = '#3f6b34'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(x + 2 + Math.cos(i) * 13, 108 + Math.sin(i) * 6, 14, 4, i, 0, 7); g.fill(); } }
}, false);

/** The sitting room behind كرك ٧٧. The counter is on the back wall, benches run along the sides. */
export function karakRoom(index: number, field: HeightField, world: CollisionWorld, outside: Stand): Room {
  const r = new RoomBuilder(index, 9, 7, 3, field, world).shell({ wall: '#f0dcb6', floor: '#9c4a34', grout: '#5f3022', dado: '#6e4327' }), N = -3.5, S = 3.5, W = -4.5, E = 4.5;
  r.add(counter(4.6, '#b8422a', '#c9ccce'), 0.9, N + 1.35, 0, { block: [4.6, 0.66], top: 1 }).add(stove, -0.6, N + 1.35, 0, { y: 0.91 }).add(pot('#b9bdc0', 1.5), -0.75, N + 1.35, 0, { y: 1.02 }).add(pot('#b9bdc0', 1.1), -0.42, N + 1.35, 0.5, { y: 1.02 });
  r.add([...Array.from({ length: 6 }, (_, i) => cup(0.35 + (i % 3) * 0.1, 0, Math.floor(i / 3) * 0.1)).flat(), [b(0.42, 0.3, 0.3, 2.4), '#26282b'], [b(0.3, 0.12, 0.02, 2.4, 0.16, 0.155), '#8fd0a0'], ...Array.from({ length: 8 }, (_, i): Part => [tube(0.075, 0.03, 1.35 + (i % 2) * 0.03, i * 0.026, 0, 0.075, 16), '#c98a3c'])], 0, N + 1.35, 0, { y: 0.91 });
  for (const y of [1.45, 1.95]) r.add(shelf(4, '#5b3a22'), 0.9, N + 0.14, 0, { y }).add(tins(19, 0.2), 0.9, N + 0.14, 0, { y });
  r.add([[soft(0.8, 1.95, 0.62, 0, 0, 0, 0.04), '#e8ebec'], [b(0.66, 1.5, 0.02, 0, 0.3, 0.31), '#1b3c4b'], ...Array.from({ length: 12 }, (_, i): Part => [tube(0.05, 0.16, -0.22 + (i % 4) * 0.15, 0.4 + Math.floor(i / 4) * 0.45, 0.33, 0.05, 8), ['#c4202f', '#2f7ab0', '#e0a63a', '#3a8f5f'][i % 4]])], E - 0.5, N + 0.4, 0, { block: [0.8, 0.62], top: 2 });
  // Benches with red cushions, round tables and a few chairs.
  for (const side of [-1, 1]) r.add([[b(0.5, 0.36, 4), '#5b3a22'], [soft(0.52, 0.1, 3.96, 0, 0.36, 0, 0.04), '#8c1c2f'], [soft(0.12, 0.5, 3.96, side * 0.24, 0.55, 0, 0.05), '#8c1c2f'], ...[-1.4, 0, 1.4].map((z): Part => [soft(0.14, 0.3, 0.42, side * 0.15, 0.5, z, 0.05), '#c89a3c'])], side * (E - 0.3), 0.75, 0, { block: [0.52, 4] });
  for (const [x, z] of [[-3.05, -0.35], [-3.05, 1.75], [3.05, -0.35], [3.05, 1.75], [0, 1.3]]) {
    r.add([...roundTable(0.42, '#d9b98a'), ...cup(0.14, 0.74, 0.1), ...cup(-0.16, 0.74, -0.08), [tube(0.03, 0.09, 0.02, 0.74, -0.2, 0.03, 10), '#c89a3c']], x, z, 0, { block: [0.6, 0.6] });
    for (const [dx, turn] of x ? [[-Math.sign(x) * 0.85, x > 0 ? Math.PI / 2 : -Math.PI / 2]] as const : [[-0.85, Math.PI / 2], [0.85, -Math.PI / 2]] as const) { r.add(chair('#a5672f'), x + dx, z, turn); r.seat(x + dx, z, turn, 0.47); }
    if (x) r.seat(Math.sign(x) * (E - 0.36), z, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0.46);
  }
  r.add(television(1.5), W + 0.06, -2.3, Math.PI / 2, { y: 1.75 }); const tv = match(); r.picture(tv.texture, 1.42, 0.8, W + 0.1, 2.185, -2.3, Math.PI / 2, true);
  r.picture(fortPainting(), 1.2, 0.75, E - 0.02, 1.95, 1.6, -Math.PI / 2); r.add([[b(1.3, 0.05, 0.04, 0, -0.42), '#5b3a22'], [b(1.3, 0.05, 0.04, 0, 0.38), '#5b3a22'], [b(0.05, 0.8, 0.04, -0.63, -0.4), '#5b3a22'], [b(0.05, 0.8, 0.04, 0.63, -0.4), '#5b3a22']], E - 0.02, 1.6, -Math.PI / 2, { y: 1.95 });
  r.picture(signTexture('كرك ٧٧ · من أول كوب', '#b8371a', '#fff0c2', 768, 128), 3, 0.5, 0.9, 2.6, N + 0.02); r.picture(signTexture('الدين ممنوع. إلا للي نحبهم', '#20352b', '#f3e9d2', 640, 128), 1.7, 0.34, -2.6, 2.05, S - 0.02, Math.PI);
  for (const x of [-2.6, 0, 2.6]) { r.add([[b(0.01, 0.55, 0.01, 0, 0.2), '#17181a'], [new THREE.ConeGeometry(0.24, 0.2, 18, 1, true).translate(0, 0.16, 0), '#7d1620']], x, 0.7, 0, { y: 2.25 }); r.add([[new THREE.SphereGeometry(0.075, 12, 10).translate(0, 0.1, 0), '#ffe2a6']], x, 0.7, 0, { y: 2.25, glow: true }); }
  r.lamp(0.9, N + 1.2, 2.4, 0.14).add(fan, -1.3, -0.9, 0.9, { y: 2.7 }).door(0, S - 0.03, '#5b3a22');
  const pane = r.window(1.5, 1.1, 2.6, 1.15, S - 0.01, Math.PI), group = r.finish();
  return { id: 'karak', name: 'جلسة كرك ٧٧', group, steam: [r.high(-0.75, 1.32, N + 1.35), r.high(-0.42, 1.24, N + 1.35)], outside, seats: r.seats, inside: r.stand(0, 2.7, Math.PI), stands: { order: r.stand(0.9, N + 2.05, Math.PI), server: r.stand(0.9, N + 0.75, 0) }, update(time, hour) { tv.draw(time); daylight(pane, hour); } };
}
