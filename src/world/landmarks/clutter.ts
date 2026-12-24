import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { swarm, type Loose, type Swarm } from '../instances';
import { sign } from '../kit';
import type { MapData } from '../mapData';
import { gateSpots, toWorld } from '../plots';
import { keptOpen, onRoad } from './lamps';
import { parkedCar } from '../../entities/carModel';
import type { ParkedCar } from '../town';

type Part = readonly [THREE.BufferGeometry, string];
/** Merges coloured parts into one geometry, so every kind of object shares one material. */
function painted(parts: readonly Part[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(([source, colour]) => {
    const g = source.index ? source.toNonIndexed() : source, n = g.getAttribute('position').count, c = new THREE.Color(colour); g.deleteAttribute('uv');
    return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  }));
}
const b = (w: number, h: number, d: number, x = 0, y = 0, z = 0, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y + h / 2, z);
const tube = (r: number, h: number, x = 0, y = 0, z = 0, top = r, sides = 12) => new THREE.CylinderGeometry(top, r, h, sides).translate(x, y + h / 2, z);
const wheel = (r: number, w: number, x: number, z: number) => new THREE.TorusGeometry(r - w / 2, w / 2, 7, 18).rotateY(Math.PI / 2).translate(x, r, z);

const skip = (x: number): Part[] => { const g = new THREE.BoxGeometry(1.35, 1.05, 1.05), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setZ(i, p.getZ(i) * 0.72); g.computeVertexNormals(); return [[g.translate(x, 0.72, 0), '#1f2224'], [b(1.42, 0.06, 0.6, x, 1.24, -0.26, 0.12), '#2b2f31'], [b(1.42, 0.06, 0.55, x, 1.28, 0.3, -0.12), '#15181a'], ...[-0.72, 0.72].map((o): Part => [b(0.08, 0.1, 0.8, x + o, 0.85), '#3b3f41']), ...[-0.5, 0.5].flatMap((o) => [-0.3, 0.3].map((z): Part => [tube(0.09, 0.09, x + o, 0.02, z), '#0d0d0d']))]; };
function cage(): Part[] {
  const out: Part[] = [[b(1.7, 0.1, 1.1, 0, 0.05), '#d9dad6'], [b(1.2, 0.5, 0.03, 0, 1.2, 0.58), '#2c7a4b'], [b(1.5, 0.75, 0.9, 0, 0.15), '#9fb0b8']];
  for (const z of [-0.55, 0.55]) for (let i = 0; i <= 10; i++) out.push([b(0.025, 1.7, 0.025, -0.85 + i * 0.17, 0.1, z), '#e4e5e1']);
  for (const x of [-0.85, 0.85]) for (let i = 0; i <= 6; i++) out.push([b(0.025, 1.7, 0.025, x, 0.1, -0.55 + i * 0.183), '#e4e5e1']);
  for (const y of [0.9, 1.78]) out.push([b(1.75, 0.04, 0.04, 0, y, 0.55), '#e4e5e1'], [b(1.75, 0.04, 0.04, 0, y, -0.55), '#e4e5e1'], [b(0.04, 0.04, 1.1, 0.85, y), '#e4e5e1'], [b(0.04, 0.04, 1.1, -0.85, y), '#e4e5e1']);
  return out;
}
/** A car asleep under its dust cover. */
function coveredCar(): Part[] {
  const s = new THREE.Shape(); s.moveTo(-2.3, 0.12); s.lineTo(-2.36, 0.85); s.quadraticCurveTo(-2.1, 1.02, -1.5, 1.05); s.quadraticCurveTo(-1, 1.5, -0.5, 1.52); s.lineTo(0.55, 1.5); s.quadraticCurveTo(1.05, 1.42, 1.4, 1.02); s.quadraticCurveTo(2.1, 0.95, 2.32, 0.75); s.lineTo(2.3, 0.12); s.lineTo(-2.3, 0.12);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.4, bevelSize: 0.16, bevelThickness: 0.22, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -0.7).rotateY(Math.PI / 2);
  return [[g, '#8f9396'], [b(1.86, 0.03, 0.05, 0, 0.55, 0.9), '#5f6366'], ...[-1.4, 1.4].flatMap((z) => [-0.78, 0.78].map((x): Part => [wheel(0.31, 0.2, x, z), '#111111']))];
}
const sofa: Part[] = [[b(2, 0.4, 0.85, 0, 0.1), '#7a3b30'], [b(2, 0.55, 0.22, 0, 0.45, -0.34, -0.14), '#83443a'], [b(0.24, 0.6, 0.85, -0.95, 0.1), '#6f342b'], [b(0.24, 0.6, 0.85, 0.95, 0.1), '#6f342b'], [b(0.78, 0.14, 0.62, -0.42, 0.5, 0.06), '#95564a'], [b(0.78, 0.14, 0.6, 0.44, 0.49, 0.12, 0.12), '#8d4d42']];
function rubble(): Part[] {
  const rnd = createRng(8), out: Part[] = [[new THREE.SphereGeometry(1.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 0.75), '#a8977d']];
  for (let i = 0; i < 34; i++) { const a = rnd() * 6.3, r = rnd() * 1.5, s = 0.12 + rnd() * 0.24; out.push([new THREE.BoxGeometry(s * 1.7, s, s).rotateY(rnd() * 3).rotateX(rnd()).translate(Math.cos(a) * r, 0.58 * (1 - r / 1.7) + 0.05, Math.sin(a) * r * 0.75), ['#9b9488', '#b79f80', '#8a837a', '#c1b49c'][i % 4]]); }
  return out;
}
const motorbike: Part[] = [[wheel(0.3, 0.1, 0, 0.62), '#111111'], [wheel(0.3, 0.12, 0, -0.6), '#111111'], [b(0.2, 0.26, 0.5, 0, 0.62, 0.12), '#b3202a'], [b(0.24, 0.1, 0.62, 0, 0.78, -0.3), '#1a1a1a'], [b(0.2, 0.3, 0.34, 0, 0.3, 0.02), '#5b5f62'], [b(0.46, 0.44, 0.44, 0, 0.88, -0.66), '#b3202a'], [b(0.05, 0.72, 0.06, 0, 0.36, 0.52, -0.35), '#777b7e'], [b(0.62, 0.04, 0.04, 0, 1.03, 0.4), '#222222'], [b(0.16, 0.16, 0.1, 0, 0.86, 0.56), '#dfe3e4'], [b(0.05, 0.3, 0.05, 0.16, 0, -0.05), '#444444']];
const gas: Part[] = [[b(1.5, 0.05, 0.5, 0, 0.12), '#54585a'], [b(1.5, 0.04, 0.04, 0, 0.75, 0.24), '#54585a'], ...[-0.72, 0.72].map((x): Part => [b(0.04, 1.1, 0.5, x), '#54585a']), ...[-0.48, 0, 0.48].flatMap((x, i): Part[] => [[tube(0.18, 0.62, x, 0.17), i === 1 ? '#8c9aa0' : '#97291f'], [tube(0.18, 0.12, x, 0.79, 0, 0.08), i === 1 ? '#8c9aa0' : '#97291f'], [tube(0.1, 0.12, x, 0.9), '#6c7073']])];
const cones: Part[] = [[-0.7, 0], [0, 0.15], [0.75, -0.05]].flatMap(([x, z]): Part[] => [[b(0.36, 0.04, 0.36, x, 0, z), '#c9471a'], [tube(0.14, 0.62, x, 0.03, z, 0.035), '#de5a22'], [tube(0.1, 0.13, x, 0.27, z, 0.075), '#efefe9']]);
const barrier: Part[] = [...Array.from({ length: 6 }, (_, i): Part => [b(0.33, 0.62, 0.32, -0.83 + i * 0.333, 0.18), i % 2 ? '#e9e7e0' : '#b3261f']), [b(2, 0.2, 0.55), '#cfccc4']];
const bench: Part[] = [...[0, 0.14, 0.28].map((z): Part => [b(1.7, 0.05, 0.11, 0, 0.43, z - 0.1), '#6f4a2e']), ...[0.62, 0.78].map((y): Part => [b(1.7, 0.11, 0.05, 0, y, -0.24), '#6f4a2e']), ...[-0.7, 0.7].flatMap((x): Part[] => [[b(0.06, 0.45, 0.4, x), '#25282a'], [b(0.06, 0.5, 0.05, x, 0.42, -0.24), '#25282a']])];
const cooler: Part[] = [[b(1.1, 1.5, 0.75), '#d8dad8'], [b(0.9, 0.35, 0.1, 0, 0.75, 0.4), '#4b5256'], ...[-0.25, 0, 0.25].map((x): Part => [b(0.06, 0.09, 0.12, x, 0.98, 0.44), '#b9bdbd']), [b(1.2, 0.08, 0.9, 0, 1.5), '#2a6b8a'], [b(1.2, 0.1, 0.5, 0, 0.1, 0.55), '#a9a59b']];

