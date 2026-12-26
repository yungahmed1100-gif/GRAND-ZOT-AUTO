import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { canvasTexture, signTexture } from '../textures';
import { b, painted, tube, type Part } from '../things/shapes';
import { airCon, bed, books, chair, counter, cup, cupboard, desk, fan, fridge, mattress, pot, shelf, slippers, sofa, stove, television, tins } from './furniture';
import { daylight, RoomBuilder, soft, type Room, type Stand } from './room';

const RULES = ['قوانين السكن', '١. اللي ياكل يغسل.', '٢. اللي ما ياكل يغسل بعد.', '٣. الصحيان ٥:٣٠. (رأي طناح بس)', '٤. الكنبة بالدور. الدور دور عبود.', 'التوقيع: مدير المالية'];
/** A sheet of paper with handwriting on it. */
export const notice = (lines: readonly string[], paper = '#f5edd2', ink = '#2a3350'): THREE.Texture => canvasTexture(512, 640, (g, w) => {
  g.fillStyle = paper; g.fillRect(0, 0, w, 640); g.strokeStyle = 'rgba(80,110,170,0.25)'; for (let y = 130; y < 640; y += 62) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = ink; g.textAlign = 'right'; g.direction = 'rtl'; lines.forEach((line, i) => { let size = i ? 38 : 62; do g.font = `${i ? 600 : 400} ${size--}px ${i ? '"IBM Plex Sans Arabic"' : 'Lalezar'}, sans-serif`; while (g.measureText(line).width > w - 60 && size > 14); g.fillText(line, w - 30, i ? 100 + i * 82 : 88); });
}, false);

