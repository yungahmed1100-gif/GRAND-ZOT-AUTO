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
  { id: 'tannah', job: 'متوفر بين ٥:٣٠ و٥:٤٠', offer: 'جيب لي الإيكو', effect: 'car', answers: ['ثلاث دقايق. وقفت أعد لك الأخطاء في وقفتها السابقة: أربعة.', 'جبتها وأنا أجري. حسبتها تمرين.', 'جبتها. ضبطت المرايات والكرسي. أنت كنت تسوق وأنت تشوف السقف.'] },
  { id: 'abufarah', job: 'مدير مالية السكن', offer: 'سلفني ريالين', effect: 'loan', answers: ['(يرد وهو راقد) خذها. لا تتسلف من غريب، الغريب ما يرقد.', '(شخير) ...ريالين. كتبتها. (شخير)'] },
  { id: 'karak', job: 'كرك ٧٧', offer: 'عندك طلب توصيل؟', effect: 'job', answers: ['عندي طلب مستعجل. الزبون يقول الكرك يبرد وقلبه يبرد معه.', 'خذ هذا الطلب، ولا تشرب منه في الطريق مثل المرة اللي طافت.'] },
  { id: 'mechanic', job: 'ورشة الأسطورة', offer: 'صلّح السيارة وين ما كانت', effect: 'tow', answers: ['جاي لك. الصوت اللي تسمعه؟ هذا مفروض ما ينسمع.', 'صلحتها على الماشي. المرة الجاية جيبها قبل لا تصيح.'] },
  { id: 'jaddo', job: 'اشتغل كل شي', offer: 'موه أسوي الحين؟', effect: 'mission', answers: ['يوم كنت أشتغل في المساحة ما ضيّعت حد. إلا واحد. المكان على خريطتك.', 'روح المكان اللي علّمته لك. ولا تنسى تاكل.'] },
  { id: 'abboud', job: 'متوفر وقت الأكل', offer: 'وينك يا عبود؟', effect: null, answers: ['في المطبخ. لا، مطبخ الجيران.', 'في نص مباراة. الخصم زعلان من يومه، فأنا خسران بثلاثة.', 'اطلب لي معك. موه بتطلب؟ ما يهم، اثنين منه.'] },
  { id: 'arees', job: 'لا تتصل', offer: 'وينك؟ حد يسأل عنك.', effect: null, answers: ['من يسأل؟ قول له سافرت. وقول له مرايته ركبتها.', 'مشغول. آخذ شي من ناس. برجعه الخميس مدهون.', 'لا تتصل مرة ثانية. أكلت؟'] },
  { id: 'racer', job: 'سباقات وقسط', offer: 'وينك يا مازن؟', effect: null, answers: ['تحت السيارة. لا، ما خربت. أتأمل.', 'في المحطة، عند الهوا. الهوا ببلاش.', 'لا تتصل وأنا أسوق! أنا واقف بس، لكن المبدأ مبدأ.'] },
  { id: 'layan', job: 'مشروع الكشك', offer: 'كيف الكشك اليوم؟', effect: null, answers: ['بعت سبع أكواب. ستة لنفسي.', 'زبون طلب كرك بدون شاهي. أعطيته حليب، ومدحني.', 'الكشك بخير. المظلة طارت ورجعت لحالها.'] },
];

export interface Message { from: string; text: string; action?: { label: string; effect: Exclude<CallEffect, null>; /** Who it is about. */ who?: string } }
/** Her messages change with what she has heard, and from whom. */
const fromMother = (s: GameState): string => {
  const done = (id: string) => MISSIONS.findIndex((m) => m.id === id) < s.mission;
  if (s.money < 3) return 'أكلت؟ لا تقول إيه وأنت ما أكلت.';
  if (done('graduation')) return 'علقت صورتك في الصالة. جنب المكيف، عشان ما تحتر.';
  if (done('last-bus')) return 'كم جبت اليوم؟ قول الرقم الصدق. ما بزعل. بس بتصل بالدكتور.';
  if (s.plot.includes('table') && done('dinner')) return 'خبرت الجيران إنك مجتهد. هذي صدق. تعبت لين لقيت وحدة.';
  if (s.plot.includes('hide') && done('dinner')) return 'وصلت البيت. القدر عندكم. ما في شي ثاني.';
  if (done('gamer')) return 'اشتريت رز حال العزيمة. عبود ينحسب واحد ولا ثلاثة؟';
  if (done('interview')) return 'صاحبك الرياضي بيشتغل؟ ما شاء الله. وأنت متى دورك؟ أسأل بس.';
  if (done('inspection')) return 'غرفتكم كانت نظيفة. نظيفة وايد. أفكر فيها من أمس.';
  if (done('thursday')) return 'أبوك يقول كان قريب منكم. قريب من وين؟ ساعة وهو قريب.';
  if (done('trophy')) return 'حطيت مكان للدرع على الرف. ونقلت صورة أبوك شوي.';
  if (done('honours')) return 'خالتك تسأل كيف يصير الواحد الأول. قلت لها يتصل بك ولدها.';
  if (done('water')) return 'يقولوا الماي انقطع عندكم. كيف تغسل وجهك؟ لا تجاوب.';
  return 'الله يوفقك يا ولدي. والبس شي دافي.';
};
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
  out.push({ from: 'الوالدة', text: fromMother(s) });
  if (s.rep > 40) out.push({ from: 'رقم غريب', text: 'أنت راعي الإيكو الرمادية؟ ولدي يبغى صورة معها. معها هي.' });
  return out;
}
