import { beforeEach, describe, expect, test, vi } from 'vitest';
import { DriftMeter } from '../src/game/drift';
import { MissionRunner, type World } from '../src/game/missionRunner';
import { eagerness, toGo } from '../src/game/race';
import { MISSIONS, resumeAt, STORY, type Mission, type Step } from '../src/game/missions';
import { CRUSHES, dealLines, LINES, ROUNDS, scoreLine, SUCCESS_SCORE } from '../src/game/rizz';
import { waiting } from '../src/game/crushes';
import { follow, HIDDEN, OUT_OF_SIGHT, TOO_CLOSE } from '../src/game/tail';

const mission = (...steps: Step[]): Mission => ({ id: 't', title: '', from: 'prof', brief: '', reward: {}, steps });
const world = (over: Partial<World> = {}): World => ({ x: 0, z: 0, inCar: true, speed: 0, money: 0, stars: 0, at: () => [0, 0], ...over });
const events = { onStep: vi.fn(), onComplete: vi.fn(), onFail: vi.fn(), onVisit: vi.fn() };
let r: MissionRunner;
beforeEach(() => { vi.clearAllMocks(); r = new MissionRunner(events); });
const go: Step = { type: 'goto', place: 'karak', text: '', limit: 10, needsCar: true, careful: 'x' };

describe('mission runner', () => {
  test('arriving needs the car, low speed and the right spot', () => {
    r.start(mission(go));
    r.update(0.1, world({ inCar: false })); r.update(0.1, world({ speed: 20 })); r.update(0.1, world({ x: 50 }));
    expect(events.onComplete).not.toHaveBeenCalled();
    r.update(0.1, world());
    expect(events.onVisit).toHaveBeenCalledWith('karak'); expect(events.onComplete).toHaveBeenCalledOnce();
  });
  test('running out of time fails once', () => {
    r.start(mission(go)); r.update(11, world({ x: 99 })); r.update(11, world({ x: 99 }));
    expect(events.onFail).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'timeout'); expect(r.mission).toBeNull();
  });
  test('small bumps are free, hard crashes ruin a careful delivery', () => {
    r.start(mission(go)); r.addImpact(1.9); expect(r.damage).toBe(0);
    r.addImpact(15); r.addImpact(15);
    expect(events.onFail).toHaveBeenCalledWith(expect.anything(), 'damage');
  });
  test('a tour accepts places in any order', () => {
    r.start(mission({ type: 'tour', places: ['falaj', 'castle'], text: '' }));
    const at: World['at'] = (p) => (p === 'castle' ? [0, 0] : [500, 0]);
    r.update(0.1, world({ at })); expect(r.targets).toEqual(['falaj']);
    r.update(0.1, world({ at, x: 500 })); expect(events.onComplete).toHaveBeenCalled();
  });
  test('a chase ends only after the police have actually been on you', () => {
    r.start(mission({ type: 'chase', stars: 2, text: '' }));
    r.update(0.1, world()); expect(events.onComplete).not.toHaveBeenCalled();
    r.update(0.1, world({ stars: 2 })); r.update(0.1, world()); expect(events.onComplete).toHaveBeenCalled();
  });
});

