import type { Device } from '../core/input';
import { readingTime } from '../core/reading';

/** What the hints need to know about this moment. */
export interface Moment { inCar: boolean; nearCar: boolean; walked: number; driven: number; radio: boolean; talkable: boolean; liftable: boolean; mission: number; busy: boolean; stars: number; /** Close to a door that opens. */ atDoor: boolean; /** Somebody has a story for him. */ stories: boolean }
export interface Hint { id: string; when(m: Moment): boolean; /** Already doing it, so the hint can go. */ done(m: Moment): boolean; text(key: (k: string) => string, device: Device): string }

const WALKED = 6, DRIVEN = 140, MUSIC_AFTER = 400;
/** The first few minutes, taught one thing at a time and only when it is useful. Urgent ones come first. */
export const HINTS: readonly Hint[] = [
  { id: 'police', when: (m) => m.stars > 0, done: () => false, text: () => 'الشرطة وراك. اختفِ عن عيونهم، ولو تبدّل السيارة أحسن.' },
  { id: 'walk', when: (m) => !m.inCar, done: (m) => m.walked > WALKED || m.inCar, text: (_, on) => (on === 'touch' ? 'إبهامك اليسار يمشّيك، ادفعه لآخره واركض. واسحب اليمين تلف الكاميرا.' : on === 'pad' ? 'العصا اليسار تمشّيك، واليمين تلف الكاميرا.' : 'امشي بـ W A S D، والماوس يلف الكاميرا. Shift حال الركض.') },
  { id: 'enter', when: (m) => !m.inCar && m.nearCar, done: (m) => m.inCar, text: (key) => `هذي الإيكو. اضغط ${key('F')} واركب، ولا تسكّر الباب بقوة.` },
  { id: 'drive', when: (m) => m.inCar, done: (m) => m.driven > DRIVEN, text: (_, on) => (on === 'touch' ? 'إبهامك اليسار دركسون، والبنزين والبريك يمين. تبع الخط الوردي في الخريطة.' : on === 'pad' ? 'RT بنزين، LT بريك، A فرامل يد. تبع الخط الوردي في الخريطة.' : 'W بنزين، S بريك، Space فرامل يد. تبع الخط الوردي في الخريطة.') },
  { id: 'radio', when: (m) => m.inCar && m.driven > MUSIC_AFTER, done: (m) => m.radio, text: (key) => `${key('R')} يبدّل الإذاعة. أحسن من صوت المكينة.` },
  { id: 'talk', when: (m) => !m.inCar && m.talkable && !m.busy, done: () => false, text: (key) => `الناس هنا تسولف. قرّب من أي واحد واضغط ${key('E')}.` },
  { id: 'phone', when: (m) => m.mission > 0 && !m.busy, done: () => false, text: (key) => `${key('P')} يطلّع الجوال: رسايل، شغل، كاميرا، وعبود يطلب أكل.` },
  { id: 'door', when: (m) => !m.inCar && m.atDoor, done: () => false, text: (key) => `هذا الباب ينفتح. اضغط ${key('E')} وادخل، بدون ما تدق.` },
  { id: 'story', when: (m) => m.stories && !m.busy, done: (m) => m.busy, text: (key) => `واحد من الشباب عنده سالفة. ${key('P')} وبعدين الرسايل، أو روح له.` },
  { id: 'lift', when: (m) => !m.inCar && m.liftable && m.mission > 0, done: () => false, text: (key) => `تقدر تشيل الأغراض وترميها بـ ${key('G')}. لا تعلّم حد.` },
];
const REST = 1.5;

/** Shows one hint at a time, for as long as it takes to read, and remembers which ones he has had. */
export class Coach {
  private current: Hint | null = null;
  private time = 0;
  private enough = 0;
  private rest = REST;
  /** Takes one step in time and returns the hint to show. `learned` is called once for every finished hint. */
  update(dt: number, m: Moment, seen: readonly string[], learned: (id: string) => void, wording: (h: Hint) => string = (h) => h.text((k) => k, 'keys')): Hint | null {
    if (this.current) {
      this.time += dt; const h = this.current;
      if (this.time < this.enough && !h.done(m)) return h;
      this.current = null; this.rest = REST; learned(h.id); return null;
    }
    if ((this.rest -= dt) > 0) return null;
    this.current = HINTS.find((h) => !seen.includes(h.id) && h.when(m) && !h.done(m)) ?? null; this.time = 0; if (this.current) this.enough = readingTime(wording(this.current));
    return this.current;
  }
}
