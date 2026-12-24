import { PAD_NAMES, readPad, steerMenu, type PadState } from './gamepad';

/** Keyboard, mouse and controller. Uses physical key codes so it works on an Arabic keyboard layout. */
export class Input {
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  lookX = 0; lookY = 0; zoom = 0;
  /** The controller was touched last, so hints show its buttons. */
  usingPad = false;
  private pad: PadState | null = null;
  private padCodes = new Set<string>(); private padButtons = new Set<number>();
  constructor(target: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.isTrusted) this.usingPad = false; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.pressed.add(e.code); this.held.add(e.code); });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    target.addEventListener('click', () => { if (!document.pointerLockElement) target.requestPointerLock()?.catch?.(() => undefined); });
    let dragging = false;
    target.addEventListener('pointerdown', (e) => { dragging = true; if (document.pointerLockElement === target) this.pressed.add(`Mouse${e.button}`); this.held.add(`Mouse${e.button}`); });
    addEventListener('pointerup', (e) => { dragging = false; this.held.delete(`Mouse${e.button}`); });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointermove', (e) => { if (document.pointerLockElement === target || dragging) { this.lookX += e.movementX; this.lookY += e.movementY; } });
    target.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); }, { passive: true });
  }
  /** Reads the controller once per frame, before anything asks for input. */
  poll(driving: boolean): void {
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (!pad) { this.pad = null; return; }
    const now = new Set(pad.buttons.flatMap((b, i) => (b.pressed ? [i] : []))), read = readPad(pad, driving), inMenu = steerMenu(pad, (b) => now.has(b) && !this.padButtons.has(b));
    if (read.used) this.usingPad = true;
    if (!inMenu) { for (const c of read.held) if (!this.padCodes.has(c)) this.pressed.add(c); this.lookX += read.lookX; this.lookY += read.lookY; }
    this.pad = inMenu ? null : read; this.padCodes = read.held; this.padButtons = now;
  }
  /** What to call a key in an on-screen hint. */
  name(key: string): string { return this.usingPad ? PAD_NAMES[key] ?? key : key; }
  rumble(strength: number): void {
    if (!this.usingPad) return;
    const motor = navigator.getGamepads?.().find((p) => p?.connected)?.vibrationActuator;
    void motor?.playEffect('dual-rumble', { duration: 160, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.6) }).catch(() => undefined); // some controllers have no motors
  }
  down(...codes: string[]) { return codes.some((c) => this.held.has(c) || this.pad?.held.has(c) || (c === 'KeyS' && (this.pad?.drive ?? 0) < -0.2)); }
  hit(code: string) { return this.pressed.has(code); }
  axis(neg: string[], pos: string[]) {
    const held = (codes: string[]) => Number(codes.some((c) => this.held.has(c)));
    return held(pos) - held(neg) || (pos.includes('KeyD') ? this.pad?.steer : pos.includes('KeyW') ? this.pad?.drive : 0) || 0;
  }
  endFrame() { this.pressed.clear(); this.lookX = this.lookY = this.zoom = 0; }
}
