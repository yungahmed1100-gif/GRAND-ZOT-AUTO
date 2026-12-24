import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { canvasTexture, signTexture } from '../textures';
import { b, tube } from '../things/shapes';
import { books, desk } from './furniture';
import { RoomBuilder, soft, type Room, type Stand } from './room';

const ROWS = 5, SEATS = 10, FIRST = -1.2, GAP = 1.45, STEP = 0.72, AISLE = 0.75;
/** A slide that the class has been looking at since the first week. */
const slide = () => canvasTexture(1024, 576, (g, w, h) => {
  g.fillStyle = '#12304a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8c15a'; g.fillRect(0, 118, w, 6); g.textAlign = 'right'; g.direction = 'rtl'; g.fillStyle = '#fff'; g.font = '66px Lalezar'; g.fillText('هندسة ١٠١: ليش طاح الجسر؟', w - 50, 84);
  g.font = '600 38px "IBM Plex Sans Arabic"'; ['الحمل الميت: وزن الجسر نفسه.', 'الحمل الحي: السيارات، والناس، وعبود.', 'معامل الأمان: لا تبخل فيه.', 'الواجب: يوم الأحد. نعم، هذا الأحد.'].forEach((t, i) => g.fillText(`• ${t}`, w - 60, 200 + i * 70));
  g.strokeStyle = '#9fd0ea'; g.lineWidth = 7; g.beginPath(); g.moveTo(50, 480); g.lineTo(210, 480); g.lineTo(235, 520); g.moveTo(400, 480); g.lineTo(255, 480); g.lineTo(230, 540); g.stroke(); for (const x of [90, 360]) { g.beginPath(); g.moveTo(x, 480); g.lineTo(x, 555); g.stroke(); }
}, false);

/** A lecture hall for fifty. The teacher stands at the back wall; the door is at the far end, where latecomers are seen by everybody. */
export function lectureRoom(index: number, field: HeightField, world: CollisionWorld, outside: Stand): Room {
  const r = new RoomBuilder(index, 12, 14, 3.7, field, world).shell({ wall: '#e9e6dc', floor: '#8f9698', grout: '#6d7375', dado: '#4a6076' }), N = -7, S = 7;
  r.add([[b(12, 0.03, 2.6), '#7b5a3c']], 0, N + 1.3).add([[b(3.9, 2.3, 0.05), '#d9d9d6']], -1, N + 0.04, 0, { y: 1.05 }); r.picture(slide(), 3.72, 2.1, -1, 2.2, N + 0.09, 0, true);
  r.add([[b(2.3, 1.2, 0.04), '#f7f7f4'], [b(2.4, 0.05, 0.07, 0, -0.05), '#8c9092'], [b(0.12, 0.02, 0.03, -0.5, 0, 0.05), '#c4202f'], [b(0.12, 0.02, 0.03, -0.2, 0, 0.05), '#23395b']], 3.4, N + 0.03, 0, { y: 1.15 });
  const formula = canvasTexture(512, 256, (g, w) => { g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, w, 256); g.fillStyle = '#23395b'; g.font = '600 40px "IBM Plex Sans Arabic"'; g.textAlign = 'right'; g.direction = 'rtl'; g.fillText('حضور اليوم: ٣١ من ٥٠', w - 24, 60); g.fillStyle = '#c4202f'; g.fillText('حيدوزو: يُنظر في أمره', w - 24, 130); g.fillStyle = '#23395b'; g.font = '34px "IBM Plex Sans Arabic"'; g.fillText('الباب يتسكّر ٨:٠٠ بالضبط', w - 24, 200); }, false); r.picture(formula, 2.2, 1.1, 3.4, 1.75, N + 0.056);
  r.add([[b(0.62, 1.05, 0.46), '#5b3f2a'], [b(0.7, 0.04, 0.54, 0, 1.05, 0, 0.12), '#7b5a3c'], [tube(0.008, 0.26, 0.15, 1.08, -0.05, 0.008, 6), '#17181a']], 1.7, N + 1.7, 0, { block: [0.62, 0.46], top: 1.1 }).add(desk(1.6, '#7b5a3c'), -3.9, N + 1.4, 0, { block: [1.6, 0.62] }).add(books(5), -3.5, N + 1.4, 0.4, { y: 0.76 });
  for (let row = 0; row < ROWS; row++) {
    const z = FIRST + row * GAP;
    for (const side of [-1, 1]) {
      const middle = side * (AISLE + (SEATS / 2) * STEP / 2 + 0.05), wide = (SEATS / 2) * STEP; r.add([[b(wide, 0.035, 0.36, 0, 0.72), '#c9a67a'], [b(wide, 0.34, 0.02, 0, 0.38, -0.16), '#b8936a'], [b(0.05, 0.72, 0.3, -wide / 2 + 0.03), '#3b3f43'], [b(0.05, 0.72, 0.3, wide / 2 - 0.03), '#3b3f43']], middle, z - 0.62, 0, { block: [wide, 0.3] });
      for (let i = 0; i < SEATS / 2; i++) { const x = middle + (i - (SEATS / 2 - 1) / 2) * STEP; r.add([[soft(0.48, 0.07, 0.44, 0, 0.42, 0, 0.03), '#2f5d8a'], [soft(0.48, 0.5, 0.07, 0, 0.5, 0.23, 0.03), '#2f5d8a'], [b(0.06, 0.42, 0.06, 0, 0, 0.1), '#3b3f43']], x, z); r.seat(x, z, Math.PI, 0.5); if ((row * 7 + i * 3 + side) % 4 === 0) r.add([[b(0.2, 0.012, 0.27), i % 2 ? '#f3efe4' : '#e6d27a'], [b(0.012, 0.012, 0.14, 0.14), '#23395b']], x, z - 0.62, 0.2, { y: 0.755 }); }
    }
  }
  for (const x of [-3.2, 0, 3.2]) for (const z of [-3.2, 0.6, 4.4]) r.lamp(x, z, 1.2, 0.3);
  r.add([[b(0.4, 0.14, 0.3), '#d9d9d6'], [tube(0.05, 0.02, 0, 0.05, -0.16, 0.05, 12), '#8fd0f0'], [b(0.03, 0.5, 0.03, 0, 0.14), '#8c9092']], 0, -2.6, 0, { y: 3.1 });
  r.add([[tube(0.17, 0.02, 0, 0, 0, 0.17, 24).rotateX(Math.PI / 2), '#f7f7f4'], [b(0.012, 0.11, 0.01, 0, 0, 0.02), '#17181a'], [b(0.08, 0.012, 0.01, 0.035, 0, 0.02), '#17181a']], 0, S - 0.05, Math.PI, { y: 2.8 }); r.picture(signTexture('الجوال صامت، وصاحبه بعد', '#23395b', '#f3e9d2', 640, 128), 1.9, 0.38, -3.6, 2.2, S - 0.02, Math.PI);
  r.add([[b(0.5, 0.75, 0.42), '#8c9092'], [tube(0.12, 0.4, 0, 0.75, 0, 0.14, 14), '#a9cfe6']], 5.6, S - 0.5, 0, { block: [0.5, 0.42] }).door(3.8, S - 0.03, '#5b3f2a');
  const group = r.finish();
  return { id: 'lecture', name: 'قاعة المحاضرات', group, outside, seats: r.seats, inside: r.stand(3.8, 6.1, Math.PI), stands: { teacher: r.stand(0.6, N + 1.7, 0) } };
}
/** The seat Haidozo gets: second row, by the aisle, where Dr. Sarim can see him. */
export const HIS_SEAT = SEATS + SEATS / 2;
