/** Keyboard + mouse. Uses physical key codes so it works on an Arabic keyboard layout. */
export class Input {
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  lookX = 0; lookY = 0; zoom = 0;
  constructor(target: HTMLElement) {
    addEventListener('keydown', (e) => { if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.pressed.add(e.code); this.held.add(e.code); });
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
  down(...codes: string[]) { return codes.some((c) => this.held.has(c)); }
  hit(code: string) { return this.pressed.has(code); }
  axis(neg: string[], pos: string[]) { return Number(this.down(...pos)) - Number(this.down(...neg)); }
  endFrame() { this.pressed.clear(); this.lookX = this.lookY = this.zoom = 0; }
}