describe('steps finished elsewhere in the game', () => {
  const here = { x: 0, z: 0, at: () => [0, 0] as const };
  test('only the right man counts, and losing to him fails the mission', () => {
    r.start(mission({ type: 'fight', rowdy: 'a', text: '' }));
    r.happened({ type: 'fight', rowdy: 'b', won: true }, here); expect(events.onComplete).not.toHaveBeenCalled();
    r.happened({ type: 'fight', rowdy: 'a', won: false }, here); expect(events.onFail).toHaveBeenCalledWith(expect.anything(), 'beaten');
  });
  test('a photo counts only near the place', () => {
    r.start(mission({ type: 'film', place: 'castle', text: '' }));
    r.happened({ type: 'photo' }, { ...here, x: 90 }); expect(events.onComplete).not.toHaveBeenCalled();
    r.happened({ type: 'photo' }, here); expect(events.onVisit).toHaveBeenCalledWith('castle'); expect(events.onComplete).toHaveBeenCalled();
  });
  test('borrowing waits for the right kind of car', () => {
    r.start(mission({ type: 'borrow', kind: 'pickup', text: '' }));
    r.update(0.1, world({ kind: 'saloon' })); expect(events.onComplete).not.toHaveBeenCalled();
    r.update(0.1, world({ kind: 'pickup' })); expect(events.onComplete).toHaveBeenCalled();
  });
  test('losing the race fails', () => { r.start(mission({ type: 'race', places: ['castle'], pace: 9, text: '' })); r.happened({ type: 'race', won: false }, here); expect(events.onFail).toHaveBeenCalledWith(expect.anything(), 'outrun'); });
  test('work counts what he is paid from now on, not what he already had', () => {
    r.start(mission({ type: 'earn', money: 6, work: true, text: '' })); r.update(0.1, world({ money: 99 })); r.happened({ type: 'paid', money: 4 }, here); expect(events.onComplete).not.toHaveBeenCalled();
    r.happened({ type: 'paid', money: 2.5 }, here); expect(events.onComplete).toHaveBeenCalled();
    vi.clearAllMocks(); r.start(mission({ type: 'earn', money: 6, text: '' })); r.update(0.1, world({ money: 6 })); expect(events.onComplete).toHaveBeenCalled();
  });
  test('water does not arrive in the Echo', () => {
    r.start(mission({ type: 'goto', place: 'home', needsCar: true, kind: 'tanker', text: '' })); r.update(0.1, world({ kind: 'echo' })); expect(events.onComplete).not.toHaveBeenCalled();
    r.update(0.1, world({ kind: 'tanker' })); expect(events.onComplete).toHaveBeenCalled();
  });
  test('after borrowing something, every drive with cargo asks for that vehicle', () => {
    for (const m of MISSIONS) { const b = m.steps.find((s) => s.type === 'borrow'); if (b?.type === 'borrow') for (const s of m.steps) if (s.type === 'goto') expect(s.kind, `${m.id}: ${s.text}`).toBe(b.kind); }
  });
  test.each(['noticed', 'lost'] as const)('a car that was %s ends the mission', (result) => { r.start(mission({ type: 'tail', places: ['fuel'], pace: 9, text: '' })); r.happened({ type: 'tail', result }, here); expect(events.onFail).toHaveBeenCalledWith(expect.anything(), result); });
  test('following to the end and three goals go on', () => {
    r.start(mission({ type: 'tail', places: ['fuel'], pace: 9, text: '' }, { type: 'penalties', text: '' })); r.happened({ type: 'tail', result: 'arrived' }, here); expect(r.step?.type).toBe('penalties'); r.happened({ type: 'penalties', won: true }, here); expect(events.onComplete).toHaveBeenCalled();
    r.start(mission({ type: 'penalties', text: '' })); r.happened({ type: 'penalties', won: false }, here); expect(events.onFail).toHaveBeenCalledWith(expect.anything(), 'missed');
  });
  test('nothing happens to a step of another type', () => { r.start(mission(go)); r.happened({ type: 'photo' }, here); r.happened({ type: 'race', won: true }, here); expect(r.step).toBe(go); });
});

test('an older save continues with the same mission, and a finished story stays finished', () => {
  expect(MISSIONS[resumeAt(5, undefined)].id).toBe('groom'); expect(MISSIONS[resumeAt(0, undefined)].id).toBe('wake-up');
  expect(resumeAt(10, undefined)).toBe(MISSIONS.length); expect(resumeAt(5, STORY)).toBe(5);
  expect(MISSIONS[resumeAt(7, 2)].id).toBe('groom'); expect(MISSIONS[resumeAt(11, 2)].id).toBe('mountain'); expect(resumeAt(14, 2)).toBe(MISSIONS.length);
});

