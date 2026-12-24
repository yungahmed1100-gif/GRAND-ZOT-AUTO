import { describe, expect, test, vi } from 'vitest';
import { stepCar, type CarState } from '../src/entities/carPhysics';
import { collide } from '../src/entities/crash';
import { BODIES, footprintOf, VEHICLE_NAMES, type VehicleKind } from '../src/entities/vehicleKinds';
import { BORROWED } from '../src/game/driving';
import { Haul, HAULS, haulPay, spill } from '../src/game/haul';
import { keyReady, TRACKS } from '../src/game/jobs';
import { MOODS, pleaded } from '../src/game/pleading';
import { load, newGame, OWN_PAINT } from '../src/game/state';

const still: CarState = { x: 0, z: 0, heading: 0, vx: 0, vz: 0, steer: 0 }, kinds = Object.keys(BODIES) as VehicleKind[];
const run = (kind: VehicleKind, seconds: number, from: CarState, steer = 0, throttle = 1) => { let s = from; for (let i = 0; i < seconds * 60; i++) s = stepCar(s, { throttle, steer, handbrake: false }, { ...BORROWED[kind], wheelbase: BODIES[kind].wheelbase }, 1 / 60); return s; };

describe('kinds of vehicle', () => {
  test('a muscle car leaves a saloon behind and a lorry last', () => { const [m, s, t] = (['muscle', 'saloon', 'tanker'] as const).map((k) => run(k, 5, still).z); expect(m).toBeGreaterThan(s * 1.2); expect(s).toBeGreaterThan(t * 1.5); });
  test('a motorcycle turns tighter than a lorry', () => { const turned = (k: VehicleKind) => Math.abs(run(k, 1, { ...still, vz: 5 }, 1, 0.2).heading); expect(turned('bike')).toBeGreaterThan(turned('tanker') * 2); });
  test('a lorry needs far more road to stop', () => { const stop = (k: VehicleKind) => run(k, 5, { ...still, vz: 15 }, 0, -1); expect(stop('tanker').z).toBeGreaterThan(-60); const far = (k: VehicleKind) => { let s: CarState = { ...still, vz: 15 }; while (s.vz > 0.6) s = stepCar(s, { throttle: -1, steer: 0, handbrake: false }, BORROWED[k], 1 / 60); return s.z; }; expect(far('tanker')).toBeGreaterThan(far('saloon') * 1.8); });
  test('the circles cover the whole length and every kind has a name of its own', () => {
    for (const k of kinds) { const ends = footprintOf(k, still).map((o) => o.z + o.r); expect(Math.max(...ends)).toBeGreaterThan(BODIES[k].half - 0.5); expect(Math.max(...ends)).toBeLessThan(BODIES[k].half + 0.5); }
    expect(new Set(Object.values(VEHICLE_NAMES)).size).toBe(kinds.length);
  });
});

describe('crashes', () => {
  const at = (kind: VehicleKind, vz: number, heading = 0) => ({ vx: 0, vz, heading, mass: BODIES[kind].mass, half: BODIES[kind].half });
  test('nothing happens when they are already parting', () => expect(collide(at('saloon', -3), at('saloon', 5), [0, -1], 1, -1).closing).toBe(0));
  test('keeps the total momentum', () => { const a = at('saloon', 12), b = at('tanker', 0), c = collide(a, b, [0, -1], 1.2, -3); expect(a.mass * (a.vz + c.a.vz) + b.mass * c.b.vz).toBeCloseTo(a.mass * 12); });
  test('a lorry barely slows while the car is thrown forward', () => { const c = collide(at('tanker', 10), at('saloon', 0), [0, -1], 3, -1.2); expect(Math.abs(c.a.vz)).toBeLessThan(1.5); expect(c.b.vz).toBeGreaterThan(9); expect(c.b.felt).toBeGreaterThan(c.a.felt * 5); });
  test('a hit on the tail turns a car, one in the middle does not', () => { const side = (where: number) => collide({ ...at('saloon', 0), vx: 10 }, at('saloon', 0), [-1, 0], 0, where).b.spin; expect(side(0)).toBeCloseTo(0); expect(side(-1.2) * side(1.2)).toBeLessThan(0); });
});

describe('hauling', () => {
  test('gentle driving spills nothing, hard braking does', () => { expect(spill(100, 2, 1, HAULS.water)).toBe(100); expect(spill(100, 7, 1, HAULS.water)).toBeLessThan(95); });
  test('a full load pays more, an empty one still pays something', () => { expect(haulPay(2000, 100, HAULS.karak)).toBeGreaterThan(haulPay(2000, 20, HAULS.karak)); expect(haulPay(2000, 0, HAULS.karak)).toBeGreaterThan(0); });
  test('waits for the right vehicle, then visits the stops in order', () => {
    const h = new Haul('water', [{ x: 0, z: 0, name: 'أ' }, { x: 9, z: 9, name: 'ب' }], 1000); h.bump(50); expect(h.load).toBe(100); expect(h.next).toBeNull();
    h.begin(); expect(h.next?.name).toBe('أ'); h.bump(8); expect(h.load).toBeCloseTo(100 - 8 * HAULS.water.crash); h.at++; expect(h.next?.name).toBe('ب'); h.at++; expect(h.next).toBeNull();
  });
});

test('Mazen bets his car only after losing every other race', () => { const ids = TRACKS.filter((t) => !t.key).map((t) => `race:${t.id}`); expect(keyReady(ids)).toBe(true); expect(keyReady(ids.slice(1))).toBe(false); });
test('a save from before the garage loads with an empty one', () => {
  const old: Partial<ReturnType<typeof newGame>> = { ...newGame() }; delete old.garage; vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(old) });
  const s = load(); vi.unstubAllGlobals(); expect(s?.garage).toEqual([]);
});
describe('begging an officer', () => {
  test('silence pays in full, a good act pays less, and nothing is ever free', () => { expect(pleaded(12, 'tired', ['quiet'])).toBe(12); expect(pleaded(12, 'father', ['mother', 'cry'])).toBeLessThan(6); expect(pleaded(5, 'father', ['mother', 'cry', 'faint', 'sorry'])).toBeGreaterThan(0); });
  test('the wrong act never costs more than the fine', () => expect(pleaded(8, 'strict', ['faint'])).toBe(8));
  test('every mood has an act it likes best', () => { for (const m of Object.values(MOODS)) expect(Math.max(...Object.values(m.likes))).toBeGreaterThan(0.3); });
});
test('a red car from an old save turns grey, any other colour stays', () => { for (const [was, now] of [['#b5121f', OWN_PAINT], ['#17181b', '#17181b']]) { vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ ...newGame(), paint: was }) }); expect(load()?.paint).toBe(now); } vi.unstubAllGlobals(); });
