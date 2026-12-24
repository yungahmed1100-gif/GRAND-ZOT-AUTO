import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Part = readonly [THREE.BufferGeometry, string];
/** Merges coloured parts into one geometry, so every kind of object shares one material. */
export function painted(parts: readonly Part[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(([source, colour]) => {
    const g = source.index ? source.toNonIndexed() : source, n = g.getAttribute('position').count, c = new THREE.Color(colour); g.deleteAttribute('uv');
    return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  }));
}
export const b = (w: number, h: number, d: number, x = 0, y = 0, z = 0, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y + h / 2, z);
export const tube = (r: number, h: number, x = 0, y = 0, z = 0, top = r, sides = 12) => new THREE.CylinderGeometry(top, r, h, sides).translate(x, y + h / 2, z);
export const wheel = (r: number, w: number, x: number, z: number) => new THREE.TorusGeometry(r - w / 2, w / 2, 7, 18).rotateY(Math.PI / 2).translate(x, r, z);
const corners = (x: number, z: number) => [[x, z], [-x, z], [x, -z], [-x, -z]] as const;
const fruit = (colour: string, leaf: string): Part[] => [[b(0.5, 0.05, 0.36), '#a8814f'], [b(0.5, 0.2, 0.025, 0, 0, 0.17), '#b98f5a'], [b(0.5, 0.2, 0.025, 0, 0, -0.17), '#b98f5a'], [b(0.025, 0.2, 0.36, 0.24), '#a8814f'], [b(0.025, 0.2, 0.36, -0.24), '#a8814f'],
  ...Array.from({ length: 11 }, (_, i): Part => [new THREE.IcosahedronGeometry(0.066, 1).translate(-0.17 + (i % 4) * 0.115, 0.2 + (i % 3) * 0.02, -0.1 + Math.floor(i / 4) * 0.1), i % 5 === 3 ? leaf : colour])];
const bars = (n: number, make: (t: number) => Part) => Array.from({ length: n }, (_, i) => make(i / (n - 1)));

