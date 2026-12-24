import type { PlaceId } from './missions';
import type { GameState } from './state';

/** What the camera sees. */
export interface Shot { hour: number; flow: number; /** The place is close and in the middle of the picture. */ sees(place: PlaceId): boolean; goat: boolean; wadi: boolean }
export interface PhotoTask { id: string; title: string; wish: string; place?: PlaceId; fits(s: Shot): boolean }
const between = (h: number, a: number, b: number) => h >= a && h < b;
/** The town's photo contest. Each picture pays once. */
export const PHOTO_TASKS: readonly PhotoTask[] = [
  { id: 'castle', title: 'الحصن وقت الغروب', wish: 'حصن بيت الرديدة بين أربع ونص وست ونص العصر.', place: 'castle', fits: (s) => between(s.hour, 16.5, 18.5) && s.sees('castle') },
  { id: 'mud', title: 'صباح الحارة', wish: 'حارة السيباني قبل ١١ الصبح، قبل لا تحترق الصورة.', place: 'mud', fits: (s) => between(s.hour, 5.5, 11) && s.sees('mud') },
  { id: 'falaj', title: 'ماي الفلج', wish: 'فلج الخطمين في النهار. بدون ريولك في الماي.', place: 'falaj', fits: (s) => between(s.hour, 6, 18.5) && s.sees('falaj') },
  { id: 'karak', title: 'سهرة الكرك', wish: 'كرك ٧٧ بعد سبع الليل. الزحمة جزء من اللوحة.', place: 'karak', fits: (s) => (s.hour >= 19 || s.hour < 1) && s.sees('karak') },
  { id: 'mountain', title: 'أول الجبل', wish: 'بداية طريق الجبل الأخضر، أي وقت.', place: 'mountain', fits: (s) => s.sees('mountain') },
  { id: 'goat', title: 'بورتريه تيس', wish: 'تيس من قريب. لازم يكون واثق من نفسه.', fits: (s) => s.goat },
  { id: 'wadi', title: 'الوادي نزل', wish: 'الوادي وهو جاري بعد المطر. من بعيد يا فنان.', fits: (s) => s.wadi && s.flow > 0.3 },
];
export const PHOTO_PRIZE = 4;
export const taken = (s: Pick<GameState, 'visited'>, t: PhotoTask): boolean => s.visited.includes(`photo:${t.id}`);
export const nextPhoto = (s: Pick<GameState, 'visited'>): PhotoTask | undefined => PHOTO_TASKS.find((t) => !taken(s, t));
export const newPhotos = (s: Pick<GameState, 'visited'>, shot: Shot): PhotoTask[] => PHOTO_TASKS.filter((t) => !taken(s, t) && t.fits(shot));
