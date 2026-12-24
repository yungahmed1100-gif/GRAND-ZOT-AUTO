import type { Question } from './missions';

/** What Dr. Sarim asks in class. The right answer is at `answer`. */
export const CLASS_QUESTIONS: readonly Question[] = [
  { q: 'حيدوزو! جسر طوله عشرين متر، وشاحنة وقفت في نصه. وين أكبر عزم؟', options: ['في النص، تحت الشاحنة', 'عند السايق، لأنه خايف', 'في آخر الجسر عند الكرك'], answer: 0 },
  { q: 'ليش نترك فواصل بين بلاطات الخرسانة؟', options: ['حال النمل', 'عشان تتمدد مع الحر وما تتشقق', 'المقاول نسى'], answer: 1 },
  { q: 'الفلج يمشي من الجبل للنخل بدون مضخة. كيف؟', options: ['ببركة دعاء جدو', 'فيه مضخة بس مخبايه', 'ميلان خفيف، والجاذبية تكمّل'], answer: 2 },
  { q: 'معامل الأمان واحد ونص. يعني؟', options: ['يتحمّل مرة ونص الحمل المتوقع', 'يطيح بعد سنة ونص', 'يكفي عبود ونص عبود'], answer: 0 },
  { q: 'الحديد داخل الخرسانة موه فايدته؟', options: ['يثقّلها عشان ما تنسرق', 'يتحمّل الشد، لأن الخرسانة ضعيفة فيه', 'زينة'], answer: 1 },
  { q: 'عندك مثلث زواياه ٣٠ و٦٠. الثالثة كم؟', options: ['حسب المزاج', '١٠٠', '٩٠'], answer: 2 },
  { q: 'أسوي بيت على مجرى الوادي. رايك الهندسي؟', options: ['لا تبني في مجرى الوادي', 'ابنيه وسمّه إطلالة بحرية', 'ابنيه بسرعة قبل المطر'], answer: 0 },
];
const RIGHT = ['صح. تعال، من غششك؟', 'صح... أنا متأثر. لا تخرّبها.', 'مضبوط. اكتبوا التاريخ يا شباب، حيدوزو جاوب.'], WRONG = ['لا. بس أعجبتني الثقة.', 'غلط. الجسر مالك طاح، وفيه ناس.', 'اجلس يا ولدي. اجلس وفكّر في اختياراتك.'];
const ADVICE = ['ذاكر يا حيدوزو. الواسطة ما ترفع جسر.', 'أشوفك دوم في الكرك. الكرك ما عليه اختبار.', 'مكتبي مفتوح. محد يجي، بس مفتوح.', 'لما كنت طالب... خلنا من هالسالفة.'];
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
export const reply = (right: boolean): string => pick(right ? RIGHT : WRONG);
export const advice = (): string => pick(ADVICE);
/** A different question every day. */
export const questionFor = (day: number): Question => CLASS_QUESTIONS[day % CLASS_QUESTIONS.length];
