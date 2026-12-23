import { beforeEach, describe, expect, test, vi } from 'vitest';
import { DriftMeter } from '../src/game/drift';
import { MissionRunner, type World } from '../src/game/missionRunner';
import { MISSIONS, type Mission, type Step } from '../src/game/missions';
import { CRUSHES, dealLines, LINES, ROUNDS, scoreLine, SUCCESS_SCORE } from '../src/game/rizz';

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
  test('reading someone well wins, cringe loses', () => {
    for (const c of CRUSHES) { expect(ROUNDS * scoreLine(c.likes, c.likes)).toBeGreaterThanOrEqual(SUCCESS_SCORE); expect(ROUNDS * scoreLine('cringe', c.likes)).toBeLessThan(SUCCESS_SCORE); }
    expect(LINES.filter((l) => l.style === 'cringe').length).toBeGreaterThanOrEqual(ROUNDS);
  });
});
