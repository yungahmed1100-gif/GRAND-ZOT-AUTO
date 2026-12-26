import { arabicNumber } from '../ui/dom';
import type { Step } from './missions';

/** What the instructions need to know about this moment. */
export interface Scene {
  key(k: string): string;
  inCar: boolean; /** The car he sits in counts for this step. */ rightCar: boolean; speed: number;
  /** Metres to the place that matters now, and how close is close enough. */ away: number; radius: number;
  /** The car to fetch when he is on foot, and whether T can bring it. */ car: { name: string; away: number; callable: boolean } | null;
  /** He is in a room and has to come out first. */ mustLeave: boolean;
  /** Pressing E right now does what this step wants. */ ready: boolean;
  holding: string | null; searching: boolean; fighting: boolean;
}
export interface Now { text: string; /** He is doing something that keeps the step from finishing. */ warn?: boolean }

export const STOPPED = 7;
/** Metres behind a followed car at which it is time to brake, or to catch up. */
const BACK_OFF = 24, CATCH_UP = 95;
const NEAR = 60, FAR_ON_FOOT = 150, AT_CAR = 4, SHORT_WALK = 40, IN_FRAME = 55, PARK = 25;

/** How to get into the car this step needs. */
export function fetchCar(s: Scene): Now {
  if (s.inCar) return { text: `مب هذي السيارة. وقّف واضغط ${s.key('F')} وانزل`, warn: true };
  const { name, away, callable } = s.car ?? { name: 'السيارة', away: 0, callable: false };
  if (away < AT_CAR) return { text: `اضغط ${s.key('F')} واركب` };
  if (away > SHORT_WALK && callable) return { text: `اضغط ${s.key('T')} تجيك ${name}، وبعدين ${s.key('F')} واركب` };
  return { text: `امشي لين ${name} واضغط ${s.key('F')}` };
}
/** Drive or walk into the circle and stop there. */
export function reach(s: Scene, needsCar = false): Now {
  if (needsCar && !s.rightCar) return fetchCar(s);
  if (!s.inCar) {
    if (s.away > FAR_ON_FOOT && s.car) return s.car.callable ? { text: `بعيد مشي. اضغط ${s.key('T')} تجيك ${s.car.name}` } : { text: `بعيد مشي. ارجع لـ${s.car.name} واركب` };
    return { text: s.away > NEAR ? 'تبع الخط الوردي في الخريطة' : 'امشي لين داخل الدائرة الوردية' };
  }
  if (s.away < s.radius && s.speed >= STOPPED) return { text: 'وصلت! دوس بريك ووقّف داخل الدائرة', warn: true };
  return { text: s.away > NEAR ? 'تبع الخط الوردي لين الدائرة' : 'ادخل الدائرة الوردية ووقّف فيها' };
}
/** Something done on foot with E: a door, a person. */
export function walkUp(s: Scene, to: string, press: string): Now {
  if (s.ready && !s.inCar) return { text: `اضغط ${s.key('E')} ${press}` };
  if (s.inCar) return { text: s.away > PARK ? 'تبع الخط الوردي لين العلامة' : `وقّف هنا، واضغط ${s.key('F')} وانزل` };
  return s.away > FAR_ON_FOOT ? reach(s) : { text: `قرّب من ${to} واضغط ${s.key('E')}` };
}

