import { describe, expect, it } from 'vitest';
import { Fight, type FightEvent, type FightInput } from '../src/game/fight';

const IDLE: FightInput = { punch: false, block: false, dodge: false }, foe = { health: 60, pace: 1.5, power: 12, skill: 0 };
const play = (f: Fight, seconds: number, input: (t: number, f: Fight) => FightInput, distance = 1.2) => { const events: FightEvent[] = []; for (let t = 0; t < seconds; t += 1 / 60) events.push(...f.update(1 / 60, input(t, f), distance, true)); return events; };

describe('fist fight', () => {
  it('is won by punching', () => { const f = new Fight({ ...foe, pace: 99 }, () => 0.5); expect(play(f, 10, () => ({ ...IDLE, punch: true })).at(-1)).toEqual({ type: 'over', winner: 'player' }); expect(f.pose('foe').move).toBe('yield'); });
  it('is lost by standing still', () => { expect(play(new Fight(foe, () => 0.5), 60, () => IDLE).at(-1)).toEqual({ type: 'over', winner: 'foe' }); });
  it('hurts far less behind a guard', () => {
    const left = (block: boolean) => { const f = new Fight(foe, () => 0.5); play(f, 8, () => ({ ...IDLE, block })); return f.playerHealth; };
    expect(1 - left(true)).toBeLessThan((1 - left(false)) / 3); expect(left(false)).toBeLessThan(1);
  });
  it('misses somebody who dodges in time', () => { const f = new Fight(foe, () => 0.5); play(f, 8, (_, g) => ({ ...IDLE, dodge: g.pose('foe').move.startsWith('punch') && g.pose('foe').t > 0.4 })); expect(f.playerHealth).toBe(1); });
  it('reaches nobody from far away', () => { const f = new Fight(foe, () => 0.5); play(f, 5, () => ({ ...IDLE, punch: true }), 4); expect(f.foeHealth).toBe(1); expect(f.playerHealth).toBe(1); });
  it('makes every third quick punch a heavy one', () => { const f = new Fight({ ...foe, health: 500, pace: 99 }, () => 0.9); const hits = play(f, 2.6, () => ({ ...IDLE, punch: true })).filter((e) => e.type === 'hit'); expect(hits.slice(0, 3).map((e) => 'heavy' in e && e.heavy)).toEqual([false, false, true]); });
});
