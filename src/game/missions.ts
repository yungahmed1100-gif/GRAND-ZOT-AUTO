import type { SpeakerId } from './cast';
import type { VehicleKind } from '../entities/carModel';
import type { RoomId } from '../world/rooms';
import type { Gesture } from '../entities/character';
import type { Reward } from './state';

export type PlaceId = 'home' | 'lecture' | 'gate' | 'karak' | 'fuel' | 'castle' | 'falaj' | 'mud' | 'bus' | 'council' | 'mountain' | 'pitch';
/** Who says what, and a gesture that goes with it. */
export type Line = readonly [SpeakerId, string, Gesture?];
/** Only for somebody who made this choice earlier in the same story. */
interface Branch { when?: string }
export interface Question { q: string; options: string[]; answer: number }
export type Step = Branch & (
  | { type: 'say'; lines: Line[] }
  | { type: 'goto'; place: PlaceId; text: string; limit?: number; needsCar?: boolean; careful?: string; /** Who waits there. */ meet?: readonly SpeakerId[] }
  | { type: 'tour'; places: PlaceId[]; text: string }
  | { type: 'drift'; points: number; text: string }
  | { type: 'chase'; stars: number; text: string }
  | { type: 'earn'; money: number; text: string }
  /** Win a fist fight against one of the ROWDIES. */
  | { type: 'fight'; rowdy: string; text: string }
  /** Take a picture close to a place. */
  | { type: 'film'; place: PlaceId; text: string }
  /** Get into somebody else's car of this kind. */
  | { type: 'borrow'; kind: VehicleKind; text: string }
  /** Throw anything this far. */
  | { type: 'throw'; metres: number; text: string }
  /** Knock over this many loose things. */
  | { type: 'topple'; count: number; text: string }
  /** Pass every place in order before the rival reaches the last one. */
  | { type: 'race'; places: PlaceId[]; pace: number; text: string; rival?: 'wadha' }
  /** Walk into a room. */
  | { type: 'enter'; room: RoomId; text: string; meet?: readonly SpeakerId[] }
  /** A decision that the rest of the story remembers. */
  | { type: 'choose'; who: SpeakerId; text: string; options: readonly { id: string; label: string; /** Rials it costs to choose this. */ cost?: number }[] }
  | { type: 'quiz'; pass: number; questions: Question[] });
export interface Mission { /** Passengers get in only at this place. */ pickup?: PlaceId; id: string; title: string; from: SpeakerId; brief: string; startHour?: number; passengers?: SpeakerId[]; steps: Step[]; reward: Reward; ending?: boolean }

