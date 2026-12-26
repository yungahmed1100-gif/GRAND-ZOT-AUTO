import * as THREE from 'three';
import { createRng, type Vec2 } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { keptOpen, onRoad } from '../landmarks/lamps';
import type { MapData, Plot } from '../mapData';
import { inGateway } from '../plots';
import { RAMPS } from '../ramps';
import type { RoadGraph } from '../roadGraph';
import type { Spot } from './forest';
import type { PlantKind } from './species';

const UP = new THREE.Vector3(0, 1, 0);
/** Trunk radius in metres of whatever stops a car. */
const TRUNKS: Partial<Record<PlantKind, number>> = { date: 0.32, dateBearing: 0.32, dateYoung: 0.4, fan: 0.35, sidr: 0.25, acacia: 0.3, ghaf: 0.3, neem: 0.25, lime: 0.12, mango: 0.28 };
/** Roads with trees beside them, and what grows there. */
const SHADY: readonly string[] = ['residential', 'living_street', 'unclassified', 'secondary', 'primary'], STREET_TREES: readonly PlantKind[] = ['neem', 'ghaf', 'sidr', 'ghaf', 'acacia'];
/** How deep a trunk stands in the ground, in metres, and how crooked it may grow. */
const SINK = 0.05, LEAN = 0.06;
/** A line of points as pieces of two. */
const pairs = (line: readonly Vec2[]): (readonly [Vec2, Vec2])[] => line.slice(1).map((b, i) => [line[i], b] as const);
const RAMP_RUN = 55, RAMP_SIDE = 7, CELL = 40;
const onRampLine = (x: number, z: number) => RAMPS.some((r) => { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * Math.sin(r.heading) + dz * Math.cos(r.heading)) < RAMP_RUN && Math.abs(dx * Math.cos(r.heading) - dz * Math.sin(r.heading)) < RAMP_SIDE; });

/** Things sorted by ground square, to find what stands near a point. */
export function lookup<T>(items: readonly T[], at: (t: T) => Vec2) {
  const cells = new Map<string, T[]>(); for (const t of items) { const [x, z] = at(t), k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, c = cells.get(k); if (c) c.push(t); else cells.set(k, [t]); }
  return (x: number, z: number): T[] => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => cells.get(`${i + a},${j + b}`) ?? [])); };
}

/** What the gardeners share: one row of random numbers, the ground, and where there is room. */
interface Ground { map: MapData; field: HeightField; graph: RoadGraph; rnd: () => number; spots: Spot[]; put: (kind: PlantKind, x: number, z: number, size: number, tall?: number) => void; free: (x: number, z: number, room: number) => boolean }

function prepare(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph, yards: readonly Spot[], keepClear: readonly Vec2[]): Ground {
  const rnd = createRng(8), spots: Spot[] = [...yards], plotsNear = lookup<Plot>(map.plots, (p) => [p.x, p.z]);
  return {
    map, field, graph, rnd, spots,
    put(kind, x, z, size, tall = 1) {
      const at = new THREE.Vector3(x, field.at(x, z) - SINK, z), lean = new THREE.Euler((rnd() - 0.5) * LEAN * 2, rnd() * 6.3, (rnd() - 0.5) * LEAN * 2);
      spots.push({ kind, place: new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(lean), new THREE.Vector3(size, size * tall, size)) });
      const r = TRUNKS[kind]; if (r) world.addCircle(x, z, r * size);
    },
    free: (x, z, room) => field.contains(x, z, 30) && !world.resolve(x, z, room).hit && !keptOpen(x, z) && !onRampLine(x, z) && !plotsNear(x, z).some((p) => inGateway(p, x, z)) && !keepClear.some(([a, b]) => Math.hypot(a - x, b - z) < 14),
  };
}

function plantPalms({ map, rnd, put }: Ground): void {
  for (const [x, z] of map.palms) {
    const kind = rnd(), size = 0.74 + rnd() * 0.5;
    if (kind < 0.13) put('dateYoung', x, z, 0.7 + rnd() * 0.5); else put(kind < 0.5 ? 'dateBearing' : 'date', x, z, size, 0.82 + rnd() * 0.62);
  }
}

/** A bed of alfalfa, laid along the slope. */
function layBed({ field, rnd, spots }: Ground, x: number, z: number): void {
  const [gx, gz] = field.slope(x, z); if (Math.hypot(gx, gz) >= 0.12) return;
  const tilt = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-gx, 1, -gz).normalize());
  spots.push({ kind: 'alfalfa', place: new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), tilt, new THREE.Vector3(0.92, 0.8 + rnd() * 0.5, 0.92)) });
}

