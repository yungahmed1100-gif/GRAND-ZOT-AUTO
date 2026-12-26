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
const RAMP_RUN = 55, RAMP_SIDE = 7, CELL = 40;
const onRampLine = (x: number, z: number) => RAMPS.some((r) => { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * Math.sin(r.heading) + dz * Math.cos(r.heading)) < RAMP_RUN && Math.abs(dx * Math.cos(r.heading) - dz * Math.sin(r.heading)) < RAMP_SIDE; });

/** Things sorted by ground square, to find what stands near a point. */
export function lookup<T>(items: readonly T[], at: (t: T) => Vec2) {
  const cells = new Map<string, T[]>(); for (const t of items) { const [x, z] = at(t), k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, c = cells.get(k); if (c) c.push(t); else cells.set(k, [t]); }
  return (x: number, z: number): T[] => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => cells.get(`${i + a},${j + b}`) ?? [])); };
}

/** Every plant outside the yards: groves with their beds, trees beside streets and on open land, and dry growth on the gravel. The same seed gives the same town. */
export function plantTown(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph, yards: readonly Spot[], keepClear: readonly Vec2[]): Spot[] {
  const rnd = createRng(8), spots: Spot[] = [...yards], plotsNear = lookup<Plot>(map.plots, (p) => [p.x, p.z]), palmsNear = lookup<Vec2>(map.palms, (p) => p), pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
  const put = (kind: PlantKind, x: number, z: number, size: number, tall = 1, sink = 0.05, lean = 0.06) => {
    spots.push({ kind, place: new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) - sink, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * lean * 2, rnd() * 6.3, (rnd() - 0.5) * lean * 2)), new THREE.Vector3(size, size * tall, size)) });
    const r = TRUNKS[kind]; if (r) world.addCircle(x, z, r * size);
  };
  const free = (x: number, z: number, r: number) => field.contains(x, z, 30) && !world.resolve(x, z, r).hit && !keptOpen(x, z) && !onRampLine(x, z) && !plotsNear(x, z).some((p) => inGateway(p, x, z)) && !keepClear.some(([a, b]) => Math.hypot(a - x, b - z) < 14);

  for (const [x, z] of map.palms) { const kind = rnd(), s = 0.74 + rnd() * 0.5; if (kind < 0.13) put('dateYoung', x, z, 0.7 + rnd() * 0.5); else put(kind < 0.5 ? 'dateBearing' : 'date', x, z, s, 0.82 + rnd() * 0.62); }
  // Farmers use the light between the palms: beds of alfalfa, and bananas and limes where the water comes first.
  for (const [px, pz] of map.palms) {
    const what = rnd(), x = px + 3.5, z = pz + 3.5; if (what > 0.44) continue;
    const gap = palmsNear(x, z).reduce((m, [a, b]) => Math.min(m, Math.hypot(a - x, b - z)), 99); if (gap < 2.1 || graph.snap(x, z).distance > 170) continue;
    if (what < 0.31) { if (free(x, z, 3)) { const [gx, gz] = field.slope(x, z); if (Math.hypot(gx, gz) < 0.12) spots.push({ kind: 'alfalfa', place: new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-gx, 1, -gz).normalize()), new THREE.Vector3(0.92, 0.8 + rnd() * 0.5, 0.92)) }); } }
    else if (free(x, z, 1)) put(what < 0.37 ? 'banana' : what < 0.42 ? 'lime' : 'mango', x, z, 0.8 + rnd() * 0.45);
  }
  // Beside the streets, between tarmac and garden walls.
  for (const r of map.roads) {
    if (!r.d || !['residential', 'living_street', 'unclassified', 'secondary', 'primary'].includes(r.k)) continue; let wait = rnd() * 40;
    for (let i = 0; i + 1 < r.p.length; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len; for (let t = 0; t < len; t += 3) { if ((wait -= 3) > 0) continue; const side = rnd() < 0.5 ? -1 : 1, off = r.w / 2 + (r.k === 'primary' || r.k === 'secondary' ? 6 + rnd() * 8 : 2.7), x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side; if (!free(x, z, 0.55) || onRoad(map, x, z, 2.3)) continue; put(pick(['neem', 'ghaf', 'sidr', 'ghaf', 'acacia'] as const), x, z, 0.65 + rnd() * 0.4); wait = 24 + rnd() * 46; } }
  }
  const around = (count: number, verge: number, spread: number, room: number, plant: (x: number, z: number) => void) => { for (let i = 0; i < count; i++) { const n = graph.nodes[Math.floor(rnd() * graph.nodes.length)], a = rnd() * 6.3, away = verge + rnd() ** 1.5 * spread, x = n.x + Math.cos(a) * away, z = n.z + Math.sin(a) * away; if (graph.snap(x, z).distance >= verge && free(x, z, room) && !map.pitches.some((p) => Math.hypot(p[0][0] - x, p[0][1] - z) < 90)) plant(x, z); } };
  around(900, 9, 130, 2.2, (x, z) => { const [gx, gz] = field.slope(x, z); if (Math.hypot(gx, gz) < 0.35) put(rnd() < 0.55 ? 'ghaf' : 'acacia', x, z, 0.6 + rnd() * 0.6, 0.85 + rnd() * 0.3); });
  around(3400, 5.5, 90, 0.7, (x, z) => put('bush', x, z, 0.5 + rnd() * 0.75, 0.8 + rnd() * 0.5));
  for (const bed of map.wadi) for (let i = 0; i + 1 < bed.length; i++) { const [ax, az] = bed[i], [bx, bz] = bed[i + 1], n = Math.hypot(bx - ax, bz - az) / 9; for (let k = 0; k < n; k++) { const t = rnd(), x = ax + (bx - ax) * t + (rnd() - 0.5) * 46, z = az + (bz - az) * t + (rnd() - 0.5) * 46; if (graph.snap(x, z).distance > 7 && free(x, z, 1)) { const what = rnd(); if (what < 0.12) put('ghaf', x, z, 0.6 + rnd() * 0.5); else if (what < 0.6) put('bush', x, z, 0.8 + rnd() * 0.8); } } }
  return spots;
}
