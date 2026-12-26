import { expect, test } from 'vitest';
import { restBody, stepBody, type Chassis, type Ride } from '../src/entities/suspension';

const CAR: Chassis = { mass: 1.35, front: 1.35, rear: -1.35, half: 0.76, centre: 0.55, springs: 1, travel: 0.11 };
const FLAT: Ride = { ground: [0, 0, 0, 0], forward: 0, sideways: 0, airborne: false };
const run = (seconds: number, ride: (t: number) => Ride, chassis = CAR, step = 1 / 60) => { let s = restBody(); const seen: typeof s[] = []; for (let t = 0; t < seconds; t += step) { s = stepBody(s, chassis, ride(t), step); seen.push(s); } return seen; };
const last = <T,>(l: T[]) => l[l.length - 1];

test('at rest nothing moves', () => { const s = last(run(5, () => FLAT)); expect(Math.abs(s.heave)).toBeLessThan(1e-4); expect(Math.abs(s.pitch)).toBeLessThan(1e-4); expect(Math.abs(s.roll)).toBeLessThan(1e-4); });
test('braking dips the nose and speeding up lifts it', () => { expect(last(run(2, () => ({ ...FLAT, forward: -9 }))).pitch).toBeGreaterThan(0.012); expect(last(run(2, () => ({ ...FLAT, forward: 4 }))).pitch).toBeLessThan(-0.005); });
test('it leans out of a bend, a tall soft car more', () => {
  const car = last(run(2, () => ({ ...FLAT, sideways: 6 }))).roll, tall = last(run(2, () => ({ ...FLAT, sideways: 6 }), { ...CAR, centre: 0.8 })).roll;
  expect(car).toBeGreaterThan(0.012); expect(tall).toBeGreaterThan(car * 1.2); expect(last(run(2, () => ({ ...FLAT, sideways: -6 }))).roll).toBeCloseTo(-car, 4);
});
test('the weight moves to the front wheels under braking and to the outer ones in a bend', () => {
  const brake = last(run(2, () => ({ ...FLAT, forward: -8 }))).wheels.map((w) => w.load), bend = last(run(2, () => ({ ...FLAT, sideways: 6 }))).wheels.map((w) => w.load);
  expect(brake[0] + brake[1]).toBeGreaterThan(brake[2] + brake[3] + 1000); expect(Math.abs(bend[0] - bend[1])).toBeGreaterThan(500);
});
test('one wheel over a stone moves by itself, and the body settles again', () => {
  const s = run(3, (t) => ({ ...FLAT, ground: [t > 0.5 && t < 0.62 ? 0.07 : 0, 0, 0, 0] })), most = Math.max(...s.map((q) => q.wheels[0].up)), body = Math.max(...s.map((q) => Math.abs(q.heave)));
  expect(most).toBeGreaterThan(0.03); expect(body).toBeGreaterThan(0.001); expect(body).toBeLessThan(0.05); expect(Math.abs(last(s).roll)).toBeLessThan(0.002);
});
test('in the air the wheels hang down, and landing presses the body low', () => {
  const s = run(3, (t) => (t < 0.8 ? { ...FLAT, airborne: true } : FLAT)), hanging = s[Math.floor(0.7 * 60)].wheels[0].up; expect(hanging).toBeLessThan(-0.05);
  let hard = last(run(1, () => FLAT)); hard = { ...hard, heaveV: -4 }; let low = 0; for (let i = 0; i < 60; i++) { hard = stepBody(hard, CAR, FLAT, 1 / 60); low = Math.min(low, hard.heave); } expect(low).toBeLessThan(-0.06); expect(low).toBeGreaterThanOrEqual(-CAR.travel - 1e-6);
});
test.each([1 / 144, 1 / 60, 1 / 20, 0.1])('it stays calm at any frame rate (%f s)', (step) => {
  for (const s of run(10, (t) => ({ ground: [0, 1, 2, 3].map((i) => Math.sin(t * 40 + i * 2) * 0.06) as [number, number, number, number], forward: Math.sin(t * 3) * 12, sideways: Math.cos(t * 2) * 12, airborne: Math.sin(t * 1.3) > 0.7 }), CAR, step)) {
    expect(Number.isFinite(s.heave + s.roll + s.pitch)).toBe(true); expect(Math.abs(s.heave)).toBeLessThan(0.2); expect(Math.abs(s.roll)).toBeLessThan(0.2); expect(Math.abs(s.pitch)).toBeLessThan(0.2);
  }
});
