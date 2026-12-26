import type { HomieId } from './cast';
import type { GameState } from './state';

/** What people can know about him at this moment. */
export interface Facts { /** The mission he finished last. */ last: string | null; plot: readonly string[]; /** Personal stories that are over. */ tales: readonly string[]; /** Clips from the last hours: a crash, a fight, a fine. */ recent: ReadonlySet<string>; raining: boolean; hour: number; stars: number; /** Damage to what he drove last, 0 to 100. */ dents: number; dirty: boolean; debt: number; money: number; gpa: number }
export interface Remark { text: string; /** Only said while this is true, and then before anything general. */ when?: (f: Facts) => boolean }
export interface StreetRemark extends Remark { reply: string; back: string }

const FRESH_HOURS = 4;
/** Moments that are still news. */
export const recentOf = (s: Pick<GameState, 'posts' | 'day' | 'hour'>): ReadonlySet<string> => new Set(s.posts.filter((p) => (s.day - p.day) * 24 + s.hour - p.hour < FRESH_HOURS).map((p) => p.moment));

const after = (...ids: string[]) => (f: Facts) => f.last !== null && ids.includes(f.last), just = (moment: string) => (f: Facts) => f.recent.has(moment), knows = (choice: string) => (f: Facts) => f.plot.includes(choice), told = (tale: string) => (f: Facts) => f.tales.includes(tale);
const wet = (f: Facts) => f.raining, late = (f: Facts) => f.hour >= 22 || f.hour < 5, dented = (f: Facts) => f.dents > 35;

