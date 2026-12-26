import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { CALM } from '../src/game/weather';
import { gustAt, PERIOD, stepWind, TURN, WAKE, WIND, windAt, windSpeed } from '../src/world/wind';

const blow = (air = CALM, seconds = 60, night = 0) => { for (let t = 0; t < seconds; t += 1 / 30) stepWind(1 / 30, t, air, night); };
const mean = () => { let sum = 0, n = 0; for (let x = -600; x < 600; x += 37) for (let z = -600; z < 600; z += 41) { sum += Math.hypot(...windAt(x, z)); n++; } return sum / n; };

describe('one wind for everything', () => {
  test('gusts stay between 0 and 1 and repeat without a seam', () => {
    for (let i = 0; i < 400; i++) { const x = i * 13.7 - 2000, z = i * 7.9 - 900, g = gustAt(x, z); expect(g).toBeGreaterThanOrEqual(0); expect(g).toBeLessThanOrEqual(1); expect(gustAt(x + PERIOD, z - PERIOD)).toBeCloseTo(g, 6); }
  });
  test('dust blows harder than rain, rain harder than a clear day, and nights are calmer', () => {
    blow(CALM); const clear = mean(); blow(CALM, 60, 1); const night = mean(); blow({ ...CALM, rain: 1, cloud: 1 }); const rain = mean(); blow({ ...CALM, dust: 1 }); const dust = mean();
    expect(night).toBeLessThan(clear); expect(rain).toBeGreaterThan(clear * 1.5); expect(dust).toBeGreaterThan(rain); expect(windSpeed()).toBeGreaterThan(8);
  });
  test('gusts travel with the wind and the field never jumps', () => {
    blow({ ...CALM, dust: 1 }); let before = gustAt(40, 40), most = 0; for (let i = 0; i < 9000; i++) { stepWind(1 / 60, 60 + i / 60, { ...CALM, dust: 1 }, 0); const now = gustAt(40, 40); most = Math.max(most, Math.abs(now - before)); before = now; }
    expect(most).toBeGreaterThan(0.0005); expect(most).toBeLessThan(0.05); expect(Math.abs(WIND.uWindDrift.value.x)).toBeLessThanOrEqual(PERIOD);
  });
  test('a passing car drags the air along, close by only', () => {
    blow(); const still = windAt(10, 0); WAKE.set(10, 0, 0, 25); const beside = windAt(11, 0), far = windAt(40, 0); expect(Math.hypot(beside[0] - still[0], beside[1] - still[1])).toBeGreaterThan(3); WAKE.set(0, 0, 0, 0); const calm = windAt(40, 0); expect(Math.hypot(far[0] - calm[0], far[1] - calm[1])).toBeLessThan(0.05);
  });
  test('there is no wind in the rooms', () => { blow({ ...CALM, dust: 1 }); expect(windAt(3000, 0)).toEqual([0, 0]); });
  test('shaders share the same numbers instead of keeping copies', () => { expect(WIND.uWindFlow.value).toBeInstanceOf(THREE.Vector2); expect(WIND.uWake.value).toBe(WAKE); });
});
test('flutter keeps an even pace, however long the game runs and however the wind changes', () => {
  let was = WIND.uWindBeat.value; for (let i = 0; i < 40000; i++) { stepWind(0.05, i * 0.05, { ...CALM, dust: i % 400 < 200 ? 1 : 0 }, 0); const now = WIND.uWindBeat.value, went = (now - was + TURN) % TURN; was = now; expect(went).toBeGreaterThan(0.03); expect(went).toBeLessThan(0.13); }
});
test('every wave in the shaders fits a whole number of times into the clocks', () => {
  const code = ['src/world/wind.ts', 'src/world/cloth.ts', 'src/world/wet.ts', 'src/world/landmarks/powerLines.ts', 'src/entities/character.ts', 'src/entities/hair.ts'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  expect(code).not.toMatch(/uWind(Time|Beat) \* \(/); for (const [, pace] of code.matchAll(/uWind(?:Time|Beat) \* (\d+\.\d+)/g)) if (pace !== '0.13') expect(pace, 'paces have one decimal').toMatch(/^\d+\.\d$/); // 0.13 only moves the pattern of the puddles
});
