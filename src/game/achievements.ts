import type { GameState } from './state';
import { MISSIONS } from './missions';
import { finished, TALES } from './tales';
import { TOWNSWOMEN } from './townswomen';

export type Category = 'الجامعة' | 'السواقة' | 'الاستكشاف' | 'السوالف' | 'الترقيم';
export interface Achievement { id: string; category: Category; title: string; hint: string; goal: number; progress(s: GameState): number }
export const DALLAH_COUNT = 12;
const make = (id: string, category: Category, title: string, hint: string, goal: number, progress: (s: GameState) => number): Achievement => ({ id, category, title, hint, goal, progress });

export const ACHIEVEMENTS: Achievement[] = [
  make('first-lecture', 'الجامعة', 'معجزة علمية', 'احضر أول محاضرة في وقتها', 1, (s) => s.stats.onTime),
  make('five-lectures', 'الجامعة', 'دافور السكن', 'احضر ٥ محاضرات في وقتها', 5, (s) => s.stats.onTime),
  make('late', 'الجامعة', 'الشارع زحمة يا دكتور', 'اوصل متأخر ٣ مرات', 3, (s) => s.stats.late),
  make('gpa', 'الجامعة', 'مرتبة الشرف', 'وصّل المعدل ٣٫٥', 3.5, (s) => s.gpa),
  make('graduate', 'الجامعة', 'الخريج', 'كمّل قصة حيدوزو', MISSIONS.length, (s) => s.mission),
  make('top-speed', 'السواقة', 'الإيكو تطير', 'اوصل سرعة ١٥٠ كم/س', 150, (s) => s.stats.topKmh),
  make('drift', 'السواقة', 'ملك التفحيط', 'تفحيطة وحدة بـ ٦٠٠ نقطة', 600, (s) => s.stats.bestDrift),
  make('distance', 'السواقة', 'سواق تاكسي', 'سوق ٥٠ كيلو', 50, (s) => s.stats.driven / 1000),
  make('maxed', 'السواقة', 'وحش الورشة', 'طوّر السيارة بالكامل', 9, (s) => s.upgrades.engine + s.upgrades.tyres + s.upgrades.brakes),
  make('escape', 'السواقة', 'شبح فرق', 'اهرب من الشرطة ٣ مرات', 3, (s) => s.stats.escapes),
  make('five-stars', 'السواقة', 'مطلوب في كل دوار', 'اهرب وعليك ٤ نجوم أو أكثر', 1, (s) => s.visited.filter((v) => v === 'escape-4').length),
  make('racer', 'السواقة', 'مازن مين؟', 'اسبق مازن في كل المسارات', 3, (s) => s.visited.filter((v) => v.startsWith('race:')).length),
  make('jumper', 'السواقة', 'طيران حيدوزو', 'اقفز من كل القفزات الـ ٥', 5, (s) => s.visited.filter((v) => v.startsWith('jump:')).length),
  make('taxi', 'السواقة', 'خمس نجوم', 'وصّل ١٠ ركاب', 10, (s) => s.stats.fares),
  make('borrower', 'السواقة', 'سلف ودين', 'استلف ١٠ سيارات', 10, (s) => s.stats.borrowed),
  make('fighter', 'السوالف', 'لا تطالعني', 'اغلب كل اللي يدوّرون هوشة', 3, (s) => s.visited.filter((v) => v.startsWith('beat:')).length),
  make('thrower', 'السوالف', 'رمي النعال الأولمبي', 'ارمي أي شي مسافة ١٢ متر', 12, (s) => s.stats.farthestThrow),
  make('photographer', 'السوالف', 'مصور البلاد', 'صوّر ٥ صور', 5, (s) => s.stats.photos),
  make('contest', 'السوالف', 'لجنة التحكيم تبكي', 'خلّص مسابقة التصوير', 7, (s) => s.visited.filter((v) => v.startsWith('photo:')).length),
  make('street', 'السوالف', 'شيخ الشارع', 'وقف مع ٨ ناس طلبوا مساعدة في الشارع', 8, (s) => s.visited.filter((v) => v.startsWith('street:')).length),
  make('radar', 'السواقة', 'وجه الرادار', 'خلّ ٥ رادارات مختلفة تصورك', 5, (s) => s.visited.filter((v) => v.startsWith('radar:')).length),
  make('penalties', 'السوالف', 'كابوس الخباز', 'اكسب ضربات الجزاء ٣ مرات', 3, (s) => s.stats.shootouts),
  make('hostel', 'السوالف', 'سكنات خمس نجوم', 'اشتر كل أغراض السكن', 5, (s) => s.hostel.length),
  make('famous', 'السوالف', 'مشهور الحارة', 'وصّل ١٠٠٠ متابع', 1000, (s) => s.followers),
  make('explorer', 'الاستكشاف', 'ولد البلاد', 'زور الفلج والحصن والحارة وطريق الجبل', 4, (s) => ['falaj', 'castle', 'mud', 'mountain'].filter((p) => s.visited.includes(p)).length),
  make('dallah-1', 'الاستكشاف', 'ريحة القهوة', 'حصّل أول دلّة مخفية', 1, (s) => s.dallahs.length),
  make('dallah-all', 'الاستكشاف', 'صاحب الدلال', 'حصّل كل الدلال الـ ١٢', DALLAH_COUNT, (s) => s.dallahs.length),
  make('homies', 'السوالف', 'أهل السكن', 'سولف مع كل الشباب', 5, (s) => s.talkedTo.length),
  make('cafes', 'السوالف', 'خبير كرك', 'جرّب ٤ مقاهي مختلفة', 4, (s) => s.cafes.length),
  make('tale-1', 'السوالف', 'أذن صاغية', 'كمّل قصة وحدة من قصص الناس', 1, (s) => finished(s).length),
  make('tale-all', 'السوالف', 'أرشيف البلاد', 'كمّل قصص الكل', TALES.length, (s) => finished(s).length),
  make('townswomen', 'السوالف', 'ولد أصول', 'سولف مع الطبيبة والوراقة والمعلمة والمهندسة', TOWNSWOMEN.length, (s) => s.visited.filter((v) => v.startsWith('visit:')).length),
  make('courier', 'السوالف', 'توصيل سريع', 'وصّل ١٠ طلبات', 10, (s) => s.stats.deliveries),
  make('rich', 'السوالف', 'شيخ السكن', 'اجمع ١٠٠ ريال', 100, (s) => s.money),
  make('fame', 'السوالف', 'معروف في البلاد', 'وصّل السمعة ٧٥', 75, (s) => s.rep),
  make('number-1', 'الترقيم', 'أول رقم', 'خذ أول رقم', 1, (s) => s.stats.numbers),
  make('number-all', 'الترقيم', 'روميو بركة الموز', 'خذ ٥ أرقام', 5, (s) => s.stats.numbers),
  make('outings', 'الترقيم', 'طلعات محترمة', 'اطلع مع ٣ ممن أعطوك أرقامهم', 3, (s) => s.visited.filter((v) => v.startsWith('outing:')).length),
  make('roasted', 'الترقيم', 'انجلدت', 'انجلد ٣ مرات وعادي', 3, (s) => s.stats.roasts),
];
/** Achievements earned but not yet recorded in the save. */
export const newlyEarned = (s: GameState) => ACHIEVEMENTS.filter((a) => !s.achievements.includes(a.id) && a.progress(s) >= a.goal);