export const REMARKS: Readonly<Record<HomieId, readonly Remark[]>> = {
  tannah: [
    { text: 'شفت الحادث. زاوية الدخول غلط، والسرعة غلط، والجدار صح.', when: just('crash') },
    { text: 'هربت من الشرطة؟ زين. نبضك كم؟ لا تجاوب، أشوفه من هنا.', when: just('escape') },
    { text: 'مخالفة. حطيتها في جدول المصروفات تحت خانة «حيدوزو». الخانة امتلت.', when: just('busted') },
    { text: 'خسرت الهوشة لأن ريولك وقفت. بكرة ٥:٣٠، حبل قفز.', when: just('fightLost') },
    { text: 'فزت؟ يسارك زين. يمينك تسلم على الناس.', when: just('fightWon') },
    { text: 'الصدمات في السيارة: سبع. عديتهن. ثلاثة منهن اليوم.', when: dented },
    { text: 'تمطر. ألغيت الجري وحطيت بداله درج. ثمانين طابق. السكن طابق واحد.', when: wet },
    { text: 'المقابلة؟ قالوا بنتصل بك. ...الجوال مشحون. تأكدت أربع مرات.', when: after('stranded', 'water', 'parking') },
    { text: 'ركبت مؤقت في الحمام. الدش أربع دقايق، والصابون ممنوع بعد الثانية.', when: after('water') },
    { text: 'أبوك يصب نص لتر بالضبط. ما يقيس. أنا قست وراه.', when: after('thursday') },
    { text: 'فضّيت الدرج. حطيت فيه حبل قفز. ...خليت ورقة وحدة، الأولى. عشان أذكر.', when: after('interview') },
    { text: 'ملف التنظيف في مكانه الجديد. وعندي نسختين. الثانية حال النسخة الأولى.', when: after('inspection') },
    { text: 'قلت لأبوك الصدق. هذا أصعب من خمسين ضغط. جربت الاثنين.', when: knows('father') },
    { text: 'أمك سألتني عن موعد رقادك وعطيتها الدقيقة. السموحة. ما أعرف أكذب بدون جدول.', when: after('dinner') },
    { text: 'رقدت سبع ساعات البارحة. ما عرفت موه أسوي بهن.', when: told('tannah') },
    { text: 'الساعة هذي وأنت صاحي؟ أنا بعد. بس أنا كاتبها.', when: late },
    { text: 'أرسلت ٤٢ سيرة ذاتية. الردود؟ عندي لهن درج.' },
    { text: 'ليش واقف؟ امشي وأنت تسولف. مئة خطوة، ما حد مات منها.' },
    { text: 'عبود يقول الرز أكل رياضي. قلت له أي رياضة؟ قال: كلهن.' },
    { text: 'كتبت لك خطة للفصل. أول بند: افتح الكتاب. البند الثاني ما كتبته، خفت أستعجل.' },
    { text: 'الدرج اللي عند راسي لا تفتحه. فيه أوراق. ...رسايل. عادي. من شركات.' },
  ],
  abboud: [
    { text: 'سمعت الصدمة وطاحت الملعقة من يدي. ما خفت على الملعقة، خفت عليك. شوي.', when: just('crash') },
    { text: 'هربت من الشرطة على معدة فاضية؟ أنت بطل. وأنت غلطان.', when: just('escape') },
    { text: 'انهزمت؟ تعال العب معي. بخسر لك، ما بتلاحظ.', when: just('fightLost') },
    { text: 'أخذوا منك فلوس؟ اجلس. عندي نص سندويش. هذا أكبر شي أقدر أقوله.', when: just('busted') },
    { text: 'شفت مقطع القفزة. الإيكو طارت مثل بيضة. ونزلت مثل بيضة.', when: just('jump') },
    { text: 'مطر! هذا جو عدس. كل جو له أكلة، بس هذا متفق عليه.', when: wet },
    { text: 'الثلاجة الجديدة تسولف بالليل. البارحة قالت «طق». أنا أفهمها.', when: after('fridge') },
    { text: 'ابو فرح رقد عشرين ساعة. حطيت الصحن جنب خشمه، وقام ياكل وهو راقد. إنجاز مشترك.', when: after('awake') },
    { text: 'الولد غلبني البارحة. صدق غلبني. أول مرة أزعل وأنا مبسوط، ما عرفت آكل موه.', when: after('gamer') },
    { text: 'الماي رجع. طبخت شوربة عشان أتأكد. ثلاث مرات تأكدت.', when: after('water') },
    { text: 'غطا القدر رجع مكانه. بس الحين كل ما أطبخ أحس إني فزت.', when: after('olympics') },
    { text: 'لو ما قلت خمسة من أربعة... أنا عادةً ما أغلط في الأرقام إلا في الأقساط.', when: after('dinner') },
    { text: 'أمك علمتني القبولي. قالت لا تخبر حد. قلت لها: يا خالة، أنا قدر مسكّر.', when: knows('table') },
    { text: 'بسطة المشكاك كل خميس. تعال جوعان، ولا تجي بعد.', when: told('abboud') },
    { text: 'السيارة فيها ضربة مثل عضة. ما أنا.', when: dented },
    { text: 'الساعة هذي ما هي وقت أكل. هذي وقت ثلاجة. في فرق.', when: late },
    { text: 'أنا أحسن لاعب بلايستيشن في عمان. اسأل أي حد غلبني، بيقول لك كنت طيب.' },
    { text: 'ولد الجيران نجح اليوم. يعني اليوم ألعب صدق. مسكين.' },
    { text: 'طناح قال لي جرب صدر دجاج بدون رز. قلت له: وليش أزعل الدجاجة مرتين؟' },
    { text: 'الصداقة مثل الرز. إذا رفعت الغطا كل شوي، ما يستوي. اجلس واسكت.' },
    { text: 'جهاز التحكم الأيسر خربان. أعطيه الضيف. لا، أعطيه نفسي. ما أعرف أكون شرير.' },
  ],
  arees: [
    { text: 'من صدمك؟ عطني اسمه. ...جدار؟ عطني عنوانه.', when: just('crash') },
    { text: 'الشرطة ما لحقتك؟ عادي. تركت لهم مخروط في الطريق. رجعته بعدين.', when: just('escape') },
    { text: 'واحد ضربك؟ بروح له. بكلمه بس. وبصلح له الباب اللي بكسره.', when: just('fightLost') },
    { text: 'غلبته. زين. الحين روح اسأل عن خشمه.', when: just('fightWon') },
    { text: 'استلفت سيارة؟ القانون عندي: ترجع أنظف مما كانت. غير كذا اسمها سرقة.', when: just('borrowed') },
    { text: 'إيكوك فيها كسر جنب المصباح. لا تلمسه. الليلة تختفي ساعتين وبعدها ترجع.', when: dented },
    { text: 'أبو المعرس يدوّرني يبغى يشكرني. غيرت الطريق مرتين اليوم.', when: after('groom', 'procession') },
    { text: 'الأسطى قال لي شكرًا. من خلالك، بس وصلت. ما رقدت.', when: after('trophy', 'date') },
    { text: 'شربت شاهي الأسطى. كوب واحد. ...ثلاثة. الكوب كان صغير.', when: after('keeper') },
    { text: 'الكاب الثاني؟ محد يسأل عنه. لقيته على باب السكن، ومعه ورقة «ش». ما كملها. زين.', when: after('awake') },
    { text: 'سمعت إن حد يصلح سيارتك قبلي. طلع أبوك. ...خلاص، هو أولى.', when: after('thursday') },
    { text: 'الخزانة في السكن ضيقة. وفيها شي يتحرك. أظنه جورب عبود.', when: after('inspection') },
    { text: 'أمك عطتني سمبوسة من تحت الباب. محد سوا لي كذا من قبل. لا تخبر حد.', when: (f) => f.last === 'dinner' || f.last === 'mountain' },
    { text: 'أبوها يتصل كل يوم يسألني عن المضخة. المضخة ما فيها شي. يبغى يسولف.', when: told('arees') },
    { text: 'الدراجة ما تحب المطر. غطيتها بجاكيتي. الجاكيت ما يحب المطر بعد.', when: wet },
    { text: 'ارقد. الشارع عندي الليلة. ...موه؟ أسقي زرع جدو. أمر عادي.', when: late },
    { text: 'لا تطالع الدراجة كذا. تعرف اللي يطالعها.' },
    { text: 'قالوا لي أخوّف. ركّبت لمبات للدراجة. الحين الأطفال يلحقوني.' },
    { text: 'واحد أخذ مكان عجوز في الصف. رجّعته. الصف كله رجع.' },
    { text: 'هذا المفتاح لقيته. وهذا الباب لقيته. الباقي صدفة.' },
    { text: 'ما أجلس. الجالس يتأخر ثانية. ...ثلاث سنين واقف وما صار شي. بس لو صار.' },
  ],
  jaddo: [
    { text: 'يوم كنت أشتغل في التأمين، هذي الصدمة اسمها «قضاء وقدر وحيدوزو».', when: just('crash') },
    { text: 'الشرطة لحقتك؟ يوم كنت أشتغل سواق إسعاف كنت أنا اللي ألحقهم.', when: just('escape') },
    { text: 'مخالفة؟ يوم كنت أشتغل في البلدية كنت أكتبها بقلم رصاص. فصلوني.', when: just('busted') },
    { text: 'طلعت مع بنت محترمة؟ موه قلت لها؟ أنا دوم أبدا زين. المشكلة يوم توافق.', when: just('outing') },
    { text: 'المطر! يوم كنت أشتغل في الأرصاد قلت بتمطر. سنة كاملة وأنا أقول. اليوم صدقت.', when: wet },
    { text: 'المرشدة اللي عند الفلج أرسلت لي: «متى الجولة الثانية؟» غيرت رقمي.', when: after('jaddo-tour', 'debt') },
    { text: 'الخميس عندي دوام. دوام! قلتها لراعي الدكان وهو ما سألني.', when: after('date', 'groom') },
    { text: 'سائح سألني كم عمر الحصن. قلت: ما أعرف. قال: أول مرشد صادق أشوفه. وعطاني ريال.', when: after('date', 'fridge') },
    { text: 'يوم كنت أشتغل... مرشد سياحي. هذي صدق! ليش تضحك؟', when: after('awake', 'thursday') },
    { text: 'قلت لأمك مكتبة، ونسيت إنها تسكّر ثمان. يوم كنت أشتغل جاسوس... لا، ما اشتغلت جاسوس. واضح.', when: after('dinner') },
    { text: 'أبوك قليل كلام. يوم كنت أشتغل مذيع كنت أخاف من أمثاله.', when: after('oil') },
    { text: 'الحين معي مفتاح السكن. أول مرة أدخل من الباب وما أحس إني ضيف.', when: told('jaddo') },
    { text: 'السيارة هذي يبغى لها سمكري. يوم كنت سمكري كنت أقول: يبغى لها سيارة.', when: dented },
    { text: 'الساعة هذي؟ يوم كنت أشتغل حارس ليلي كنت أرقد فيها. عادة وما راحت.', when: late },
    { text: 'يوم كنت أشتغل صياد، صدت سمكة بهالكبر. ...لا، بهالكبر. لا تطالع يدي، اسمع القصة.' },
    { text: 'يوم كنت أشتغل طباخ في سفينة، كان البحر هو اللي يحرك القدر.' },
    { text: 'عمري ٣٥ يا ولدي. اللحية هي اللي مستعجلة.' },
    { text: 'سلمت علي بائعة العسل. عدلت المصر ورديت السلام على العسل.' },
    { text: 'أنا في السنة السابعة. البناية هذي أصغر مني في الجامعة.' },
    { text: 'عريس الجنة سألني كيف يكلم البنات. قلت له: ابتسم. خاف منه الشارع كله.' },
    { text: 'يوم كنت أشتغل سباك... تسمع الماي؟ لا؟ شايف. كنت زين.' },
  ],
  abufarah: [
    { text: '(راقد) الصدمة هذي من اليمين. ثلاثة ريال. (شخير)', when: just('crash') },
    { text: '(راقد) اللي يهرب من الشرطة يوصل البيت تعبان. واللي يوقف يوصل فقير. (شخير)', when: just('escape') },
    { text: '(يفتح عين) المخالفة انكتبت. لا تطالعني. دفعت نصها... في الحلم. (شخير)', when: just('busted') },
    { text: '(راقد) تحسب إني ما أدري عن الدين؟ أنا راقد، والدفتر صاحي.', when: (f) => f.debt > 0 },
    { text: '(راقد) جيبك يرن. مفتاح واحد، وما في غيره. عبود ترك لك غدا في الثلاجة.', when: (f) => f.money < 2 },
    { text: '(راقد) المطر ينزل على الكل بدون فاتورة. لهذا أحبه. (شخير)', when: wet },
    { text: '(راقد) اللي يخبي عن أمه، يخبي عن عمره. وعليك ريالين.', when: (f) => !f.plot.includes('table') && !f.plot.includes('hide') && f.last !== null },
    { text: '(راقد) أمك عرفت من أول لقمة. الأمهات يذوقن الكذب مثل الملح.', when: after('dinner') },
    { text: '(راقد) أبوك ترك عشرة ريال في علبة زيت. هذي أطول رسالة كتبها في حياته.', when: after('oil') },
    { text: '(راقد) كتبت في الدفتر: ليلتين نوم، مدفوعة. أول صفحة ما فيها رقم أحمر. (شخير)', when: after('awake') },
    { text: '(راقد) اللي يسوق ساعة عشان لتر زيت، ما ناقصه زيت. (شخير)', when: after('thursday') },
    { text: '(راقد) طناح دفع فاتورة الماي قبل موعدها. عطوه حد يسلف منه. (شخير)', when: after('water') },
    { text: '(يفتح عينين) الدفتر خفيف هذي الأيام. ما تعودت أرقد على شي خفيف.', when: told('abufarah') },
    { text: '(راقد) الحديد يتصلح. لا تصدم شي يتكلم.', when: dented },
    { text: '(صاحي) الليل؟ لا، بالليل ما أرقد. من بيحرسكم؟', when: late },
    { text: '(راقد) من دفع البترول؟ ...سألت بس. (شخير)' },
    { text: '(راقد) اللي يركض ورا الريال يتعب. اللي يمشي وراه يلقاه عند عبود.' },
    { text: '(راقد) النظارة؟ ألبسها عشان أشوف الحلم زين.' },
    { text: '(راقد) طناح يطلع بالليل، وعريس الجنة يدخل من الشباك، وجدو يكلم الزرع. وأنا راقد.' },
    { text: '(راقد) الصاحب اللي تعد له الريال، عد له بعد المرات اللي صبر عليك.' },
    { text: '(راقد) حيدوزو. يدك توصل راسك قبل الكذبة. انتبه لها. (شخير)' },
  ],
};

