import { describe, expect, test } from 'vitest';
import { RenderScale } from '../src/game/renderScale';

const run = (s: RenderScale, seconds: number, fps: number) => { for (let t = 0; t < seconds; t += 1 / fps) s.sample(1 / fps); };
describe('automatic resolution', () => {
  test('stays full at 60 frames per second', () => { const s = new RenderScale(); run(s, 30, 60); expect(s.value).toBe(1); });
  test('drops when frames run late, but never below 85%', () => { const s = new RenderScale(); run(s, 60, 30); expect(s.value).toBe(0.85); });
  test('comes back after a steady run', () => { const s = new RenderScale(); run(s, 60, 30); run(s, 60, 60); expect(s.value).toBe(1); });
  test('a weak device settles for an even 30 frames a second', () => {
    const s = new RenderScale(true); run(s, 60, 40); expect(s.halved).toBe(true); expect(s.value).toBe(0.9);
    let drawn = 0, since = 0; for (let i = 0; i < 120; i++) { since += 1 / 60; if (s.due(since)) { drawn++; since = 0; } } expect(drawn).toBe(60);
  });
  test('a laptop never halves its frames', () => { const s = new RenderScale(); run(s, 60, 25); expect(s.halved).toBe(false); expect(s.due(0.001)).toBe(true); });
  test('ignores one long pause', () => { const s = new RenderScale(); s.sample(3); run(s, 3, 60); expect(s.value).toBe(1); });
});
