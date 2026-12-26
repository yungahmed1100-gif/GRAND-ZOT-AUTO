import { expect, test } from 'vitest';
import { CALM } from '../src/game/weather';
import { CLOUDS, COVER_SPAN, coverAt, driftClouds, sunBehind } from '../src/world/clouds';
import { stepWind } from '../src/world/wind';

const share = () => { let n = 0, sum = 0; for (let x = 0; x < COVER_SPAN; x += 331) for (let z = 0; z < COVER_SPAN; z += 337) { n++; sum += coverAt(x, z); } return sum / n; };
test('a clear day has a few clouds, a grey one is covered', () => { CLOUDS.uCover.value = 0.3; const few = share(); CLOUDS.uCover.value = 1; const full = share(); expect(few).toBeGreaterThan(0.02); expect(few).toBeLessThan(0.45); expect(full).toBeGreaterThan(0.9); });
test('clouds repeat without a seam and drift with the wind', () => {
  CLOUDS.uCover.value = 0.4; expect(coverAt(120, 80)).toBeCloseTo(coverAt(120 + COVER_SPAN, 80 - COVER_SPAN), 5);
  for (let i = 0; i < 60; i++) stepWind(0.1, i, CALM, 0); const before = CLOUDS.uCloudDrift.value.clone(); driftClouds(10); expect(CLOUDS.uCloudDrift.value.distanceTo(before)).toBeGreaterThan(10);
});
test('the sun dims when a cloud passes before it, never at night', () => {
  CLOUDS.uCover.value = 0.45; let most = 0, least = 1; for (let i = 0; i < 400; i++) { const v = sunBehind(i * 53, i * 31, { x: 0.3, y: 0.8, z: 0.4 }); most = Math.max(most, v); least = Math.min(least, v); }
  expect(most).toBeGreaterThan(0.6); expect(least).toBeLessThan(0.05); expect(sunBehind(0, 0, { x: 0.9, y: -0.1, z: 0.4 })).toBe(0);
});
