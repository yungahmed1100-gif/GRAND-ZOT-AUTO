import { describe, expect, it } from 'vitest';
import { inbox } from '../src/game/contacts';
import { POSTS_KEPT, publish, type Moment } from '../src/game/social';
import { applyReward, newGame, recordMoney } from '../src/game/state';

describe('video feed', () => {
  it('puts the newest post on top and brings followers', () => { const s = publish(publish(newGame(), 'drift'), 'busted'); expect(s.posts.map((p) => p.moment)).toEqual(['busted', 'drift']); expect(s.posts[0].id).toBeGreaterThan(s.posts[1].id); expect(s.followers).toBeGreaterThan(newGame().followers); });
  it('keeps only the latest posts', () => { let s = newGame(); for (let i = 0; i < 40; i++) s = publish(s, 'photo'); expect(s.posts).toHaveLength(POSTS_KEPT); expect(new Set(s.posts.map((p) => p.id)).size).toBe(POSTS_KEPT); });
  it('never repeats a caption or a comment straight away', () => { for (const m of ['drift', 'escape', 'crash', 'mission'] as Moment[]) { const s = publish(publish(newGame(), m), m), [a, b] = s.posts; expect(a.caption).not.toBe(b.caption); expect(a.comments[0]).not.toEqual(a.comments[1]); } });
});
describe('messages', () => {
  it('always point to the next mission until the story ends', () => { expect(inbox(newGame())[0].action?.effect).toBe('mission'); expect(inbox({ ...newGame(), mission: 99 }).some((m) => m.action?.effect === 'mission')).toBe(false); });
  it('remind him of a loan only while he owes it', () => { const nags = (debt: number) => inbox({ ...newGame(), debt }).filter((m) => m.from === 'ابو فرح').length; expect(nags(0)).toBe(0); expect(nags(2)).toBe(1); });
});
describe('bank', () => {
  it('lists what came in and went out', () => { const a = newGame(), b = recordMoney(a, applyReward(a, { money: 4 })); expect(b.ledger[0].amount).toBe(4); expect(recordMoney(b, b).ledger).toHaveLength(1); });
});
