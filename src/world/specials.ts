import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parkedCar, type VehicleKind } from '../entities/carModel';
import { BODIES } from '../entities/vehicleKinds';
import { createRng, type Vec2 } from '../core/math';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { swarm, type Swarm } from './instances';
import { keptOpen, onRoad } from './landmarks/lamps';
import type { MapData } from './mapData';
import type { RoadGraph } from './roadGraph';
import type { ParkedCar } from './town';

interface Wish { kind: VehicleKind; near: Vec2; color: string; friend?: 'arees' }
/** Unusual vehicles and roughly where they stand; each takes the nearest free roadside to its wish. */
export const WISHES: readonly Wish[] = [
  { kind: 'sportbike', near: [9, 9], color: '#141019', friend: 'arees' },
  { kind: 'muscle', near: [-400, -20], color: '#d9661a' }, { kind: 'muscle', near: [-930, -1310], color: '#17181b' }, { kind: 'muscle', near: [-1050, -470], color: '#4c2a6b' }, { kind: 'muscle', near: [-230, -350], color: '#e8e6df' },
  { kind: 'fastback', near: [-215, -345], color: '#1c4f9c' }, { kind: 'fastback', near: [-1000, -1100], color: '#b5121f' }, { kind: 'fastback', near: [-320, 95], color: '#d8b21c' }, { kind: 'fastback', near: [-60, 40], color: '#8c9296' },
  { kind: 'bike', near: [-1022, -1112], color: '#b3202a' }, { kind: 'bike', near: [-1028, -1108], color: '#e0b020' }, { kind: 'bike', near: [-30, 12], color: '#2d6a4f' }, { kind: 'bike', near: [-300, -205], color: '#b3202a' }, { kind: 'bike', near: [-240, -1310], color: '#e0b020' },
  { kind: 'sportbike', near: [-205, -340], color: '#1f7a3d' }, { kind: 'sportbike', near: [-380, -80], color: '#17181b' }, { kind: 'sportbike', near: [-1340, -1060], color: '#c4202f' }, { kind: 'sportbike', near: [-700, -490], color: '#1c4f9c' },
  { kind: 'tanker', near: [-755, -530], color: '#2f6f9f' }, { kind: 'tanker', near: [-1190, -1040], color: '#2f6f9f' }, { kind: 'tipper', near: [-640, -540], color: '#c98a1c' }, { kind: 'tipper', near: [-130, -620], color: '#a33a24' },
];
const STRIP = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), GREEN = new THREE.Color(0.25, 1.9, 1.1), PINK = new THREE.Color(2.1, 0.35, 1.2);
/** Glowing strips along the frame and round both wheels. They shine by themselves: no light is added. */
export function lightStrips(): THREE.Mesh {
  const tint = (g: THREE.BufferGeometry, c: THREE.Color) => { const plain = g.index ? g.toNonIndexed() : g, n = plain.getAttribute('position').count; return plain.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); };
  const bars = [-1, 1].flatMap((s) => [tint(new THREE.BoxGeometry(0.02, 0.032, 0.62).translate(s * 0.17, 0.3, 0), PINK), tint(new THREE.BoxGeometry(0.018, 0.026, 0.34).rotateX(0.5).translate(s * 0.13, 0.78, -0.62), PINK)]);
  const rings = [0.74, -0.7].flatMap((z) => [-1, 1].map((s) => tint(new THREE.TorusGeometry(0.235, 0.012, 5, 28).rotateY(Math.PI / 2).translate(s * 0.075, 0.31, z), GREEN)));
  return new THREE.Mesh(mergeGeometries([...bars, ...rings]), STRIP);
}
const MARGIN = 0.35, SEEN = 230, RING = 3, FAR = 90;

/** The first roadside spot around a point where the whole vehicle stands clear of walls, tarmac and gates. */
export function roadside(kind: VehicleKind, near: Vec2, graph: RoadGraph, world: CollisionWorld, map: MapData, taken: readonly Vec2[] = []): { x: number; z: number; yaw: number } | null {
  const body = BODIES[kind], fits = (x: number, z: number, yaw: number) => [...body.probes, body.half, -body.half].every((o) => { const px = x + Math.sin(yaw) * o, pz = z + Math.cos(yaw) * o; return !world.resolve(px, pz, body.radius + MARGIN).hit && !onRoad(map, px, pz, body.radius); });
  for (let r = 0; r < FAR; r += RING) for (let i = 0, n = Math.max(1, Math.round((r * 6.3) / RING)); i < n; i++) {
    const x = near[0] + Math.cos((i / n) * 6.283) * r, z = near[1] + Math.sin((i / n) * 6.283) * r, road = graph.snap(x, z);
    if (road.distance > 14 || keptOpen(x, z) || taken.some(([a, b]) => Math.hypot(a - x, b - z) < body.half + 3.5)) continue;
    if (fits(x, z, road.heading) && !map.plots.some((p) => Math.hypot(p.x - x, p.z - z) < 6)) return { x, z, yaw: road.heading };
  }
  return null;
}

/** Muscle cars, motorcycles and lorries that wait to be borrowed. */
export function createSpecials(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph): { group: THREE.Group; parked: ParkedCar[]; update(x: number, z: number): void } {
  const group = new THREE.Group(), parked: ParkedCar[] = [], swarms: Swarm[] = [], taken: Vec2[] = [], rnd = createRng(77), up = new THREE.Vector3(0, 1, 0);
  const paint = new THREE.MeshPhysicalMaterial({ metalness: 0.25, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06 }), rest = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 });
  for (const kind of new Set(WISHES.map((w) => w.kind))) {
    const model = parkedCar(kind), spots = WISHES.filter((w) => w.kind === kind).flatMap((w) => { const s = roadside(kind, w.near, graph, world, map, taken); if (!s) return []; taken.push([s.x, s.z]); return [{ ...s, yaw: s.yaw + (rnd() < 0.5 ? Math.PI : 0), color: w.color, friend: w.friend }]; });
    const places = spots.map(({ x, z, yaw }) => { const [gx, gz] = field.slope(x, z); return new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) + 0.06, z), new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw)), new THREE.Vector3(1, 1, 1)); });
    const colors = spots.map((s) => new THREE.Color(s.color)), drawn = model ? [swarm(model.paint, paint, places, SEEN, { cell: 90, shadow: true, color: (i) => colors[i] }), swarm(model.rest, rest, places, SEEN, { cell: 90, shadow: true })] : [];
    for (const s of drawn) { swarms.push(s); group.add(s.group); }
    const b = BODIES[kind], strips = spots.map((s, i) => { if (!s.friend) return null; const m = lightStrips(); m.applyMatrix4(places[i]); group.add(m); return m; });
    spots.forEach((s, i) => { const solid = world.addBox(s.x, s.z, b.radius * 2, b.half * 2, s.yaw, field.at(s.x, s.z) + 1.5); parked.push({ kind, x: s.x, z: s.z, yaw: s.yaw, color: s.color, friend: s.friend, take: () => { strips[i]?.removeFromParent(); for (const d of drawn) d.hide(i); world.remove(solid); } }); });
  }
  return { group, parked, update(x, z) { for (const s of swarms) s.update(x, z); } };
}