/** The one thing to do right now to finish this step. */
export function nextStep(step: Step, s: Scene): Now | null {
  if (s.mustLeave) return s.ready ? { text: `اضغط ${s.key('E')} واطلع` } : { text: `اطلع أول: قرّب من الباب واضغط ${s.key('E')}` };
  switch (step.type) {
    case 'goto': return reach(s, step.needsCar);
    case 'tour': return reach(s);
    case 'race': return { text: 'مرّ داخل الدائرة بسرعتك، بدون ما توقف' };
    case 'tail': return !s.inCar ? fetchCar(s) : s.away < BACK_OFF ? { text: 'قريب واجد! خفف قبل ما يحس بك', warn: true } : s.away > CATCH_UP ? { text: 'بيضيع منك! قرّب شوي', warn: true } : { text: 'خلك وراه من بعيد. لا تدخل الدائرة ولا تضيّعه' };
    case 'penalties': return { text: `اضغط ${s.key('E')} يوم توصل العلامة الوردية طرف المرمى، قبل القايم` };
    case 'enter': return walkUp(s, 'الباب', 'وادخل');
    case 'fight': return s.fighting ? { text: fightKeys(s.key) } : walkUp(s, 'صاحب الهوشة', 'وابدأ');
    case 'earn': return walkUp(s, 'راعي الكرك', 'واختر «اشتغل: توصيل طلب»');
    case 'borrow': return s.inCar && !s.rightCar ? s.away > PARK ? { text: 'تبع الخط الوردي لين العلامة' } : { text: `وقّف واضغط ${s.key('F')} وانزل، وبدّل السيارة` } : s.away < AT_CAR ? { text: `اضغط ${s.key('F')} واركب` } : s.away > FAR_ON_FOOT ? reach(s) : { text: `امشي لين العلامة واضغط ${s.key('F')}` };
    case 'film': return s.away > IN_FRAME ? reach({ ...s, radius: 0 }) : { text: `اضغط ${s.key('P')}، افتح الكاميرا، وصوّر بـ ${s.key('E')}` };
    case 'throw': return s.holding ? { text: `لف على مكان فاضي واضغط ${s.key('G')}. لو طاح قريب، اركض وارمي` } : s.inCar ? walkUp(s, '', '') : s.away > s.radius ? reach(s) : { text: `قرّب من أي غرض في الأرض واضغط ${s.key('G')} تشيله` };
    case 'topple': return !s.inCar ? fetchCar(s) : s.away > s.radius ? { text: 'تبع الخط الوردي لين الدائرة' } : { text: 'ادعم الأغراض اللي داخل الدائرة بالسيارة' };
    case 'drift': return !s.inCar ? fetchCar(s) : { text: `أسرع، لف، وامسك ${s.key('Space')}. لا تصدم، تروح النقاط` };
    case 'chase': return s.searching ? { text: 'ما يشوفونك الحين. خلك بعيد عن الدائرة الزرقا لين تطفي النجوم' } : { text: 'ابعد عن الدوريات ولف في السكك لين يضيّعونك', warn: true };
    default: return null;
  }
}

/** How far through a mission he is, counting only steps in which he does something. */
export function countSteps(steps: readonly Step[], index: number, choices: readonly string[]): { at: number; of: number } {
  const doing = (q: Step) => !['say', 'choose', 'quiz'].includes(q.type), taken = (q: Step) => !q.when || choices.includes(q.when), open = steps.flatMap((q, i) => (q.type === 'choose' && i >= index ? q.options.map((o) => o.id) : []));
  const ahead = open.map((id) => steps.filter((q) => q.when === id && doing(q)).length);
  return { at: steps.slice(0, index + 1).filter((q) => doing(q) && taken(q)).length, of: steps.filter((q) => doing(q) && taken(q)).length + Math.max(0, ...ahead) };
}
/** Metres up close, kilometres far away. */
export const distanceText = (m: number): string => (m >= 1000 ? `${arabicNumber(m / 1000, 1)} كم` : `${arabicNumber(m > 100 ? Math.round(m / 10) * 10 : Math.round(m))} م`);

const PATIENCE = 25, SHOWS = 5, PROGRESS = 4;
/** Notices when he gets no closer for a while, so the instructions can call for attention. */
export class Nudge {
  private what = ''; private best = Infinity; private idle = 0;
  update(dt: number, what: string, metres: number | null): boolean {
    if (what !== this.what || metres === null || metres < this.best - PROGRESS) { this.what = what; this.best = metres ?? Infinity; this.idle = 0; return false; }
    this.idle += dt; return this.idle > PATIENCE && this.idle % PATIENCE < SHOWS;
  }
}
/** The three fight controls. Touch buttons already say what they do. */
export const fightKeys = (key: (k: string) => string): string => (['J', 'K', 'Q'] as const).map((k, i) => (key(k).startsWith('«') ? key(k) : `${key(k)} ${['لكمة', 'صدّة', 'تفادي'][i]}`)).join('، ');
