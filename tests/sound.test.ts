import { describe, expect, it } from 'vitest';
import { readPad, stick } from '../src/core/gamepad';
import { melody, STATIONS } from '../src/core/radioScore';

describe('radio', () => {
  it('every station plays all through its song, in its own scale', () => {
    for (const s of STATIONS) { let quiet = 0; for (let i = 0; i < s.steps; i++) { const notes = s.play(i); quiet = notes.length ? 0 : quiet + 1; expect(quiet).toBeLessThan(8); for (const n of notes) if (!['dum', 'tak', 'kick', 'snare', 'hat'].includes(n.voice)) expect(s.scale).toContain(((n.pitch % 12) + 12) % 12); } }
  });
  it('never gets too loud at once', () => { for (const s of STATIONS) for (let i = 0; i < s.steps; i++) expect(s.play(i).reduce((v, n) => v + n.volume, 0)).toBeLessThan(2); });
  it('holds a note for as long as the hyphens last', () => { expect(melody('a--b', 0, [0, 2], 'oud', 1)[0].length).toBe(3); expect(melody('a--b', 1, [0, 2], 'oud', 1)).toEqual([]); });
  it('has something to say on every station', () => { for (const s of STATIONS) expect(new Set(s.talk).size).toBeGreaterThan(2); });
});
describe('controller', () => {
  const pad = (axes: number[], pressed: Record<number, number> = {}) => ({ axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: (pressed[i] ?? 0) > 0.5, touched: false, value: pressed[i] ?? 0 })) });
  it('ignores a resting stick and reaches full strength', () => { expect(stick(0.1)).toBe(0); expect(stick(1)).toBe(1); expect(stick(-1)).toBe(-1); expect(readPad(pad([0.05, -0.08, 0, 0.1]), false).used).toBe(false); });
  it('uses triggers as pedals in a car and the stick on foot', () => { const p = pad([0, -1, 0, 0], { 7: 0.6 }); expect(readPad(p, true).drive).toBeCloseTo(0.6); expect(readPad(p, false).drive).toBe(1); });
  it('maps buttons to the same keys the keyboard uses', () => { expect([...readPad(pad([0, 0, 0, 0], { 3: 1, 0: 1 }), false).held].sort()).toEqual(['KeyF', 'Space']); });
});
