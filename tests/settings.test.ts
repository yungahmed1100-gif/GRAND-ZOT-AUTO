import { describe, expect, test } from 'vitest';
import { DEFAULTS, loudness, readSettings } from '../src/core/settings';
import { Coach, HINTS, type Moment } from '../src/game/coach';
import { MissionRunner } from '../src/game/missionRunner';
import { MISSIONS } from '../src/game/missions';

describe('settings', () => {
  test('nothing stored gives the defaults', () => { expect(readSettings(null)).toEqual(DEFAULTS); });
  test('rubbish is replaced value by value', () => {
    expect(readSettings('{oops')).toEqual(DEFAULTS); expect(readSettings('[1]')).toEqual(DEFAULTS); expect(readSettings('null')).toEqual(DEFAULTS);
    expect(readSettings('{"sound":99,"radio":0,"look":0,"quality":"toString","hints":"no","seen":["walk",3]}')).toEqual({ ...DEFAULTS, radio: 0, seen: ['walk'] });
  });
  test('zero is silent and the default is the normal mix', () => { expect(loudness(0)).toBe(0); expect(loudness(DEFAULTS.sound)).toBe(1); });
});

describe('first-time hints', () => {
  const calm: Moment = { inCar: false, nearCar: false, walked: 0, driven: 0, radio: false, talkable: false, liftable: false, mission: 0, busy: true, stars: 0, atDoor: false, stories: false };
  const run = (coach: Coach, m: Moment, seen: string[], seconds: number) => { let last = null; for (let t = 0; t < seconds; t += 0.1) last = coach.update(0.1, m, seen, (id) => seen.push(id)); return last; };
  test('starts with walking and moves on once he has walked', () => {
    const coach = new Coach(), seen: string[] = []; expect(run(coach, calm, seen, 2)?.id).toBe('walk');
    run(coach, { ...calm, walked: 20 }, seen, 0.2); expect(seen).toEqual(['walk']); expect(run(coach, { ...calm, walked: 20, nearCar: true }, seen, 2)?.id).toBe('enter');
  });
  test('each hint goes away by itself and never comes back', () => { const coach = new Coach(), seen: string[] = []; expect(run(coach, calm, seen, 60)).toBeNull(); expect(seen).toEqual(['walk']); });
  test('the police come before everything else', () => { expect(run(new Coach(), { ...calm, stars: 1 }, [], 2)?.id).toBe('police'); });
  test('a hint shows the button of the controller in use', () => { expect(HINTS.find((h) => h.id === 'enter')!.text((k) => (k === 'F' ? 'Y' : k), 'pad')).toContain('Y'); });
});

describe('throwing and toppling in a mission', () => {
  const at = { x: 0, z: 0, at: () => [0, 0] as const }, start = () => { const r = new MissionRunner({ onStep: () => undefined, onComplete: () => undefined, onFail: () => undefined, onVisit: () => undefined }); r.start({ id: 't', title: '', from: 'abboud', brief: '', reward: {}, steps: [{ type: 'throw', metres: 5, text: '' }, { type: 'topple', count: 3, text: '' }] }); return r; };
  test('only a long enough throw counts', () => { const r = start(); r.happened({ type: 'throw', metres: 3 }, at); expect(r.step?.type).toBe('throw'); r.happened({ type: 'throw', metres: 5.2 }, at); expect(r.step?.type).toBe('topple'); });
  test('things knocked over before the step do not count', () => { const r = start(); r.happened({ type: 'topple', count: 9 }, at); r.happened({ type: 'throw', metres: 6 }, at); r.happened({ type: 'topple', count: 2 }, at); expect(r.mission).not.toBeNull(); r.happened({ type: 'topple', count: 1 }, at); expect(r.mission).toBeNull(); });
  test('the new missions are in the story', () => { const ids = MISSIONS.map((m) => m.id); expect(ids).toContain('olympics'); expect(ids).toContain('procession'); expect(new Set(ids).size).toBe(ids.length); });
});
