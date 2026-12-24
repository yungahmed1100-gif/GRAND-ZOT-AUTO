import { NAMES } from '../game/cast';
import type { Line } from '../game/missions';
import { arabicNumber, el } from './dom';

export interface Choice { label: string; note?: string; disabled?: boolean }

/** Keys are ignored briefly so the press that opened a dialog cannot also answer it. */
const KEY_DELAY = 120;

/** Conversations and choice menus. While one is open, `open` is true and the game ignores movement. */
export class Dialog {
  readonly root = el('div', 'dialog-layer');
  open = false;
  constructor(private readonly onBlip: () => void) { this.root.hidden = true; }

  async talk(lines: readonly Line[], onLine?: (l: Line) => void) { for (const l of lines) { const [who, text] = l; onLine?.(l); await this.line(NAMES[who], text, who === 'haidozo'); } }

  line(name: string, text: string, self = false) {
    return new Promise<void>((resolve) => {
      const next = el('button', 'next', 'كمّل ⏎'), card = el('div', `talk ${self ? 'self' : ''}`, el('h3', '', name), el('p', '', text), next);
      this.mount(card, next); this.onBlip();
      const done = () => { clearTimeout(arm); removeEventListener('keydown', key, true); this.unmount(); resolve(); };
      const key = (e: KeyboardEvent) => { if (['KeyE', 'Enter', 'Space'].includes(e.code) && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); done(); } }; // or the same press would start the talk again
      next.addEventListener('click', done); const arm = setTimeout(() => addEventListener('keydown', key, true), KEY_DELAY);
    });
  }
  /** Resolves with the chosen index, or -1 when dismissed. */
  choose(title: string, body: string, choices: readonly Choice[], dismissible = true) {
    return new Promise<number>((resolve) => {
      const done = (i: number) => { clearTimeout(arm); removeEventListener('keydown', key, true); this.unmount(); resolve(i); };
      const buttons = choices.map((c, i) => { const b = el('button', 'choice', el('kbd', '', arabicNumber(i + 1)), el('span', '', c.label), c.note ? el('small', '', c.note) : null); b.disabled = Boolean(c.disabled); b.addEventListener('click', () => done(i)); return b; });
      // Always something to press, even when he can afford nothing: a controller only reaches buttons.
      const leave = dismissible ? el('button', 'leave', 'خلاص، بمشي', el('small', '', 'Esc')) : null; leave?.addEventListener('click', () => done(-1));
      const key = (e: KeyboardEvent) => { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n && choices[+n[1] - 1] && !choices[+n[1] - 1].disabled) done(+n[1] - 1); else if (e.code === 'Escape' && dismissible) { e.stopImmediatePropagation(); done(-1); } };
      this.mount(el('div', 'menu-card', el('h3', '', title), el('p', '', body), el('div', 'choices', ...buttons), leave), buttons.find((b) => !b.disabled) ?? leave ?? undefined);
      this.onBlip(); const arm = setTimeout(() => addEventListener('keydown', key, true), KEY_DELAY);
    });
  }
  private mount(card: HTMLElement, focus?: HTMLElement) { card.setAttribute('role', 'dialog'); this.root.replaceChildren(card); this.root.hidden = false; this.open = true; document.exitPointerLock?.(); focus?.focus({ preventScroll: true }); }
  private unmount() { this.root.hidden = true; this.root.replaceChildren(); this.open = false; }
}