/** Strangers in the street who noticed something. */
export const STREET: readonly StreetRemark[] = [
  { text: 'أنت راعي الإيكو؟ الصوت وصل قبلك بدقيقتين.', reply: 'هذا مب صوت، هذا سلام.', back: 'وعليكم الصدمة.', when: just('crash') },
  { text: 'الجدار اللي صدمته جدار خالي.', reply: 'كيف حاله؟', back: 'واقف. أكثر من سيارتك.', when: just('crash') },
  { text: 'الشرطة سألتني عنك. قلت لهم: من؟', reply: 'أصيل والله.', back: 'وقلت لهم: هذاك؟ لا. وأشرت عليك. السموحة.', when: just('escape') },
  { text: 'شفتك تهرب. ليش كنت تعطي إشارة يمين؟', reply: 'القانون قانون.', back: 'ما بنساها لك.', when: just('escape') },
  { text: 'سمعتك تقول للشرطي آسف سيدي من آخر الشارع.', reply: 'كان صدى.', back: 'الصدى كان يبكي.', when: just('busted') },
  { text: 'أنت اللي ضرب سعيد زنبرك؟ من يومها يسلم على الكل.', reply: 'تفاهمنا بس.', back: 'تفاهم معه كل شهر لو سمحت.', when: just('fightWon') },
  { text: 'عينك فيها لون جديد. حلو عليك.', reply: 'موضة.', back: 'صاحب الموضة كان يضحك.', when: just('fightLost') },
  { text: 'طرت بالسيارة فوق راسي وأنا آكل آيس كريم!', reply: 'وقع منك شي؟', back: 'الآيس كريم. والثقة.', when: just('jump') },
  { text: 'الرادار صورك وأنت فاتح فمك. ولد عمي يشتغل هناك.', reply: 'خله يمسحها.', back: 'حاطينها على باب الثلاجة.', when: just('radar') },
  { text: 'علامات التاير في الدوار، رسمة ولا كتابة؟', reply: 'توقيعي.', back: 'قريناها «آسف».', when: just('drift') },
  { text: 'السيارة اللي تسوقها تشبه سيارة جارنا.', reply: 'السيارات تتشابه.', back: 'فيها صورة ولده.', when: just('borrowed') },
  { text: 'السيارة هذي طالعة من حادث ولا رايحة له؟', reply: 'الاثنين.', back: 'الله يستر على اللي بينهم.', when: dented },
  { text: 'تعرف ورشة الأسطورة؟ سيارتك تعرفها.', reply: 'أعضاء من زمان.', back: 'خذ كرت الولاء. كل خمس صدمات، صبغة.', when: dented },
  { text: 'واحد كتب على الغبار في سيارتك: «اغسلني».', reply: 'هذا أنا، أذكر نفسي.', back: 'وتحتها «الله يعينها».', when: (f) => f.dirty },
  { text: 'المطر نزل! ثلاث سنين مخبي شمسية حال هذا اليوم.', reply: 'وينها؟', back: 'مخبيها زين. ما لقيتها.', when: wet },
  { text: 'لا تمشي جنب البركة. قبل شوي عبرت شاحنة وأنا كنت أبيض.', reply: 'لاحظت.', back: 'كنت رايح مقابلة.', when: wet },
  { text: 'أنت اللي طلع الأول على الدفعة؟ أمك خبرت دكاننا.', reply: '(حك راسه) إيه.', back: 'ما شاء الله. ساعد ولدي في الرياضيات.', when: (f) => f.last !== null && ['honours', 'influencer', 'olympics', 'trophy', 'date', 'groom'].includes(f.last) },
  { text: 'يقولوا في درع من الذهب حال واحد من سكنات النازحون.', reply: 'من يقول؟', back: 'أمك. وراعي الدكان. واللي وراه.', when: after('trophy', 'date', 'groom', 'fridge') },
  { text: 'شفت تنكر ماي يلف الدوار مرتين. والسايق يعطي إشارة ويعتذر.', reply: 'كان مستعجل.', back: 'رش الشارع كله. الشجر يسلم عليك.', when: after('water') },
  { text: 'المرشد الجديد عند الحصن قال للسياح: «هذا باب. من هنا يدخلوا.»', reply: 'معلومة صحيحة.', back: 'صفقوا له. وأنا بعد صفقت.', when: after('date', 'groom') },
  { text: 'أنت اللي سجل ثلاثة على الخباز؟ اليوم الخبز طلع محروق.', reply: 'السموحة.', back: 'لا تعتذر. قول له يحرس ويخبز، واحد واحد.', when: after('keeper') },
  { text: 'من ليلتين والسكن عندكم ما يشخر. الحارة ما رقدت.', reply: 'رجع الشخير.', back: 'سمعناه. وسكّرنا المكيف، ما نحتاج صوته.', when: after('awake') },
  { text: 'صاحبك الرياضي سلم علي اليوم وابتسم. صاير شي؟', reply: 'مقابلة.', back: 'قول له يبتسم أقل. خفت.', when: after('interview') },
  { text: 'ولدي يقول غلب واحد كبير في البلايستيشن. رجّال بشوارب.', reply: 'أعرفه. كان يلعب صدق.', back: 'أدري. الولد رقد والجهاز في حضنه.', when: after('gamer') },
  { text: 'شفت سيارة الزفة؟ وحش! من دفع حقها؟', reply: 'صاحبها مسافر.', back: 'الله يرجعه بالسلامة. على مهله.', when: after('procession') },
  { text: 'أمك عزمتني. قابلتها مرة، عند المخبز.', reply: 'هي كذا.', back: 'أكلت ثلاث مرات. وأنا كنت شبعان.', when: after('dinner', 'mountain') },
  { text: 'سمعت إنك قلت الصدق لأمك. كيف طعمه؟', reply: 'مالح.', back: 'بعدين يحلى.', when: knows('table') },
  { text: 'حيدوزو الخريج! موه بتسوي بالشهادة؟', reply: 'أعلقها فوق الدفتر.', back: 'أبو فرح بيحسب عليك المسمار.', when: after('graduation') },
  { text: 'الساعة هذي وأنت برّع؟', reply: 'وأنت؟', back: 'أنا أدوّر نعالي. من أمس.', when: late },
  { text: 'الشرطة وراك ولا قدامك؟', reply: 'من كل جهة.', back: 'ما شفتك. وما كلمتك. مع السلامة.', when: (f) => f.stars > 0 },
  { text: 'معدلك وصل فوق الثلاثة؟ الدكتور صارم يحكي عنك في الدكان.', reply: 'موه قال؟', back: '«غلط مطبعي».', when: (f) => f.gpa >= 3 },
  { text: 'أبوك مرّ من هنا. وقف، شاف الإيكو، وهز راسه.', reply: 'هزة زينة ولا شينة؟', back: 'هزة واحد شاف الزيت.', when: after('oil', 'drift-night', 'turbo', 'awake') },
];

