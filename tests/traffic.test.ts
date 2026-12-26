import { afterEach, expect, test, vi } from 'vitest';
import { Object3D } from 'three';
import { createRng, dist } from '../src/core/math';
import { Traffic } from '../src/entities/traffic';
import { CollisionWorld } from '../src/world/collision';
import { HeightField } from '../src/world/heightField';
import { RoadGraph } from '../src/world/roadGraph';
import { footprintOf, type VehicleKind } from '../src/entities/vehicleKinds';
import { busyJunction } from '../src/entities/rhythm';
import { map } from './helpers';

// Only where cars are matters here; their bodies need a browser to be painted in.
vi.mock('../src/entities/character', () => ({ Character: class { pose = ''; root = {}; animate() {} } }));
vi.mock('../src/entities/car', () => ({
  Car: class {
    state; kind; model = { root: new Object3D(), seat: () => ({ add() {} }) };
    constructor(style: { kind: VehicleKind }, x: number, z: number, heading: number) { this.kind = style.kind; this.state = { x, z, heading, vx: 0, vz: 0, steer: 0 }; }
    get footprint() { return footprintOf(this.kind, this.state); }
    place() {} drive() {}
  },
}));

const STEP = 1 / 30, /** A queue at a busy crossing takes a while; a ring of drivers who wait for each other never ends. */ LONG_WAIT = 45, SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number);
/** The longest time any car near this point stood still, in seconds. */
function longestWait(x: number, z: number, seconds: number): number {
  const traffic = new Traffic(new RoadGraph(map.roads), new HeightField(map.near), new CollisionWorld()), still = new Map<object, number>(); let worst = 0;
  for (let t = 0; t < seconds; t += STEP) {
    traffic.update(STEP, 0, { x, z }, []);
    for (const d of traffic.drivers) { const wait = d.speed < 0.3 && dist(d.car.state.x, d.car.state.z, x, z) < 460 ? (still.get(d) ?? 0) + STEP : 0; still.set(d, wait); worst = Math.max(worst, wait); }
  }
  expect(traffic.drivers.filter((d) => dist(d.car.state.x, d.car.state.z, x, z) < 500).length, 'cars on the road').toBeGreaterThan(20);
  return worst;
}
const { random } = Math;
afterEach(() => { Math.random = random; });
test.each([['home', -13, -9], ['the council', -303, -201], ['the shops', -1015, -1130], ['the station', -717, -526]] as const)('cars near %s never wait for each other for ever', (_, x, z) => {
  for (const seed of SEEDS) { Math.random = createRng(seed); expect(longestWait(x, z, 600), `seed ${seed}`).toBeLessThan(LONG_WAIT); }
}, 30000);

test('a policeman at the crossing holds one road without choking the town', () => {
  Math.random = createRng(4); const graph = new RoadGraph(map.roads), junction = busyJunction(graph, [-1137, -1139]), traffic = new Traffic(graph, new HeightField(map.near), new CollisionWorld()), still = new Map<object, number>(); let worst = 0, held = 0;
  for (let t = 0; t < 400; t += STEP) {
    traffic.update(STEP, 0, junction, [], 1, { junction, time: t });
    for (const d of traffic.drivers) { const { x, z } = d.car.state, near = dist(x, z, junction.x, junction.z) < 460, wait = d.speed < 0.3 && near ? (still.get(d) ?? 0) + STEP : 0; if (wait > 2) held++; still.set(d, wait); worst = Math.max(worst, wait); }
  }
  expect(held).toBeGreaterThan(0); expect(worst).toBeLessThan(60);
}, 30000);
test('nobody drives through the crossing while his road is held, not even from a short side street', () => {
  Math.random = createRng(7); const graph = new RoadGraph(map.roads), junction = busyJunction(graph, [-1137, -1139]), traffic = new Traffic(graph, new HeightField(map.near), new CollisionWorld()), was = new Map<object, number>(); let passed = 0, ran = 0;
  for (let t = 0; t < 500; t += STEP) {
    traffic.update(STEP, 0, junction, [], 1, { junction, time: t });
    for (const d of traffic.drivers) { if (d.from === junction.node && was.get(d) !== junction.node && was.has(d) && d.car.state.x < 9000) { const a = graph.nodes[was.get(d)!]; passed++; if (!junction.open(Math.atan2(junction.x - a.x, junction.z - a.z), t) && !junction.open(Math.atan2(junction.x - a.x, junction.z - a.z), t - 1.5)) ran++; } was.set(d, d.from); }
  }
  expect(passed).toBeGreaterThan(40); expect(ran).toBeLessThan(passed * 0.05);
}, 30000);
test('the roads empty at night, but nobody vanishes in front of him', () => {
  Math.random = createRng(5); const traffic = new Traffic(new RoadGraph(map.roads), new HeightField(map.near), new CollisionWorld()), at = { x: -13, z: -9 }, out = () => traffic.drivers.filter((d) => dist(d.car.state.x, d.car.state.z, at.x, at.z) < 500).length;
  for (let t = 0; t < 20; t += STEP) traffic.update(STEP, 0, at, [], 1); const day = out(); expect(day).toBeGreaterThan(24);
  let before = traffic.drivers.map((d) => ({ ...d.car.state })); for (let t = 0; t < 120; t += STEP) { traffic.update(STEP, 1, at, [], 0.1); traffic.drivers.forEach((d, i) => { if (dist(before[i].x, before[i].z, at.x, at.z) < 280) expect(dist(before[i].x, before[i].z, d.car.state.x, d.car.state.z)).toBeLessThan(2); }); before = traffic.drivers.map((d) => ({ ...d.car.state })); }
  expect(out()).toBeLessThan(day / 2);
}, 30000);