interface Kind { parts: readonly Part[]; every: number; from: number; r: number; range: number; solid?: readonly [number, number]; turn?: number; main?: boolean; /** Flies away when a car hits it, so it never blocks. */ loose?: number; /** A real motorcycle that can be borrowed. */ rideable?: boolean }
const BIKE_PAINT = ['#b3202a', '#e0b020', '#2d6a4f', '#1f3e63'] as const;
/** `from` is metres from the kerb line and `r` the free room it needs. `turn` 0 faces the street. */
const KINDS: readonly Kind[] = [
  { parts: [...skip(-0.8), ...skip(0.8)], every: 120, from: 2.05, r: 0.75, range: 170, solid: [3, 1.1] },
  { parts: cage(), every: 420, from: 2.1, r: 0.8, range: 150, solid: [1.8, 1.2] },
  { parts: coveredCar(), every: 330, from: 1.95, r: 1, range: 190, solid: [4.7, 1.9], turn: Math.PI / 2 },
  { parts: sofa, every: 400, from: 2.4, r: 0.6, range: 120, loose: 0.9 },
  { parts: rubble(), every: 340, from: 2.3, r: 0.9, range: 130, solid: [2.4, 1.6] },
  { parts: motorbike, rideable: true, every: 260, from: 1.7, r: 0.5, range: 110, solid: [1.9, 0.6], turn: Math.PI / 2 },
  { parts: gas, every: 420, from: 2.6, r: 0.45, range: 100, solid: [1.5, 0.5] },
  { parts: cones, every: 300, from: 1.5, r: 0.5, range: 110, loose: 0.7 },
  { parts: barrier, every: 520, from: 1.9, r: 0.6, range: 150, loose: 0.9 },
  { parts: cooler, every: 520, from: 2.4, r: 0.6, range: 130, solid: [1.2, 0.9] },
  { parts: bench, every: 300, from: 2.2, r: 0.5, range: 110, loose: 0.8, main: true },
];
const GATE_CLEAR = 4.2;
/** Roadside boards on the main roads. */
const BOARDS = ['خفف السرعة، العنز ما تشوف يمين ولا يسار', 'تأجير كراسي أفراح: الكراسي ترجع والمعازيم براحتهم', 'تعليم سياقة: مدربنا نجح من المرة الرابعة', 'دلال وقهوة، والسكر على حسابك', 'نغسل السيارة ونخلي لك الغبار اللي داخل'] as const;

