import type { Mission } from './types';

/** The lie needs props. */
export const ACT_TWO: readonly Mission[] = [
  { id: 'influencer', title: 'صورة تخوّف', from: 'arees', brief: 'عريس الجنة يبغى صورة يخافوا منها الناس. وجهه ما يساعد.', startHour: 16.2, passengers: ['arees'], reward: { money: 7, rep: 8 }, steps: [
    { type: 'say', lines: [['arees', 'بتصورني عند الحصن. أبغى صورة اللي يشوفها يعبر الشارع.'], ['haidozo', 'ولو قلت لا؟'], ['arees', 'بصلح لك المراية المكسورة. غصب عنك.']] },
    { type: 'film', place: 'castle', text: 'صوّر عريس الجنة عند حصن بيت الرديدة: افتح الجوال (P) والكاميرا' },
    { type: 'film', place: 'falaj', text: 'صورة ثانية عند فلج الخطمين. قال هذي بتكون أخوف' },
    { type: 'say', lines: [['arees', 'وريني... ليش أنا مبتسم؟!', 'angry'], ['haidozo', 'كنت تشيل أغراض الشايب وتعبّره الفلج.'], ['arees', 'امسحها.'], ['haidozo', 'نزلت خلاص. ثلاثمئة إعجاب.'], ['arees', '...كم؟', 'think']] }] },
  { id: 'olympics', title: 'أولمبياد السكن', from: 'abboud', brief: 'اللجنة الأولمبية: عبود. والميدالية: غطا قدر.', startHour: 16.6, reward: { money: 9, rep: 9 }, steps: [
    { type: 'say', lines: [['abboud', 'سويت أولمبياد. رمي أغراض، وتكسير صفوف بالسيارة.'], ['haidozo', 'هذي مب رياضة، هذي مخالفة.'], ['abboud', 'المخالفة اللي فيها حكم تصير رياضة. وأنا الحكم.']] },
    { type: 'goto', place: 'pitch', text: 'روح الملعب، ساحة الشباب جنبه', needsCar: true },
    { type: 'throw', metres: 5, text: 'انزل، شيل أي شي وارميه ٥ أمتار' },
    { type: 'say', lines: [['abboud', 'خمسة أمتار! والرقم العالمي حق أمي، بالنعال، من المطبخ إلى الحوش.'], ['haidozo', 'أمك ما تلعب، أمك محترفة.'], ['abboud', 'الحين الإيكو. طيّح الكركبة كلها. لا تطيّحني أنا.']] },
    { type: 'topple', count: 8, text: 'طيّح ٨ أغراض بالسيارة في ساحة الشباب' },
    { type: 'say', lines: [['abboud', 'ذهبية! مبروك!', 'clap'], ['haidozo', 'هذا غطا قدر يا عبود.'], ['abboud', 'رجّعه بعد التتويج. الرز على النار.']] }] },
  { id: 'trophy', title: 'درع التفوق', from: 'arees', brief: 'أمه تبغى تشوف الدرع. ما في درع.', startHour: 16, passengers: ['arees'], reward: { money: 9, rep: 8 }, steps: [
    { type: 'say', lines: [['mother', '(رسالة صوتية) اللي يطلع الأول يعطوه درع. ولد جارتنا عطوه، وهو الثالث.'], ['haidozo', 'إيه... الدرع في التلميع يمه.', 'scratch'], ['arees', 'تبغى درع؟ أعرف واحد فاضي.'], ['haidozo', 'من وين؟'], ['arees', 'هذا السؤال زيادة. اركب.']] },
    { type: 'goto', place: 'fuel', text: 'روح ورشة المحطة. عريس الجنة قال خمس ثواني بس', needsCar: true },
    { type: 'say', lines: [['arees', '(شي مربع تحت الجاكيت) شغّل السيارة. بهدوء.'], ['haidozo', 'مكتوب عليه: «أحسن حارس مرمى ١٩٩٨».'], ['arees', 'حط إبهامك على السنة.'], ['mechanic', 'درعي! يا ولد!', 'angry'], ['arees', 'انسى الهدوء.']] },
    { type: 'goto', place: 'karak', text: 'اهرب من الأسطى لين كرك ٧٧', limit: 150, needsCar: true },
    { type: 'film', place: 'karak', text: 'صوّر الدرع، وإبهامك على كلمة «مرمى»' },
    { type: 'say', lines: [['mother', '(رسالة صوتية) تستاهل! بس ليش مكتوب «أحسن حارس»؟'], ['haidozo', 'حارس... العلم. لقب قديم.', 'scratch'], ['arees', 'عندك موهبة. الله لا يوريني إياها.', 'laugh'], ['arees', 'يلا نرجعه. قاعدته كانت مكسورة، لصقتها.'], ['haidozo', 'متى؟'], ['arees', 'وأنت تكذب على أمك.']] },
    { type: 'goto', place: 'fuel', text: 'رجّع الدرع الورشة وهو قطعة وحدة', limit: 200, needsCar: true, careful: 'الدرع' },
    { type: 'say', lines: [['mechanic', 'من لمّعه؟ هذا مكسور من سنة ألفين.', 'think'], ['haidozo', 'لقيناه كذا.', 'shrug'], ['mechanic', 'قول لصاحبك السرقة ما بنساها. وقول له شكرًا.', 'sad'], ['arees', '(من السيارة) لو قالها مرة ثانية بكسره.']] }] },
  { id: 'groom', title: 'دين العرس', from: 'arees', brief: 'ليش اسمه عريس الجنة؟ الجواب في المجلس العام.', startHour: 16.9, passengers: ['arees'], reward: { money: 12, rep: 10 }, steps: [
    { type: 'say', lines: [['arees', 'وصّلني المجلس العام. علي دين هناك.'], ['haidozo', 'فلوس؟'], ['arees', 'عشا. قبل سنتين دخلت عرسهم بالدراجة. من الباب. كنت أدوّر محطة.'], ['haidozo', 'وموه سووا فيك؟'], ['arees', 'جلسوني جنب المعرس وعشّوني. من يومها محد يناديني باسمي.', 'shrug']] },
    { type: 'goto', place: 'bus', text: 'مرّ محطة باصات الجبل، الهدية هناك', needsCar: true, careful: 'الهدية' },
    { type: 'goto', place: 'council', text: 'وصّل الهدية المجلس العام قبل العشا', limit: 210, needsCar: true, careful: 'الهدية' },
    { type: 'say', lines: [['arees', 'حطها عند الباب وامش.'], ['haidozo', 'ما بتدخل؟'], ['arees', 'لو دخلت بيشكروني.'], ['haidozo', 'أبو المعرس طلع. يلوّح لك.'], ['arees', 'شغّل السيارة. حيدوزو! شغّلها!', 'angry']] }] },
  { id: 'fridge', title: 'ثلاجة عبود', from: 'abboud', brief: 'ثلاجة السكن استقالت. عبود ما أكل من ساعة.', startHour: 10, reward: { money: 12, rep: 8 }, steps: [
    { type: 'say', lines: [['abboud', 'الثلاجة ماتت. وقفت دقيقة صمت، وبعدها أكلت كل اللي فيها قبل ما يخرب.'], ['haidozo', 'الإيكو ما تشيل ثلاجة.'], ['abboud', 'جارنا عنده بيكب. قال خذوه، بس رجّعوه وفيه بترول. يعني خذوه بس.']] },
    { type: 'borrow', kind: 'pickup', text: 'استلف بيكب الجيران' },
    { type: 'goto', place: 'fuel', text: 'روح المحطة، الأسطى عنده ثلاجة مستعملة', needsCar: true },
    { type: 'say', lines: [['mechanic', 'ثلاجة ممتازة. تبرّد، وتدفّي بعد، حسب مزاجها.'], ['haidozo', 'والصوت هذا؟'], ['mechanic', 'هذا صوتها وهي تفكر. سوق على مهلك، بابها يفتح وحده.']] },
    { type: 'goto', place: 'home', text: 'وصّل الثلاجة السكن وهي قطعة وحدة', limit: 200, needsCar: true, careful: 'الثلاجة' },
    { type: 'say', lines: [['abboud', 'حطوها جنب فراشي.'], ['haidozo', 'المطبخ يا عبود.'], ['abboud', 'خلاص، انقلوا فراشي المطبخ.']] }] },
  { id: 'oil', title: 'الزيت ناقص', from: 'father', brief: 'أبوه عند المحطة. صدفة. على بعد نص ساعة من بيته.', startHour: 16, passengers: ['father'], pickup: 'fuel', reward: { money: 10, rep: 6 }, steps: [
    { type: 'say', lines: [['haidozo', 'رسالة من أبوي. ثلاث كلمات: «أنا في المحطة.»'], ['tannah', 'يمكن مارّ من هنا.'], ['haidozo', 'أبوي ما يمر. أبوي يوصل.', 'think']] },
    { type: 'goto', place: 'fuel', text: 'روح المحطة، أبوك ينتظر', needsCar: true, meet: ['father'] },
    { type: 'say', lines: [['father', 'الزيت ناقص.'], ['haidozo', 'هلا يبه. جاي من البلاد؟'], ['father', 'كنت قريب.'], ['haidozo', 'قريب من وين؟'], ['father', 'من هنا.'], ['father', 'ودّني الفلج.']] },
    { type: 'goto', place: 'falaj', text: 'ودّي أبوك الفلج. على مهلك، ما حد مستعجل', needsCar: true, outside: ['father'] },
    { type: 'say', lines: [['haidozo', 'الجو حلو.'], ['father', 'حلو.'], ['haidozo', 'والماي صافي.'], ['father', 'ماي.'], ['father', 'أمك فرحانة بك.']] },
    { type: 'choose', who: 'father', text: '(يطالع الماي وينتظر. ما يقول موه ينتظر.)', options: [{ id: 'father', label: 'يبه، أنا ما الأول على الدفعة. ولا قريب منه.' }, { id: 'car', label: 'يبه، المكينة تطلع صوت. موه تتوقع؟' }] },
    { type: 'say', when: 'father', lines: [['father', '(سكتة طويلة) كم؟'], ['haidozo', '{gpa}. من أربعة.', 'sad'], ['father', 'ما كملت الإعدادية.'], ['haidozo', 'من؟'], ['father', 'أنا. قلت لأمك كملت.'], ['haidozo', 'وعرفت؟'], ['father', 'من ثلاثين سنة. تنتظرني أقول.']] },
    { type: 'say', when: 'car', lines: [['father', 'السير.'], ['haidozo', 'بس السير؟'], ['father', 'والزيت ناقص.'], ['father', '(سكتة) وأنت بعد.'], ['haidozo', 'أنا تمام يبه.', 'scratch'], ['father', 'راسك ما فيه شي.']] },
    { type: 'goto', place: 'fuel', text: 'رجّع أبوك المحطة، سيارته هناك', needsCar: true, outside: ['father'] },
    { type: 'say', lines: [['father', 'هذي علبة زيت.'], ['haidozo', 'يبه، فيها عشرة ريال.'], ['father', 'زيت غالي.']] }] },
  { id: 'drift-night', title: 'ليلة التفحيط', from: 'arees', brief: 'عريس الجنة راهن عليك. ما سألك.', startHour: 21, reward: { money: 15, rep: 10 }, steps: [
    { type: 'say', lines: [['arees', 'واحد ضحك على الإيكو. قلت له تفحط أحسن عن سيارته.'], ['haidozo', 'الإيكو؟ هذي تتعب من المطب!'], ['arees', 'راهنته بعشاء عبود. يعني إذا خسرت، ما أنا اللي بتواجهه.']] },
    { type: 'drift', points: 1500, text: 'اجمع ١٥٠٠ نقطة تفحيط (مسافة + لف)' },
    { type: 'chase', stars: 2, text: 'الشرطة شافتك! اهرب منهم' },
    { type: 'say', lines: [['arees', 'سواقتك تخوّف. وأنا اللي أقولها.', 'laugh'], ['haidozo', 'شفت مستقبلي يروح. آخر مرة.'], ['arees', 'تاير يسارك خلص. ركبت لك واحد وأنت تتنفس.']] }] },
  { id: 'turbo', title: 'مازن تيربو', from: 'arees', brief: 'عريس الجنة راهن مرة ثانية. وهذي المرة على الكنبة.', startHour: 20, reward: { money: 20, rep: 10 }, steps: [
    { type: 'say', lines: [['arees', 'مازن تيربو قال الإيكو تصلح حوش دجاج.'], ['haidozo', 'خله يقول.'], ['arees', 'خليته يقول. وبعدها راهنته على كنبة السكن.'], ['haidozo', 'عبود راقد على الكنبة!'], ['arees', 'مكتوب في الشروط: بمحتوياتها.', 'shrug']] },
    { type: 'goto', place: 'fuel', text: 'مازن تيربو ينتظرك عند المحطة', needsCar: true },
    { type: 'say', lines: [['racer', 'هذي هي؟ حسبتها أكبر. أو أجدد. أو سيارة.'], ['haidozo', 'أنت حاط ملصق نار على سيارة أبوك.'], ['racer', 'الملصق يزيد عشرين حصان! أول واحد يوصل الحصن.']] },
    { type: 'race', places: ['karak', 'castle'], pace: 15, text: 'اسبق مازن: مرّ على كرك ٧٧ وبعده الحصن' },
    { type: 'say', lines: [['racer', 'التواير باردة. والشمس في عيني.'], ['haidozo', 'الساعة ثمان الليل يا مازن.'], ['racer', 'القمر طيب! القمر في عيني!']] }] },
  { id: 'inspection', title: 'تفتيش مفاجئ', from: 'tannah', brief: 'أمه في الطريق. والسكن شكله مسرح جريمة.', startHour: 15, reward: { money: 12, rep: 10 }, steps: [
    { type: 'say', lines: [['mother', '(رسالة صوتية) أنا جاية أسلم وأمشي. ما أبغى شي. جايبة قدر.'], ['tannah', 'الرسالة من ساعة. يعني عندنا ثمان دقايق، منها عشرين ثانية للخوف.'], ['abboud', 'القدر الكبير نسيته في الملعب.', 'sad'], ['tannah', 'وجدول النظافة في ملفي. والملف في المحطة.'], ['abufarah', '(راقد) ومفتاح المخزن في كرك ٧٧. من شهرين. كنت أنتظر حد يسأل.']] },
    { type: 'tour', places: ['karak', 'pitch', 'fuel'], limit: 330, text: 'اجمع اللي نسوه: المفتاح في الكرك، القدر في الملعب، الملف في المحطة' },
    { type: 'goto', place: 'home', text: 'ارجع السكن قبل أمك', limit: 150, needsCar: true },
    { type: 'enter', room: 'hostel', text: 'ادخل السكن وامسح وجهك', meet: ['mother', 'tannah', 'abufarah'], hidden: ['arees'] },
    { type: 'say', lines: [['mother', 'السكن نظيف.', 'think'], ['haidozo', 'دوم كذا يمه.', 'scratch'], ['mother', 'وهذا ليش راقد وهو واقف؟'], ['tannah', 'مدير المالية يا خالة.'], ['mother', 'والخزانة ليش تتنفس؟'], ['arees', '(من داخل الخزانة) ما فيها حد.'], ['mother', 'عطوه سمبوسة من تحت الباب.', 'laugh'], ['mother', 'وين معلق الدرع؟'], ['haidozo', 'بعده في التلميع.', 'scratch'], ['mother', 'واجد يلمعوه. ...كل يا ولدي. ضعفان.', 'sad']] }] },
];
