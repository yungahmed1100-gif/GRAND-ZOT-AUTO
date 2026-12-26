/** Touch controls without any screen in them: what a thumb means and which buttons make sense right now. */

/** What an instruction calls a key while the game is played by touch: the words on the button itself. */
export const TOUCH_NAMES: Readonly<Record<string, string>> = { E: '«تفاعل»', F: '«السيارة»', G: '«شيل وارمي»', C: '«الكرسي»', P: '«الجوال»', R: '«الراديو»', T: '«نادها»', J: '«لكمة»', K: '«صدّة»', Q: '«تفادي»', Space: '«فرامل يد»' };

/** Pixels a thumb travels for a full push, and how far it may rest off centre. */
const REACH = 52, DEAD = 0.14, FULL = 0.94;
export interface Thumb { steer: number; drive: number; /** Pushed all the way: he runs. */ full: boolean }
/** Turns a thumb's distance from where it landed, in pixels with y down, into walking or steering. */
export function thumb(dx: number, dy: number): Thumb {
  const push = Math.min(1, Math.hypot(dx, dy) / REACH); if (push < DEAD) return { steer: 0, drive: 0, full: false };
  const size = (push - DEAD) / (1 - DEAD) / Math.hypot(dx, dy);
  return { steer: dx * size, drive: dy ? -dy * size : 0, full: push >= FULL };
}

export type Scene = 'foot' | 'car' | 'fight' | 'kick' | 'camera';
export interface Around { scene: Scene; /** Something to talk to, open or press. */ act: boolean; nearCar: boolean; /** Something to lift, or to throw. */ lift: boolean; sit: boolean }
const SCENES: Record<Exclude<Scene, 'foot'>, readonly string[]> = { car: ['KeyW', 'KeyS', 'Space', 'KeyF', 'KeyH', 'KeyR', 'KeyP', 'Escape'], fight: ['KeyJ', 'KeyK', 'KeyQ'], kick: ['KeyE'], camera: ['KeyE', 'KeyP'] };
/** The buttons worth showing. On foot most of them come and go with what is within reach. */
export function touchKeys(a: Around): readonly string[] {
  if (a.scene !== 'foot') return SCENES[a.scene];
  return ['Space', ...(a.act ? ['KeyE'] : []), a.nearCar ? 'KeyF' : 'KeyT', ...(a.lift ? ['KeyG'] : []), ...(a.sit ? ['KeyC'] : []), 'KeyP', 'Escape'];
}
/** Is this a device whose main pointer is a finger? */
export const isTouchDevice = (): boolean => matchMedia('(pointer: coarse)').matches;
