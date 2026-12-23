import { describe, expect, test } from 'vitest';
import { RenderScale } from '../src/game/renderScale';

const run = (s: RenderScale, seconds: number, fps: number) => { for (let t = 0; t < seconds; t += 1 / fps) s.sample(1 / fps); };
describe('automatic resolution', () => {
  test('stays full at 60 frames per second', () => { const s = new RenderScale(); run(s, 30, 60); expect(s.value).toBe(1); });
  test('drops when frames run late, but never below 85%', () => { const s = new RenderScale(); run(s, 60, 30); expect(s.value).toBe(0.85); });
  test('comes back after a steady run', () => { const s = new RenderScale(); run(s, 60, 30); run(s, 60, 60); expect(s.value).toBe(1); });
  test('ignores one long pause', () => { const s = new RenderScale(); s.sample(3); run(s, 3, 60); expect(s.value).toBe(1); });
});
