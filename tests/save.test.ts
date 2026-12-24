import { afterEach, describe, expect, test, vi } from 'vitest';
import { MISSIONS } from '../src/game/missions';
import { load, newGame, OWN_PAINT } from '../src/game/state';

const open = (saved: unknown) => { vi.stubGlobal('localStorage', { getItem: () => (typeof saved === 'string' ? saved : JSON.stringify(saved)) }); return load(); };
afterEach(() => { vi.unstubAllGlobals(); });

describe('opening a save', () => {
  test('a good save comes back exactly as it was', () => {
    const s = { ...newGame(), money: 12.5, visited: ['falaj'], dallahs: [3], tales: { tannah: { part: 1, choices: ['tell'], at: 30 } }, ledger: [{ amount: -2, day: 1, hour: 9 }] };
    expect(open(s)).toEqual(s);
  });
  test('one broken value is replaced and the rest is kept', () => {
    const s = open({ ...newGame(), money: null, gpa: 'high', day: 6, visited: ['falaj', 7, null], stats: { ...newGame().stats, driven: null, fares: 4 } });
    expect(s).toMatchObject({ money: newGame().money, gpa: newGame().gpa, day: 6, visited: ['falaj'] });
    expect(s!.stats.driven).toBe(0); expect(s!.stats.fares).toBe(4);
  });
  test('every field may be missing or nonsense without stopping the game', () => {
    for (const key of Object.keys(newGame()).filter((k) => k !== 'version')) for (const junk of [undefined, null, 'x', -1, 1e9, [], {}, [null], { a: 1 }]) {
      const s = open({ ...newGame(), [key]: junk }); expect(s, key).not.toBeNull();
      expect(Number.isFinite(s!.money + s!.gpa + s!.hour + s!.day + s!.followers + s!.debt + s!.stats.driven), key).toBe(true); expect(s!.mission).toBeLessThanOrEqual(MISSIONS.length); expect(s!.mission).toBeGreaterThanOrEqual(0); expect(typeof s!.paint).toBe('string');
    }
  });
  test('a save from before the stories, the garage and the hostel still opens', () => {
    const { tales, garage, hostel, ledger, posts, debt, paint, ...old } = newGame(); void [tales, garage, hostel, ledger, posts, debt, paint];
    expect(open({ ...old, day: 4 })).toMatchObject({ day: 4, tales: {}, garage: [], hostel: [], debt: 0, paint: OWN_PAINT });
  });
  test('text that is not a save starts fresh', () => { for (const t of ['', 'null', '3', '[]', '{"version":9}']) expect(open(t)).toBeNull(); });
});
