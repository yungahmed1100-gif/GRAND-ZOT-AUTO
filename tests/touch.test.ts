import { describe, expect, test } from 'vitest';
import { TOUCH_NAMES, thumb, touchKeys, type Around } from '../src/core/touch';
import { FEATURES, readSettings, suggestQuality } from '../src/core/settings';
import { fightKeys } from '../src/game/nextStep';

const street: Around = { scene: 'foot', act: false, nearCar: false, lift: false, sit: false };
describe('thumb stick', () => {
  test('a resting thumb does nothing', () => { expect(thumb(3, -4)).toEqual({ steer: 0, drive: 0, full: false }); });
  test('up is forward and right is right', () => { const t = thumb(0, -40); expect(t.drive).toBeGreaterThan(0.5); expect(t.steer).toBe(0); expect(thumb(40, 0).steer).toBeGreaterThan(0.5); });
  test('never passes full, and only a full push runs', () => { const far = thumb(300, -300); expect(Math.hypot(far.steer, far.drive)).toBeCloseTo(1); expect(far.full).toBe(true); expect(thumb(0, -30).full).toBe(false); });
});
describe('touch buttons', () => {
  test('on foot only what can be done now is offered', () => {
    expect(touchKeys(street)).not.toContain('KeyE'); expect(touchKeys({ ...street, act: true })).toContain('KeyE');
    expect(touchKeys({ ...street, nearCar: true })).toContain('KeyF'); expect(touchKeys({ ...street, nearCar: true })).not.toContain('KeyT');
  });
  test('the car has pedals, a handbrake and a way out', () => { expect(touchKeys({ ...street, scene: 'car' })).toEqual(expect.arrayContaining(['KeyW', 'KeyS', 'Space', 'KeyF'])); });
  test('a fight has only fighting', () => { expect(touchKeys({ ...street, scene: 'fight', act: true })).toEqual(['KeyJ', 'KeyK', 'KeyQ']); });
  test('the way into the menu is there on foot and in the car', () => { for (const scene of ['foot', 'car'] as const) expect(touchKeys({ ...street, scene })).toContain('Escape'); });
  test('every key an instruction can name has a touch name', () => { for (const k of ['E', 'F', 'G', 'C', 'P', 'R', 'T', 'J', 'K', 'Q', 'Space']) expect(TOUCH_NAMES[k]).toMatch(/^«.+»$/); });
  test('fight instructions do not say every word twice', () => { expect(fightKeys((k) => TOUCH_NAMES[k])).toBe('«لكمة»، «صدّة»، «تفادي»'); expect(fightKeys((k) => k)).toContain('J لكمة'); });
});
describe('picture quality', () => {
  test('phones start light, tablets in the middle, laptops high', () => {
    expect(suggestQuality({ coarse: true, shortSide: 390 })).toBe('low'); expect(suggestQuality({ coarse: true, shortSide: 820 })).toBe('medium');
    expect(suggestQuality({ coarse: false, shortSide: 900 })).toBe('high'); expect(suggestQuality({ coarse: false, shortSide: 900, memory: 4 })).toBe('medium');
  });
  test('a stored choice beats the suggestion', () => { expect(readSettings('{"quality":"high"}', 'low').quality).toBe('high'); expect(readSettings(null, 'low').quality).toBe('low'); });
  test('each step down asks for less', () => { const { high, medium, low } = FEATURES; for (const k of ['ratio', 'scale', 'msaa', 'shadowMap', 'shadowSpan', 'reach'] as const) { expect(medium[k]).toBeLessThanOrEqual(high[k]); expect(low[k]).toBeLessThanOrEqual(medium[k]); } });
});