const CRASHED = ['يا ساتر! السيارة قالت «آخ»!', 'حد يعد؟ هذي الرابعة اليوم!', 'الجدار ما تحرك يا ولدي!', 'صوّرتها! صوّرتها كلها!', 'رخصتك من وين؟ من كرك ٧٧؟', 'لا تخاف، اللون نفسه!', 'الإيكو! شكل صاحبها هو صاحبها.', 'قلبي! كنت ماسك كرك!', 'أنت بخير؟ وكيف العمود؟', 'هذي وقفة ولا حادث؟'];

/** When he runs into somebody. Friends have a line of their own. */
export const BUMPED: readonly Remark[] = ['شوي شوي! الشارع واسع.', 'كتفي! كنت أحتاجه اليوم.', 'سلّم بلسانك، ما بكتفك!', 'إشارة على الأقل! يمين ولا يسار؟', 'السموحة! ...لحظة، أنت اللي صدمتني.', 'أنا واقف هنا من ساعة. كيف ما شفتني؟', 'على مهلك! ما في تخفيضات اليوم.', 'بريكك خربان؟ مثل سيارتك؟'].map((text) => ({ text }));
export const FRIENDS_BUMPED: Readonly<Record<HomieId, string>> = {
  tannah: 'الدخول غلط والسرعة زينة. عيدها من الأول.', abboud: 'بطني وقفك. قول له شكراً.', arees: 'لو حد غيرك... خلاص. كتفك يعورك؟', jaddo: 'يوم كنت حارس مرمى، صديت أسرع منك.', abufarah: 'حسيت بنسمة.',
};

