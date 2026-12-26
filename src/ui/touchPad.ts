import type { Input } from '../core/input';
import { thumb, touchKeys, type Around, type Scene } from '../core/touch';
import { el } from './dom';

/** Words on the buttons. They match `TOUCH_NAMES`, so an instruction names exactly what he sees. */
const FACES: Readonly<Record<string, string>> = { KeyE: 'تفاعل', KeyF: 'السيارة', KeyG: 'شيل وارمي', KeyC: 'الكرسي', KeyT: 'نادها', KeyP: 'الجوال', KeyR: 'الراديو', KeyH: 'هرن', KeyJ: 'لكمة', KeyK: 'صدّة', KeyQ: 'تفادي', KeyW: 'بنزين', KeyS: 'بريك', Space: 'نط', Escape: '☰' };
const SPECIAL: Partial<Record<Scene, Readonly<Record<string, string>>>> = { car: { Space: 'فرامل يد' }, camera: { KeyE: 'صوّر', KeyP: 'ارجع' } };
/** A finger covers less ground than a mouse. */
const LOOK = 2.1;

/** Thumb stick, camera area and buttons, shown only while the game is played by touch. Buttons press the same keys as a keyboard. */
export class TouchPad {
  private readonly knob = el('i'); private readonly base = el('div', 'stick', this.knob);
  private readonly left = el('div', 'thumb-area move'); private readonly right = el('div', 'thumb-area look'); private readonly keys = el('div', 'touch-keys');
  readonly root = el('div', 'touch-pad', this.right, this.left, this.base, this.keys);
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private shown = '';
  private origin: { id: number; x: number; y: number } | null = null;
  private eye: { id: number; x: number; y: number } | null = null;

  constructor(private readonly input: Input) {
    this.root.hidden = true; this.base.hidden = true; this.base.setAttribute('aria-hidden', 'true');
    for (const [code, face] of Object.entries(FACES)) this.buttons.set(code, this.button(code, face));
    this.keys.append(...this.buttons.values());
    this.follow(this.left, (e) => { this.origin = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.base.hidden = false; this.base.style.translate = `${e.clientX}px ${e.clientY}px`; this.push(0, 0); },
      (e) => { if (this.origin?.id === e.pointerId) this.push(e.clientX - this.origin.x, e.clientY - this.origin.y); }, (e) => { if (this.origin?.id === e.pointerId) this.letGo(); });
    this.follow(this.right, (e) => { this.eye = { id: e.pointerId, x: e.clientX, y: e.clientY }; },
      (e) => { if (this.eye?.id !== e.pointerId) return; input.look((e.clientX - this.eye.x) * LOOK, (e.clientY - this.eye.y) * LOOK); this.eye = { id: e.pointerId, x: e.clientX, y: e.clientY }; }, (e) => { if (this.eye?.id === e.pointerId) this.eye = null; });
  }
  /** Runs every frame. `around` is null while a menu, a talk or a loading curtain has the screen. */
  update(around: Around | null): void {
    const on = this.input.usingTouch && around !== null;
    if (this.root.hidden === on) { this.root.hidden = !on; if (!on) { this.letGo(); this.eye = null; this.input.releaseTouch(); } }
    if (!on || !around) return;
    const keys = touchKeys(around), id = `${around.scene}:${keys.join()}`; if (id === this.shown) return;
    this.shown = id; this.keys.dataset.scene = around.scene;
    for (const [code, b] of this.buttons) { const wanted = keys.includes(code); if (!wanted && !b.hidden) this.input.release(code); b.hidden = !wanted; if (wanted) b.textContent = SPECIAL[around.scene]?.[code] ?? FACES[code]; }
  }
  private button(code: string, face: string): HTMLButtonElement {
    const b = el('button', `key key-${code}`, face); b.type = 'button'; b.tabIndex = -1; if (code === 'Escape') b.setAttribute('aria-label', 'القائمة');
    this.follow(b, () => { b.classList.add('down'); this.input.press(code); }, () => undefined, () => { b.classList.remove('down'); this.input.release(code); });
    return b;
  }
  private follow(node: HTMLElement, start: (e: PointerEvent) => void, move: (e: PointerEvent) => void, end: (e: PointerEvent) => void) {
    node.addEventListener('pointerdown', (e) => { e.preventDefault(); try { node.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } start(e); });
    node.addEventListener('pointermove', move); for (const over of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) node.addEventListener(over, end);
    node.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private push(dx: number, dy: number) {
    const t = thumb(dx, dy), far = Math.max(1, Math.hypot(dx, dy) / 46); this.input.stick(t); this.knob.style.translate = `${dx / far}px ${dy / far}px`; this.base.classList.toggle('full', t.full);
  }
  private letGo() { this.origin = null; this.base.hidden = true; this.input.stick({ steer: 0, drive: 0, full: false }); }
}

/** Fills the screen on a phone where the browser allows it, and turns it sideways. iPhones allow neither, which is fine. */
export async function fillScreen(): Promise<void> {
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as ScreenOrientation & { lock?(way: string): Promise<void> }).lock?.('landscape'); } catch { /* the game works in a window too */ }
}
