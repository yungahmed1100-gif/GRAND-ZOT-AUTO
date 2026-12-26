import type { Look } from '../entities/character';
import type { Habit } from './routines';
import type { Reward } from './state';

/** One small exchange. The first answer is the one she hopes for. */
export interface Visit { says: string; answers: readonly { label: string; back: string; reward?: Reward }[] }
/** Women with a job in town who are not there to be flirted with. */
export interface Townswoman { id: string; name: string; about: string; look: Look; near: readonly [number, number]; habit?: Habit; /** What E offers. */ offer: string; visits: readonly Visit[]; /** Something she sells: study notes. */ sells?: { label: string; cost: number; gpa: number; thanks: string; broke: string } }

const woman = (more: Partial<Look>): Look => ({ headgear: 'hijab', robe: '#17161a', accent: '#6b7f8c', skin: '#b98260', width: 0.9, height: 0.95, ...more });
export const DOCTOR = 'badriya';
export const TOWNSWOMEN: readonly Townswoman[] = [
  {
    id: DOCTOR, name: 'د. بدرية', about: 'طبيبة العيادة، عمرها ٤١', offer: 'راجع د. بدرية', look: woman({ face: 'mona', outfit: 'coat', robe: '#eef1f2', accent: '#4f7d86' }), near: [-428, 66], habit: 'phone',
    visits: [
      { says: 'أنت سليم. ليش جاي؟', answers: [{ label: 'عندي عذر طبي ناقصه مرض.', back: 'عندك مرض: كثرة الأعذار. ما له دوا.' }, { label: 'أسلم بس. وأسأل عن ضغط عبود.', back: 'ضغطه زين. ضغطي أنا يرتفع يوم أشوف غداه.', reward: { rep: 1 } }] },
      { says: 'كم ساعة رقدت أمس؟', answers: [{ label: 'ثلاث. وساعة في المحاضرة.', back: 'المحاضرة ما تنحسب. ارقد سبع، وخفف الكرك.', reward: { rep: 1 } }, { label: 'الرقاد للضعفاء.', back: 'والسيروم للأقوياء. أشوفك باكر.' }] },
      { says: 'صاحبك ابو فرح رقد على سرير الفحص ساعتين. موه أسوي فيه؟', answers: [{ label: 'خليه، هذا فحصه.', back: 'النتيجة: يشخر. الحالة مستقرة.', reward: { rep: 1 } }, { label: 'شغلي الراديو عند أذنه.', back: 'جربت. طلب تغيير المحطة.' }] },
    ],
  },
  {
    id: 'maryam', name: 'مريم الوراقة', about: 'راعية مكتبة، عمرها ٤٦', offer: 'مكتبة مريم', look: woman({ face: 'ruqa', outfit: 'cardigan', robe: '#6a4a3a', accent: '#d8c7a3', glasses: true }), near: [-575, -1160],
    visits: [
      { says: 'تدوّر كتاب ولا ظل؟', answers: [{ label: 'كتاب. قصير، وفيه صور.', back: 'خذ هذا. عن الأفلاج. الصور أحلى من صورك.', reward: { rep: 1 } }, { label: 'ظل، بصراحة.', back: 'الظل ببلاش. بس اللي يجلس يقرا العناوين بصوت عالي.' }] },
      { says: 'واحد رجّع كتاب بعد إحدى عشر سنة. وفيه إيصال كرك.', answers: [{ label: 'كم صارت الغرامة؟', back: 'أكثر من سيارتك. سامحته، وأخذت الإيصال للمتحف.', reward: { rep: 1 } }, { label: 'هذا جدو صح؟', back: 'ما أفشي أسرار الزباين. بس إيه.' }] },
    ],
    sells: { label: 'ملزمة «انجح وأنت راقد»', cost: 1.5, gpa: 0.04, thanks: 'لازم تفتحها. ما تشتغل من تحت المخدة، جربوها.', broke: 'ما معك؟ اقرا الفهرس واقفًا، ما بحاسبك.' },
  },
  {
    id: 'khadija', name: 'الأستاذة خديجة', about: 'معلمة رياضيات، عمرها ٣٨', offer: 'سلّم على الأستاذة خديجة', look: woman({ face: 'salma', outfit: 'suit', robe: '#3a4a5f', accent: '#b9cbd8' }), near: [-312, -214],
    visits: [
      { says: 'أنتظر توقيع رحلة مدرسية من الصبح. عندي ثلاثين طالب وباصين. كل باص يشيل ثمنطعش. يكفي؟', answers: [{ label: 'يكفي، وتزيد ست كراسي.', back: 'صح! اللي داخل قال يبغى لجنة تحسبها.', reward: { rep: 2 } }, { label: 'حسب وزنهم.', back: 'أنت تدرس هندسة؟ الله يستر على الجسور.' }] },
      { says: 'طالب عندي كتب إن الصفر رقم كسول. أحسبها له؟', answers: [{ label: 'احسبيها. عنده وجهة نظر.', back: 'أعطيته نص درجة. والنص الثاني كسول.', reward: { rep: 1 } }, { label: 'هذا أنا وأنا صغير.', back: 'عرفتك من الخط.', reward: { rep: 1 } }] },
      { says: 'إيكوك تصرف ثمان لتر في المية كيلو. من هنا للجبل ثلاثين كيلو. كم تحتاج؟', answers: [{ label: 'لترين ونص تقريبًا.', back: 'ممتاز. وفي الرجعة أقل، لأنها نازلة وبتدعي.', reward: { rep: 2 } }, { label: 'أحتاج حد يدف.', back: 'هذي فيزيا، مب رياضيات.' }] },
    ],
  },
  {
    id: 'abeer', name: 'المهندسة عبير', about: 'مهندسة موقع، عمرها ٣٤', offer: 'كلّم المهندسة عبير', look: woman({ face: 'zain', outfit: 'site', robe: '#4a5358', accent: '#d5a52c' }), near: [-628, -552], habit: 'phone',
    visits: [
      { says: 'أنت هندسة؟ شوف العمود الثالث. موه تلاحظ؟', answers: [{ label: 'مايل شوي على اليسار.', back: 'سنتيمتر ونص! المقاول يقول الأرض هي المايلة.', reward: { rep: 2, gpa: 0.01 } }, { label: 'طويل وحلو.', back: 'هذا عمود، ما عريس.' }] },
      { says: 'طلبت أسمنت، ووصلني أربعين كيس رز.', answers: [{ label: 'لا ترجعيه. نادي عبود.', back: 'جا قبل ما أكمل المكالمة.', reward: { rep: 1 } }, { label: 'نفس الوزن على الأقل.', back: 'تخيل البيت لو نزل عليه المطر.' }] },
      { says: 'العمال يسألوا إذا الاستراحة تنحسب من الدوام.', answers: [{ label: 'تنحسب. الشمس لحالها دوام.', back: 'نفس كلامي للإدارة. بقول لهم المهندس حيدوزو وافق.', reward: { rep: 2 } }, { label: 'اسألي العمود المايل.', back: 'شكله هو اللي استراح.' }] },
    ],
  },
];
/** What the doctor says after he has come off a motorcycle. */
export const TREATMENT = { offer: 'خلّ د. بدرية تشوف رجلك', opens: 'اجلس. طحت من الدباب؟', answers: [{ label: 'لا، نزلت بسرعة.', back: 'ونزلت على وجهك؟ خذ لصقة. البس خوذة المرة الجاية.' }, { label: 'الجدار هو اللي ضربني.', back: 'والجدار جاني قبلك وقال نفس الكلام. لا تركض أسبوع. طيب، دقيقة.' }], done: 'ركبتك رجعت تركض. الكرامة تحتاج وقت.' } as const;