/** One room for five men and one working lamp. Local -z is the back wall with the beds; the door is in the front wall. */
export function hostelRoom(index: number, field: HeightField, world: CollisionWorld, outside: Stand): Room {
  const r = new RoomBuilder(index, 10, 7.6, 2.9, field, world).shell({ wall: '#efe3cb', floor: '#cdbfa8', grout: '#8f8472', dado: undefined });
  const N = -3.8, S = 3.8, W = -5, E = 5;
  // Beds along the back wall: his own first, then the one Abu Farah never leaves.
  for (const [x, tint] of [[-4.35, '#8c1c2f'], [-2.75, '#2f5d7a'], [-1.15, '#5c6f3a']] as const) r.add(bed(tint), x, N + 1.08, 0, { block: [1, 2.05] });
  r.add(mattress('#b58a5a'), -4.4, 0.62, 0, { block: [0.9, 1.9], top: 0.2 }); r.add([[b(0.36, 0.42, 0.34), '#6b4a33'], [tube(0.07, 0.02, 0, 0.42), '#2b2d30'], [tube(0.012, 0.22, 0, 0.44, 0, 0.012, 6), '#2b2d30'], [new THREE.ConeGeometry(0.1, 0.12, 14, 1, true).translate(0, 0.7, 0), '#c89a3c'], ...cup(0.1, 0.42, 0.1)], -3.55, N + 0.3, 0, { block: [0.36, 0.34] });
  // Kitchen corner.
  r.add(counter(2.7, '#8a5a3a', '#d5d0c4'), 2.35, N + 0.34, 0, { block: [2.7, 0.66], top: 0.95 }).add(stove, 1.55, N + 0.34, 0, { y: 0.91 }).add(pot('#b9bdc0', 1.1), 1.4, N + 0.34, 0.4, { y: 1.02 }).add(pot('#9a2f22', 0.8), 1.71, N + 0.34, 0, { y: 1.02 });
  r.add([[b(0.5, 0.02, 0.38), '#b9bfc2'], [b(0.42, 0.03, 0.3, 0, -0.005), '#7f868a'], [tube(0.014, 0.22, 0, 0, -0.17, 0.014, 8), '#c9cdd0'], [b(0.02, 0.02, 0.16, 0, 0.21, -0.1), '#c9cdd0'], ...[0, 1, 2, 3, 4].map((i): Part => [tube(0.1, 0.014, 0.42, i * 0.016 + 0.005, 0.03, 0.11, 18), i % 2 ? '#e8e2d2' : '#cfd9e2'])], 2.75, N + 0.34, 0, { y: 0.91 });
  r.add(shelf(2.4, '#7d5a37'), 2.3, N + 0.14, 0, { y: 1.62 }).add(tins(13, 0.18), 2.3, N + 0.14, 0, { y: 1.62 }).add(fridge, 4.4, N + 0.36, 0, { block: [0.7, 0.68], top: 1.75 });
  r.add([[tube(0.16, 0.5, 0, 0, 0, 0.16, 14), '#97291f'], [tube(0.16, 0.12, 0, 0.5, 0, 0.07, 14), '#97291f'], [tube(0.09, 0.07, 0, 0.62, 0, 0.09, 10), '#7d8183']], 0.65, N + 0.3, 0, { block: [0.34, 0.34] });
  // The sofa they found in the street, facing the screen on the east wall.
  r.add(sofa('#4a2c1f', '#5d3a28'), 1.35, 0.55, Math.PI / 2, { block: [2.4, 0.95] }).add([[b(0.42, 0.42, 1.5), '#5b4630'], [b(0.02, 0.3, 0.7, -0.21, 0.06, -0.37), '#473622'], [b(0.02, 0.3, 0.7, -0.21, 0.06, 0.37), '#473622']], E - 0.3, 0.55, 0, { block: [0.42, 1.5] });
  r.add([[soft(0.5, 0.3, 1, 0, 0, 0, 0.03), '#6e4c30'], [b(0.3, 0.02, 0.22, 0, 0.3, 0.2), '#d9d2c2'], ...cup(0.08, 0.3, -0.2), ...cup(-0.1, 0.3, -0.32), [b(0.17, 0.02, 0.05, -0.05, 0.3, 0.05), '#17181a']], 2.75, 0.55, 0, { block: [0.5, 1] });
  // Study corner, wardrobe and the heap of slippers by the door.
  r.add(desk(1.5, '#a87c4f'), W + 0.35, 2.55, Math.PI / 2, { block: [1.5, 0.62] }).add(books(6), W + 0.3, 3.0, 0.3, { y: 0.76 }).add(books(3), W + 0.34, 2.1, 1.2, { y: 0.76 }).add([[b(0.34, 0.015, 0.24), '#54585c'], [b(0.34, 0.23, 0.012, 0, 0.01, -0.13, -0.25), '#54585c'], [b(0.3, 0.19, 0.004, 0, 0.03, -0.115, -0.25), '#9fc6de'], ...cup(0.28, 0, 0.02)], W + 0.42, 2.55, Math.PI / 2, { y: 0.76 });
  r.add(chair('#3f5a78'), W + 1.05, 2.55, -Math.PI / 2); r.add(cupboard(1.3, 2.05, '#7b5638', '#4c3422'), -2.2, S - 0.32, Math.PI, { block: [1.3, 0.56], top: 2.1 }).add([[b(0.5, 1.2, 0.02), '#a9bcc4'], [b(0.56, 0.04, 0.03, 0, -0.04), '#3b2a20'], [b(0.56, 0.04, 0.03, 0, 1.2), '#3b2a20']], -3.45, S - 0.03, Math.PI, { y: 0.7 });
  for (const [x, z, tint, turn] of [[2.55, 3.45, '#5b3a22', 0.2], [2.25, 3.3, '#1f5f8b', -0.6], [2.3, 3.6, '#17181a', 1.1], [2.7, 3.15, '#8c1c2f', 2.4], [1.95, 3.5, '#3a7d44', 0.5]] as const) r.add(slippers(tint), x, z, turn);
  for (const [x, z] of [[4.65, 2.6], [4.65, 2.95], [4.35, 2.8]]) r.add([[tube(0.135, 0.34, 0, 0, 0, 0.135, 14), '#6fa9cf'], [tube(0.135, 0.07, 0, 0.34, 0, 0.05, 14), '#6fa9cf'], [tube(0.04, 0.05, 0, 0.41), '#e8eef0']], x, z, 0, { block: [0.27, 0.27] });
  r.add([[b(0.5, 0.36, 0.4), '#c79a62'], [b(0.5, 0.004, 0.06, 0, 0.361), '#e3cfa6']], -0.3, S - 0.35, 0.1, { block: [0.5, 0.4] }).add([[b(0.44, 0.3, 0.36), '#b98a52']], -0.28, S - 0.35, -0.12, { y: 0.36 });
  // Tannah's weights along the wall, Abboud's controller, and the ledger under Abu Farah's pillow.
  const weight = (z: number, size: number): Part[] => [[tube(0.016, 0.26).rotateX(Math.PI / 2).translate(0, size, z - 0.13), '#b9bdc0'], ...[-0.12, -0.08, 0.08, 0.12].map((at): Part => [tube(size, 0.035, 0, 0, 0, size, 14).rotateX(Math.PI / 2).translate(0, size, z + at - 0.017), '#202226'])];
  r.add([...weight(-0.36, 0.075), ...weight(0, 0.095), ...weight(0.38, 0.115)], W + 0.17, 1.4, 0);
  r.add([[soft(0.15, 0.032, 0.075, 0, 0, 0, 0.014), '#e9e9ec'], [soft(0.04, 0.036, 0.09, -0.066, 0, 0.026, 0.014).rotateY(-0.2), '#e9e9ec'], [soft(0.04, 0.036, 0.09, 0.066, 0, 0.026, 0.014).rotateY(0.2), '#e9e9ec'], [tube(0.011, 0.02, -0.03, 0.028, 0.02, 0.013, 8), '#17181a'], [tube(0.011, 0.02, 0.03, 0.028, 0.02, 0.013, 8), '#17181a']], 2.62, 0.32, 0.4, { y: 0.32 });
  r.add([[b(0.3, 0.035, 0.22), '#5a1a22'], [b(0.28, 0.027, 0.205, 0.006, 0.004), '#efe6cf'], [soft(0.52, 0.11, 0.3, 0.04, 0.037, -0.04, 0.05), '#e6e2da']], -2.75, N + 0.32, 0.12, { y: 0.56 });
  // Washing on a line across the corner.
  r.add([[b(3.1, 0.008, 0.008, 0, 0), '#d8d8d4'], ...[[-1.1, '#f3f1ec'], [-0.35, '#dfe5ea'], [0.4, '#e9e0cc'], [1.05, '#cfd9e2']].map(([x, c]): Part => [b(0.52, 0.95, 0.02, x as number, -0.95), c as string])], -3.4, -0.65, 0, { y: 2.45 });
  r.door(3.65, S - 0.03, '#7d1620').lamp(-2.6, 0.4, 1.2, 0.16).lamp(2.4, 0.4, 1.2, 0.16).add(fan, 0.1, 0.9, 0.4, { y: 2.62 });
  r.picture(notice(RULES), 0.62, 0.78, 0.2, 1.62, N + 0.02); r.picture(signTexture('سكنات النازحون', '#7a1f3d', '#ffe9c9', 512, 128), 1.5, 0.38, 2.35, 2.35, N + 0.02);
  r.picture(notice(['دفتر الديون', 'عبود: غدا ٤ أشخاص', 'عريس: قال لا تكتب', 'جدو: إيجار ٧ سنين', 'طناح: دفع قبل الموعد', 'حيدوزو: يمزح']), 0.5, 0.62, W + 0.02, 1.6, 1.0, Math.PI / 2);
  const pane = r.window(1.3, 0.95, 0.9, 1.2, S - 0.01, Math.PI);

  // Things from the shopping list stay hidden until they are bought.
  const items = new Map<string, THREE.Mesh[]>(), screen = new THREE.MeshBasicMaterial({ color: '#3f7f63' }), part = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const extra = (id: string, parts: readonly Part[], x: number, y: number, z: number, turn = 0) => { const m = r.mesh(painted(parts.map(([g, c]) => [g.clone(), c] as const)), part, x, y, z, turn); items.set(id, [...(items.get(id) ?? []), m]); };
  extra('carpet', [[b(1.7, 0.014, 2.6), '#7a1f24'], [b(1.5, 0.018, 2.4), '#c9a25a'], [b(1.36, 0.022, 2.26), '#5c1a20'], ...[-0.7, 0, 0.7].map((z): Part => [b(0.5, 0.026, 0.5, 0, 0, z).rotateY(0), '#c9a25a'])], 3.1, 0.004, 0.55);
  extra('tv', television(1.35), E - 0.3, 0.5, 0.55, -Math.PI / 2); items.get('tv')!.push(r.mesh(new THREE.PlaneGeometry(1.27, 0.7), screen, E - 0.33, 0.9, 0.55, -Math.PI / 2));
  extra('ac', airCon, -2.75, 2.3, N + 0.12);
  extra('plants', [[tube(0.13, 0.28, 0, 0, 0, 0.18, 14), '#a8593a'], ...Array.from({ length: 9 }, (_, i): Part => [new THREE.ConeGeometry(0.045, 0.62, 5).rotateZ(0.5).translate(-0.14, 0.52, 0).rotateY(i * 0.7), i % 2 ? '#4d7a35' : '#5f8f3f'])], -1.2, 0, 3.4);
  extra('bulbs', Array.from({ length: 16 }, (_, i): Part => [new THREE.SphereGeometry(0.035, 8, 6).translate(-4.5 + i * 0.6, 2.62 - Math.abs(Math.sin(i * 0.8)) * 0.12, 0), i % 3 ? '#ffd68a' : '#ff9d6a']), 0, 0, N + 0.08);
  for (const x of [-0.68, 0, 0.68]) r.seat(1.45, 0.55 + x, Math.PI / 2, 0.52);
  r.seat(W + 1.05, 2.55, -Math.PI / 2, 0.47); r.seat(-1.15, N + 2.0, 0, 0.45);
  const mirror = r.mirror(0.46, 1.16, -3.45, 1.3, S - 0.045, Math.PI), group = r.finish();
  return { id: 'hostel', name: 'داخل السكن', group, mirror, outside, seats: r.seats, inside: r.stand(3.65, 2.9, Math.PI),
    stands: { bed: r.stand(-3.55, -1.3, -2.2), nap: r.stand(-2.75, N + 1.95, 0), mirror: r.stand(-3.45, 3.0, 0), kitchen: r.stand(1.6, N + 1.15, Math.PI), book: r.stand(W + 1.7, 1.95, -Math.PI / 2), floor: r.stand(-0.4, 1.4, 1.2), mat: r.stand(-4.4, 1.6, 0), fridge: r.stand(4.3, N + 1.25, Math.PI) },
    show(ids) { for (const [id, list] of items) for (const m of list) m.visible = ids.includes(id); },
    update(time, hour) { daylight(pane, hour); screen.color.setHSL(0.38 + Math.sin(time * 0.7) * 0.06, 0.45, 0.32 + Math.sin(time * 5) * 0.03); } };
}
