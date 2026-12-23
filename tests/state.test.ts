import { describe, expect, test } from 'vitest';
import { ACHIEVEMENTS, DALLAH_COUNT, newlyEarned } from '../src/game/achievements';
import { MISSIONS } from '../src/game/missions';
import { addUnique, applyReward, bestStat, buyUpgrade, carSpec, formatHour, lectureStatus, MAX_LEVEL, newGame, UPGRADE_COST } from '../src/game/state';

describe('progress', () => {
  test('rewards stay inside their limits and never mutate the old state', () => {
    const before = newGame(), after = applyReward(before, { money: -99, gpa: 9, rep: 500, attendance: 500 });
    expect(after).toMatchObject({ money: 0, gpa: 4, rep: 100, attendance: 100 });
    expect(before).toEqual(newGame());
  });
  test('addUnique ignores repeats and bestStat only goes up', () => {
    const s = addUnique(newGame(), 'visited', 'falaj');
    expect(addUnique(s, 'visited', 'falaj')).toBe(s);
    const fast = bestStat(s, 'topKmh', 90);
    expect(bestStat(fast, 'topKmh', 80)).toBe(fast);
  });
});

describe('workshop', () => {
  test('refuses when broke or already maxed', () => {
    expect(buyUpgrade({ ...newGame(), money: UPGRADE_COST[0] - 1 }, 'engine')).toBeNull();
    expect(buyUpgrade({ ...newGame(), money: 999, upgrades: { engine: MAX_LEVEL, tyres: 0, brakes: 0 } }, 'engine')).toBeNull();
  });
  test('charges the price and makes the car better', () => {
    const s = buyUpgrade({ ...newGame(), money: 20 }, 'engine')!;
    expect(s.money).toBe(20 - UPGRADE_COST[0]);
    expect(carSpec(s.upgrades).topSpeed).toBeGreaterThan(carSpec(newGame().upgrades).topSpeed);
  });
});

describe('lectures', () => {
  const at = (hour: number, attended: string[] = []) => lectureStatus({ hour, day: 1, attended });
  test.each([[6.5, 'closed'], [7.5, 'onTime'], [8.3, 'onTime'], [8.6, 'late'], [9.2, 'onTime'], [14.9, 'late'], [16, 'closed']])('at %s the door is %s', (hour, want) => expect(at(hour)).toBe(want));
  test('only one lecture a day counts', () => expect(at(8, ['day1'])).toBe('done'));
});

describe('achievements', () => {
  test('ids are unique and a new game has earned nothing', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(newlyEarned(newGame())).toEqual([]);
  });
  test('graduating needs every mission', () => {
    const ids = (mission: number) => newlyEarned({ ...newGame(), mission }).map((a) => a.id);
    expect(ids(MISSIONS.length)).toContain('graduate');
    expect(ids(MISSIONS.length - 1)).not.toContain('graduate');
  });
  test('all dallahs count, and an earned one is not handed out twice', () => {
    const s = { ...newGame(), dallahs: Array.from({ length: DALLAH_COUNT }, (_, i) => i) };
    expect(newlyEarned(s).map((a) => a.id)).toEqual(['dallah-1', 'dallah-all']);
    expect(newlyEarned({ ...s, achievements: ['dallah-1', 'dallah-all'] })).toEqual([]);
  });
});
test('clock formatting', () => expect([formatHour(7.5), formatHour(23.99)]).toEqual(['07:30', '23:59']));