/** Skips, old sofas, covered cars and the rest of what stands on real pavements here. */
export function streetClutter(map: MapData, field: HeightField, world: CollisionWorld): { group: THREE.Group; loose: Loose[]; parked: ParkedCar[]; update(x: number, z: number): void } {
  const rnd = createRng(2024), places = KINDS.map((): THREE.Matrix4[] => []), bikes: { x: number; z: number; yaw: number; solid: ReturnType<CollisionWorld['addBox']> }[] = [], bike = parkedCar('bike'), group = new THREE.Group(), up = new THREE.Vector3(0, 1, 0), gates = map.plots.map((p) => toWorld(p, gateSpots(p).carX, p.d / 2));
  for (const k of map.kerbs) KINDS.forEach((kind, n) => {
    if (kind.main && !k.main) return;
    let left = rnd() * kind.every;
    for (let i = 0; i + 1 < k.p.length; i++) {
      const [ax, az] = k.p[i], [bx, bz] = k.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (; left < len; left += kind.every * (0.6 + rnd() * 0.8)) {
        const x = ax + dx * left - dz * kind.from, z = az + dz * left + dx * kind.from, yaw = Math.atan2(dz, -dx) + (rnd() - 0.5) * 0.16, side = kind.solid ? (Math.max(...kind.solid) / 2) * 0.8 : 0.5;
        if (keptOpen(x, z) || [-side, 0, side].some((o) => world.resolve(x + dx * o, z + dz * o, kind.r).hit || onRoad(map, x + dx * o, z + dz * o, 0.8)) || gates.some(([a, c]) => Math.hypot(a - x, c - z) < GATE_CLEAR)) continue;
        const faces = yaw - Math.PI / 2 + Math.PI / 2, turn = faces + (kind.turn ?? 0), [gx, gz] = field.slope(x, z), lie = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(up, turn));
        places[n].push(new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) + 0.08, z), lie, new THREE.Vector3(1, 1, 1)));
        if (kind.solid) { const [w, d] = kind.turn ? [kind.solid[1], kind.solid[0]] : kind.solid; const solid = world.addBox(x, z, w, d, turn, field.at(x, z) + 1.6); if (kind.rideable) bikes.push({ x, z, yaw: turn, solid }); }
      }
      left -= len;
    }
  });
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.08 }), loose: Loose[] = [];
  const swarms: Swarm[] = KINDS.flatMap((kind, n) => {
    if (kind.rideable && bike) return [];
    const geometry = painted(kind.parts), s = swarm(geometry, paint, places[n], kind.range, { cell: 80, shadow: true });
    if (kind.loose) places[n].forEach((place, i) => loose.push({ x: place.elements[12], z: place.elements[14], r: kind.loose!, geometry, material: paint, place, hide: () => s.hide(i) }));
    return [s];
  });
  const parked: ParkedCar[] = [], at = places[KINDS.findIndex((k) => k.rideable)];
  if (bike) {
    const tints = BIKE_PAINT.map((c) => new THREE.Color(c)), look = { cell: 80, shadow: true };
    const drawn = [swarm(bike.paint, new THREE.MeshPhysicalMaterial({ metalness: 0.2, roughness: 0.4, clearcoat: 1 }), at, 110, { ...look, color: (i) => tints[i % tints.length] }), swarm(bike.rest, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }), at, 110, look)]; swarms.push(...drawn);
    bikes.forEach((o, i) => parked.push({ kind: 'bike', x: o.x, z: o.z, yaw: o.yaw, color: BIKE_PAINT[i % BIKE_PAINT.length], take: () => { for (const d of drawn) d.hide(i); world.remove(o.solid); } }));
  }
  for (const s of swarms) group.add(s.group);

  const boards: { object: THREE.Object3D; x: number; z: number }[] = [], steel = new THREE.MeshStandardMaterial({ color: '#75797b', metalness: 0.5, roughness: 0.5 });
  const main = map.roads.filter((r) => r.k === 'primary' && r.d).flatMap((r) => r.p.slice(1).map((q, i) => ({ a: r.p[i], q, w: r.w })));
  for (let i = 0, tries = 0; i < BOARDS.length && tries < 400; tries++) {
    const { a, q, w } = main[Math.floor(rnd() * main.length)], len = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, dx = (q[0] - a[0]) / len, dz = (q[1] - a[1]) / len, x = (a[0] + q[0]) / 2 - dz * (w / 2 + 6), z = (a[1] + q[1]) / 2 + dx * (w / 2 + 6);
    if (Math.hypot(x, z) > 1700 || world.resolve(x, z, 3).hit || onRoad(map, x, z, 4) || boards.some((o) => Math.hypot(o.x - x, o.z - z) < 260)) continue;
    const g = new THREE.Group(); g.position.set(x, field.at(x, z), z); g.rotation.y = Math.atan2(dx, dz) + 0.2;
    g.add(sign(BOARDS[i++], 6.4, 2.6, ['#0e5a52', '#7a2a1c', '#1f3e63', '#5b3a1f', '#23262b'][i % 5], '#fff3d8', 0, 4.6, 0)); for (const o of [-2.2, 2.2]) g.add(new THREE.Mesh(tube(0.11, 3.6, o, -0.2), steel));
    world.addBox(x, z, 5, 0.4, g.rotation.y); group.add(g); boards.push({ object: g, x, z });
  }
  return { group, loose, parked, update(x, z) { for (const s of swarms) s.update(x, z); for (const o of boards) o.object.visible = Math.hypot(o.x - x, o.z - z) < 300; } };
}
