import { describe, expect, test, vi } from 'vitest';
import { fare, TRACKS } from '../src/game/jobs';
import { newPhotos, nextPhoto, PHOTO_TASKS, type Shot } from '../src/game/photoContest';
import { judge, KICKS, Shootout } from '../src/game/shootout';
import { load, newGame } from '../src/game/state';
import { HEIGHT, LENGTH, rampHeight, RAMPS } from '../src/world/ramps';
import { GOALS } from '../src/world/pitch';
import { pointInPolygon } from '../src/core/math';
import { map } from './helpers';

test('a smooth ride pays more than a rough one, and a long one more than a short one', () => {
  expect(fare(1000, 100)).toBeGreaterThan(fare(1000, 0)); expect(fare(2000, 50)).toBeGreaterThan(fare(500, 50)); expect(fare(1000, -40)).toBe(fare(1000, 0));
});
test('every race pays more than it costs and has its own name', () => { for (const t of TRACKS) expect(t.prize).toBeGreaterThan(2); expect(new Set(TRACKS.map((t) => t.id)).size).toBe(TRACKS.length); });

describe('penalties', () => {
  test('the keeper stops what he guessed, and a ball past the post is wide', () => { expect(judge(0, 0)).toBe('saved'); expect(judge(0.7, -0.62)).toBe('goal'); expect(judge(1.05, 0)).toBe('wide'); });
  test('five kicks end it, and waiting never kicks by itself', () => {
    const s = new Shootout(() => 0.99);
    for (let i = 0; i < 100; i++) s.update(0.1, false); expect(s.results).toHaveLength(0);
    for (let i = 0; i < 400 && !s.over; i++) s.update(0.1, true);
    expect(s.over).toBe(true); expect(s.results).toHaveLength(KICKS); expect(s.update(1, true)).toBeNull();
  });
  test('the key press that starts it does not kick', () => { const s = new Shootout(); s.update(0.016, true); expect(s.aiming).toBe(true); expect(s.flight).toBe(0); });
  test('both goals stand on the real pitch', () => { for (const g of GOALS) expect(map.pitches.some((p) => pointInPolygon(g.x, g.z, p))).toBe(true); });
});

describe('photo contest', () => {
  const shot = (over: Partial<Shot> = {}): Shot => ({ hour: 12, flow: 0, sees: () => false, goat: false, wadi: false, ...over });
  test('the castle counts at sunset only, and only once', () => {
    const sees: Shot['sees'] = (p) => p === 'castle', ids = (s: Shot, visited: string[] = []) => newPhotos({ visited }, s).map((t) => t.id);
    expect(ids(shot({ sees }))).toEqual([]); expect(ids(shot({ sees, hour: 17.5 }))).toEqual(['castle']); expect(ids(shot({ sees, hour: 17.5 }), ['photo:castle'])).toEqual([]);
  });
  test('a dry wadi is not enough', () => { expect(newPhotos(newGame(), shot({ wadi: true }))).toEqual([]); expect(newPhotos(newGame(), shot({ wadi: true, flow: 1 }))[0].id).toBe('wadi'); });
  test('it ends when every picture is taken', () => { expect(nextPhoto({ visited: PHOTO_TASKS.map((t) => `photo:${t.id}`) })).toBeUndefined(); });
});

describe('ramps', () => {
  const r = RAMPS[1], at = (along: number, across = 0) => rampHeight(r, r.x + Math.sin(r.heading) * along + Math.cos(r.heading) * across, r.z + Math.cos(r.heading) * along - Math.sin(r.heading) * across);
  test('start flat, rise to the end, and stop there', () => { expect(at(-LENGTH / 2 + 0.01)).toBeLessThan(0.01); expect(at(LENGTH / 2 - 0.01)).toBeGreaterThan(HEIGHT * 0.95); expect(at(LENGTH / 2 + 0.1)).toBe(0); expect(at(0, 3)).toBe(0); });
});

test('a save from before the jobs loads with an empty hostel', () => {
  const old: Partial<ReturnType<typeof newGame>> = { ...newGame(), mission: 5 }; delete old.hostel; delete old.story;
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(old) });
  const s = load(); vi.unstubAllGlobals();
  expect(s?.hostel).toEqual([]); expect(s?.mission).toBeGreaterThan(5); expect(s?.stats.fares).toBe(0);
});
