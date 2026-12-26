import { PAD_NAMES, readPad, steerMenu, type PadState } from './gamepad';
import { TOUCH_NAMES, isTouchDevice, type Thumb } from './touch';

export type Device = 'keys' | 'pad' | 'touch';

/** Keyboard, mouse, controller and touch. Uses physical key codes so it works on an Arabic keyboard layout. */
export class Input {
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  lookX = 0; lookY = 0; zoom = 0;
  /** The controller was touched last, so hints show its buttons. */
  usingPad = false;
  /** Played with fingers: known from the device at first, then from whatever was used last. */
  usingTouch = isTouchDevice();
  private thumb: Thumb = { steer: 0, drive: 0, full: false };
  private readonly fingers = new Set<string>();
  /** In a car the pedals are buttons, so the stick only steers. */
  private driving = false;
  private pad: PadState | null = null;
  private padCodes = new Set<string>(); private padButtons = new Set<number>();
  constructor(target: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.isTrusted) this.usingPad = this.usingTouch = false; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.pressed.add(e.code); this.held.add(e.code); });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('pointerdown', (e) => { this.usingTouch = e.pointerType === 'touch'; if (this.usingTouch) this.usingPad = false; }, true);
    target.addEventListener('click', () => { if (!this.usingTouch && !document.pointerLockElement) target.requestPointerLock()?.catch?.(() => undefined); });
    let dragging = false;
    target.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; dragging = true; if (document.pointerLockElement === target) this.pressed.add(`Mouse${e.button}`); this.held.add(`Mouse${e.button}`); });
    addEventListener('pointerup', (e) => { dragging = false; this.held.delete(`Mouse${e.button}`); });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointermove', (e) => { if (document.pointerLockElement === target || dragging) { this.lookX += e.movementX; this.lookY += e.movementY; } });
    target.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); }, { passive: true });
  }
  /** Reads the controller once per frame, before anything asks for input. */
  poll(driving: boolean): void {
    this.driving = driving;
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (!pad) { this.pad = null; return; }
    const now = new Set(pad.buttons.flatMap((b, i) => (b.pressed ? [i] : []))), read = readPad(pad, driving), inMenu = steerMenu(pad, (b) => now.has(b) && !this.padButtons.has(b));
    if (read.used) { this.usingPad = true; this.usingTouch = false; }
    if (!inMenu) { for (const c of read.held) if (!this.padCodes.has(c)) this.pressed.add(c); this.lookX += read.lookX; this.lookY += read.lookY; }
    this.pad = inMenu ? null : read; this.padCodes = read.held; this.padButtons = now;
  }
  /** What to call a key in an on-screen hint. */
  name(key: string): string { return this.usingPad ? PAD_NAMES[key] ?? key : this.usingTouch ? TOUCH_NAMES[key] ?? key : key; }
  get device(): Device { return this.usingPad ? 'pad' : this.usingTouch ? 'touch' : 'keys'; }
  /** Touch buttons press the keys they stand for. */
  press(code: string): void { this.pressed.add(code); this.held.add(code); this.fingers.add(code); }
  release(code: string): void { if (this.fingers.delete(code)) this.held.delete(code); }
  releaseTouch(): void { for (const c of [...this.fingers]) this.release(c); }
  stick(t: Thumb): void { this.thumb = t; if (t.full) { this.held.add('ShiftLeft'); this.fingers.add('ShiftLeft'); } else this.release('ShiftLeft'); }
  look(dx: number, dy: number): void { this.lookX += dx; this.lookY += dy; }
  rumble(strength: number): void {
    if (!this.usingPad) return;
    const motor = navigator.getGamepads?.().find((p) => p?.connected)?.vibrationActuator;
    void motor?.playEffect('dual-rumble', { duration: 160, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.6) }).catch(() => undefined); // some controllers have no motors
  }
  down(...codes: string[]) { return codes.some((c) => this.held.has(c) || this.pad?.held.has(c) || (c === 'KeyS' && (this.pad?.drive ?? 0) < -0.2)); }
  hit(code: string) { return this.pressed.has(code); }
  axis(neg: string[], pos: string[]) {
    const held = (codes: string[]) => Number(codes.some((c) => this.held.has(c)));
    return held(pos) - held(neg) || (pos.includes('KeyD') ? this.pad?.steer || this.thumb.steer : pos.includes('KeyW') ? this.pad?.drive || (this.driving ? 0 : this.thumb.drive) : 0) || 0;
  }
  endFrame() { this.pressed.clear(); this.lookX = this.lookY = this.zoom = 0; }
}
