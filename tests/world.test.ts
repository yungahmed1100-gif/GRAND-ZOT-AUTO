import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { stepCar, slipAngle, type CarState } from '../src/entities/carPhysics';
import { carSpec, newGame } from '../src/game/state';
import { CollisionWorld } from '../src/world/collision';
import { HeightField } from '../src/world/heightField';
import { RoadGraph } from '../src/world/roadGraph';
import { map } from './helpers';

const length = (p: readonly (readonly [number, number])[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

describe('road graph', () => {
  const road = (...p: [number, number][]) => ({ k: 'residential', w: 6, d: 1 as const, p });
  const line = new RoadGraph([road([0, 0], [100, 0], [200, 0])]);
  test('routes do not double back to a node behind either end', () => {
    expect(length(line.route([20, 3], [170, -3]))).toBeCloseTo(150);
    expect(length(line.route([20, 0], [30, 0]))).toBeCloseTo(10);
    expect(length(line.route([40, 0], [40, 0]))).toBeCloseTo(0);
  });
  test('detached roads are never snapped to', () => {
    const g = new RoadGraph([road([0, 0], [100, 0], [200, 0]), road([0, 50], [10, 50])]);
    expect(g.snap(5, 50).z).toBe(0);
  });
  test('the real town connects home, university and the mountain road', () => {
    const g = new RoadGraph(map.roads);
    for (const to of [[-336, 88], [-1015, -1130], [-236, -1318], [-633, -2338]] as const) expect(length(g.route([-20, -4], to))).toBeGreaterThan(300);
  });
});

describe('collision', () => {
  const w = new CollisionWorld(); w.addBox(0, 0, 10, 10, 0, 3);
  test('pushes a mover out from outside and from inside', () => {
    expect(w.resolve(5.5, 0, 1)).toMatchObject({ x: 6, z: 0, hit: true });
    expect(w.resolve(4, 0, 1).x).toBeCloseTo(6);
    expect(w.resolve(20, 0, 1).hit).toBe(false);
  });
  test('low roofs do not block a camera above them', () => { expect(w.blocks(0, 0, 2)).toBe(true); expect(w.blocks(0, 0, 4)).toBe(false); });
});

test('terrain heights are finite everywhere, including past the edge', () => {
  const f = new HeightField(map.near);
  for (const [x, z] of [[0, 0], [-600, -2300], [1e5, 1e5], [-1e5, -1e5]]) expect(Number.isFinite(f.at(x, z))).toBe(true);
});

describe('car', () => {
  const still: CarState = { x: 0, z: 0, heading: 0, vx: 0, vz: 0, steer: 0 }, stock = carSpec(newGame().upgrades), full = carSpec({ engine: 3, tyres: 3, brakes: 3 });
  const drive = (s: CarState, spec: typeof stock, seconds: number, throttle = 1, steer = 0, handbrake = false) => { for (let t = 0; t < seconds; t += 1 / 60) s = stepCar(s, { throttle, steer, handbrake }, spec, 1 / 60); return s; };
  test('upgrades unlock the 150 km/h achievement, stock cannot reach it', () => {
    expect(drive(still, stock, 120).vz * 3.6).toBeLessThan(150);
    expect(drive(still, full, 60).vz * 3.6).toBeGreaterThan(150);
  });
  test('brakes to a stop, and does not creep when idle', () => {
    let s = drive(still, stock, 8); for (let i = 0; i < 600 && s.vz > 0.5; i++) s = drive(s, stock, 1 / 60, -1);
    expect(drive(s, stock, 2, 0).vz).toBe(0);
  });
  test('handbrake plus steering slides', () => expect(slipAngle(drive(drive(still, stock, 6), stock, 0.6, 0, 1, true))).toBeGreaterThan(0.2));
});

test('the university buildings with courtyards stand around an open middle', () => {
  const inside = (p: readonly (readonly [number, number])[], x: number, z: number) => p.reduce((c, [ax, az], i) => { const [bx, bz] = p[(i + p.length - 1) % p.length]; return (az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !c : c; }, false);
  const raw = JSON.parse(readFileSync(new URL('../data/raw/osm-courtyards.json', import.meta.url), 'utf8')) as { elements: { tags: { building?: string }; members: { role: string; geometry: { lat: number; lon: number }[] }[] }[] };
  const yards = raw.elements.filter((e) => e.tags.building !== 'fort'); expect(yards.length).toBe(8);
  for (const { members } of yards) {
    const yard = members.find((m) => m.role === 'inner')!.geometry, mean = (k: 'lat' | 'lon') => yard.reduce((sum, p) => sum + p[k], 0) / yard.length;
    const x = (mean('lon') - 57.6758) * 111320 * Math.cos((22.9126 * Math.PI) / 180), z = -(mean('lat') - 22.9126) * 110574, near = map.buildings.filter((q) => q.k === 'campus' && Math.hypot(q.p[0][0] - x, q.p[0][1] - z) < 90);
    expect(near.length, `${x.toFixed()},${z.toFixed()}`).toBeGreaterThanOrEqual(2); // A hall of its own stands in one of the yards, so only the wings around it are asked.
    expect(near.some((q) => q.p.length !== 12 && inside(q.p, x, z))).toBe(false);
  }
});
