import { describe, expect, test } from 'vitest';
import { CarTalk, EXCHANGES, JOLTS, readTime, type Ride } from '../src/game/carTalk';
import { HOMIES, NAMES } from '../src/game/cast';
import { MISSIONS } from '../src/game/missions';
import { crashShouts, Memory, recentOf, REMARKS, STREET, type Facts } from '../src/game/reactions';
import { newGame } from '../src/game/state';
import { TALES } from '../src/game/tales';

const facts = (o: Partial<Facts> = {}): Facts => ({ last: null, plot: [], tales: [], recent: new Set(), raining: false, hour: 12, stars: 0, dents: 0, dirty: false, debt: 0, money: 20, gpa: 2, ...o });

describe('what people say about him', () => {
  test.each(HOMIES)('%s never repeats himself before he has run out, and never twice in a row', (who) => {
    const m = new Memory(), f = facts(), all = REMARKS[who].filter((r) => !r.when || r.when(f)).length, heard = Array.from({ length: all }, () => m.choose(who, REMARKS[who], f)!.text);
    expect(all).toBeGreaterThanOrEqual(5); expect(new Set(heard).size).toBe(all);
    let last = heard.at(-1); for (let i = 0; i < 40; i++) { const next = m.choose(who, REMARKS[who], f)!.text; expect(next).not.toBe(last); last = next; }
  });
  test.each(HOMIES)('%s mentions a crash before anything else', (who) => { const line = new Memory().choose(who, REMARKS[who].filter((r) => r.when?.(facts({ recent: new Set(['crash']) })) || !r.when), facts({ recent: new Set(['crash']) }))!; expect(line.when).toBeDefined(); });
  test('strangers speak up only when they noticed something', () => { expect(new Memory().choose('street', STREET, facts())).toBeNull(); expect(new Memory().choose('street', STREET, facts({ recent: new Set(['jump']) }))!.text).toContain('طرت'); });
  test('everything that people react to can really happen', () => {
    const ids = [...MISSIONS.map((m) => m.id)], states = [...ids.map((last) => facts({ last })), ...['father', 'car', 'table', 'hide'].map((c) => facts({ plot: [c] })), ...TALES.map((t) => facts({ tales: [t.id] })), ...['crash', 'escape', 'busted', 'fightWon', 'fightLost', 'borrowed', 'jump', 'drift', 'radar', 'outing'].map((r) => facts({ recent: new Set([r]) })), facts({ raining: true }), facts({ hour: 23 }), facts({ dents: 60 }), facts({ dirty: true }), facts({ debt: 2 }), facts({ money: 0 }), facts({ gpa: 3.4 }), facts({ stars: 2 })];
    for (const r of [...Object.values(REMARKS).flat(), ...STREET]) if (r.when) expect(states.some((s) => r.when!(s)), r.text).toBe(true);
  });
  test('news gets old', () => { const s = newGame(), post = { id: 1, moment: 'crash', day: 1, hour: 7, caption: '', likes: 0, comments: [] }; expect(recentOf({ ...s, posts: [post] }).has('crash')).toBe(true); expect(recentOf({ ...s, day: 2, posts: [post] }).size).toBe(0); });
  test('no line is written twice', () => { const all = [...Object.values(REMARKS).flat(), ...STREET, ...crashShouts].map((r) => r.text); expect(new Set(all).size).toBe(all.length); });
});

describe('talk in the car', () => {
  const ride = (o: Partial<Ride> = {}): Ride => ({ aboard: ['tannah', 'abboud'], mission: null, hush: false, ...o });
  const listen = (t: CarTalk, r: Ride, seconds: number) => { const out: string[] = []; for (let i = 0; i < seconds * 10; i++) { t.update(0.1, r); if (t.now && out.at(-1) !== t.now[1]) out.push(t.now[1]); } return out; };
  test('they talk by themselves, and an exchange comes only once', () => { const heard = listen(new CarTalk(), ride(), 600), first = EXCHANGES.map((e) => e.lines[0][1]).filter((l) => heard.includes(l)); expect(first.length).toBeGreaterThan(2); for (const l of first) expect(heard.filter((h) => h === l)).toHaveLength(1); });
  test('they are quiet in a chase, and stop in the middle of a sentence', () => { const t = new CarTalk(); while (!t.now) t.update(0.1, ride()); t.update(0.1, ride({ hush: true })); expect(t.now).toBeNull(); expect(listen(t, ride({ hush: true }), 60)).toEqual([]); t.jolt('crash', ride({ hush: true })); expect(t.now).toBeNull(); });
  test('nobody speaks who is not in the car', () => { for (const aboard of [['tannah'], ['father'], ['arees', 'jaddo']] as const) { const names = new Set<string>(); const t = new CarTalk(); for (let i = 0; i < 6000; i++) { t.update(0.1, ride({ aboard })); if (t.now) names.add(t.now[0]); } names.delete('haidozo'); for (const n of names) expect(aboard).toContain(n); } });
  test('a crash gets an answer at once, but not every crash', () => { const t = new CarTalk(); t.jolt('crash', ride()); const said = t.now; expect(said).not.toBeNull(); t.jolt('crash', ride()); expect(t.now).toBe(said); });
  test('an empty car is silent', () => { const t = new CarTalk(); expect(listen(t, ride({ aboard: [] }), 60)).toEqual([]); t.jolt('crash', ride({ aboard: [] })); expect(t.now).toBeNull(); });
  test('talk belongs to missions with exactly these passengers', () => {
    const rides = new Map([...MISSIONS, ...TALES.flatMap((t) => t.chapters)].map((m) => [m.id, m.passengers ?? []]));
    for (const e of EXCHANGES) for (const id of e.during ?? []) { expect(rides.has(id), id).toBe(true); for (const [who] of e.lines) if (who !== 'haidozo') expect(rides.get(id), `${id}: ${who}`).toContain(who); }
    for (const [, who] of JOLTS) expect(NAMES[who]).toBeTruthy();
  });
  test('long lines stay longer', () => { expect(readTime('ا'.repeat(60))).toBeGreaterThan(readTime('لا') + 2); });
});

test('nobody has gone back to his old self', () => {
  const words = [...MISSIONS, ...TALES.flatMap((t) => t.chapters)].flatMap((m) => m.steps).flatMap((s) => (s.type === 'say' ? s.lines : [])), of = (who: string) => words.filter(([w]) => w === who).map(([, t]) => t).join(' ');
  expect(of('arees')).not.toMatch(/مصر|بخور|كشخة|متابع/); expect(of('tannah')).not.toMatch(/كسلان|راهن/); expect(of('jaddo')).not.toMatch(/عيالي/);
});