export const MISSIONS: Mission[] = [
  { id: 'wake-up', title: 'قوم يا حيدوزو!', from: 'tannah', brief: 'المحاضرة الساعة ٨ والدكتور صارم ما يرحم.', startHour: 7.5, reward: { money: 3, gpa: 0.1, rep: 3 }, steps: [
    { type: 'say', lines: [['tannah', 'حيدوزو! قوم قوم! الساعة سبع ونص والمحاضرة ثمان!'], ['haidozo', 'خمس دقايق بس...'], ['tannah', 'الدكتور صارم قال اللي يتأخر اليوم يحرمه. اركب الإيكو وروح!']] },
    { type: 'goto', place: 'lecture', text: 'وصّل عمرك القاعة قبل ما يبدا الدكتور', limit: 130, needsCar: true },
    { type: 'say', lines: [['prof', 'حيدوزو؟ واصل قبل الوقت؟ حد يصوّر هذي اللحظة.'], ['haidozo', 'أنا دوم منضبط يا دكتور.'], ['prof', 'الحضور مالك يقول كلام ثاني. اجلس.']] }] },
  { id: 'karak-run', title: 'كرك الشباب', from: 'abboud', brief: 'عبود الدب جوعان، وهذا خطر على الكل.', startHour: 16.4, reward: { money: 5, rep: 5 }, steps: [
    { type: 'say', lines: [['abboud', 'حيدوزو، أنا على وشك أشوف النور الأبيض. أبغى كرك.'], ['haidozo', 'توك شارب كرك!'], ['abboud', 'هذاك كان كرك الصبح. كرك العصر غير. ستة، وواحد زعفران.']] },
    { type: 'goto', place: 'karak', text: 'روح كرك ٧٧ وجيب الطلب', needsCar: true },
    { type: 'say', lines: [['karak', 'هلا حيدوزو! ستة كرك حال عبود؟ يعني خمسة له وواحد لكم.'], ['karak', 'سوق شوي شوي، لا ينكب الكرك في السيارة!']] },
    { type: 'goto', place: 'home', text: 'رجّع الكرك السكن قبل ما يبرد', limit: 230, needsCar: true, careful: 'الكرك' },
    { type: 'say', lines: [['abboud', 'الله! هذا هو معنى الصداقة.'], ['haidozo', 'والباقي؟'], ['abboud', 'الباقي؟ أي باقي؟']] }] },
  { id: 'stranded', title: 'طناح متورط', from: 'tannah', brief: 'خلص بترول طناح عند المحطة. نعم، عند المحطة.', startHour: 9.2, passengers: ['tannah'], reward: { money: 6, gpa: 0.1, rep: 5 }, steps: [
    { type: 'say', lines: [['tannah', 'ألو حيدوزو؟ السيارة خلص بترولها.'], ['haidozo', 'وينك؟'], ['tannah', 'عند محطة البترول.'], ['haidozo', '...'], ['tannah', 'ما عندي فلوس! تعال وعندي كويز!']] },
    { type: 'goto', place: 'fuel', text: 'روح جيب طناح من محطة البترول', needsCar: true },
    { type: 'goto', place: 'lecture', text: 'وصّل طناح الجامعة قبل الكويز', limit: 125, needsCar: true },
    { type: 'say', lines: [['tannah', 'أنقذتني! بس... الكويز على أي مادة؟'], ['haidozo', 'انزل يا طناح.']] }] },
  { id: 'parking', title: 'موقف بريال', from: 'abufarah', brief: 'سعيد زنبرك يبيع مواقف الشارع. والشارع ما حقه.', startHour: 17, reward: { money: 6, rep: 6 }, steps: [
    { type: 'say', lines: [['abufarah', 'حيدوزو، سعيد زنبرك حط كرسي قدام كرك ٧٧ وياخذ ريال على كل سيارة.'], ['haidozo', 'والناس تدفع؟'], ['abufarah', 'أنا دفعت. وطلبت فاتورة، ضحك علي. الفاتورة يا حيدوزو!']] },
    { type: 'goto', place: 'karak', text: 'روح كرك ٧٧، سعيد جالس على كرسيه', needsCar: true },
    { type: 'fight', rowdy: 'rowdy-karak', text: 'انزل وتفاهم مع سعيد زنبرك' },
    { type: 'say', lines: [['haidozo', 'هذا ريالك، وهذي الفاتورة. كتبها بخط يده.'], ['abufarah', 'فيها غلطة إملائية. بس مقبولة.']] }] },
  { id: 'jaddo-tour', title: 'جدو والفلج', from: 'jaddo', brief: 'جدو يبغى يعلّمك تاريخ البلاد، غصب.', startHour: 15.6, passengers: ['jaddo'], reward: { money: 8, gpa: 0.1, rep: 8 }, steps: [
    { type: 'say', lines: [['jaddo', 'يا ولدي، ساكن في بركة الموز وما تعرف فلج الخطمين؟ عيب!'], ['haidozo', 'أعرفه يا جدو، مريت عليه.'], ['jaddo', 'مرّيت! قوم شغّل السيارة، اليوم الدرس على حسابي.']] },
    { type: 'tour', places: ['falaj', 'castle', 'mud'], text: 'ودّي جدو يشوف: فلج الخطمين، حصن بيت الرديدة، حارة السيباني' },
    { type: 'say', lines: [['jaddo', 'الفلج هذا مسجّل في اليونسكو. ناس من آخر الدنيا تجي تشوفه، وأنت جنبه تلعب بلايستيشن.'], ['haidozo', 'صدق والله... مكان يرد الروح.']] }] },
  { id: 'debt', title: 'مدير المالية', from: 'abufarah', brief: 'ابو فرح فتح دفتر الديون.', startHour: 11, reward: { rep: 6, money: -15 }, steps: [
    { type: 'say', lines: [['abufarah', 'حيدوزو، عليك ١٥ ريال: كهرباء، ماي، وحصتك من الكنبة.'], ['haidozo', 'الكنبة لقيناها في الشارع!'], ['abufarah', 'والنقل؟ والتصميم الداخلي؟ راعي الكرك يدوّر حد يوصّل طلبات، روح اشتغل.']] },
    { type: 'earn', money: 15, text: 'اجمع ١٥ ريال (اشتغل توصيل من كرك ٧٧)' },
    { type: 'goto', place: 'home', text: 'ارجع السكن وسدّد ابو فرح' },
    { type: 'say', lines: [['abufarah', 'مضبوط. وهذا وصل استلام بثلاث نسخ.']] }] },
  { id: 'influencer', title: 'عريس الجنة بلوقر', from: 'arees', brief: 'عنده ١٢ متابع، منهم أمه بثلاث حسابات.', startHour: 16.2, passengers: ['arees'], reward: { money: 7, rep: 8 }, steps: [
    { type: 'say', lines: [['arees', 'قررت أصير بلوقر. أبغى صورة عند الحصن قبل لا تغيب الشمس.'], ['haidozo', 'وأنا موه دخلي؟'], ['arees', 'أنت المصور. جوالي كاميرته انكسرت من كثر ما صورت.']] },
    { type: 'film', place: 'castle', text: 'صوّر حصن بيت الرديدة: افتح الجوال (P) والكاميرا' },
    { type: 'film', place: 'falaj', text: 'صوّر فلج الخطمين. وعبود برّع الصورة' },
    { type: 'say', lines: [['arees', 'وريني... وين أنا في الصورة؟'], ['haidozo', 'أنت قلت صوّر الحصن.'], ['arees', 'صار عندي ثلاثة عشر متابع! لا، هذا حساب أمي الرابع.']] }] },
  { id: 'olympics', title: 'أولمبياد السكن', from: 'abboud', brief: 'اللجنة الأولمبية: عبود. والميدالية: غطا قدر.', startHour: 16.6, reward: { money: 9, rep: 9 }, steps: [
    { type: 'say', lines: [['abboud', 'سويت أولمبياد. رمي أغراض، وتكسير صفوف بالسيارة.'], ['haidozo', 'هذي مب رياضة، هذي مخالفة.'], ['abboud', 'المخالفة اللي فيها حكم تصير رياضة. وأنا الحكم.']] },
    { type: 'goto', place: 'pitch', text: 'روح الملعب، ساحة الشباب جنبه', needsCar: true },
    { type: 'throw', metres: 5, text: 'انزل، شيل أي شي وارميه ٥ أمتار' },
    { type: 'say', lines: [['abboud', 'خمسة أمتار! والرقم العالمي حق أمي، بالنعال، من المطبخ إلى الحوش.'], ['haidozo', 'أمك ما تلعب، أمك محترفة.'], ['abboud', 'الحين الإيكو. طيّح الكركبة كلها. لا تطيّحني أنا.']] },
    { type: 'topple', count: 8, text: 'طيّح ٨ أغراض بالسيارة في ساحة الشباب' },
    { type: 'say', lines: [['abboud', 'ذهبية! مبروك!'], ['haidozo', 'هذا غطا قدر يا عبود.'], ['abboud', 'رجّعه بعد التتويج. الرز على النار.']] }] },
  { id: 'groom', title: 'كشخة العريس', from: 'arees', brief: 'عريس الجنة عنده عرس. ما عرسه، بس لا تقول له.', startHour: 16.9, passengers: ['arees'], reward: { money: 12, rep: 10 }, steps: [
    { type: 'say', lines: [['arees', 'حيدوزو، وصّلني المجلس العام. بس ها! المصر أخذ مني ساعتين.'], ['haidozo', 'ومن العريس؟'], ['arees', 'ولد عم جارنا. بس الناس بتشوفني أنا.']] },
    { type: 'goto', place: 'bus', text: 'مرّ محطة باصات الجبل، ولد عمه يعطيك البخور', needsCar: true, careful: 'الكشخة' },
    { type: 'goto', place: 'council', text: 'وصّل العريس المجلس العام بدون ما تخرب الكشخة', limit: 210, needsCar: true, careful: 'الكشخة' },
    { type: 'say', lines: [['arees', 'شايف؟ كلهم يطالعوني.'], ['haidozo', 'لأنك لابس خنجر على جنب يا عريس.']] }] },
  { id: 'fridge', title: 'ثلاجة عبود', from: 'abboud', brief: 'ثلاجة السكن استقالت. عبود ما أكل من ساعة.', startHour: 10, reward: { money: 12, rep: 8 }, steps: [
    { type: 'say', lines: [['abboud', 'الثلاجة ماتت. وقفت دقيقة صمت، وبعدها أكلت كل اللي فيها قبل ما يخرب.'], ['haidozo', 'الإيكو ما تشيل ثلاجة.'], ['abboud', 'جارنا عنده بيكب. قال خذوه، بس رجّعوه وفيه بترول. يعني خذوه بس.']] },
    { type: 'borrow', kind: 'pickup', text: 'استلف بيكب الجيران' },
    { type: 'goto', place: 'fuel', text: 'روح المحطة، الأسطى عنده ثلاجة مستعملة', needsCar: true },
    { type: 'say', lines: [['mechanic', 'ثلاجة ممتازة. تبرّد، وتدفّي بعد، حسب مزاجها.'], ['haidozo', 'والصوت هذا؟'], ['mechanic', 'هذا صوتها وهي تفكر. سوق على مهلك، بابها يفتح وحده.']] },
    { type: 'goto', place: 'home', text: 'وصّل الثلاجة السكن وهي قطعة وحدة', limit: 200, needsCar: true, careful: 'الثلاجة' },
    { type: 'say', lines: [['abboud', 'حطوها جنب فراشي.'], ['haidozo', 'المطبخ يا عبود.'], ['abboud', 'خلاص، انقلوا فراشي المطبخ.']] }] },
  { id: 'drift-night', title: 'ليلة التفحيط', from: 'tannah', brief: 'طناح مراهن عليك. ما سألك.', startHour: 21, reward: { money: 15, rep: 10 }, steps: [
    { type: 'say', lines: [['tannah', 'حيدوزو، قلت حال الشباب إن الإيكو تفحط أحسن عن الكل.'], ['haidozo', 'الإيكو؟ هذي تتعب من المطب!'], ['tannah', 'راهنت بعشاء عبود. يعني حياتنا في خطر.']] },
    { type: 'drift', points: 1500, text: 'اجمع ١٥٠٠ نقطة تفحيط (مسافة + لف)' },
    { type: 'chase', stars: 2, text: 'الشرطة شافتك! اهرب منهم' },
    { type: 'say', lines: [['tannah', 'هههههه! شفت وجه الشرطي؟'], ['haidozo', 'شفت مستقبلي يروح. آخر مرة يا طناح.']] }] },
  { id: 'turbo', title: 'مازن تيربو', from: 'tannah', brief: 'طناح راهن مرة ثانية. وهذي المرة على الكنبة.', startHour: 20, reward: { money: 20, rep: 10 }, steps: [
    { type: 'say', lines: [['tannah', 'أعرف إني قلت آخر مرة...'], ['haidozo', 'طناح.'], ['tannah', 'مازن تيربو قال الإيكو تصلح حوش دجاج. راهنته على كنبة السكن!'], ['haidozo', 'عبود راقد على الكنبة!'], ['tannah', 'إيه، هو ضمن الرهان.']] },
    { type: 'goto', place: 'fuel', text: 'مازن تيربو ينتظرك عند المحطة', needsCar: true },
    { type: 'say', lines: [['racer', 'هذي هي؟ حسبتها أكبر. أو أجدد. أو سيارة.'], ['haidozo', 'أنت حاط ملصق نار على سيارة أبوك.'], ['racer', 'الملصق يزيد عشرين حصان! أول واحد يوصل الحصن.']] },
    { type: 'race', places: ['karak', 'castle'], pace: 15, text: 'اسبق مازن: مرّ على كرك ٧٧ وبعده الحصن' },
    { type: 'say', lines: [['racer', 'التواير باردة. والشمس في عيني.'], ['haidozo', 'الساعة ثمان الليل يا مازن.'], ['racer', 'القمر طيب! القمر في عيني!']] }] },
  { id: 'procession', title: 'سيارة الزفة', from: 'arees', brief: 'عريس الجنة وعدهم بسيارة فخمة. ما عنده سيارة.', startHour: 16.5, reward: { money: 22, rep: 10 }, steps: [
    { type: 'say', lines: [['arees', 'حيدوزو، قلت لأهل العرس إن سيارة الزفة علي.'], ['haidozo', 'وعندك سيارة؟'], ['arees', 'عندي ثقة. وفي وحش واقف في البلاد وراعيه مسافر.'], ['haidozo', 'وراعيه يدري؟'], ['arees', 'بيدري يوم يشوف الصور.']] },
    { type: 'borrow', kind: 'muscle', text: 'استلف الوحش قبل ما يبدا العرس' },
    { type: 'goto', place: 'karak', text: 'مرّ كرك ٧٧، الورد هناك', needsCar: true },
    { type: 'say', lines: [['karak', 'هذا الورد. وهذي ستة كرك هدية للعروس.'], ['haidozo', 'الورد حق السقف؟'], ['karak', 'الورد للسقف، والكرك للكراسي. لا تغلط بينهم، غلط واحد قبلك.']] },
    { type: 'goto', place: 'council', text: 'وصّل سيارة الزفة المجلس العام والورد بعده عليها', limit: 260, needsCar: true, careful: 'الورد' },
    { type: 'say', lines: [['arees', 'الله! حتى المعرس نزل يتصور مع السيارة.'], ['haidozo', 'والعروس؟'], ['arees', 'تسأل كم حصان.']] }] },
  { id: 'mountain', title: 'طريق الجبل', from: 'jaddo', brief: 'الجبل الأخضر ما يستقبل السيارات التعبانة.', startHour: 5.8, passengers: ['jaddo', 'abboud'], reward: { money: 18, rep: 10 }, steps: [
    { type: 'say', lines: [['jaddo', 'الشروق من طريق الجبل يا ولدي، هذا اللي ينسيك الفاينل.'], ['abboud', 'أنا جاي معكم. جبت الفطور... كان عندنا فطور.'], ['jaddo', 'لو السيارة ضعيفة، مرّ على الورشة أول.']] },
    { type: 'goto', place: 'mountain', text: 'اطلع بداية طريق الجبل الأخضر قبل الشروق', limit: 260, needsCar: true },
    { type: 'say', lines: [['jaddo', 'شوف! هذي بركة الموز كلها تحتك.'], ['haidozo', 'والله تستاهل. ما كنت أعرف إن البلاد بهذا الجمال.'], ['abboud', 'منظر يفتح النفس. حد عنده شي ينوكل؟']] }] },
  { id: 'final', title: 'الفاينل', from: 'prof', brief: 'ليلة وحدة تفصلك عن التخرج.', startHour: 9.3, reward: { gpa: 0.6, rep: 5 }, steps: [
    { type: 'say', lines: [['prof', 'حيدوزو، اليوم الفاينل. لا أعذار، لا جدّة مريضة.'], ['haidozo', 'جدّتي بخير يا دكتور، أنا اللي مريض.']] },
    { type: 'goto', place: 'lecture', text: 'روح القاعة حال الاختبار النهائي', limit: 150 },
    { type: 'quiz', pass: 3, questions: [
      { q: 'متى انضم فلج الخطمين لقائمة التراث العالمي في اليونسكو؟', options: ['٢٠٠٦', '١٩٧٠', '٢٠٢٠'], answer: 0 },
      { q: 'كم بيسة في الريال العماني؟', options: ['١٠٠', '٥٠٠', '١٠٠٠'], answer: 2 },
      { q: 'بركة الموز هي البوابة إلى...', options: ['رمال وهيبة', 'الجبل الأخضر', 'بحر صلالة'], answer: 1 },
      { q: 'نظام الأفلاج يعتمد على...', options: ['مضخات كهرباء', 'الجاذبية وميل الأرض', 'صهاريج'], answer: 1 }] },
    { type: 'say', lines: [['prof', 'نجحت. لا تسألني كيف، أنا بعد مستغرب.'], ['haidozo', 'الحمد لله! الحمد لله!']] }] },
  { id: 'graduation', title: 'يوم التخرج', from: 'haidozo', brief: 'كل الشباب معك. آخر مشوار.', startHour: 17.2, passengers: ['tannah', 'abboud', 'arees', 'jaddo', 'abufarah'], reward: { money: 50, rep: 25 }, ending: true, steps: [
    { type: 'say', lines: [['abufarah', 'كلنا في سيارة وحدة. وفّرنا بترول.'], ['abboud', 'أنا قدّام.'], ['arees', 'لا حد يلمس المصر!'], ['jaddo', 'سابع سنة لي هنا، وأول مرة أحضر تخرج.'], ['haidozo', 'يلا يا شباب... حال آخر مرة.']] },
    { type: 'goto', place: 'gate', text: 'ودّي الشباب بوابة الجامعة', needsCar: true },
    { type: 'goto', place: 'lecture', text: 'كمّل حفل التخرج', needsCar: true },
    { type: 'say', lines: [['prof', 'والآن... حيدوزو. مبروك يا ولدي، رفعت راسنا.'], ['tannah', 'حيدوزووووو!'], ['haidozo', 'من كنبة قدّام السكن إلى منصة التخرج. ما نسيت حد منكم.']] }] },
];

/** The story as it was before these missions were added; old saves count along this list. */
const FIRST_STORY = ['wake-up', 'karak-run', 'stranded', 'jaddo-tour', 'debt', 'groom', 'drift-night', 'mountain', 'final', 'graduation'];
/** The second version of the story. */
const SECOND_STORY = ['wake-up', 'karak-run', 'stranded', 'parking', 'jaddo-tour', 'debt', 'influencer', 'groom', 'fridge', 'drift-night', 'turbo', 'mountain', 'final', 'graduation'];
/** Which story an index in a save belongs to. */
export const STORY = 3;
/** Finds the same mission again for a save from an older story. A finished story stays finished. */
export function resumeAt(index: number, story: number | undefined): number {
  if (story === STORY) return Math.min(index, MISSIONS.length);
  const id = (story === 2 ? SECOND_STORY : FIRST_STORY)[index], at = MISSIONS.findIndex((m) => m.id === id);
  return at < 0 ? MISSIONS.length : at;
}
