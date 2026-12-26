import { expect, test } from 'vitest';
import { pace } from '../src/entities/following';
import { muscle } from '../src/physics/muscle';
import { restRig, stepRig, type RigInput } from '../src/game/cameraRig';
import { Footing, KERB_RISE } from '../src/world/footing';
import { RAMPS } from '../src/world/ramps';
import { HeightField } from '../src/world/heightField';
import { map } from './helpers';

const drive = (seconds: number, gapTo: (x: number, t: number) => { gap: number; speed: number } | null, v = 0) => { let x = 0, least = Infinity, hardest = 0; for (let t = 0; t < seconds; t += 1 / 30) { const lead = gapTo(x, t), a = pace(v, 12, lead); hardest = Math.min(hardest, a); v = Math.max(0, v + a / 30); x += v / 30; if (lead) least = Math.min(least, lead.gap); } return { v, x, least, hardest }; };
test('a free driver reaches his cruising speed gently', () => { expect(drive(25, () => null).v).toBeGreaterThan(11); expect(pace(0, 12, null)).toBeLessThan(2.5); });
test('he stops behind a standing car without touching it or slamming the brakes', () => { const r = drive(30, (x) => ({ gap: 80 - x, speed: 0 }), 12); expect(r.v).toBeLessThan(0.1); expect(r.least).toBeGreaterThan(1); expect(r.least).toBeLessThan(4); expect(r.hardest).toBeGreaterThan(-6); });
test('he settles at the speed of a slower car ahead', () => { const r = drive(60, (x, t) => ({ gap: 30 + 6 * t - x, speed: 6 }), 12); expect(r.v).toBeCloseTo(6, 0); expect(r.least).toBeGreaterThan(3); });
test('something that appears right in front stops him at once', () => { expect(pace(12, 12, { gap: 1, speed: 0 })).toBeLessThanOrEqual(-8); expect(Number.isFinite(pace(5, 12, { gap: -2, speed: 0 }))).toBe(true); });

const still: RigInput = { forward: 0, sideways: 0, drop: 0, speed: 0, stride: 0, driving: true };
const rig = (n: number, i: Partial<RigInput>, dt = 1 / 60) => { let r = restRig(); for (let k = 0; k < n; k++) r = stepRig(r, { ...still, ...i }, dt); return r; };
test('the camera falls behind when the car leaps forward and closes up under braking', () => { expect(rig(60, { forward: 5 }).back).toBeGreaterThan(0.1); expect(rig(60, { forward: -9 }).back).toBeLessThan(-0.1); });
test('it tilts with a bend, either way alike, and comes to rest', () => {
  const l = rig(90, { sideways: 6 }), r = rig(90, { sideways: -6 }); expect(Math.abs(l.roll)).toBeGreaterThan(0.005); expect(l.roll).toBeCloseTo(-r.roll, 6);
  let s = l; for (let i = 0; i < 300; i++) s = stepRig(s, still, 1 / 60); expect(Math.abs(s.roll) + Math.abs(s.back) + Math.abs(s.side) + Math.abs(s.up)).toBeLessThan(0.002);
});
test.each([1 / 144, 1 / 30, 0.1])('the rig never runs away (%f s a frame)', (dt) => { let r = restRig(); for (let i = 0; i < 400; i++) { r = stepRig(r, { ...still, forward: Math.sin(i) * 60, sideways: Math.cos(i) * 60, drop: 9 }, dt); expect(Math.abs(r.back)).toBeLessThan(1.5); expect(Math.abs(r.roll)).toBeLessThan(0.12); expect(Math.abs(r.up)).toBeLessThan(0.8); } });

test('muscles answer after a moment, brace for the fall, let go, and gather again to get up', () => {
  expect(muscle(0, 5)).toBe(0); expect(muscle(0.35, 5)).toBeGreaterThan(0.8); expect(muscle(2, 0.2)).toBeLessThan(0.3); expect(muscle(3.8, 0.1)).toBeGreaterThan(muscle(2, 0.2));
  for (let t = 0; t < 5; t += 0.05) for (const v of [0, 3, 20]) { expect(muscle(t, v)).toBeGreaterThanOrEqual(0); expect(muscle(t, v)).toBeLessThanOrEqual(1); }
});

test('feet stand on pavements and planks, and on plain ground elsewhere', () => {
  const field = new HeightField(map.near), footing = new Footing(field, map.kerbs), k = map.kerbs.find((q) => q.w > 1)!, [a, b] = k.p, len = Math.hypot(b[0] - a[0], b[1] - a[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  const at = (o: number) => [mid[0] + n[0] * o, mid[1] + n[1] * o] as const;
  expect(footing.above(...at(k.w / 2))).toBeCloseTo(KERB_RISE, 2); expect(footing.above(...at(-1))).toBe(0);
  const r = RAMPS[0]; expect(footing.above(r.x, r.z)).toBeGreaterThan(0.3); expect(footing.at(r.x, r.z)).toBeCloseTo(field.at(r.x, r.z) + footing.above(r.x, r.z), 6); expect(footing.above(3000, 0)).toBe(0);
});
