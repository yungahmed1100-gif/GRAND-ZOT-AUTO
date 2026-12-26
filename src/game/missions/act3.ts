import type { Mission } from './types';

/** The truth, whenever he is ready for it. */
export const ACT_THREE: readonly Mission[] = [
  { id: 'procession', title: 'سيارة الزفة', from: 'arees', brief: 'عشّوه مرة ثانية، وصار عليه دين جديد.', startHour: 16.5, reward: { money: 22, rep: 10 }, steps: [
    { type: 'say', lines: [['arees', 'لحقوني وعشّوني مرة ثانية. قلت لهم سيارة الزفة علي.'], ['haidozo', 'وعندك سيارة؟'], ['arees', 'عندي دراجة. وفي وحش واقف في البلاد وراعيه مسافر.'], ['haidozo', 'وراعيه يدري؟'], ['arees', 'بيدري يوم يرجع ويلقاها مغسولة وتانكيها فل. وبيخاف.']] },
    { type: 'borrow', kind: 'muscle', text: 'استلف الوحش قبل ما يبدا العرس' },
    { type: 'goto', place: 'karak', text: 'مرّ كرك ٧٧، الورد هناك', needsCar: true },
    { type: 'say', lines: [['karak', 'هذا الورد. وهذي ستة كرك هدية للعروس.'], ['haidozo', 'الورد حق السقف؟'], ['karak', 'الورد للسقف، والكرك للكراسي. لا تغلط بينهم، غلط واحد قبلك.']] },
    { type: 'goto', place: 'council', text: 'وصّل سيارة الزفة المجلس العام والورد بعده عليها', limit: 260, needsCar: true, careful: 'الورد' },
    { type: 'say', lines: [['arees', 'المعرس نزل يتصور مع السيارة.'], ['haidozo', 'والعروس؟'], ['arees', 'تسأل كم حصان.', 'laugh'], ['haidozo', 'أبو المعرس يبغى يشكرك.'], ['arees', 'قول له ما تعرفني.']] }] },
  { id: 'dinner', title: 'العزيمة', from: 'mother', brief: 'أمه تطبخ للسكن كله. وعندها سؤال واحد لكل واحد.', startHour: 18, reward: { money: 5, rep: 8 }, steps: [
    { type: 'say', lines: [['mother', '(من المطبخ) ناقصني خبز رخال. راعي الكرك يعرف.'], ['haidozo', 'يمه لا تتعبين.'], ['mother', 'أتعب؟ أنا جالسة. القدر هو اللي يتعب.']] },
    { type: 'goto', place: 'karak', text: 'جيب خبز الرخال من كرك ٧٧', needsCar: true },
    { type: 'say', lines: [['karak', 'هذا رخال أمك. وسألتني كيف ولدي في الدراسة.'], ['haidozo', 'وموه قلت؟'], ['karak', 'قلت أنا أبيع كرك.', 'shrug']] },
    { type: 'goto', place: 'home', text: 'رجّع الخبز السكن وهو حار', limit: 260, needsCar: true, careful: 'الخبز' },
    { type: 'enter', room: 'hostel', text: 'ادخل، الكل على السفرة', meet: ['mother'] },
    { type: 'say', lines: [['mother', 'كلوا، كلوا. طناح، ولدي متى يرقد؟'], ['tannah', 'عشر ونص يا خالة. بالدقيقة.'], ['jaddo', 'حيدوزو؟ أشوفه الفجر راجع.'], ['mother', 'راجع من وين؟'], ['jaddo', 'من المكتبة. يوم كنت أشتغل حارس مكتبة...', 'think'], ['mother', 'المكتبة تسكّر ثمان.'], ['arees', 'كان معي. وأنا ما أقرا.'], ['mother', 'وأنت يا عبود، موه رايك في درجات ولدي؟'], ['abboud', 'ترفع الراس يا خالة. من أربعة عطوه خمسة.', 'clap'], ['mother', '...من أربعة.'], ['abufarah', '(راقد) كملوا أكلكم. هي عارفة من أول لقمة.']] },
    { type: 'choose', who: 'mother', text: '(عبود حط الملعقة. أمك تمسح طرف القدر، وهو نظيف.)', options: [{ id: 'table', label: 'يمه. أنا ما الأول. أنا بالكاد موجود.' }, { id: 'hide', label: '(عدّل الكمة) عبود يمزح يمه. الخامس بونص.' }] },
    { type: 'say', when: 'table', lines: [['mother', '(تصب رز. ما توقف) كم؟'], ['haidozo', '{gpa}.', 'sad'], ['mother', 'وليش قلت الأول؟'], ['haidozo', 'قلت لك إني زين، وصوتك فرح. وما عرفت كيف أرجّعه.', 'sad'], ['mother', 'صوتي يفرح لأنك اتصلت.', 'sad'], ['abboud', '(يمسح عيونه) الرز مالح يا خالة.', 'sad'], ['mother', 'هذا دمعك. كل.', 'laugh']] },
    { type: 'say', when: 'hide', lines: [['mother', 'بونص.', 'think'], ['haidozo', 'إيه يمه.', 'kumma'], ['mother', '(تغطي القدر) الباقي في الثلاجة. سخنوه زين.'], ['abboud', 'خالة، أنتِ ما أكلتي.'], ['mother', 'شبعت.', 'sad']] }] },
  { id: 'mountain', title: 'طريق الجبل', from: 'jaddo', brief: 'الجبل الأخضر ما يستقبل السيارات التعبانة.', startHour: 5.8, passengers: ['jaddo', 'abboud'], reward: { money: 18, rep: 10 }, steps: [
    { type: 'say', lines: [['jaddo', 'الشروق من طريق الجبل يا ولدي، هذا اللي ينسيك الفاينل. يوم كنت أشتغل دليل في الجبل...'], ['haidozo', 'أمس كنت صياد.'], ['jaddo', 'والسمك وين يروح في الصيف؟', 'laugh'], ['abboud', 'أنا جاي معكم. جبت الفطور... كان عندنا فطور.'], ['jaddo', 'لو السيارة ضعيفة، مرّ على الورشة أول.']] },
    { type: 'goto', place: 'mountain', text: 'اطلع بداية طريق الجبل الأخضر قبل الشروق', limit: 260, needsCar: true, outside: ['jaddo', 'abboud'] },
    { type: 'say', lines: [['jaddo', 'شوف! هذي بركة الموز كلها تحتك.'], ['haidozo', 'من هنا تشوف قريتنا بعد. ورا هذاك الجبل.', 'think'], ['abboud', 'أمك تطبخ الحين. أحس بها.'], ['jaddo', 'روح لها قبل ما تروح هي يا ولدي.']] }] },
  { id: 'last-bus', title: 'آخر باص', from: 'abufarah', brief: 'أمه في محطة باصات الجبل، ومعها قدر فاضي.', startHour: 17.5, reward: { rep: 10, gpa: 0.05 }, steps: [
    { type: 'say', when: 'hide', lines: [['abufarah', '(مفتّح عيونه الثنتين. أول مرة) أمك راحت.'], ['haidozo', 'وين؟'], ['abufarah', 'محطة باصات الجبل. ما قالت شي. وأنا أخاف من اللي يروح وما يقول شي.', 'sad'], ['tannah', 'الباص بعد شوي. ما عندي جدول حال هذا. روح.']] },
    { type: 'say', when: 'table', lines: [['mother', '(رسالة صوتية) أنا في محطة الباص. تعال سلم علي. وجيب كتبك.'], ['haidozo', 'كتبي؟'], ['mother', '(رسالة صوتية) الفاينل بعد يومين. تحسبني جيت أطبخ بس؟']] },
    { type: 'goto', when: 'hide', place: 'bus', text: 'الحق أمك قبل ما يمشي الباص', limit: 220, needsCar: true, meet: ['mother'], outside: ['mother'] },
    { type: 'goto', when: 'table', place: 'bus', text: 'أمك تنتظرك في محطة الباص، ومعها أسئلة', needsCar: true, meet: ['mother'], outside: ['mother'] },
    { type: 'say', when: 'hide', lines: [['haidozo', 'يمه! لحظة!'], ['mother', 'نسيت شي؟ القدر خليته لكم.'], ['haidozo', '(يده تروح للكمة. ينزلها.) أنا ما الأول يمه. ولا العاشر.', 'sad'], ['mother', 'أدري.'], ['haidozo', 'من متى؟'], ['mother', 'من صورة اللوحة. قريت الأسماء كلها. وأم حمود جارة خالتك.'], ['haidozo', 'وليش ما قلتي لي؟'], ['mother', 'كنت أطبخ وأنتظر.', 'sad'], ['haidozo', '...الباص مشى يمه.'], ['mother', 'في باص بعده. اجلس، عندك واجد تقوله.', 'laugh']] },
    { type: 'say', when: 'table', lines: [['mother', 'اجلس. يقولوا الدكتور صارم أسئلته صعبة. اسمع أسئلتي.']] },
    { type: 'quiz', when: 'table', pass: 3, questions: [
      { q: 'أمك: طبخت خمسة كيلو رز، وعبود على السفرة. كم باقي؟', options: ['كيلوين', 'نص القدر', 'ولا حبة، ويسأل عن العشا'], answer: 2 },
      { q: 'أمك: أعلى الجبل الأخضر تقريبًا كم متر؟', options: ['٣٠٠', '٣٠٠٠', 'ما قسته، أخاف أطيح'], answer: 1 },
      { q: 'أمك: الفلج يوصل ماي لكل المزارع. كيف كانوا يقسموه بالعدل؟', options: ['بالوقت، كل واحد له حصة', 'اللي صوته أعلى', 'اللي يوصل أول'], answer: 0 },
      { q: 'أمك: ولو جاك سؤال ما تعرفه، موه تسوي؟', options: ['أعدّل الكمة', 'أكتب اللي أعرفه، وأقول ما أعرف الباقي', 'أطلع أشرب ماي'], answer: 1 }] },
    { type: 'say', when: 'table', lines: [['mother', 'نجحت. والدكتور صارم أسهل مني.', 'clap'], ['haidozo', 'أدري يمه.'], ['mother', '(تحط القدر في حضنه) هذا مليان. رجّعه فاضي.', 'laugh']] }] },
  { id: 'final', title: 'الفاينل', from: 'prof', brief: 'ليلة وحدة تفصلك عن التخرج.', startHour: 9.3, reward: { gpa: 0.6, rep: 5 }, steps: [
    { type: 'say', lines: [['prof', 'حيدوزو، اليوم الفاينل. لا أعذار، لا جدّة مريضة.'], ['haidozo', 'جدّتي بخير يا دكتور، أنا اللي مريض.']] },
    { type: 'goto', place: 'lecture', text: 'روح القاعة حال الاختبار النهائي', limit: 150 },
    { type: 'quiz', pass: 3, questions: [
      { q: 'متى انضم فلج الخطمين لقائمة التراث العالمي في اليونسكو؟', options: ['٢٠٠٦', '١٩٧٠', '٢٠٢٠'], answer: 0 },
      { q: 'كم بيسة في الريال العماني؟', options: ['١٠٠', '٥٠٠', '١٠٠٠'], answer: 2 },
      { q: 'بركة الموز هي البوابة إلى...', options: ['رمال وهيبة', 'الجبل الأخضر', 'بحر صلالة'], answer: 1 },
      { q: 'نظام الأفلاج يعتمد على...', options: ['مضخات كهرباء', 'الجاذبية وميل الأرض', 'صهاريج'], answer: 1 }] },
    { type: 'say', lines: [['prof', 'نجحت. لا تسألني كيف، أنا بعد مستغرب.'], ['haidozo', 'أقدر أتصل يا دكتور؟'], ['prof', 'على من؟'], ['haidozo', 'أمي. هذي المرة الخبر صدق.', 'laugh']] }] },
  { id: 'graduation', title: 'يوم التخرج', from: 'haidozo', brief: 'كل الشباب معك. آخر مشوار.', startHour: 17.2, passengers: ['tannah', 'abboud', 'arees', 'jaddo', 'abufarah'], reward: { money: 50, rep: 25 }, ending: true, steps: [
    { type: 'say', lines: [['abufarah', '(راقد) كلنا في سيارة وحدة. وفّرنا بترول.'], ['abboud', 'أنا قدّام.'], ['tannah', 'حسبتها. لو عبود قدّام، الإيكو تمشي على تايرين.'], ['arees', 'اللي يلمس كابي ينزل.'], ['jaddo', 'سابع سنة لي هنا، وأول مرة أحضر تخرج.'], ['haidozo', 'يلا يا شباب... حال آخر مرة.']] },
    { type: 'goto', place: 'gate', text: 'ودّي الشباب بوابة الجامعة', needsCar: true },
    { type: 'goto', place: 'lecture', text: 'كمّل حفل التخرج', needsCar: true, meet: ['mother', 'father'], outside: ['prof', 'mother', 'father', 'tannah', 'abboud', 'arees', 'jaddo', 'abufarah'] },
    { type: 'say', when: 'father', lines: [['father', 'أنا فخور بك يا ولدي. من أول يوم.'], ['tannah', 'ثمان كلمات. عديتها.', 'clap'], ['abufarah', '(مفتّح عيونه) رقم قياسي.'], ['haidozo', 'يبه...', 'sad'], ['father', 'الزيت ناقص.']] },
    { type: 'say', when: 'car', lines: [['father', '(يفتح كبوت الإيكو، ويسكّره)'], ['father', 'الزيت تمام.'], ['haidozo', 'شكرًا يبه.', 'sad'], ['father', 'وأنت بعد.']] },
    { type: 'say', when: 'table', lines: [['mother', 'جبت البلاد كلها! قلت لهم ولدي ما الأول، ولدي قال الصدق وعبود ياكل.', 'clap'], ['arees', 'ومن وين جا الجمل يا خالة؟ يقولوا كان في جمل.'], ['mother', 'القصة كانت ناقصة جمل.', 'shrug'], ['haidozo', 'يمه، أنا تعبت لين قلت الصدق.'], ['mother', 'وأنا بس رتبته.', 'laugh']] },
    { type: 'say', when: 'hide', lines: [['haidozo', 'يمه؟ جالسة وحدك أول صف؟'], ['mother', '(ترفع كرتون كبير، مكتوب عليه: {gpa} من ٤. هذا ولدي.)', 'clap'], ['haidozo', 'يمه، الناس يقروا!'], ['mother', 'كبّرت الخط عشانهم.', 'laugh'], ['haidozo', '(يده تروح للكمة. مستوية. يتركها.)', 'laugh']] },
    { type: 'say', lines: [['prof', 'والآن... حيدوزو. مبروك يا ولدي. وهذي شهادتك، راجعت الاسم مرتين.'], ['arees', 'ما هي مسروقة. تأكدت.'], ['haidozo', 'من كنبة قدّام السكن إلى منصة التخرج. ما نسيت حد منكم.']] }] },
];