test('the rival waits for a slow driver and hurries after a fast one', () => {
  expect(eagerness(80)).toBeLessThan(1); expect(eagerness(-80)).toBeGreaterThan(1); expect(eagerness(5000)).toBeGreaterThan(0.7);
  expect(toGo([[0, 0], [0, 10], [0, 30]], 1, 0, 5)).toBe(25);
});

describe('following a car', () => {
  const stay = (gap: number, seconds: number, from = HIDDEN) => { let c = from; for (let i = 0; i < seconds * 30; i++) c = follow(c, gap, 1 / 30); return c; };
  test('between too close and out of sight nothing happens, for as long as he likes', () => { expect(stay((TOO_CLOSE + OUT_OF_SIGHT) / 2, 300)).toEqual(HIDDEN); });
  test('a moment too close is forgiven, staying there is not', () => { const brief = stay(TOO_CLOSE - 5, 2); expect(brief.suspicion).toBeLessThan(0.6); expect(stay(50, 8, brief)).toEqual(HIDDEN); expect(stay(TOO_CLOSE - 5, 8).suspicion).toBe(1); });
  test('falling far behind loses him, but not at once', () => { expect(stay(OUT_OF_SIGHT + 20, 5).lost).toBeLessThan(1); expect(stay(OUT_OF_SIGHT + 20, 15).lost).toBe(1); });
});

test('mission data: unique ids, one ending, answerable quizzes', () => {
  expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
  expect(MISSIONS.filter((m) => m.ending)).toEqual([MISSIONS.at(-1)]);
  for (const s of MISSIONS.flatMap((m) => m.steps)) if (s.type === 'quiz') { expect(s.pass).toBeLessThanOrEqual(s.questions.length); for (const q of s.questions) expect(q.options[q.answer]).toBeDefined(); }
});

test('drift banks after a straight, and a crash loses it', () => {
  const d = new DriftMeter();
  expect(d.update(0.5, 15, 1).gained).toBeGreaterThan(0);
  expect(d.update(0, 15, 0.3).banked).toBe(0); expect(d.update(0, 15, 0.5).banked).toBeGreaterThan(0); expect(d.current).toBe(0);
  d.update(0.5, 15, 1); d.crash(); expect(d.update(0, 15, 1).banked).toBe(0);
});

describe('talking to people', () => {
  test('every hand offers three different, unused lines', () => {
    const used: string[] = [];
    for (let round = 0; round < ROUNDS; round++) { const hand = dealLines(Math.random, used); expect(new Set(hand.map((l) => l.style)).size).toBe(3); for (const l of hand) expect(used).not.toContain(l.text); used.push(hand[0].text); }
  });
  test('women with their own talk can be won over by listening and lost by cringe', () => {
    for (const c of CRUSHES.filter((o) => o.talk)) {
      expect(c.talk).toHaveLength(ROUNDS);
      const sum = (want: (scores: number[]) => number) => c.talk!.reduce((n, t) => n + want(t.answers.map((a) => a[1])), 0);
      expect(sum((q) => Math.max(...q))).toBeGreaterThanOrEqual(SUCCESS_SCORE); expect(sum((q) => Math.min(...q))).toBeLessThan(SUCCESS_SCORE); expect(sum(() => 1)).toBeLessThan(SUCCESS_SCORE);
    }
  });
  test('only those who gave a number invite him, and only once', () => {
    expect(waiting([])).toEqual([]); expect(waiting(['number:reem']).map((c) => c.id)).toEqual(['reem']); expect(waiting(['number:reem', 'outing:reem'])).toEqual([]);
  });
  test('reading someone well wins, cringe loses', () => {
    for (const c of CRUSHES) { expect(ROUNDS * scoreLine(c.likes, c.likes)).toBeGreaterThanOrEqual(SUCCESS_SCORE); expect(ROUNDS * scoreLine('cringe', c.likes)).toBeLessThan(SUCCESS_SCORE); }
    expect(LINES.filter((l) => l.style === 'cringe').length).toBeGreaterThanOrEqual(ROUNDS);
  });
});
