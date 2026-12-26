import { afterEach, expect, test, vi } from 'vitest';
import { Object3D } from 'three';
import { createRng, dist } from '../src/core/math';
import { Traffic } from '../src/entities/traffic';
import { CollisionWorld } from '../src/world/collision';
import { HeightField } from '../src/world/heightField';
import { RoadGraph } from '../src/world/roadGraph';
import { footprintOf, type VehicleKind } from '../src/entities/vehicleKinds';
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

const STEP = 1 / 30, LONG_WAIT = 30, SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number);
/** The longest time any car near this point stood still, in seconds. */
function longestWait(x: number, z: number, seconds: number): number {
  const traffic = new Traffic(new RoadGraph(map.roads), new HeightField(map.near), new CollisionWorld()), still = new Map<object, number>(); let worst = 0;
  for (let t = 0; t < seconds; t += STEP) {
    traffic.update(STEP, 0, { x, z }, []);
    for (const d of traffic.drivers) { const wait = d.speed < 0.3 && dist(d.car.state.x, d.car.state.z, x, z) < 460 ? (still.get(d) ?? 0) + STEP : 0; still.set(d, wait); worst = Math.max(worst, wait); }
  }
  return worst;
}
const { random } = Math;
afterEach(() => { Math.random = random; });
test.each([['home', -13, -9], ['the council', -303, -201], ['the shops', -1015, -1130], ['the station', -717, -526]] as const)('cars near %s never wait for each other for ever', (_, x, z) => {
  for (const seed of SEEDS) { Math.random = createRng(seed); expect(longestWait(x, z, 600), `seed ${seed}`).toBeLessThan(LONG_WAIT); }
}, 30000);
