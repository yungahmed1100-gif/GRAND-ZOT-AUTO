import type { SpeakerId } from './cast';

export type Saying = readonly [SpeakerId, string];
/** A few words between people in the same car. */
export interface Exchange { lines: readonly Saying[]; /** Only during these missions. */ during?: readonly string[] }
export type Jolt = 'crash' | 'fast' | 'drift' | 'escaped';
/** What the talk needs to know each moment. */
export interface Ride { /** Everybody in the car besides him. */ aboard: readonly SpeakerId[]; mission: string | null; /** No jokes in a chase, in a conversation or when time is short. */ hush: boolean }

export const EXCHANGES: readonly Exchange[] = [
  { during: ['stranded'], lines: [['tannah', 'سؤال المقابلة الأول: وين تشوف عمرك بعد خمس سنين؟'], ['haidozo', 'وموه بتقول؟'], ['tannah', 'في محطة فيها بترول.']] },
  { during: ['stranded'], lines: [['tannah', 'أربعين ثانية ضاعت في الدوار.'], ['haidozo', 'أعطيت الناس طريق.'], ['tannah', 'أنا بعد من الناس.']] },
  { during: ['jaddo-tour'], lines: [['jaddo', 'يوم كنت أشتغل سواق تاكسي، ركب معي وزير.'], ['haidozo', 'أي وزير؟'], ['jaddo', 'ما قال. بس كان يطالع من الشباك مثل وزير.']] },
  { during: ['jaddo-tour'], lines: [['jaddo', 'هذي النخلة أعرفها.'], ['haidozo', 'كيف تعرف نخلة؟'], ['jaddo', 'يوم كنت أشتغل في المزارع طحت منها. ما تنسى الأول.']] },
  { during: ['influencer'], lines: [['arees', 'كيف وجهي الحين؟ يخوّف؟'], ['haidozo', 'شكلك تدوّر حمام.'], ['arees', 'هذا هو! أثبت عليه.']] },
  { during: ['influencer'], lines: [['haidozo', 'ليش وقفت سيارة الشايب؟'], ['arees', 'تايره ناقص هوا. هددته لين نفخناه.']] },
  { during: ['trophy'], lines: [['arees', 'الدرع ثقيل.'], ['haidozo', 'الذنب ثقيل.'], ['arees', 'لا، الدرع. خمسة كيلو.']] },
  { during: ['trophy'], lines: [['haidozo', 'ليش تاخذ أشياء الناس؟'], ['arees', 'لو قلت لهم إنها خربانة ما يسمعوا. لو اختفت، يلاحظوا.'], ['haidozo', '...هذا منطق.'], ['arees', 'لا تخبر حد.']] },
  { during: ['date'], lines: [['jaddo', 'كيف شكلي؟'], ['haidozo', 'المصر مايل.'], ['jaddo', 'هذا ميلان خبرة.'], ['haidozo', '...'], ['jaddo', 'عدله لي يا ولدي. يدي ترجف.']] },
  { during: ['date'], lines: [['jaddo', 'لو سألتني عن شغلي؟'], ['haidozo', 'أي واحد فيهم؟'], ['jaddo', 'هذي هي المشكلة.']] },
  { during: ['keeper'], lines: [['arees', 'الخباز يطالع كتفك قبل الكورة. لا تطالع وين بتشوت.'], ['haidozo', 'كيف عرفت؟'], ['arees', 'راقبته أسبوع. كنت أبغى خبز.']] },
  { during: ['keeper'], lines: [['haidozo', 'ليش ما تعتذر له وبس؟'], ['arees', 'اعتذرت.'], ['haidozo', 'متى؟'], ['arees', 'لصقت له القاعدة. أكثر من كذا كلام.']] },
  { during: ['thursday'], lines: [['tannah', 'عندي في الجدول خانة فاضية من ستة أسابيع. «الفاعل».'], ['haidozo', 'وموه بتكتب؟'], ['tannah', '...بمسح الخانة.']] },
  { during: ['thursday'], lines: [['haidozo', 'أبوك يتصل بك؟'], ['tannah', 'كل أحد. ست دقايق. خمس منهن عن الطقس.'], ['haidozo', 'والسادسة؟'], ['tannah', 'نسكت. هذي أحسن دقيقة.']] },
  { during: ['interview'], lines: [['tannah', 'اسألني أي سؤال.'], ['haidozo', 'كيف حالك؟'], ['tannah', '...هذا ما تدربت عليه.']] },
  { during: ['interview'], lines: [['tannah', 'المرة السادسة سألوني عن هواياتي. قلت: الجداول.'], ['haidozo', 'وموه قالوا؟'], ['tannah', 'يؤسفنا.']] },
  { during: ['groom'], lines: [['haidozo', 'موه في الهدية؟'], ['arees', 'ساعة جدارية.'], ['haidozo', 'اشتريتها؟'], ['arees', 'كانت لهم. أخذتها من العرس بالغلط. كانت واقفة، وصلحتها.']] },
  { during: ['oil'], lines: [['father', 'يمين.'], ['haidozo', 'أعرف الطريق يبه.'], ['father', 'أدري.']] },
  { during: ['oil'], lines: [['haidozo', 'الراديو يضايقك؟'], ['father', 'لا.'], ['haidozo', 'أطفيه؟'], ['father', 'خله. أمك تحب هذي.']] },
  { during: ['oil'], lines: [['father', 'السيارة نظيفة.'], ['haidozo', 'غسلتها أمس.'], ['father', 'عشاني؟'], ['haidozo', '...صدفة.'], ['father', 'مثلي.']] },
  { during: ['mountain'], lines: [['abboud', 'الأذن تنسد من الارتفاع.'], ['jaddo', 'ابلع ريقك.'], ['abboud', 'أبلع سندويش. نفس الشي.']] },
  { during: ['mountain'], lines: [['jaddo', 'يوم كنت أشتغل في الجبل كنت أسمع الورد يفتح.'], ['abboud', 'أنا أسمع الخبز يستوي.'], ['jaddo', 'إذًا تفهمني.']] },
  { during: ['graduation'], lines: [['abboud', 'حد جالس على يدي.'], ['tannah', 'هذي يدي أنا.'], ['abboud', 'وأنا يدي وين؟']] },
  { during: ['graduation'], lines: [['jaddo', 'من بيسوق فينا بعد اليوم؟'], ['haidozo', 'أنا. الشهادة ما تلغي الليسن.'], ['abufarah', '(راقد) الحمد لله. (شخير)']] },
  { during: ['graduation'], lines: [['arees', 'حد يبكي؟'], ['tannah', 'لا.'], ['abboud', 'إيه.'], ['arees', 'زين. حسبته أنا.']] },
  { during: ['abboud-2'], lines: [['abboud', 'خايف محد يجي.'], ['haidozo', 'ولو محد جا؟'], ['abboud', 'آكلهن كلهن. حتى خطتي الثانية تخوّفني.']] },
  { during: ['arees-2'], lines: [['arees', 'لو سألوني عن عمري؟'], ['haidozo', 'قول عمرك.'], ['arees', 'بدون تهديد؟'], ['haidozo', 'بدون تهديد.'], ['arees', 'صعب.']] },
  { during: ['arees-2'], lines: [['arees', 'رد السلام بيدين ولا بيد؟'], ['haidozo', 'بيد. والثانية خارج جيوب الناس.']] },
  { during: ['jaddo-2'], lines: [['jaddo', 'لو نجحت بتنسوني؟'], ['haidozo', 'أنت عليك دور غسيل الصحون يوم الخميس.'], ['jaddo', '...الحمد لله.']] },
  { during: ['racer-2'], lines: [['racer', 'تسوق مثل جدتي.'], ['haidozo', 'جدتك وصلت كل مشاويرها.'], ['racer', 'صح. بس ببطء.']] },
  { during: ['layan-2'], lines: [['layan', 'مطب! انتبه!'], ['haidozo', 'هذا ظل.'], ['layan', 'الترمس ما يعرف الفرق.']] },
  // Arguments that never end.
  { lines: [['tannah', 'الرز ما هو أكل رياضي.'], ['abboud', 'السومو رياضة.'], ['tannah', '...'], ['abboud', 'سكت. سجلوها.']] },
  { lines: [['abboud', 'لو الواحد أكل وهو يمشي، ينحسب؟'], ['tannah', 'ينحسب.'], ['abboud', 'ولو ركض؟'], ['tannah', 'أبغى أشوف هذا.']] },
  { lines: [['jaddo', 'السر مع البنات: اسمع أكثر مما تتكلم.'], ['arees', 'وأنت سويتها؟'], ['jaddo', 'مرة. سمعتها تقول لا.']] },
  { lines: [['arees', 'لو عجبتني وحدة أصلح لها شي.'], ['jaddo', 'وتخبرها؟'], ['arees', 'مجنون؟']] },
  { lines: [['abufarah', '(راقد) من دفع البترول؟'], ['tannah', 'أنا.'], ['abboud', 'أنا.'], ['abufarah', '(راقد) أنا. (شخير)']] },
  { lines: [['tannah', 'اجلس مستقيم. ظهرك صار علامة استفهام.'], ['haidozo', 'السؤال: متى نوصل؟']] },
  { lines: [['tannah', 'تسوق بيد وحدة.'], ['haidozo', 'والثانية ترتاح.'], ['tannah', 'محد عطاها إجازة.']] },
  { lines: [['jaddo', 'يوم كنت أشتغل معلم سواقة، رسبت كل طلابي.'], ['haidozo', 'ليش؟'], ['jaddo', 'ما كان عندي ليسن. ما حبيت أظلمهم.']] },
  { lines: [['abboud', 'شميت؟ لفة يمين، ثالث باب، سمبوسة.'], ['haidozo', 'الشباك مسكّر.'], ['abboud', 'وأنا مفتوح.']] },
  { lines: [['abboud', 'البارحة خسرت من ولد عمره تسع.'], ['haidozo', 'عمدًا؟'], ['abboud', 'أول ثلاث عمدًا.']] },
  { lines: [['arees', 'هذا الموقف كان عليه خلاف.'], ['haidozo', 'مع من؟'], ['arees', 'مع لوحة. أنا اللي ركبتها بعدين.']] },
];
type Reply = readonly [Jolt, SpeakerId, string];
/** Said at once when something happens. */
export const JOLTS: readonly Reply[] = [
  ['crash', 'tannah', 'سجلت: صدمة رقم... ضاع العد.'], ['crash', 'tannah', 'البريك. الدواسة اللي في النص.'], ['fast', 'tannah', 'بهذي السرعة نوصل قبل الموعد. أو قبل السيارة.'], ['drift', 'tannah', 'الطريق كان مستقيم يا حيدوزو.'], ['escaped', 'tannah', 'نبضي ١٦٠. ينحسب كارديو.'],
  ['crash', 'abboud', 'السندويش! ...بخير. الحمد لله. وأنتوا؟'], ['crash', 'abboud', 'هذي هضمتني.'], ['fast', 'abboud', 'خفف، الأكل يطلع قبلي.'], ['drift', 'abboud', 'دوخة على الريق حرام عليك.'], ['escaped', 'abboud', 'الخوف يجوّع. حد لاحظ؟'],
  ['crash', 'arees', 'الليلة بصلحها. ما قلت شي.'], ['crash', 'arees', 'الجدار اللي بدا. أنا شاهد.'], ['fast', 'arees', 'أسرع؟ أنا ما خايف. يدي ماسكة الباب عشان الباب.'], ['drift', 'arees', 'زين. مرة ثانية، وطالع قدامك.'], ['escaped', 'arees', 'محد شاف شي. ولا نحن.'],
  ['crash', 'jaddo', 'يوم كنت سمكري كنت أدعي لأمثالك.'], ['crash', 'jaddo', 'المصر! ...ثابت. كمّل.'], ['fast', 'jaddo', 'يوم كنت أشتغل طيار... خفف يا ولدي، ما كنت طيار!'], ['drift', 'jaddo', 'شفت الشارع مرتين. نفس الشارع.'], ['escaped', 'jaddo', 'يوم كنت أشتغل مهرب... بضايع! بضايع! ليش تطالعوني؟'],
  ['crash', 'abufarah', '(راقد) ثلاثة ريال. (شخير)'], ['crash', 'abufarah', '(راقد) وصلنا؟'], ['fast', 'abufarah', '(راقد) البترول يصرخ.'], ['drift', 'abufarah', '(راقد) حد قلبني على الجنب الثاني؟ شكرًا.'], ['escaped', 'abufarah', '(راقد) فاتني شي؟ لا تقولوا.'],
  ['crash', 'father', 'الصدام.'], ['crash', 'father', '...'], ['fast', 'father', 'محد مستعجل.'], ['drift', 'father', 'التواير.'],
  ['crash', 'racer', 'هذي خمس ريال. أعرف الأسعار.'], ['fast', 'racer', 'أخيرًا! تحسبت إنها ما فيها رابع!'], ['drift', 'racer', 'أنا علمته! أنا!'],
  ['crash', 'layan', 'الترمس! شوف الطريق، الترمس ما له إلا أنا!'], ['fast', 'layan', 'الكرك بيوصل زبدة.'],
];

