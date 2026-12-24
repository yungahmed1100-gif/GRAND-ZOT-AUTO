import { describe, expect, test } from 'vitest';
import { MISSIONS, type Step } from '../src/game/missions';
import { countSteps, distanceText, nextStep, Nudge, reach, type Scene } from '../src/game/nextStep';
import { TALES } from '../src/game/tales';

const scene = (o: Partial<Scene> = {}): Scene => ({ key: (k) => k, inCar: true, rightCar: true, speed: 10, away: 300, radius: 9, car: null, mustLeave: false, ready: false, holding: null, searching: false, fighting: false, ...o });
const onFoot = (o: Partial<Scene> = {}) => scene({ inCar: false, rightCar: false, speed: 0, radius: 5, car: { name: 'الإيكو', away: 100, callable: true }, ...o });
const all = [...MISSIONS, ...TALES.flatMap((t) => t.chapters)], doing = all.flatMap((m) => m.steps).filter((s) => !['say', 'choose', 'quiz'].includes(s.type));
const drive: Step = { type: 'goto', place: 'karak', text: '', needsCar: true };

describe('what to do next', () => {
  test('every step of every mission and story has an instruction, wherever he is', () => {
    const scenes = [scene(), scene({ away: 5 }), scene({ away: 5, speed: 0 }), scene({ rightCar: false, away: 10 }), onFoot(), onFoot({ away: 3 }), onFoot({ ready: true, away: 1 }), onFoot({ mustLeave: true }), onFoot({ car: { name: 'الإيكو', away: 2, callable: false } })];
    for (const step of doing) for (const s of scenes) expect(nextStep(step, s)?.text.length, step.type).toBeGreaterThan(5);
  });
  test('arriving too fast says to brake', () => { expect(nextStep(drive, scene({ away: 4, speed: 12 }))).toMatchObject({ warn: true }); expect(nextStep(drive, scene({ away: 4, speed: 12 }))!.text).toContain('بريك'); });
  test('on foot, a step that needs the car leads to the car first', () => {
    expect(nextStep(drive, onFoot({ away: 2 }))!.text).toContain('T');
    expect(nextStep(drive, onFoot({ car: { name: 'الإيكو', away: 20, callable: true } }))!.text).toContain('امشي');
    expect(nextStep(drive, onFoot({ car: { name: 'الإيكو', away: 2, callable: true } }))!.text).toBe('اضغط F واركب');
  });
  test('T is never offered where it does nothing', () => { for (const away of [2, 100, 900]) expect(reach(onFoot({ away, car: { name: 'الإيكو', away: 500, callable: false } }), true).text).not.toContain('T'); });
  test('the wrong car is named as the problem', () => { expect(nextStep(drive, scene({ rightCar: false }))).toMatchObject({ warn: true }); });
  test('in a room he is sent to the door first', () => { expect(nextStep(drive, onFoot({ mustLeave: true }))!.text).toContain('الباب'); });
  test('E is offered as the next key only when it works', () => { const door: Step = { type: 'enter', room: 'hostel', text: '' }; expect(nextStep(door, onFoot({ away: 1, ready: true }))!.text).toBe('اضغط E وادخل'); expect(nextStep(door, onFoot({ away: 8 }))!.text).toContain('قرّب'); });
});
describe('step count', () => {
  test('never passes its total and ends on it, whatever he chooses', () => {
    for (const m of all) {
      const options = m.steps.flatMap((s) => (s.type === 'choose' ? s.options.map((o) => o.id) : []));
      for (const choice of options.length ? options : ['']) { const last = m.steps.map((s, i) => ({ s, i })).filter(({ s }) => doing.includes(s) && (!s.when || s.when === choice)).at(-1); if (!last) continue; const c = countSteps(m.steps, last.i, [choice]); expect(c.at, m.id).toBe(c.of); }
      m.steps.forEach((_, i) => { const c = countSteps(m.steps, i, []); expect(c.at).toBeLessThanOrEqual(c.of); });
    }
  });
});
test('distances are short to read', () => { expect(distanceText(47.4)).toBe('٤٧ م'); expect(distanceText(456)).toBe('٤٦٠ م'); expect(distanceText(1240)).toBe('١٫٢ كم'); });
test('the nudge comes only after a while without getting closer', () => {
  const n = new Nudge(); expect(n.update(1, 'a', 100)).toBe(false); let shown = false; for (let i = 0; i < 30; i++) shown = n.update(1, 'a', 100) || shown; expect(shown).toBe(true);
  expect(n.update(1, 'a', 90)).toBe(false); let moving = false; for (let i = 0; i < 40; i++) moving = n.update(1, 'a', 85 - i * 5) || moving; expect(moving).toBe(false);
});
