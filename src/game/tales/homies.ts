import type { Tale } from './types';

/** The five from the hostel. */
export const HOMIE_TALES: readonly Tale[] = [
  {
    id: 'tannah', who: 'tannah', title: 'وردية الليل', after: 'stranded',
    chapters: [
      { id: 'tannah-1', title: 'المخدة اللي تشخر', from: 'abufarah', brief: 'فراش طناح فاضي كل ليلة، وتحت اللحاف مخدة لابسة كمّة.', sms: 'فراش طناح فاضي. حاط مخدة ولابّسها كمّة. ونحن شهرين نقول لها تصبحي على خير.', startHour: 22.5, reward: { rep: 5 }, steps: [
        { type: 'say', lines: [['abufarah', 'طناح يطلع كل ليلة الساعة عشر. وبالنعال الزينة.', 'think'], ['haidozo', 'يمكن يمشي وهو راقد.'], ['abufarah', 'وياخذ معه غدا؟ روح شوفه. آخر مرة لمحوه صوب المحطة.', 'shrug']] },
        { type: 'goto', place: 'fuel', text: 'دوّر على طناح صوب المحطة', meet: ['tannah'] },
        { type: 'say', lines: [['tannah', 'فل ولا بعشرة... حيدوزو؟!'], ['haidozo', 'طناح؟ لابس قميص المحطة؟'], ['tannah', 'هذا مب أنا. أنا راقد في السكن.', 'shrug'], ['haidozo', 'من متى تشتغل هنا؟'], ['tannah', 'من شهرين. أبوي وقف شغله، وأنا أرسل لهم. من عشر الليل لخمس الفجر.', 'sad'], ['haidozo', 'وكل هالوقت نسميك كسلان.'], ['tannah', 'عاجبني اللقب. الكسلان محد يسأله عن أهله.', 'sad']] },
        { type: 'choose', who: 'tannah', text: 'بتقول للشباب؟', options: [{ id: 'keep', label: 'سرّك في بير. وأنا طحت فيه قبله.' }, { id: 'tell', label: 'لازم يعرفوا. قولها أنت، ولا أقولها أنا.' }] },
        { type: 'say', when: 'keep', lines: [['tannah', 'أصيل. وإذا سألوك وين كنت؟'], ['haidozo', 'أعبي بترول.'], ['tannah', 'ساعتين؟ الإيكو تاخذ ثلاثين لتر.', 'laugh']] },
        { type: 'say', when: 'tell', lines: [['tannah', 'طيب. بس خلني أقولها بنفسي آخر الشهر.'], ['haidozo', 'آخر الشهر بعد ثلاث أيام.'], ['tannah', 'تدري بالتاريخ؟ أنت صدق تغيّرت.', 'laugh']] }] },
      { id: 'tannah-2', title: 'نومة على الطريق', from: 'tannah', brief: 'طناح خلّص الوردية، وعنده محاضرة بعد شوي.', sms: 'خلصت الوردية وعندي محاضرة. لو وقفت بطيح، فأنا أكتب لك وأنا أمشي في دواير.', startHour: 7, passengers: ['tannah'], pickup: 'fuel', reward: { gpa: 0.05, rep: 6 }, steps: [
        { type: 'goto', place: 'fuel', text: 'جيب طناح من المحطة', needsCar: true, meet: ['tannah'] },
        { type: 'say', lines: [['tannah', 'صباح الخير. ولا مساء. أي واحد فيهم؟'], ['haidozo', 'اركب قبل ما تسلم على المضخة.'], ['tannah', 'سوق بهدوء. إذا صحيت، ما برجع أرقد لين الخميس.']] },
        { type: 'goto', place: 'lecture', text: 'وصّل طناح الجامعة وهو راقد. كل صدمة تصحيه', limit: 260, needsCar: true, careful: 'نومة طناح' },
        { type: 'enter', room: 'lecture', text: 'دخّل طناح القاعة قبل ما يطيح', meet: ['tannah', 'prof'] },
        { type: 'say', lines: [['prof', 'طناح؟ في وقته؟ خلوني أتأكد إني صاحي أنا.', 'think'], ['tannah', 'حاضر يا دكتور... أربعين ريال، نقدًا ولا بطاقة؟'], ['prof', 'هذا يكلمني ولا يكلم حد ثاني؟']] },
        { type: 'choose', who: 'prof', text: 'حيدوزو. صاحبك واقف ويشخر. فسّر لي.', options: [{ id: 'cover', label: 'عنده حساسية من الطباشير يا دكتور.' }, { id: 'honest', label: 'يشتغل طول الليل عشان أهله يا دكتور.' }] },
        { type: 'say', when: 'cover', lines: [['prof', 'ما عندنا طباشير من عشر سنين.'], ['haidozo', 'حساسية قديمة.'], ['prof', 'أعطيك نص درجة على الخيال. خذه يجلس ورا، قبل ما يطلب مني خمسين ريال.', 'laugh']] },
        { type: 'say', when: 'honest', lines: [['prof', '...خله يجلس. وقول له يمر المكتب بعد المحاضرة.', 'sad'], ['haidozo', 'بتحرمه؟'], ['prof', 'المختبر محتاج مساعد في النهار، براتب. وفيه كرسي يميل لورا. لا تقول لحد إني قلت.']] }] },
      { id: 'tannah-3', title: 'المخدة تعترف', from: 'abufarah', brief: 'ابو فرح لقى رقم غلط في الدفتر، وهذي عنده جناية.', sms: 'اجتماع طارئ في السكن. في الدفتر حد دافع أكثر من اللي عليه. هذا ما صار من يوم انخلق الدفتر.', startHour: 19.5, reward: { rep: 6, money: 4 }, steps: [
        { type: 'enter', room: 'hostel', text: 'ادخل السكن، الاجتماع بدا', meet: ['tannah', 'abufarah', 'abboud'] },
        { type: 'say', lines: [['abufarah', 'طناح دفع حصته، وحصة عبود شهرين. من وين؟', 'angry'], ['abboud', 'حصتي؟ حسبتها تنزيلات.', 'shrug'], ['tannah', 'أشتغل في المحطة بالليل. أبوي وقف شغله. كنت بقول لكم، بس كل ما أبدا السالفة أرقد في نصها.', 'sad'], ['abboud', 'والمخدة؟ أنا سولفت معها عن أسراري!', 'sad'], ['tannah', 'إيه. قالت لي.', 'laugh']] },
        { type: 'say', when: 'honest', lines: [['haidozo', 'الدكتور صارم عطاه شغل في المختبر، بالنهار.'], ['abufarah', 'يعني الليلة بيرقد هنا؟ مثل البشر؟', 'clap'], ['tannah', 'بس عندي طلب. المخدة تتم في مكانها. تعودت عليها.', 'laugh']] },
        { type: 'say', when: 'cover', lines: [['haidozo', 'نوصله بالدور. كل ليلة واحد.'], ['abufarah', 'سويت جدول. والبترول على من يرقد في السيارة.', 'think'], ['abboud', 'أنا الخميس. والمحطة فيها سمبوسة، صدفة.', 'laugh']] }] },
    ],
    endings: [
      { when: 'honest', title: 'موظف المختبر', text: 'طناح يشتغل في النهار ويرقد بالليل. انكسر ميزان المختبر، بس بهدوء.', reward: { rep: 8, gpa: 0.1 } },
      { when: 'cover', title: 'جدول التوصيل', text: 'كل ليلة واحد يوصل طناح. المخدة صار عليها حصة كهرباء.', reward: { rep: 12, money: 5 } },
    ],
  },
  {
    id: 'abboud', who: 'abboud', title: 'مشكاك الدب', after: 'parking',
    chapters: [
      { id: 'abboud-1', title: 'دراسة الجدوى', from: 'abboud', brief: 'عبود بيفتح بسطة مشكاك. الزبون الأول معروف.', sms: 'عندي فكرة بتخلينا أغنيا. أو شبعانين. تعال قبل ما يبرد التفكير.', startHour: 15.5, reward: { rep: 5 }, steps: [
        { type: 'enter', room: 'hostel', text: 'ادخل السكن، عبود مجهز عرض', meet: ['abboud', 'abufarah'] },
        { type: 'say', lines: [['abboud', 'مشكاك الدب! بسطة عند ملعب العروبة. ذقت أربعين سيخ عشان أضبط الخلطة.'], ['abufarah', 'هذا اسمه غدا.', 'angry'], ['abboud', 'هذا اسمه بحث علمي. ناقصني فحم، ومنقل، وحد يمنعني.', 'laugh']] },
        { type: 'choose', who: 'abboud', text: 'وصفتين عندي. أي وحدة نبيع؟', options: [{ id: 'mom', label: 'وصفة أمك. خمس ساعات تتبيل.' }, { id: 'quick', label: 'الوصفة السريعة. ملح وتوكل على الله.' }] },
        { type: 'say', when: 'mom', lines: [['abboud', 'أمي ما تعطي الوصفة لحد. حتى أنا أخذتها وهي تصلح نظارتها.'], ['haidozo', 'سرقت أمك؟'], ['abboud', 'ورّثت نفسي بدري.', 'laugh']] },
        { type: 'say', when: 'quick', lines: [['abboud', 'سريعة، بس لازم اسم فخم. نسميها: لحم على طريقة اللحم.', 'think'], ['haidozo', 'أول إعلان صادق في البلاد.']] },
        { type: 'goto', place: 'karak', text: 'جيب الفحم والمنقل القديم من كرك ٧٧', needsCar: true },
        { type: 'say', lines: [['karak', 'هذا المنقل من أيام أبوي. يشتغل، بس يزعل لو انرج.'], ['haidozo', 'منقل حساس؟'], ['karak', 'مرة زعل وطلّع دخان يومين. وهو طافي.', 'shrug']] },
        { type: 'goto', place: 'pitch', text: 'وصّل المنقل الملعب وهو راضي', limit: 300, needsCar: true, careful: 'المنقل', meet: ['abboud'] },
        { type: 'say', lines: [['abboud', 'وصل! وصل كامل! حطه هنا، جنب كرسي المدير.', 'clap'], ['haidozo', 'من المدير؟'], ['abboud', 'الكرسي.']] }] },
      { id: 'abboud-2', title: 'ليلة الافتتاح', from: 'abboud', brief: 'أول ليلة. الكاشير حيدوزو، والحرامي هو صاحب المحل.', sms: 'الليلة الافتتاح! بعت عشرة أسياخ قبل الافتتاح. لي. تعال امسك الصندوق.', startHour: 17.5, passengers: ['abboud'], pickup: 'home', reward: { money: 5, rep: 6 }, steps: [
        { type: 'goto', place: 'home', text: 'خذ عبود من السكن', needsCar: true },
        { type: 'goto', place: 'pitch', text: 'ودّي عبود الملعب، الزباين واقفين', needsCar: true },
        { type: 'say', lines: [['abboud', 'أنا على المنقل، وأنت على الفلوس. السيخ ثلاثمئة بيسة. لا تحسب على أصابعك، الزباين يشوفوك.']] },
        { type: 'quiz', pass: 2, questions: [
          { q: 'زبون: ثلاث أسياخ. وهذا ريال. كم الباقي؟', options: ['١٠٠ بيسة', '٣٠٠ بيسة', 'خله حق البترول'], answer: 0 },
          { q: 'لاعب: عشرة أسياخ حال الفريق، وخصم الربع لأنهم خسروا.', options: ['ريالين وربع', 'ثلاثة ريال', 'ببلاش، شكلهم يحزن'], answer: 0 },
          { q: 'ابو فرح: سيخين. وأبغى فاتورة، وفاتورة للفاتورة. كم؟', options: ['ريال، ونص منه للورق', '٦٠٠ بيسة', '٣٠٠ وابتسامة'], answer: 1 }] },
        { type: 'say', lines: [['abboud', 'وصل طلب كبير. عشرين سيخ حال شباب السيارات. باقي عندنا... عشرين.', 'think'], ['haidozo', 'وليش صوتك يرجف؟'], ['abboud', 'ما تعشيت.', 'sad']] },
        { type: 'choose', who: 'abboud', text: 'الريحة تناديني باسمي الثلاثي. موه أسوي؟', options: [{ id: 'guard', label: 'خذ سندويش جبن، وابعد عن المنقل خمس أمتار.' }, { id: 'share', label: 'اجلس كل وياهم. راعي المحل لازم يذوق.' }] },
        { type: 'say', when: 'guard', lines: [['abboud', 'جبن؟ في ليلة افتتاحي؟', 'sad'], ['haidozo', 'بعنا كل شي. شوف الصندوق.'], ['abboud', 'أول مرة أشوف فلوس ما أكلتها. إحساس غريب.', 'clap']] },
        { type: 'say', when: 'share', lines: [['abboud', 'قعدت وياهم. سولفنا، وأكلنا العشرين، وطلبوا ثاني.', 'laugh'], ['haidozo', 'ومن دفع؟'], ['abboud', 'قالوا الخميس. وكل خميس.', 'shrug']] }] },
    ],
    endings: [
      { when: 'guard', title: 'سلسلة مطاعم من فرع واحد', text: 'مشكاك الدب مفتوح كل خميس. عبود يداوم وفي فمه علكة، بأمر الإدارة.', reward: { money: 14, rep: 5 } },
      { when: 'share', title: 'أربعين صاحب', text: 'البسطة ما ربحت بيسة. بس كل خميس أربعين واحد يجيبوا اللحم وياكلوا مع عبود.', reward: { rep: 16 } },
    ],
  },
  {
    id: 'arees', who: 'arees', title: 'النظرة الشرعية', after: 'influencer',
    chapters: [
      { id: 'arees-1', title: 'تحت الكنبة', from: 'arees', brief: 'أهل البنت وافقوا يشوفوا عريس الجنة. وهو مختفي.', sms: 'اتصلوا. وافقوا يشوفوني بكرة. أنا تحت الكنبة ولا تخبر حد.', startHour: 16, reward: { rep: 5 }, steps: [
        { type: 'enter', room: 'hostel', text: 'ادخل السكن وطلّع عريس الجنة', meet: ['arees', 'jaddo'] },
        { type: 'say', lines: [['arees', 'ثلاث سنين أتجهز لهذا اليوم. الحين جا، وأنا نسيت كيف أجلس.', 'sad'], ['jaddo', 'يوم رحت أخطب، أبوي قال لي: اسكت. ونجحت.'], ['haidozo', 'وتزوجت؟'], ['jaddo', 'لا، كانت النصيحة حال أخوي.', 'laugh']] },
        { type: 'choose', who: 'arees', text: 'أنصحني يا حيدوزو. من أكون بكرة؟', options: [{ id: 'real', label: 'كن نفسك. بس نص الكمية.' }, { id: 'act', label: 'قول إنك مدير تنفيذي. الدشداشة ما بتفتن.' }] },
        { type: 'say', when: 'real', lines: [['arees', 'نفسي؟ ما جربته قدام ناس من قبل.', 'think'], ['haidozo', 'ابدا بعطر واحد بدال خمسة.']] },
        { type: 'say', when: 'act', lines: [['arees', 'مدير تنفيذي! موه ينفّذ؟', 'think'], ['haidozo', 'محد يسأل.'], ['arees', 'عجبني. بطبع بطاقات.', 'clap']] },
        { type: 'goto', place: 'karak', text: 'جيب علبتين حلوى من كرك ٧٧. ما يصير يدخل فاضي', needsCar: true },
        { type: 'say', lines: [['karak', 'حلوى مال خطبة؟ خذ الزينة. ولو ما وافقوا، رجّع العلبة.'], ['haidozo', 'والحلوى؟'], ['karak', 'الحلوى كلوها. الزعل يحتاج سكر.', 'laugh']] },
        { type: 'goto', place: 'home', text: 'رجّع الحلوى السكن. لو انرجّت تصير شوربة', limit: 260, needsCar: true, careful: 'الحلوى' }] },
      { id: 'arees-2', title: 'المجلس', from: 'arees', brief: 'اليوم. المصر ملفوف من الفجر، ومحد يعطس.', sms: 'جاهز من الفجر. لفّيت المصر ١٤ مرة. تعال ودّني قبل ما أفكها وأهرب.', startHour: 16.8, passengers: ['arees'], pickup: 'home', reward: { rep: 7 }, steps: [
        { type: 'goto', place: 'home', text: 'خذ عريس الجنة من السكن', needsCar: true },
        { type: 'goto', place: 'mud', text: 'وصّل عريس الجنة حارة السيباني، والمصر في مكانه', limit: 330, needsCar: true, careful: 'لفّة المصر', meet: ['uncle'] },
        { type: 'say', lines: [['uncle', 'حيا الله. من فيكم المعرس؟'], ['arees', 'أنا يا عمي. وهذا حيدوزو، السايق.'], ['haidozo', 'السايق؟!', 'angry'], ['uncle', 'اقربوا، القهوة جاهزة.', 'wave']] },
        { type: 'say', when: 'act', lines: [['arees', 'تفضل بطاقتي يا عمي. مدير تنفيذي.'], ['uncle', 'مكتوب: عريس الجنة، مدير تنفيذي، نفس رقم السكن.', 'think']] },
        { type: 'say', when: 'real', lines: [['uncle', 'عطرك خفيف. زين. آخر واحد جانا دمعت منه الغنم.', 'laugh']] },
        { type: 'choose', who: 'uncle', text: 'قول لي يا ولدي، موه شغلك؟ (عريس الجنة يطالعك)', options: [{ id: 'truth', label: '(همس له) قول الصدق. أسوأ شي نشرب القهوة ونطلع.' }, { id: 'lie', label: '(همس له) شركة كبيرة. واجد كبيرة.' }] },
        { type: 'say', when: 'truth', lines: [['arees', 'ما عندي شغل يا عمي. باقي لي فصل. وعندي ١٢ متابع، ثلاثة منهم أمي. وأنا خايف منك.', 'sad'], ['uncle', 'خايف؟ أنا يوم خطبت أم البنت طحت في الفلج قدام أبوها.', 'laugh'], ['arees', 'ووافقوا؟!'], ['uncle', 'قالوا: هذا ما بيطلع منه خطر.', 'laugh']] },
        { type: 'say', when: 'lie', lines: [['arees', 'شركة كبيرة يا عمي. عندنا فرع في... كل مكان.'], ['uncle', 'واسم الشركة؟'], ['arees', 'الـ... الجنة. القابضة.', 'think'], ['uncle', 'بنتي تشتغل في السجل التجاري. لحظة أناديها.', 'think'], ['arees', 'حيدوزو. شغّل السيارة.', 'sad']] }] },
    ],
    endings: [
      { when: 'truth', title: 'خلّص الفصل وتعال', text: 'أبوها وافق، والعرس بعد التخرج. عريس الجنة رقد يومها بدون ما يلف المصر.', reward: { rep: 14 } },
      { when: 'lie', title: 'الجنة القابضة', text: 'البنت ضحكت لين طاح الفنجان. قالت له يرجع بعد سنة، وبدون بطاقات.', reward: { rep: 8, money: 4 } },
    ],
  },
  {
    id: 'jaddo', who: 'jaddo', title: 'السنة السابعة', after: 'jaddo-tour',
    chapters: [
      { id: 'jaddo-1', title: 'مادة وحدة', from: 'jaddo', brief: 'الدكتور صارم يدوّر جدو من أربع سنين.', sms: 'يا ولدي، لو سألك الدكتور صارم عني، قول له سافرت. من زمان.', startHour: 10.5, reward: { rep: 5 }, steps: [
        { type: 'goto', place: 'lecture', text: 'الدكتور صارم يبغى يكلمك عند القاعة', needsCar: true },
        { type: 'say', lines: [['prof', 'صاحبكم جدو ناقصه مادة وحدة. من أربع سنين يسجلها، ويوم الاختبار يختفي.'], ['haidozo', 'يمكن مسافر.'], ['prof', 'أشوفه من الشباك. يسقي الزرع ويسلم علي.', 'angry'], ['prof', 'الاختبار الأحد. وهذي آخر مرة أطبع اسمه.']] },
        { type: 'goto', place: 'falaj', text: 'جدو في مكانه عند الفلج. روح كلمه', meet: ['jaddo'] },
        { type: 'say', lines: [['jaddo', 'قال لك، صح؟'], ['haidozo', 'مادة وحدة يا جدو. ليش؟'], ['jaddo', 'السكن للطلاب. لو نجحت، وين أروح؟ عيالي في مسقط، وبيتي ما فيه غير صوت الثلاجة.', 'sad'], ['jaddo', 'عندكم على الأقل عبود يشخر.', 'laugh']] },
        { type: 'choose', who: 'jaddo', text: 'فموه تقول؟', options: [{ id: 'push', label: 'تختبر، ونحلها بعدين. نحن ما نتركك.' }, { id: 'wait', label: 'على راحتك. بس ذاكر، يمكن تغير رايك.' }] },
        { type: 'say', when: 'push', lines: [['jaddo', 'عنيد مثل أمك.'], ['haidozo', 'تعرف أمي؟'], ['jaddo', 'لا، بس أكيد عنيدة.', 'laugh']] },
        { type: 'say', when: 'wait', lines: [['jaddo', 'أذاكر؟ عيوني ما تشوف الكتاب. اقرا لي أنت، وأنا أصحح لك.', 'laugh']] }] },
      { id: 'jaddo-2', title: 'اختبار جدو', from: 'jaddo', brief: 'الأحد. جدو لابس، وماسك قلم من سنة ألفين.', sms: 'أنا جاهز. لبست الدشداشة اللي دخلت بها الجامعة أول يوم. تنفّسني شوي شوي.', startHour: 9, passengers: ['jaddo'], pickup: 'home', reward: { gpa: 0.1, rep: 6 }, steps: [
        { type: 'goto', place: 'home', text: 'خذ جدو من السكن', needsCar: true },
        { type: 'say', lines: [['jaddo', 'سمّع لي في الطريق. إذا غلطت أنت، أنا أرتاح.']] },
        { type: 'quiz', pass: 2, questions: [
          { q: 'جدو: ليش الفلج ميلانه خفيف وما ينزل بقوة؟', options: ['لأن الماي كسلان', 'الماي السريع يحفر القناة ويخربها', 'عشان السمك ما يدوخ'], answer: 1 },
          { q: 'جدو: الطين مال بيوت الحارة، ليش يخلطوا معه تبن؟', options: ['يمسكه وما يتشقق', 'حال العنز وقت الجوع', 'ريحته حلوة'], answer: 0 },
          { q: 'جدو: جدار الحصن تحت أعرض من فوق. ليش؟', options: ['البنّاي تعب يوم وصل فوق', 'القاعدة تشيل وزن كل اللي فوقها', 'موضة زمان'], answer: 1 }] },
        { type: 'goto', place: 'lecture', text: 'وصّل جدو الاختبار قبل ما يغير رايه', limit: 200, needsCar: true },
        { type: 'enter', room: 'lecture', text: 'ادخل القاعة معه', meet: ['jaddo', 'prof'] },
        { type: 'say', lines: [['prof', 'جدو. جيت من الباب هذي المرة.'], ['jaddo', 'القلم ما يكتب يا دكتور. خسارة، السنة الجاية.', 'shrug'], ['prof', 'معي قلم. من أربع سنين وأنا شايله لك.', 'wave']] },
        { type: 'choose', who: 'jaddo', text: 'حليت كل شي يا ولدي. باقي آخر سؤال، وأنا أعرف جوابه.', options: [{ id: 'finish', label: 'اكتبه يا جدو. ومكانك في السكن محفوظ.' }, { id: 'blank', label: 'القلم قلمك. محد مستعجل عليك.' }] },
        { type: 'say', when: 'finish', lines: [['jaddo', '(يكتب، ويمسح نظارته)', 'think'], ['prof', 'تسعة وتسعين. نقصت درجة على سبع سنين تأخير.', 'clap'], ['jaddo', 'درجة وحدة؟ رخيصة.', 'laugh']] },
        { type: 'say', when: 'blank', lines: [['prof', 'السؤال الأخير فاضي. ناقصك درجة وحدة.', 'think'], ['jaddo', 'صعب يا دكتور.', 'shrug'], ['prof', 'السؤال: اكتب اسمك.'], ['jaddo', 'بذاكره السنة الجاية.', 'laugh']] }] },
    ],
    endings: [
      { when: 'finish', title: 'مشرف السكن', text: 'جدو تخرّج، والجامعة عينته مشرف على السكن. نفس الفراش، بس الحين عنده مفتاح.', reward: { rep: 14, gpa: 0.1 } },
      { when: 'blank', title: 'السنة الثامنة', text: 'جدو سجّل المادة مرة ثانية. الدكتور صارم طبع اسمه وضحك لأول مرة هذا الفصل.', reward: { rep: 12 } },
    ],
  },
  {
    id: 'abufarah', who: 'abufarah', title: 'الدفتر', after: 'debt',
    chapters: [
      { id: 'abufarah-1', title: 'الدفتر ضاع', from: 'abufarah', brief: 'أخطر وثيقة في البلاد مفقودة.', sms: 'الدفتر ضاع. أكرر، الدفتر ضاع. لا تخبر المديونين. يعني لا تخبر حد.', startHour: 11.5, reward: { rep: 5 }, steps: [
        { type: 'say', lines: [['abufarah', 'كان معي أمس في كرك ٧٧. حطيته جنب الكوب، وسولفت عن الأسعار، ورحت.', 'sad'], ['haidozo', 'والكوب دفعت حقه؟'], ['abufarah', 'لا. مكتوب في الدفتر!', 'angry']] },
        { type: 'goto', place: 'karak', text: 'اسأل عن الدفتر في كرك ٧٧', needsCar: true },
        { type: 'say', lines: [['karak', 'نساه هنا. والله ما قريته.'], ['haidozo', '...'], ['karak', 'قريته شوي. عشرين صفحة. اقرا هذي.', 'shrug'], ['haidozo', '«كهرباء شهر عشرة، مدفوع. رسوم جدو، مدفوع. تصليح الإيكو...» مدفوع من من؟', 'think'], ['karak', 'من جيبه. كله من جيبه. وأنتوا مسمينه بخيل.', 'sad']] },
        { type: 'choose', who: 'karak', text: 'بترجع له الدفتر. موه بتقول؟', options: [{ id: 'ask', label: 'بسأله ليش مخبي عنا.' }, { id: 'quiet', label: 'ولا شي. برجعه كأني ما شفت.' }] },
        { type: 'goto', place: 'home', text: 'رجّع الدفتر السكن', needsCar: true },
        { type: 'say', when: 'ask', lines: [['haidozo', 'دافع عن الكل يا ابو فرح. ليش تطالبنا بريالين؟'], ['abufarah', 'لو عرفتوا، بتبطلوا تحاولوا. عبود دفع مرة ربع ريال وهو فخور فيه أسبوع.', 'sad'], ['abufarah', 'وبعدين الريالين بالذات أبغاهم.', 'laugh']] },
        { type: 'say', when: 'quiet', lines: [['haidozo', 'لقيته. مسكّر ومحد لمسه.'], ['abufarah', 'فيه بقعة كرك على صفحة عشرين.', 'think'], ['haidozo', 'من قبل.'], ['abufarah', 'طيب. عليك ريالين.', 'laugh']] }] },
      { id: 'abufarah-2', title: 'المديونين المتحدون', from: 'tannah', brief: 'الشباب عرفوا، ويبغوا يردوها له. بميزانية ثلاثة ريال.', sms: 'اجتماع سري في السكن. ابو فرح في السوق يقارن أسعار الطماط، عندنا ساعة.', startHour: 16.5, reward: { money: -4, rep: 8 }, steps: [
        { type: 'enter', room: 'hostel', text: 'ادخل الاجتماع السري', meet: ['tannah', 'abboud', 'arees'] },
        { type: 'say', lines: [['tannah', 'الكل عرف عن الدفتر. راعي الكرك ما يمسك سر، يمسك أكواب.'], ['abboud', 'جمعنا ثلاثة ريال. واحد منهم زر قميص.', 'sad'], ['arees', 'الكيكة بخمسة. وأنا بتكلف بالورد، ما أدري من وين.', 'shrug']] },
        { type: 'earn', money: 5, text: 'لازم يكون معك ٥ ريال حال الكيكة (التوصيل من كرك ٧٧)' },
        { type: 'goto', place: 'karak', text: 'خذ الكيكة من كرك ٧٧', needsCar: true },
        { type: 'say', lines: [['karak', 'كتبت عليها: «شكرًا يا بخيل». أمسحها؟'], ['haidozo', 'خلها. بيفهم.'], ['karak', 'وهذي خمسة ريال؟ خلها أربعة، وأنا وياكم.', 'laugh']] },
        { type: 'goto', place: 'home', text: 'وصّل الكيكة السكن وهي واقفة', limit: 260, needsCar: true, careful: 'الكيكة' },
        { type: 'enter', room: 'hostel', text: 'ادخل قبل ما يرجع ابو فرح', meet: ['abufarah', 'abboud', 'tannah'] },
        { type: 'say', lines: [['abufarah', 'من دفع حق هذي؟ كم؟ وين الفاتورة؟', 'angry'], ['abboud', 'نحن. كلنا. بفلوسنا.', 'clap'], ['abufarah', '...في شي دخل في عيني.', 'sad'], ['tannah', 'الثنتين؟']] },
        { type: 'choose', who: 'abufarah', text: 'طيب. والدفتر؟ موه نسوي فيه؟', options: [{ id: 'burn', label: 'نشطبه كله. ونبدا من صفر.' }, { id: 'gift', label: 'هذا دفتر جديد. أول صفحة عن اللي لك علينا.' }] },
        { type: 'say', when: 'burn', lines: [['abufarah', '(يشطب صفحة، ويوقف) هذي بمسطرة لو سمحتوا.', 'think'], ['haidozo', 'خذ المسطرة.'], ['abufarah', 'حتى عبود وغداه الثاني؟ خلاص. حتى هو.', 'laugh']] },
        { type: 'say', when: 'gift', lines: [['abufarah', '«لابو فرح علينا: كهرباء سنة، وواحد حضن.» الحضن بكم؟', 'think'], ['abboud', 'بالأقساط. الأول الحين.', 'clap']] }] },
    ],
    endings: [
      { when: 'burn', title: 'صفحة بيضا', text: 'الدفتر صار أبيض. ثاني يوم ابو فرح كتب فيه: «عبود، غدا». بس بقلم رصاص.', reward: { rep: 14 } },
      { when: 'gift', title: 'الدائن صار مديون', text: 'الشباب يدفعوا كل شهر، ناقص وفي وقته. ابو فرح يعدّها مرتين ويبتسم في الثانية.', reward: { rep: 10, money: 6 } },
    ],
  },
];
