import { describe, expect, test } from 'vitest';
import { nextScene, pause, SCENES } from '../src/game/streetScenes';

describe('street surprises', () => {
  test('every scene comes once before any returns, and never twice in a row', () => {
    for (let run = 0; run < 300; run++) {
      let seen: string[] = []; const order: string[] = [];
      for (let i = 0; i < SCENES.length * 3; i++) { const n = nextScene(seen); seen = n.seen; order.push(n.scene.id); }
      expect(new Set(order.slice(0, SCENES.length)).size).toBe(SCENES.length); order.forEach((id, i) => { if (i) expect(id).not.toBe(order[i - 1]); });
    }
  });
  test('a second meeting comes only after the first, and then replaces it', () => {
    const later = SCENES.filter((s) => s.after); expect(later.length).toBe(6);
    for (const s of later) { const first = SCENES.find((f) => f.id === s.after)!; expect(first.who).toBe(s.who); expect(first.look).toEqual(s.look); }
    for (let run = 0; run < 40; run++) { let seen: string[] = []; for (let i = 0; i < 40; i++) { const n = nextScene(seen); if (n.scene.after) expect(seen).toContain(n.scene.after); seen = n.seen; } }
    for (let i = 0; i < 200; i++) expect(nextScene([], Math.random, ['sign']).scene.id).not.toBe('sign');
  });
  test('there is always time to breathe in between', () => { for (let i = 0; i < 50; i++) expect(pause()).toBeGreaterThanOrEqual(60); });
  test('nobody without money is stuck, and pay stays modest', () => {
    for (const s of SCENES) { if (s.kind === 'talk') { expect(s.answers.length).toBe(3); expect(s.answers.some((a) => (a.money ?? 0) >= 0)).toBe(true); for (const a of s.answers) expect(a.money ?? 0).toBeLessThanOrEqual(3); } else expect(s.money).toBeLessThanOrEqual(5); }
  });
  test('texts use Arabic-Indic digits and no dashes', () => { expect(JSON.stringify(SCENES.map(({ look: _, ...s }) => ({ ...s, id: '', color: '', money: null, rep: null, answers: s.kind === 'talk' ? s.answers.map((a) => [a.label, a.reply, a.twist?.reply]) : null })))).not.toMatch(/[0-9—–]/); });
});
