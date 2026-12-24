import { clamp } from './math';

/** Buttons of a standard controller, and the key each one stands for. */
const BUTTONS: readonly (readonly [button: number, codes: readonly string[]])[] = [
  [0, ['Space']], [1, ['KeyQ']], [2, ['KeyE', 'KeyJ']], [3, ['KeyF']], [4, ['KeyK']], [5, ['KeyH']], [8, ['KeyM']], [9, ['Escape']], [10, ['ShiftLeft']], [12, ['KeyP']], [11, ['KeyC']], [13, ['KeyT']], [14, ['KeyG']], [15, ['KeyR']],
];
/** What the on-screen hints call a key while a controller is in use. */
export const PAD_NAMES: Readonly<Record<string, string>> = { E: 'X', F: 'Y', G: '◀', C: 'R3', P: '▲', R: '▶', T: '▼', J: 'X', K: 'LB', Q: 'B', Space: 'A' };
const DEAD = 0.16, LOOK = 15, LT = 6, RT = 7;
export interface PadState { held: Set<string>; steer: number; drive: number; lookX: number; lookY: number; /** Anything touched at all. */ used: boolean }

/** Ignores a stick that rests slightly off centre, and makes small movements fine. */
export const stick = (v: number): number => { const m = Math.abs(v); return m < DEAD ? 0 : Math.sign(v) * clamp((m - DEAD) / (1 - DEAD), 0, 1) ** 1.6; };

/** Translates one reading of a controller. In a car the triggers are the pedals; on foot the left stick walks. */
export function readPad(pad: Pick<Gamepad, 'axes' | 'buttons'>, driving: boolean): PadState {
  const [x = 0, y = 0, rx = 0, ry = 0] = pad.axes, held = new Set(BUTTONS.filter(([b]) => pad.buttons[b]?.pressed).flatMap(([, codes]) => codes));
  const pedal = (pad.buttons[RT]?.value ?? 0) - (pad.buttons[LT]?.value ?? 0), drive = driving ? pedal : -stick(y);
  const state = { held, steer: stick(x), drive: Math.abs(drive) < 0.05 ? 0 : drive, lookX: stick(rx) * LOOK, lookY: stick(ry) * LOOK * 0.7 };
  return { ...state, used: held.size > 0 || Boolean(state.steer || state.drive || state.lookX || state.lookY) };
}

/** Moves through whatever buttons are on screen: the d-pad picks, A presses, B leaves. Returns false when no menu is open. */
export function steerMenu(pad: Pick<Gamepad, 'axes' | 'buttons'>, fresh: (button: number) => boolean): boolean {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('#ui button:not(:disabled)')].filter((b) => b.offsetParent !== null);
  if (!buttons.length) return false;
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement), move = Number(fresh(13)) + Number(fresh(14)) - Number(fresh(12)) - Number(fresh(15));
  if (move || at < 0) buttons[at < 0 ? 0 : clamp(at + move, 0, buttons.length - 1)].focus();
  else if (fresh(0)) buttons[at].click();
  else if (fresh(1) || fresh(9)) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
  return pad.buttons.length > 0;
}