/** Missions in which nobody starts an old argument. */
const SOLEMN = ['oil', 'thursday'];
const READ_BASE = 1.7, READ_LETTER = 0.055, REST = [7, 13] as const, FIRST = 4, CALM = 9;
/** Seconds a line stays on screen. */
export const readTime = (text: string): number => READ_BASE + text.length * READ_LETTER;

/** Lets the people in the car talk while he drives. It never stops the game. */
export class CarTalk {
  /** What is being said now. */
  now: Saying | null = null;
  private queue: readonly Saying[] = [];
  private left = 0;
  private rest = FIRST;
  private calm = 0;
  private readonly heard = new Set<string>();
  constructor(private readonly random: () => number = Math.random) {}

  update(dt: number, ride: Ride): void {
    this.calm = Math.max(0, this.calm - dt);
    if (ride.hush) { this.stop(); return; }
    if (this.now) {
      if (!this.present(this.now[0], ride)) { this.stop(); return; }
      if ((this.left -= dt) > 0) return;
      this.next(); return;
    }
    if (!ride.aboard.length) { this.rest = FIRST; return; }
    if ((this.rest -= dt) > 0) return;
    const fits = EXCHANGES.filter((e) => !this.heard.has(e.lines[0][1]) && (e.during ? ride.mission !== null && e.during.includes(ride.mission) : !SOLEMN.includes(ride.mission ?? '')) && e.lines.every(([who]) => this.present(who, ride))), own = fits.filter((e) => e.during), pool = own.length ? own : fits;
    this.rest = REST[0] + this.random() * (REST[1] - REST[0]); if (!pool.length) return;
    const pick = pool[Math.floor(this.random() * pool.length)]; this.heard.add(pick.lines[0][1]); this.queue = pick.lines; this.next();
  }
  /** Something happened to the car: one of them has a word to say about it. */
  jolt(what: Jolt, ride: Ride): void {
    if (ride.hush || this.calm > 0) return;
    const fits = JOLTS.filter(([kind, who]) => kind === what && ride.aboard.includes(who)); if (!fits.length) return;
    const fresh = fits.filter(([, , text]) => !this.heard.has(text)), pool = fresh.length ? fresh : fits, [, who, text] = pool[Math.floor(this.random() * pool.length)];
    this.heard.add(text); this.calm = CALM; this.queue = [[who, text]]; this.next();
  }
  /** Quiet at once; the rest of the talk is lost, as in life. */
  stop(): void { this.now = null; this.queue = []; this.rest = Math.max(this.rest, FIRST); }
  private present(who: SpeakerId, ride: Ride): boolean { return who === 'haidozo' || ride.aboard.includes(who); }
  private next(): void { const [line, ...rest] = this.queue; this.now = line ?? null; this.queue = rest; if (line) this.left = readTime(line[1]); }
}