/** Remembers what each person has said, so that nobody repeats himself until he has run out. */
export class Memory {
  private readonly said = new Map<string, Set<string>>();
  constructor(private readonly random: () => number = Math.random) {}
  /** The best line: something that fits this moment first, then anything not said yet. */
  choose<T extends Remark>(who: string, lines: readonly T[], f: Facts): T | null {
    const spent = this.said.get(who) ?? new Set<string>(), fits = lines.filter((l) => !l.when || l.when(f)); if (!fits.length) return null;
    const fresh = fits.filter((l) => !spent.has(l.text)), apt = fresh.filter((l) => l.when), pool = apt.length ? apt : fresh;
    // Out of lines: start again with the general ones, but never with the one just heard.
    const again = pool.length ? pool : this.restart(fits, spent), line = again[Math.floor(this.random() * again.length)];
    this.said.set(who, new Set([...(pool.length ? spent : []), line.text])); return line;
  }
  private restart<T extends Remark>(fits: readonly T[], spent: ReadonlySet<string>): readonly T[] { const last = [...spent].at(-1), others = fits.filter((l) => l.text !== last); return others.length ? others : fits; }
}
export const crashShouts: readonly Remark[] = CRASHED.map((text) => ({ text }));

/** The first talk with each friend: he is in the middle of something. */
export const FIRST_MEETING: Readonly<Record<HomieId, readonly (readonly [HomieId | 'haidozo', string])[]>> = {
  tannah: [['tannah', '(يضغط على الأرض ويعد) ...ثمانية وأربعين، تسعة وأربعين. دقيقة.'], ['haidozo', 'خذ راحتك.'], ['tannah', 'الراحة الساعة تسع وربع. موه تبغى؟']],
  abboud: [['abboud', '(جواله في يد وملعقة في يد، وإبهامه يتحرك لحاله) لحظة... لا... خسرت.'], ['haidozo', 'كنت فايز!'], ['abboud', 'الولد صوته كان زعلان. تاكل؟']],
  arees: [['arees', '(ينزّل دراجة أطفال قدام باب الجيران وما يدق الجرس) ما شفت شي.'], ['haidozo', 'هذي الدراجة اللي انسرقت أمس!'], ['arees', 'كانت سلسلتها تطيح. الحين ما تطيح. وأنت ما شفت شي.']],
  jaddo: [['jaddo', '(يكلم الزرع) يوم كنت أشتغل في مشتل، كان الورد يرد علي.'], ['haidozo', 'وموه يقول؟'], ['jaddo', 'يقول: اسقيني واسكت.']],
  abufarah: [['abufarah', '(راقد وهو واقف، والدفتر مفتوح في يده) حيدوزو. نص ريال.'], ['haidozo', 'ما قلت شي بعد!'], ['abufarah', 'على الصوت العالي. (شخير)']],
};