interface Thing { parts: readonly Part[]; shape?: 'box' | 'round' | 'ball'; mass: number; /** Metres of free room and how close a car must come. */ r: number; range: number; seat?: number; name: string }
/** Small things people leave outside. White parts take the colour of each copy. */
export const THINGS = {
  chair: { name: 'كرسي', parts: [[b(0.44, 0.04, 0.42, 0, 0.42), '#ffffff'], [b(0.44, 0.46, 0.035, 0, 0.45, -0.21, -0.14), '#ffffff'], ...corners(0.19, 0.18).map(([x, z]): Part => [b(0.045, 0.42, 0.045, x, 0, z), '#ffffff']), ...[-0.22, 0.22].map((x): Part => [b(0.04, 0.03, 0.36, x, 0.62), '#ffffff'])], mass: 4, r: 0.32, range: 75, seat: 0.44 },
  table: { name: 'طاولة', parts: [[tube(0.44, 0.035, 0, 0.68, 0, 0.44, 18), '#ffffff'], [tube(0.05, 0.68), '#ffffff'], [b(0.6, 0.04, 0.08), '#ffffff'], [b(0.08, 0.04, 0.6), '#ffffff'], [tube(0.035, 0.09, 0.14, 0.715, 0.1, 0.045), '#c98a4a'], [tube(0.035, 0.09, -0.18, 0.715, -0.05, 0.045), '#c98a4a'], [tube(0.07, 0.2, 0, 0.715, -0.16, 0.04), '#b8953c']], mass: 9, r: 0.45, range: 80 },
  oranges: { name: 'صندوق برتقال', parts: fruit('#e08a1e', '#5d8a2f'), mass: 8, r: 0.32, range: 70 }, limes: { name: 'صندوق لومي', parts: fruit('#7fa832', '#c6bf3d'), mass: 8, r: 0.32, range: 70 }, tomatoes: { name: 'صندوق طماط', parts: fruit('#c23a24', '#4f7a2c'), mass: 9, r: 0.32, range: 70 },
  water: { name: 'غرشة ماي', parts: [[tube(0.135, 0.34), '#6fa9cf'], [tube(0.135, 0.07, 0, 0.34, 0, 0.05), '#6fa9cf'], [tube(0.04, 0.05, 0, 0.41), '#e8eef0'], [tube(0.138, 0.03, 0, 0.1), '#8fc0df'], [tube(0.138, 0.03, 0, 0.22), '#8fc0df']], shape: 'round', mass: 12, r: 0.2, range: 65 },
  tyre: { name: 'تاير', parts: [[new THREE.TorusGeometry(0.24, 0.095, 8, 18).rotateX(Math.PI / 2).translate(0, 0.095, 0), '#1b1c1d']], shape: 'round', mass: 9, r: 0.34, range: 90 },
  trolley: { name: 'عربانة', parts: [...[0.32, 0.5, 0.7].flatMap((y): Part[] => [[b(0.5, 0.02, 0.02, 0, y, 0.38), '#b8bdc0'], [b(0.5, 0.02, 0.02, 0, y, -0.38), '#b8bdc0'], [b(0.02, 0.02, 0.76, 0.25, y), '#b8bdc0'], [b(0.02, 0.02, 0.76, -0.25, y), '#b8bdc0']]), ...bars(5, (t) => [b(0.012, 0.4, 0.012, 0.25, 0.32, -0.38 + t * 0.76), '#c6cbce']), ...bars(5, (t) => [b(0.012, 0.4, 0.012, -0.25, 0.32, -0.38 + t * 0.76), '#c6cbce']), [b(0.5, 0.01, 0.76, 0, 0.32), '#a4aaad'], [b(0.54, 0.05, 0.05, 0, 0.92, -0.45), '#b3261f'], [b(0.03, 0.6, 0.03, 0.22, 0.32, -0.42), '#b8bdc0'], [b(0.03, 0.6, 0.03, -0.22, 0.32, -0.42), '#b8bdc0'], ...corners(0.2, 0.32).map(([x, z]): Part => [tube(0.05, 0.1, x, 0, z), '#222426'])], mass: 16, r: 0.42, range: 80 },
  snacks: { name: 'ستاند بطاطس', parts: [[b(0.62, 1.5, 0.3), '#2d3a6b'], ...[0.2, 0.55, 0.9, 1.2].flatMap((y, i) => [-0.2, 0, 0.2].map((x, k): Part => [b(0.17, 0.24, 0.07, x, y, 0.17, -0.12), ['#d8b21c', '#c4302b', '#2f8a4a', '#d46a1a'][(i + k) % 4]]))], mass: 14, r: 0.4, range: 80 },
  gas: { name: 'سلندر', parts: [[tube(0.16, 0.5), '#97291f'], [tube(0.16, 0.12, 0, 0.5, 0, 0.07), '#97291f'], [tube(0.09, 0.09, 0, 0.62, 0, 0.09), '#7d8183']], shape: 'round', mass: 18, r: 0.24, range: 70 },
  toolbox: { name: 'صندوق عدة', parts: [[b(0.5, 0.2, 0.24), '#b3261f'], [b(0.46, 0.05, 0.2, 0, 0.2), '#8f1d17'], [b(0.22, 0.03, 0.03, 0, 0.28), '#1d1f20'], [b(0.05, 0.05, 0.02, 0.14, 0.13, 0.125), '#c9ccce']], mass: 11, r: 0.32, range: 60 },
  icebox: { name: 'ثلاجة رحلات', parts: [[b(0.6, 0.32, 0.36), '#2b6fa8'], [b(0.64, 0.09, 0.4, 0, 0.32), '#eceff0'], [b(0.05, 0.05, 0.42, 0.3, 0.22), '#eceff0']], mass: 7, r: 0.36, range: 70, seat: 0.4 },
  rug: { name: 'زولية', parts: [[b(1.9, 0.02, 1.25), '#7a1f24'], [b(1.7, 0.024, 1.05), '#c9a25a'], [b(1.6, 0.028, 0.95), '#5c1a20'], ...[-0.5, 0, 0.5].flatMap((x): Part[] => [[b(0.26, 0.032, 0.26, x).rotateY(0), '#d8bf8a'], [b(0.14, 0.036, 0.14, x), '#1f3e63']])], mass: 9, r: 0.8, range: 70 },
  ball: { name: 'كورة', parts: [[new THREE.IcosahedronGeometry(0.115, 2).translate(0, 0.115, 0), '#f0efe9'], ...Array.from({ length: 6 }, (_, i): Part => [new THREE.IcosahedronGeometry(0.045, 0).translate(Math.cos(i * 1.26) * 0.085, 0.115 + (i % 2 ? 0.045 : -0.035), Math.sin(i * 1.26) * 0.085), '#1f2224'])], shape: 'ball', mass: 0.5, r: 0.3, range: 60 },
  bicycle: { name: 'سيكل', parts: [[wheel(0.26, 0.035, 0, 0.42), '#17181a'], [wheel(0.26, 0.035, 0, -0.42), '#17181a'], [b(0.035, 0.035, 0.6, 0, 0.5), '#ffffff'], [b(0.035, 0.035, 0.6, 0, 0.36, 0.04, 0.5), '#ffffff'], [b(0.035, 0.4, 0.035, 0, 0.28, -0.24), '#ffffff'], [b(0.035, 0.52, 0.035, 0, 0.26, 0.36, -0.2), '#ffffff'], [b(0.42, 0.03, 0.03, 0, 0.76, 0.3), '#2a2c2e'], [b(0.12, 0.05, 0.22, 0, 0.68, -0.26), '#1a1a1a'], [b(0.24, 0.02, 0.05, 0, 0.24, -0.04), '#1a1a1a']], mass: 10, r: 0.42, range: 70 },
  pot: { name: 'حوض زرع', parts: [[tube(0.13, 0.3, 0, 0, 0, 0.2, 10), '#a8593a'], [tube(0.21, 0.05, 0, 0.29, 0, 0.21, 10), '#b56544'], ...Array.from({ length: 7 }, (_, i): Part => [new THREE.ConeGeometry(0.075, 0.42, 4).translate(0, 0.2, 0).rotateZ(0.55).rotateY(i * 0.9).translate(0, 0.3, 0), i % 2 ? '#4f7a3a' : '#3d6630'])], shape: 'round', mass: 13, r: 0.3, range: 70 },
  grill: { name: 'منقل', parts: [[new THREE.CylinderGeometry(0.2, 0.2, 0.75, 12, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.72, 0), '#2a2523'], [b(0.75, 0.02, 0.38, 0, 0.72), '#6d6f70'], ...corners(0.3, 0.13).map(([x, z]): Part => [b(0.03, 0.6, 0.03, x, 0, z), '#2f3132']), ...[-0.22, -0.05, 0.12].map((x): Part => [b(0.03, 0.03, 0.32, x, 0.74), '#7c3a22'])], mass: 14, r: 0.42, range: 70 },
  washing: { name: 'منشر', parts: [[tube(0.025, 1.7, -1.1, 0, 0, 0.025, 6), '#8f9396'], [tube(0.025, 1.7, 1.1, 0, 0, 0.025, 6), '#8f9396'], [b(2.2, 0.012, 0.012, 0, 1.65), '#d8d8d4'], [b(0.55, 1.2, 0.02, -0.65, 0.45), '#f2efe6'], [b(0.55, 1.25, 0.02, 0, 0.4), '#dfe6ea'], [b(0.42, 0.7, 0.02, 0.58, 0.95), '#8f3d4b'], [b(0.5, 0.06, 0.4, -1.1), '#77797b'], [b(0.5, 0.06, 0.4, 1.1), '#77797b']], mass: 15, r: 0.6, range: 85 },
  dates: { name: 'صندوق تمر', parts: [[b(0.52, 0.22, 0.36), '#c9a36a'], [b(0.46, 0.06, 0.3, 0, 0.2), '#4a2413'], [b(0.54, 0.05, 0.38, 0, 0.02), '#a9834d']], mass: 12, r: 0.34, range: 75 },
  hay: { name: 'ربطة برسيم', parts: [[b(0.9, 0.42, 0.45), '#a8a04e'], [b(0.03, 0.44, 0.47, -0.22), '#5c4a2c'], [b(0.03, 0.44, 0.47, 0.22), '#5c4a2c']], mass: 16, r: 0.48, range: 90, seat: 0.42 },
  ladder: { name: 'سلم النخل', parts: [...[-0.18, 0.18].map((x): Part => [b(0.05, 3, 0.05, x), '#7d5a37']), ...bars(8, (t) => [b(0.36, 0.04, 0.04, 0, 0.2 + t * 2.6), '#8f6a42'])], mass: 13, r: 0.35, range: 100 },
  pipes: { name: 'بيبات', parts: Array.from({ length: 6 }, (_, i): Part => [new THREE.CylinderGeometry(0.055, 0.055, 2.4, 8).rotateX(Math.PI / 2).translate(-0.12 + (i % 3) * 0.115, 0.055 + Math.floor(i / 3) * 0.1, (i % 2) * 0.1), i % 2 ? '#d5d7d6' : '#5b6f7a']), mass: 17, r: 0.5, range: 80 },
  sack: { name: 'خيشة', parts: [[new THREE.IcosahedronGeometry(0.3, 1).scale(1, 0.6, 0.7).translate(0, 0.18, 0), '#c9b98f'], [b(0.12, 0.1, 0.1, 0.27, 0.16), '#b8a67a']], mass: 20, r: 0.36, range: 70 },
  speaker: { name: 'سماعة', parts: [[b(0.42, 1, 0.38), '#17181a'], [new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0.32, 0.2), '#3d4144'], [new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14).rotateX(Math.PI / 2).translate(0, 0.72, 0.2), '#3d4144']], mass: 18, r: 0.36, range: 90 },
  cone: { name: 'قمع', parts: [[b(0.36, 0.04, 0.36), '#c9471a'], [tube(0.14, 0.62, 0, 0.03, 0, 0.035), '#de5a22'], [tube(0.1, 0.13, 0, 0.27, 0, 0.075), '#efefe9']], mass: 3, r: 0.28, range: 90 },
  slippers: { name: 'نعال', parts: [[b(0.1, 0.02, 0.27, -0.08), '#5b3a22'], [b(0.1, 0.02, 0.27, 0.08, 0, 0.03), '#5b3a22'], [b(0.1, 0.03, 0.03, -0.08, 0.02, 0.05), '#2a1a10'], [b(0.1, 0.03, 0.03, 0.08, 0.02, 0.08), '#2a1a10']], mass: 0.7, r: 0.25, range: 40 },
} satisfies Record<string, Thing>;
export type ThingId = keyof typeof THINGS;
export const thingOf = (id: ThingId): Thing => THINGS[id];
