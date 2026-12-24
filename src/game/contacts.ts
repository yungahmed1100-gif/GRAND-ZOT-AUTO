import type { SpeakerId } from './cast';
import type { GameState } from './state';
import { MISSIONS } from './missions';
import { waiting } from './crushes';
import { nextPhoto } from './photoContest';

export type CallEffect = 'car' | 'loan' | 'job' | 'mission' | 'tow' | 'taxi' | 'photo' | 'haulKarak' | 'haulWater' | 'outing' | 'tale' | 'drop' | null;
export interface Contact { id: SpeakerId; job: string; offer: string; effect: CallEffect; answers: readonly string[] }
export const LOAN = 2;

/** Who is in the phone, and what a call is good for. */
export const CONTACTS: readonly Contact[] = [
  { id: 'tannah', job: 'نايم أو بيرقد', offer: 'جيب لي الإيكو', effect: 'car', answers: ['طيب بجيبها. بس لو انخدشت، كانت مخدوشة.', 'أنا في الطريق. الطريق طويل من الفراش للباب.', 'جبتها لك، وغيّرت محطة الراديو. الأولى تجيب النوم.'] },
  { id: 'abufarah', job: 'مدير مالية السكن', offer: 'سلفني ريالين', effect: 'loan', answers: ['ريالين؟ اكتب إقرار، وصورة البطاقة، وبصمة عبود.', 'خذها. بكتبها في الدفتر بالأحمر.'] },
  { id: 'karak', job: 'كرك ٧٧', offer: 'عندك طلب توصيل؟', effect: 'job', answers: ['عندي طلب مستعجل. الزبون يقول الكرك يبرد وقلبه يبرد معه.', 'خذ هذا الطلب، ولا تشرب منه في الطريق مثل المرة اللي طافت.'] },
  { id: 'mechanic', job: 'ورشة الأسطورة', offer: 'صلّح السيارة وين ما كانت', effect: 'tow', answers: ['جاي لك. الصوت اللي تسمعه؟ هذا مفروض ما ينسمع.', 'صلحتها على الماشي. المرة الجاية جيبها قبل لا تصيح.'] },
  { id: 'jaddo', job: 'السنة السابعة', offer: 'موه أسوي الحين؟', effect: 'mission', answers: ['شوف يا ولدي، حطيت لك المكان على الخريطة. الباقي على الله وعلى البنزين.', 'روح المكان اللي علّمته لك. ولا تنسى تاكل.'] },
  { id: 'abboud', job: 'متوفر وقت الأكل', offer: 'وينك يا عبود؟', effect: null, answers: ['في المطبخ. لا، مطبخ الجيران.', 'على رجيم... من نص ساعة.', 'اطلب لي معك. موه بتطلب؟ ما يهم، اثنين منه.'] },
  { id: 'arees', job: 'تحت التلميع', offer: 'كيف الكشخة اليوم؟', effect: null, answers: ['أكلمك بعدين، البخور وصل لجهاز الإنذار.', 'المصر اليوم لفّة نادرة. لا أحد يعطس قدامي.', 'لقيت خمس ستايلات. كلهن أبيض.'] },
  { id: 'racer', job: 'سباقات وقسط', offer: 'وينك يا مازن؟', effect: null, answers: ['تحت السيارة. لا، ما خربت. أتأمل.', 'في المحطة، عند الهوا. الهوا ببلاش.', 'لا تتصل وأنا أسوق! أنا واقف بس، لكن المبدأ مبدأ.'] },
  { id: 'layan', job: 'مشروع الكشك', offer: 'كيف الكشك اليوم؟', effect: null, answers: ['بعت سبع أكواب. ستة لنفسي.', 'زبون طلب كرك بدون شاهي. أعطيته حليب، ومدحني.', 'الكشك بخير. المظلة طارت ورجعت لحالها.'] },
];

export interface Message { from: string; text: string; action?: { label: string; effect: Exclude<CallEffect, null>; /** Who it is about. */ who?: string } }
/** The inbox follows the save, so it is always up to date and never has to be stored. */
export function inbox(s: GameState): Message[] {
  const out: Message[] = [], next = MISSIONS[s.mission];
  if (next) out.push({ from: 'مجموعة السكن', text: `${next.title}: ${next.brief}`, action: { label: 'علّم المكان', effect: 'mission' } });
  for (const c of waiting(s.visited)) out.push({ from: c.name, text: c.text, action: { label: 'جاي', effect: 'outing', who: c.id } });
  if (s.debt > 0) out.push({ from: 'ابو فرح', text: 'تذكير ودّي رقم سبعة: الدفتر مفتوح وأنا ما أنسى.' });
  if (s.attendance < 70) out.push({ from: 'الدكتور صارم', text: 'حيدوزو، كرسيك يسلم عليك ويسأل عنك.' });
  if (s.stats.fines > 0) out.push({ from: 'خدمة المخالفات', text: `عندك في السجل ${s.stats.fines.toLocaleString('ar-OM-u-nu-arab')} مخالفة. شكرًا لولائك.` });
  out.push({ from: 'راعي الكرك', text: 'طلبات واجد اليوم والسواق راقد. تشتغل؟', action: { label: 'اقبل الطلب', effect: 'job' } });
  out.push({ from: 'كرك ٧٧', text: 'ثلاث طلبات ودباب واقف. السواق الأول قال بيرجع. هذا من رمضان.', action: { label: 'وصّل بالدباب', effect: 'haulKarak' } });
  out.push({ from: 'مؤسسة التنكر', text: 'بيتين بدون ماي وتنكر بدون سايق. عندك رخصة ثقيل؟ ولا تجاوب.', action: { label: 'وصّل ماي', effect: 'haulWater' } });
  out.push({ from: 'تطبيق وصّلني', text: 'راكب قريب منك. تقييمك الحالي: موجود.', action: { label: 'اشتغل تكسي', effect: 'taxi' } });
  const photo = nextPhoto(s); if (photo) out.push({ from: 'مسابقة التصوير', text: `الصورة المطلوبة: ${photo.wish}`, ...(photo.place ? { action: { label: 'علّم المكان', effect: 'photo' as const } } : {}) });
  if (s.followers > 300) out.push({ from: 'خالتي', text: 'شفت مقاطعك. ولد جيراننا صار مهندس بالمناسبة.' });
  out.push({ from: 'الوالدة', text: s.money < 3 ? 'أكلت؟ لا تقول إيه وأنت ما أكلت.' : 'الله يوفقك يا ولدي. والبس شي دافي.' });
  if (s.rep > 40) out.push({ from: 'رقم غريب', text: 'أنت راعي الإيكو الرمادية؟ ولدي يبغى صورة معها. معها هي.' });
  return out;
}
