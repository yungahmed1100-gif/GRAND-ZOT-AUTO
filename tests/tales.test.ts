import { describe, expect, test, vi } from 'vitest';
import { newlyEarned } from '../src/game/achievements';
import { NAMES } from '../src/game/cast';
import { MissionRunner, type World } from '../src/game/missionRunner';
import { MISSIONS, type Mission } from '../src/game/missions';
import { newGame, type GameState } from '../src/game/state';
import { calling, closeChapter, CALLING, endingOf, finished, nextChapter, ready, REST, TALES } from '../src/game/tales';

const everything = (): GameState => ({ ...newGame(), mission: MISSIONS.length });
/** Every way through a part: plays all steps with all combinations of choices. */
function paths(m: Mission, before: readonly string[]): string[][] {
  const out: string[][] = [], walk = (picked: readonly string[]) => {
    const events = { onStep: vi.fn(), onComplete: vi.fn(), onFail: vi.fn(), onVisit: vi.fn() }, r = new MissionRunner(events), left = [...picked]; r.start(m, before);
    while (r.mission) {
      if (r.step?.type !== 'choose') { r.advance(); continue; }
      const next = left.shift(); if (next === undefined) { for (const o of r.step.options) walk([...picked, o.id]); return; }
      r.choose(next);
    }
    expect(events.onComplete).toHaveBeenCalledOnce(); out.push([...r.choices]);
  }; walk([]); return out;
}

describe('personal stories', () => {
  test.each(TALES.map((t) => [t.id, t] as const))('%s: every way through leads to one of two endings, and both can be reached', (_, tale) => {
    let ways: string[][] = [[]]; for (const c of tale.chapters) ways = ways.flatMap((w) => paths(c, w));
    const endings = ways.map((w) => endingOf(tale, w)?.when); expect(endings).not.toContain(undefined); expect(new Set(endings).size).toBe(2); expect(tale.endings).toHaveLength(2);
    for (const w of ways) expect(tale.endings.filter((e) => w.includes(e.when))).toHaveLength(1);
  });
  test('lines for a choice exist only for choices that can be made before them', () => {
    for (const t of TALES) { const made = new Set<string>(); for (const s of t.chapters.flatMap((c) => c.steps)) { if (s.when) expect(made, `${t.id}: ${s.when}`).toContain(s.when); if (s.type === 'choose') s.options.forEach((o) => { expect(made).not.toContain(o.id); made.add(o.id); }); } }
  });
  test('ids are unique, speakers have names, and passengers have a pickup place', () => {
    const ids = TALES.flatMap((t) => t.chapters.map((c) => c.id)); expect(new Set([...ids, ...MISSIONS.map((m) => m.id)]).size).toBe(ids.length + MISSIONS.length);
    for (const c of TALES.flatMap((t) => t.chapters)) { expect(NAMES[c.from]).toBeTruthy(); expect(c.steps.length).toBeGreaterThan(2); if (c.passengers) expect(c.pickup, c.id).toBeTruthy(); if (c.pickup) expect(c.steps.some((s) => s.type === 'goto' && s.place === c.pickup)).toBe(true); }
  });
  test('they wait for the main story, call at most two at a time and rest between parts', () => {
    expect(calling(newGame())).toEqual([]); expect(calling(everything())).toHaveLength(CALLING);
    const tale = TALES[0], once = closeChapter(everything(), tale, ['keep']); expect(once.mission).toBe(MISSIONS.length);
    expect(nextChapter(once, tale)).toBeNull(); expect(nextChapter({ ...once, hour: once.hour + REST }, tale)?.id).toBe(tale.chapters[1].id);
    expect(calling({ ...once, day: once.day + 1 })[0].tale.id).toBe(tale.id);
  });
  test('a finished story is over', () => { let s = everything(); const t = TALES[1]; for (const _ of t.chapters) s = closeChapter(s, t, ['guard']); expect(finished(s)).toEqual([t.id]); expect(nextChapter({ ...s, day: 99 }, t)).toBeNull(); });
  test('passengers get in only once he reaches them', () => {
    const w: World = { x: 0, z: 0, inCar: true, speed: 0, money: 0, stars: 0, at: () => [0, 0] }, r = new MissionRunner({ onStep: vi.fn(), onComplete: vi.fn(), onFail: vi.fn(), onVisit: vi.fn() });
    r.start({ id: 't', title: '', from: 'prof', brief: '', reward: {}, passengers: ['tannah'], pickup: 'fuel', steps: [{ type: 'goto', place: 'fuel', text: '' }, { type: 'goto', place: 'home', text: '' }] }); expect(r.awaiting).toBe(true); r.update(0.1, w); expect(r.awaiting).toBe(false);
  });
});

describe('stories in the achievements', () => {
  test('finishing every story earns both story achievements, and a new game earns none', () => {
    const tales = Object.fromEntries(TALES.map((t) => [t.id, { part: t.chapters.length, choices: [], at: 0 }]));
    expect(newlyEarned({ ...newGame(), tales }).map((a) => a.id)).toEqual(expect.arrayContaining(['tale-1', 'tale-all']));
    expect(newlyEarned(newGame())).toEqual([]);
  });
});
test('somebody whose story is ready can begin it face to face, even while two others call by phone', () => {
  const s = everything(); expect(calling(s)).toHaveLength(CALLING); expect(ready(s).map((r) => r.tale.id).sort()).toEqual(TALES.map((t) => t.id).sort());
});
