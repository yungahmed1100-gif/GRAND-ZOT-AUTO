import { describe, expect, it } from 'vitest';
import { HAUNTS, whereabouts } from '../src/game/routines';
import { CALM, forecast, holdRain, shimmer, stepAir, wetGrip, type Air, type Sky } from '../src/game/weather';
import { pointInPolygon } from '../src/core/math';
import { map } from './helpers';

const run = (sky: Sky, seconds: number, from: Air = CALM) => { let a = from; for (let t = 0; t < seconds; t += 0.1) a = stepAir(a, sky, 0.1); return a; };
describe('weather', () => {
  it('starts clear, promises one early rain and keeps rain rare', () => {
    const all: Sky[] = []; for (let d = 1; d <= 200; d++) for (let h = 0; h < 24; h += 4) all.push(forecast(d, h));
    expect(all.slice(0, 6).every((s) => s === 'clear')).toBe(true); expect(forecast(2, 17)).toBe('rain');
    const share = (s: Sky) => all.filter((k) => k === s).length / all.length; expect(share('rain')).toBeGreaterThan(0.03); expect(share('rain')).toBeLessThan(0.16); expect(share('clear')).toBeGreaterThan(0.5);
  });
  it('brings clouds before rain and the wadi after both', () => { const early = run('rain', 8); expect(early.cloud).toBeGreaterThan(0); expect(early.rain).toBe(0); const late = run('rain', 90); expect(late).toMatchObject({ cloud: 1, rain: 1, wet: 1, flow: 1 }); });
  it('dries up again, the wadi last', () => { const wet = run('rain', 90), later = run('clear', 115, wet); expect(later.wet).toBeLessThan(0.1); expect(later.flow).toBeGreaterThan(0.1); expect(run('clear', 300, wet)).toEqual(CALM); });
  it('fills the puddles after the streets are wet, and leaves them when the streets are dry', () => {
    const soon = run('rain', 45); expect(soon.wet).toBe(1); expect(soon.pools).toBeGreaterThan(0); expect(soon.pools).toBeLessThan(0.9);
    const after = run('clear', 130, run('rain', 90)); expect(after.wet).toBe(0); expect(after.pools).toBeGreaterThan(0.2);
  });
  it('never rains on a mission', () => { expect(holdRain('rain', true)).toBe('cloud'); expect(holdRain('rain', false)).toBe('rain'); expect(holdRain('dust', true)).toBe('dust'); });
  it('makes wet streets slippery, never undrivable', () => { expect(wetGrip(CALM)).toBe(1); expect(wetGrip(run('rain', 90))).toBeGreaterThan(0.8); });
});
describe('routines', () => {
  it('fill the campus by day, the pitch in the evening and the karak shop at night', () => { expect(whereabouts('student', 10)).toBe('campus'); expect(whereabouts('player', 17)).toBe('pitch'); expect(whereabouts('player', 21)).toBe('karak'); expect(whereabouts('student', 2)).toBeNull(); });
  it('play football inside a real pitch', () => { const { at: [x, z], radius } = HAUNTS.pitch; expect(map.pitches.some((p) => [0, 1, 2, 3].every((k) => pointInPolygon(x + Math.cos(k * 1.571) * radius, z + Math.sin(k * 1.571) * radius, p)))).toBe(true); });
});

describe('heat', () => {
  it('shimmers around noon on dry days only', () => {
    expect(shimmer(13, CALM)).toBe(1); expect(shimmer(7, CALM)).toBe(0); expect(shimmer(20, CALM)).toBe(0);
    expect(shimmer(13, { ...CALM, wet: 1 })).toBe(0); expect(shimmer(13, { ...CALM, cloud: 1 })).toBe(0);
  });
});
