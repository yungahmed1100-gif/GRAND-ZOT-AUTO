import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CRUSHES } from '../src/game/crushes';
import { HABITS, HAUNTS, whereabouts, type Role } from '../src/game/routines';
import { CALLED, chatOf, SMALL_TALK } from '../src/game/smalltalk';
import { TOWNSWOMEN } from '../src/game/townswomen';

const ROLES = Object.keys(HABITS) as Role[];
describe('the crowd', () => {
  test('everybody is somewhere at some hour and at home at four in the morning', () => { for (const r of ROLES) { expect(Array.from({ length: 24 }, (_, h) => whereabouts(r, h)).some(Boolean)).toBe(true); expect(whereabouts(r, 4)).toBeNull(); } });
  test('every place exists', () => { for (const r of ROLES) for (let h = 0; h < 24; h += 0.5) { const at = whereabouts(r, h); if (at) expect(HAUNTS[at].radius).toBeGreaterThan(0); } });
  test('talkers come in pairs', () => { for (const r of ROLES) expect(HABITS[r].filter((h) => h === 'talk').length % 2).toBe(0); });
  test('everybody has something to say, and at least two answers to it', () => { for (const r of ROLES) for (const c of SMALL_TALK[r]) expect(c.replies.length).toBeGreaterThanOrEqual(2); });
});

describe('women in town', () => {
  test('a man and a woman in every role have something of their own to say', () => { for (const r of ROLES) { for (const woman of [true, false]) if (SMALL_TALK[r].some((c) => c.by === 'woman') || !woman) expect(chatOf({ role: r, woman }, 3).says, r).toBeTruthy(); expect(CALLED[r][0]).not.toBe(CALLED[r][1]); } });
  test('everybody he may flirt with is an adult: a stated age, or a late year of study', () => { for (const c of CRUSHES) { const age = /عمرها ([٠-٩]+)/.exec(c.about)?.[1].replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))); if (age) expect(Number(age)).toBeGreaterThan(21); else expect(c.about).toMatch(/رابعة|خامسة|ماجستير/); } });
  test('those at work have an age, a face and at least two visits, and nobody flirts with them', () => { for (const t of TOWNSWOMEN) { expect(t.about).toMatch(/عمرها [٣-٥]/); expect(t.look.face).toBeTruthy(); expect(t.visits.length).toBeGreaterThan(1); expect(CRUSHES.map((c) => c.id)).not.toContain(t.id); } });
});

describe('places of worship', () => {
  const map = JSON.parse(readFileSync('public/map.json', 'utf8')) as { places: { n: string; k: string; x: number; z: number }[] };
  const holy = map.places.filter((p) => p.k === 'place_of_worship' || /قرآن|مسجد|جامع |مصلى/.test(p.n));
  test('nobody jokes or flirts beside one', () => {
    expect(holy.length).toBeGreaterThan(3);
    for (const p of holy) { for (const c of [...CRUSHES, ...TOWNSWOMEN]) expect(Math.hypot(p.x - c.near[0], p.z - c.near[1]), `${c.id} ${p.n}`).toBeGreaterThan(40); for (const [name, { at, radius }] of Object.entries(HAUNTS)) if (name === 'mud' || name === 'falaj') expect(Math.hypot(p.x - at[0], p.z - at[1]) - radius, `${name} ${p.n}`).toBeGreaterThan(35); }
  });
});
