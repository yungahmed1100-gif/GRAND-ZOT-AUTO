import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CRUSHES } from '../src/game/crushes';
import { HABITS, HAUNTS, whereabouts, type Role } from '../src/game/routines';
import { SMALL_TALK } from '../src/game/smalltalk';

const ROLES = Object.keys(HABITS) as Role[];
describe('the crowd', () => {
  test('everybody is somewhere at some hour and at home at four in the morning', () => { for (const r of ROLES) { expect(Array.from({ length: 24 }, (_, h) => whereabouts(r, h)).some(Boolean)).toBe(true); expect(whereabouts(r, 4)).toBeNull(); } });
  test('every place exists', () => { for (const r of ROLES) for (let h = 0; h < 24; h += 0.5) { const at = whereabouts(r, h); if (at) expect(HAUNTS[at].radius).toBeGreaterThan(0); } });
  test('talkers come in pairs', () => { for (const r of ROLES) expect(HABITS[r].filter((h) => h === 'talk').length % 2).toBe(0); });
  test('everybody has something to say, and at least two answers to it', () => { for (const r of ROLES) for (const c of SMALL_TALK[r]) expect(c.replies.length).toBeGreaterThanOrEqual(2); });
});

describe('places of worship', () => {
  const map = JSON.parse(readFileSync('public/map.json', 'utf8')) as { places: { n: string; k: string; x: number; z: number }[] };
  const holy = map.places.filter((p) => p.k === 'place_of_worship' || /قرآن|مسجد|جامع |مصلى/.test(p.n));
  test('nobody jokes or flirts beside one', () => {
    expect(holy.length).toBeGreaterThan(3);
    for (const p of holy) { for (const c of CRUSHES) expect(Math.hypot(p.x - c.near[0], p.z - c.near[1]), `${c.id} ${p.n}`).toBeGreaterThan(40); for (const [name, { at, radius }] of Object.entries(HAUNTS)) if (name === 'mud' || name === 'falaj') expect(Math.hypot(p.x - at[0], p.z - at[1]) - radius, `${name} ${p.n}`).toBeGreaterThan(35); }
  });
});
