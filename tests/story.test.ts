import { describe, expect, test, vi } from 'vitest';
import { NAMES } from '../src/game/cast';
import { MissionRunner } from '../src/game/missionRunner';
import { graduationOf, MISSIONS, resumeAt, settlePlot, STORY, type Mission, type Step } from '../src/game/missions';
import { load, newGame } from '../src/game/state';

const idle = () => ({ onStep: vi.fn(), onComplete: vi.fn(), onFail: vi.fn(), onVisit: vi.fn() });
const at = (id: string) => MISSIONS.findIndex((m) => m.id === id);
/** Plays every step of a mission and returns those that came up, with the decisions after it. */
function play(m: Mission, plot: readonly string[], pick = 0): { seen: Step[]; plot: readonly string[] } {
  const seen: Step[] = [], r = new MissionRunner(idle()); r.start(m, plot);
  while (r.step) { seen.push(r.step); if (r.step.type === 'choose') r.choose(r.step.options[pick].id); else r.advance(); }
  return { seen, plot: r.choices };
}
const said = (steps: readonly Step[]) => steps.flatMap((s) => (s.type === 'say' ? s.lines : [])).map(([who, text]) => `${who}: ${text}`);

describe('the lie', () => {
  test('every friend has a mission of his own, and the story is 29 long', () => {
    expect(MISSIONS).toHaveLength(29);
    for (const id of ['honours', 'trophy', 'oil', 'inspection', 'dinner', 'last-bus', 'water', 'date', 'keeper', 'awake', 'thursday', 'interview', 'gamer']) expect(at(id), id).toBeGreaterThan(0);
    expect(at('oil')).toBeLessThan(at('dinner')); expect(at('dinner')).toBeLessThan(at('last-bus')); expect(at('last-bus')).toBeLessThan(at('final'));
  });
  test('lines for a decision come only after it can be made', () => {
    const made = new Set<string>();
    for (const m of MISSIONS) for (const s of m.steps) { if (s.when) expect(made, `${m.id}: ${s.when}`).toContain(s.when); if (s.type === 'choose') s.options.forEach((o) => { expect(made).not.toContain(o.id); made.add(o.id); }); }
  });
  test.each([['father', 'table'], ['father', 'hide'], ['car', 'table'], ['car', 'hide']])('%s, then %s: every mission can be played and his mother hears the truth', (first, second) => {
    let plot: readonly string[] = []; const lines: string[] = [];
    for (const m of MISSIONS) { const r = play(m, plot, m.id === 'oil' ? Number(first === 'car') : Number(second === 'hide')); plot = r.plot; expect(r.seen.length, m.id).toBeGreaterThan(2); lines.push(...said(r.seen)); }
    expect(plot).toEqual([first, second]);
    // Told at the table or at the bus stop, never twice and never not at all.
    expect(lines.filter((l) => l.startsWith('mother: أدري.') || l.startsWith('mother: وليش قلت الأول؟'))).toHaveLength(1);
  });
  test('each way has its own graduation', () => {
    const last = MISSIONS.at(-1)!, ways = [['father', 'table'], ['car', 'table'], ['car', 'hide']];
    expect(new Set(ways.map((w) => graduationOf(w).title)).size).toBe(3); expect(new Set(ways.map((w) => said(play(last, w).seen).join('|'))).size).toBe(3);
  });
  test('he scratches his head before a lie, and no longer after the truth', () => {
    const tells = (id: string) => MISSIONS[at(id)].steps.flatMap((s) => (s.type === 'say' ? s.lines : [])).filter(([who, , g]) => who === 'haidozo' && g === 'scratch').length;
    for (const id of ['honours', 'trophy', 'oil', 'inspection', 'dinner']) expect(tells(id), id).toBeGreaterThan(0);
    for (const id of ['last-bus', 'final', 'graduation']) expect(tells(id), id).toBe(0);
  });
  test('his father has been there before anybody follows the white car', () => { expect(at('oil')).toBeLessThan(at('thursday')); expect(at('date')).toBeLessThan(at('awake')); expect(at('trophy')).toBeLessThan(at('keeper')); });
  test('everybody who speaks has a name', () => { for (const [who] of MISSIONS.flatMap((m) => m.steps).flatMap((s) => (s.type === 'say' ? s.lines : []))) expect(NAMES[who]).toBeTruthy(); });
});

describe('saves from an older story', () => {
  const OLD = { 1: 10, 2: 14, 3: 16, 4: 22 } as const;
  test.each([1, 2, 3, 4] as const)('version %i: every point continues in order, with its decisions made', (story) => {
    let before = -1;
    for (let i = 0; i <= OLD[story]; i++) { const now = resumeAt(i, story === 1 ? undefined : story); expect(now).toBeGreaterThan(before); before = now; expect(settlePlot(now, [])).toHaveLength(Number(now > at('oil')) + Number(now > at('dinner'))); }
    expect(before).toBe(MISSIONS.length);
  });
  test('a decision he did make is kept, and junk is thrown away', () => { expect(settlePlot(at('final'), ['hide', 'father', 'x'])).toEqual(['father', 'hide']); expect(settlePlot(at('oil'), ['father'])).toEqual([]); expect(settlePlot(at('final'), [])).toEqual(['car', 'table']); });
  test('a save past the dinner opens with the usual decisions', () => {
    const { plot, ...old } = newGame(); void plot; vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ ...old, story: 3, mission: 14 }) });
    expect(load()).toMatchObject({ mission: at('final'), plot: ['car', 'table'], story: STORY }); vi.unstubAllGlobals();
  });
});
test('a round trip with a limit runs out like a drive', () => {
  const e = idle(), r = new MissionRunner(e); r.start({ id: 't', title: '', from: 'prof', brief: '', reward: {}, steps: [{ type: 'tour', places: ['karak'], limit: 5, text: '' }] });
  r.update(6, { x: 999, z: 0, inCar: true, speed: 0, money: 0, stars: 0, at: () => [0, 0] }); expect(e.onFail).toHaveBeenCalledWith(expect.anything(), 'timeout');
});

test('whoever steps out of the car for a talk is there: a passenger, a guest who waits, or the doctor at his hall', () => {
  for (const m of MISSIONS) m.steps.forEach((s, i) => {
    if (s.type !== 'goto' || !s.outside) return; expect(m.steps.slice(i + 1).some((n) => n.type === 'say')).toBe(true);
    for (const who of s.outside) expect(who === 'prof' || m.passengers?.includes(who) || s.meet?.includes(who), `${m.id}: ${who}`).toBe(true);
    // Everybody who speaks before the next drive can be seen.
    const talk = m.steps.slice(i + 1), end = talk.findIndex((n) => !['say', 'choose', 'quiz', 'penalties'].includes(n.type)), heard = (end < 0 ? talk : talk.slice(0, end)).flatMap((n) => (n.type === 'say' ? n.lines.map(([who]) => who) : []));
    for (const who of heard) if (who !== 'haidozo') expect(s.outside, `${m.id}: ${who}`).toContain(who);
  });
});
