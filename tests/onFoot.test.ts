import { describe, expect, test, vi } from 'vitest';
import { Balance, BODY, impactOf, sidestep, touch } from '../src/game/crowd';
import { Player } from '../src/game/player';
import { CollisionWorld } from '../src/world/collision';
import type { Footing } from '../src/world/footing';
import type { HeightField } from '../src/world/heightField';

const DT = 1 / 60;
const flat = { at: () => 0, slope: () => [0, 0], allows: () => true } as unknown as HeightField, bare = { above: () => 0, at: () => 0 } as unknown as Footing;
const setUp = (build: (w: CollisionWorld) => void = () => {}) => { const world = new CollisionWorld(); build(world); return new Player(flat, world, bare); };
/** Runs towards `heading` for some seconds; `each` sees him after every step. */
const run = (p: Player, seconds: number, heading: number, jump: (t: number) => boolean = () => false, each: (t: number) => void = () => {}) => { p.heading = heading; for (let t = 0; t < seconds; t += DT) { p.move(DT, 0, 1, heading, true, jump(t)); each(t); } };

describe('walls', () => {
  test('nobody runs on the spot against a wall', () => { const p = setUp((w) => w.addBox(0, 5, 10, 1, 0)); run(p, 3, 0); expect(p.z).toBeCloseTo(4.5 - 0.34, 2); expect(p.speed).toBeLessThan(0.3); expect(p.against).toBe(true); });
  test('at an angle he slides along it at a good pace', () => { const p = setUp((w) => w.addBox(0, 5, 100, 1, 0)); run(p, 4, Math.PI / 4); const x = p.x; run(p, 1, Math.PI / 4); expect(p.x - x).toBeGreaterThan(3.5); expect(p.speed).toBeCloseTo(p.x - x, 0); expect(p.against).toBe(false); });
  test('a corner holds him still instead of shaking him', () => {
    const p = setUp((w) => { w.addBox(0, 5, 12, 1, 0); w.addBox(4, 0, 1, 12, 0); w.addBox(3.2, 4.2, 1.2, 0.4, 0.8); }); run(p, 3, 0.7); let x = p.x, z = p.z, most = 0;
    run(p, 2, 0.7, undefined, () => { most = Math.max(most, Math.hypot(p.x - x, p.z - z)); x = p.x; z = p.z; }); expect(most).toBeLessThan(0.004);
  });
  test('he can walk out of a solid that he was put into', () => { const p = setUp((w) => w.addBox(0, 0, 2, 2, 0)); run(p, 2, 0); expect(p.z).toBeGreaterThan(1.3); });
  test('he steps onto a low edge, climbs a low wall with a jump, and a high one keeps him out', () => {
    const low = setUp((w) => { w.addBox(0, 4, 10, 4, 0, 0.3).flat = true; }); run(low, 0.9, 0); expect(low.z).toBeGreaterThan(2.2); expect(low.height).toBeCloseTo(0.3, 1);
    const wall = (top: number, open = true) => { const p = setUp((w) => { w.addBox(0, 4, 10, 4, 0, top).flat = open; }); run(p, 1.6, 0, (t) => t > 1 && t < 1.1); return p; };
    expect(wall(1).z).toBeGreaterThan(2); expect(wall(1.8).z).toBeLessThan(2); expect(wall(1, false).z).toBeLessThan(2);
  });
  test('he drops off an edge instead of sinking through the air', () => { const p = setUp((w) => { w.addBox(0, 0, 4, 4, 0, 1).flat = true; }); p.stand(1); let fell = false; run(p, 2, 0, undefined, () => { fell ||= p.lift > 0.5; }); expect(fell).toBe(true); expect(p.height).toBeCloseTo(0, 2); });
});

describe('jumping', () => {
  const jump = (heading = 0) => { const p = setUp(); run(p, 2, heading); const z0 = p.z; let top = 0, from = 0, to = 0; run(p, 1.4, heading, (t) => t < 0.05, () => { top = Math.max(top, p.lift); if (p.lift > 0 && !from) from = p.z; if (p.lift > 0) to = p.z; }); return { top, far: to - from, z0 }; };
  test('as high and as far as before', () => { const { top, far } = jump(); expect(top).toBeGreaterThan(0.74); expect(top).toBeLessThan(0.85); expect(far).toBeGreaterThan(4.1); expect(far).toBeLessThan(4.8); });
  test('he cannot turn round in the air', () => { const p = setUp(); run(p, 2, 0); p.move(DT, 0, 1, 0, true, true); while (p.lift === 0) p.move(DT, 0, 1, 0, true, false); const x = p.x; while (p.lift > 0) p.move(DT, 0, 1, Math.PI, true, false); expect(p.x).toBeLessThan(x + 2.6); expect(Math.abs(p.heading)).toBeLessThan(1.6); expect(p.speed).toBeGreaterThan(3); });
  test('a press just before landing counts; holding the key does not make him hop', () => {
    const p = setUp(); let ups = 0, was = 0; const count = () => { if (p.lift > 0 && was === 0) ups++; was = p.lift; }; let landing = 0;
    run(p, 3, 0, () => true, count); expect(ups).toBe(1);
    run(p, 0.05, 0); run(p, 0.2, 0, () => true, count); expect(ups).toBe(2); while (p.lift > 0.15 || landing++ < 3) p.move(DT, 0, 1, 0, true, false); p.move(DT, 0, 1, 0, true, true); was = p.lift; run(p, 0.5, 0, undefined, count); expect(ups).toBe(3);
  });
  test('landings are reported with their speed', () => { const p = setUp(); const thud = vi.spyOn(p.body, 'thud'); run(p, 1.5, 0, (t) => t < 0.05); const hard = thud.mock.calls.filter(([v]) => v > 2); expect(hard).toHaveLength(1); expect(hard[0][0]).toBeGreaterThan(3.5); });
});

describe('people in the way', () => {
  test('two bodies never share a place', () => { expect(touch({ x: 0, z: 0 }, { x: 0, z: 1 })).toBeNull(); expect(touch({ x: 0, z: 0 }, { x: 0, z: 0.3 })).toMatchObject({ nz: 1, deep: BODY * 2 - 0.3 }); expect(touch({ x: 1, z: 1 }, { x: 1, z: 1 })!.deep).toBeCloseTo(BODY * 2); });
  test('walking past is nothing, running into somebody is something', () => { expect(impactOf(0.8)).toBe('none'); expect(impactOf(2.1)).toBe('brush'); expect(impactOf(6)).toBe('knock'); });
  test('they step out of his way, to the nearer side, and only when he runs at them', () => {
    expect(sidestep({ x: 0.2, z: 1.5 }, { x: 0, z: 0 }, 0, 6)!.dx).toBeGreaterThan(0); expect(sidestep({ x: -0.2, z: 1.5 }, { x: 0, z: 0 }, 0, 6)!.dx).toBeLessThan(0);
    for (const [x, z, v] of [[0, 1.5, 2], [0, -1, 6], [1.2, 1.5, 6], [0, 5, 6]]) expect(sidestep({ x, z }, { x: 0, z: 0 }, 0, v)).toBeNull();
  });
  test.each([1 / 144, 1 / 30, 0.2])('a push tips him over a little and he comes upright again (%f s a frame)', (dt) => { const b = new Balance(); b.push(1, -0.5); let most = 0; for (let t = 0; t < 3; t += Math.min(dt, 0.1)) { b.update(dt); most = Math.max(most, Math.abs(b.forward)); } expect(most).toBeGreaterThan(0.08); expect(most).toBeLessThan(0.45); expect(b.steady).toBe(true); });
});