/** Farmers use the light between the palms: beds of alfalfa, and bananas and limes where the water comes first. */
function plantFarms(ground: Ground): void {
  const { map, graph, rnd, put, free } = ground, palmsNear = lookup<Vec2>(map.palms, (p) => p);
  for (const [px, pz] of map.palms) {
    const what = rnd(), x = px + 3.5, z = pz + 3.5; if (what > 0.44) continue;
    const gap = palmsNear(x, z).reduce((m, [a, b]) => Math.min(m, Math.hypot(a - x, b - z)), 99);
    if (gap < 2.1 || graph.snap(x, z).distance > 170) continue;
    if (what < 0.31) { if (free(x, z, 3)) layBed(ground, x, z); } else if (free(x, z, 1)) put(what < 0.37 ? 'banana' : what < 0.42 ? 'lime' : 'mango', x, z, 0.8 + rnd() * 0.45);
  }
}

/** Beside the streets, between tarmac and garden walls. */
function plantStreets({ map, rnd, put, free }: Ground): void {
  for (const r of map.roads) {
    if (!r.d || !SHADY.includes(r.k)) continue; const main = r.k === 'primary' || r.k === 'secondary'; let wait = rnd() * 40;
    for (const [[ax, az], [bx, bz]] of pairs(r.p)) {
      const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let t = 0; t < len; t += 3) {
        if ((wait -= 3) > 0) continue;
        const side = rnd() < 0.5 ? -1 : 1, off = r.w / 2 + (main ? 6 + rnd() * 8 : 2.7), x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side;
        if (!free(x, z, 0.55) || onRoad(map, x, z, 2.3)) continue;
        put(STREET_TREES[Math.floor(rnd() * STREET_TREES.length)], x, z, 0.65 + rnd() * 0.4); wait = 24 + rnd() * 46;
      }
    }
  }
}

/** Scatters something over open land, thinner with the distance from a road, and never near a pitch. */
function scatter({ map, graph, rnd, free }: Ground, { count, verge, spread, room }: { count: number; verge: number; spread: number; room: number }, plant: (x: number, z: number) => void): void {
  for (let i = 0; i < count; i++) {
    const n = graph.nodes[Math.floor(rnd() * graph.nodes.length)], a = rnd() * 6.3, away = verge + rnd() ** 1.5 * spread, x = n.x + Math.cos(a) * away, z = n.z + Math.sin(a) * away;
    if (graph.snap(x, z).distance >= verge && free(x, z, room) && !map.pitches.some((p) => Math.hypot(p[0][0] - x, p[0][1] - z) < 90)) plant(x, z);
  }
}

/** Trees and bushes along the dry river bed. */
function plantWadi({ map, graph, rnd, put, free }: Ground): void {
  for (const bed of map.wadi) for (const [[ax, az], [bx, bz]] of pairs(bed)) {
    for (let k = 0, n = Math.hypot(bx - ax, bz - az) / 9; k < n; k++) {
      const t = rnd(), x = ax + (bx - ax) * t + (rnd() - 0.5) * 46, z = az + (bz - az) * t + (rnd() - 0.5) * 46;
      if (graph.snap(x, z).distance <= 7 || !free(x, z, 1)) continue;
      const what = rnd(); if (what < 0.12) put('ghaf', x, z, 0.6 + rnd() * 0.5); else if (what < 0.6) put('bush', x, z, 0.8 + rnd() * 0.8);
    }
  }
}

/** Every plant outside the yards: groves with their beds, trees beside streets and on open land, and dry growth on the gravel. The same seed gives the same town, so the order here matters. */
export function plantTown(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph, yards: readonly Spot[], keepClear: readonly Vec2[]): Spot[] {
  const ground = prepare(map, field, world, graph, yards, keepClear), { rnd, put } = ground;
  plantPalms(ground); plantFarms(ground); plantStreets(ground);
  scatter(ground, { count: 900, verge: 9, spread: 130, room: 2.2 }, (x, z) => { const [gx, gz] = field.slope(x, z); if (Math.hypot(gx, gz) < 0.35) put(rnd() < 0.55 ? 'ghaf' : 'acacia', x, z, 0.6 + rnd() * 0.6, 0.85 + rnd() * 0.3); });
  scatter(ground, { count: 3400, verge: 5.5, spread: 90, room: 0.7 }, (x, z) => put('bush', x, z, 0.5 + rnd() * 0.75, 0.8 + rnd() * 0.5));
  plantWadi(ground);
  return ground.spots;
}
