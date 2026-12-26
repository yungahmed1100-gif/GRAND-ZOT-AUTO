import { describe, expect, test } from 'vitest';
import { Glance, readingTime } from '../src/core/reading';
import { featuresOf, readSettings, suggestQuality } from '../src/core/settings';
import { RenderScale } from '../src/game/renderScale';

const LONG = 'تبع الخط الوردي لين الدائرة وبعدها وقّف داخلها وانتظر الشباب يركبون معك';
const run = (g: Glance, seconds: number, text: string) => { let open = false; for (let t = 0; t < seconds; t += 0.1) open = g.update(0.1, text); return open; };
describe('instructions', () => {
  test('longer ones stay longer, within limits', () => { expect(readingTime(LONG)).toBeGreaterThan(readingTime('اركب السيارة')); expect(readingTime('')).toBe(3); expect(readingTime(LONG.repeat(20))).toBe(11); });
  test('close by themselves once read, and open again for something new', () => { const g = new Glance(); expect(g.update(0, LONG)).toBe(true); expect(run(g, readingTime(LONG) - 0.5, LONG)).toBe(true); expect(run(g, 1, LONG)).toBe(false); expect(g.update(0.1, 'اضغط «السيارة» وانزل')).toBe(true); });
  test('wait while the game stands still', () => { const g = new Glance(); g.update(0, LONG); for (let i = 0; i < 999; i++) g.update(0, LONG); expect(g.update(0, LONG)).toBe(true); });
  test('do not come back for a changed number or a moment later', () => { const g = new Glance(); run(g, 12, 'باقي ٣ من ٥'); expect(g.update(0.1, 'باقي ٢ من ٥')).toBe(false); run(g, 12, LONG); expect(g.update(0.1, 'باقي ٢ من ٥')).toBe(false); });
  test('a warning comes back every time he does it wrong', () => { const g = new Glance(); g.update(0.1, 'خفف!', true); run(g, 12, LONG); expect(g.update(0.1, 'خفف!', true)).toBe(true); });
  test('a tap opens and closes them', () => { const g = new Glance(); run(g, 12, LONG); g.toggle(LONG); expect(g.update(0.1, LONG)).toBe(true); g.toggle(LONG); expect(g.update(0.1, LONG)).toBe(false); });
});
describe('iPhones', () => {
  const iphone = { coarse: true, shortSide: 390, iphone: true }, other = { coarse: true, shortSide: 390 };
  test('get a better picture than unknown phones', () => { expect(suggestQuality(iphone)).toBe('medium'); expect(suggestQuality(other)).toBe('low'); });
  test('draw finer than a laptop does, because their pixels are finer', () => { expect(featuresOf('medium', iphone).ratio).toBeGreaterThan(featuresOf('medium', { coarse: false, shortSide: 900 }).ratio); });
  test('leave the light picture nobody chose, but keep a choice', () => {
    expect(readSettings('{"quality":"low"}', 'medium', true).quality).toBe('medium'); expect(readSettings('{"quality":"low","picked":true}', 'medium', true).quality).toBe('low'); expect(readSettings('{"quality":"low"}', 'high').quality).toBe('low');
  });
  test('too slow even at 30 frames asks for a lighter picture', () => {
    const feed = (ms: number, seconds: number, r: RenderScale) => { for (let t = 0; t < seconds; t += ms / 1000) r.sample(ms / 1000); return r; };
    expect(feed(60, 40, new RenderScale(true)).struggling).toBe(true); const fine = feed(28, 20, new RenderScale(true)); expect(fine.halved).toBe(true); expect(feed(33.4, 30, fine).struggling).toBe(false);
  });
});
