import type { Look } from '../entities/character';

/** What an answer leads to. With `twist`, half the time the second ending happens instead. */
export interface Answer { label: string; reply: string; money?: number; rep?: number; twist?: { reply: string; money?: number; rep?: number } }
interface Base { id: string; /** The same person again, once this scene has been played. */ after?: string; who: string; look: Look; /** Called out when he comes near. */ shout: string; open: string }
export interface TalkScene extends Base { kind: 'talk'; answers: readonly Answer[] }
/** Somebody runs away with something and has to be caught on foot. */
export interface ChaseScene extends Base { kind: 'chase'; thief: string; loot: string; caught: string; escaped: string; money: number; rep: number }
/** A car that only starts when it is pushed. */
export interface PushScene extends Base { kind: 'push'; color: string; started: string; money: number; rep: number }
export type Scene = TalkScene | ChaseScene | PushScene;

const MAN: Look = { face: 'calm', headgear: 'kumma', robe: '#f3efe5', accent: '#8c1c2f', skin: '#b98260', width: 1.1, beard: 'short' };
const OLD: Look = { face: 'old', headgear: 'massar', robe: '#ffffff', accent: '#1f5f8b', skin: '#a9714f', beard: 'grey' };
const VISITOR: Look = { whole: 'tourist', headgear: 'none', robe: '#ffffff', skin: '#d9a27e', accent: '#2f4858' };
const LADY: Look = { face: 'ruqa', outfit: 'tunic', headgear: 'hijab', robe: '#6d4a7a', accent: '#c98a1c', skin: '#b98260', width: 0.98, height: 0.94 };
export const THIEF: Look = { face: 'young', headgear: 'cap', outfit: 'kurta', robe: '#c46a2c', accent: '#2b3a4a', skin: '#a9714f', width: 0.9 };

/** Small things that happen on the street while he is not busy. */
export const SCENES: readonly Scene[] = [
  { id: 'sandals', kind: 'chase', who: 'راعي النعال', look: MAN, shout: 'نعالي! شرد بنعالي!', open: 'نعال جديدة! لابسنها مرة وحدة، وكانت في الصالة. الحقه، أنا حافي والأرض مقلاة!', thief: 'حرامي النعال', loot: 'النعال', caught: 'خلاص خلاص، خذها! أصلًا مقاسها ٤٧ وأنا ألبس ٤٠. كنت أركض وهي واقفة.', escaped: 'شرد. بس طاحت منه وحدة. الحين كل واحد فينا عنده نص نعال.', money: 3, rep: 5 },
  { id: 'tray', kind: 'chase', who: 'راعي الكرك', look: { ...MAN, robe: '#dfe5ea', accent: '#3a7d44' }, shout: 'الصينية! شل الصينية كلها!', open: 'طلب كرك واحد وشل ستة ومعهم الصينية. ما أبغى الكرك، أبغى الصينية. هذي من عرس أمي.', thief: 'خاطف الصينية', loot: 'الصينية', caught: 'تعبت والله. ركضت كيلو وما طاحت ولا قطرة. وظفوني!', escaped: 'راح. الله يعينه، الكرك بدون سكر.', money: 2.5, rep: 4 },
  { id: 'stalled', kind: 'push', who: 'راعي السيارة', look: MAN, shout: 'يا ولد! دزّة وحدة بس!', open: 'ما تشتغل. دزّة وحدة وتمشي. قلت نفس الكلام لأربعة قبلك، وكلهم تذكروا موعد.', color: '#d8cfb8', started: 'اشتغلت! طلع القير كان على P. لا تخبر حد، وخذ هذي.', money: 3, rep: 5 },
  { id: 'wedding-car', kind: 'push', who: 'أخو العريس', look: { ...MAN, headgear: 'massar', robe: '#ffffff', width: 0.95 }, shout: 'العرس بعد ساعة! حد يدز!', open: 'هذي سيارة العريس. والعريس داخل القاعة يقول إني في الدوار القريب. أنا في الدوار القريب من ساعتين.', color: '#f4f4f2', started: 'مشت! أنت معزوم. لا تلبس أبيض، العريس يغار.', money: 4, rep: 6 },
  { id: 'wallet', kind: 'talk', who: 'الشايب سعيد', look: OLD, shout: 'محفظتي! طاحت محفظتي!', open: 'فيها عشرين ريال وصورتي وأنا نحيف. العشرين تتعوض.', answers: [
    { label: 'أدوّر معك', reply: 'لقيناها! كانت في جيبي الثاني. من ٢٠٠٩ وأنا أدوّر هذا الجيب. خذ ريالين.', money: 2, rep: 4 }, { label: 'متى آخر مرة شفتها؟', reply: 'لو أعرف ما وقفت أصيح في الشارع يا فيلسوف.', rep: 1 }, { label: 'مستعجل يا عم', reply: 'روح روح. وإذا طاحت محفظتك لا تناديني.' }] },
  { id: 'fort', kind: 'talk', who: 'سايح ضايع', look: VISITOR, shout: 'لو سمحت! الحصن وين؟', open: 'الخريطة تقول أنا واقف داخل الحصن. وأنا أشوف سور ودجاجة.', answers: [
    { label: 'تبع النخيل لين تشوف برج', reply: 'شكرًا! آخر واحد قال لي «قريب»، ومشيت ساعة.', rep: 4 }, { label: 'الدجاجة هي الحارس', reply: 'صورتها! بكتب عنها خمس نجوم.', rep: 3 }, { label: 'أنا دليل سياحي. ريالين.', reply: 'ممتاز! وين نبدأ؟ آه، بدأنا وخلصنا؟ عادي، نفس الشركة الأولى.', money: 2, rep: -2 }] },
  { id: 'course', kind: 'talk', who: 'مدرب الثراء', look: { ...MAN, face: 'sporty', headgear: 'none', robe: '#c9d2c0' }, shout: 'تبغى تصير مليونير؟', open: 'دورة كاملة بثلاثة ريال. الدرس الأول مجاني إذا دفعت.', answers: [
    { label: 'سجّلني (٣ ر.ع)', reply: 'الدرس الأول: بيع الدورة لواحد ثاني بثلاثة ريال. مبروك، تخرجت.', money: -3, rep: 1 }, { label: 'وأنت مليونير؟', reply: 'قريب. باقي لي ٩٩٩ ألف و٩٩٠ ريال.', rep: 2 }, { label: 'عندي دورة أحسن منها', reply: 'بكم؟ لحظة، من اللي يبيع هنا؟', rep: 3 }] },
  { id: 'melon', kind: 'talk', who: 'راعي الجح', look: { ...OLD, headgear: 'kumma', width: 1.15 }, shout: 'جح على السكين!', open: 'الحبة بريال. أدقها لك وأقول لك حلوة ولا لا. دقيت على باب جاري وطلع حلو.', answers: [
    { label: 'عطني وحدة (١ ر.ع)', reply: 'شوف! أحمر مثل وجهك وأنت تدفع. الشباب بيفرحوا.', money: -1, rep: 4, twist: { reply: 'أبيض. هذي شكلها قرعة. خذ ريالك وخذ القرعة، عشاكم اليوم.', rep: 2 } }, { label: 'أدقها أنا', reply: 'رد عليك حد؟ لا؟ يعني مستوية.', rep: 2 }, { label: 'ما أحب الجح', reply: 'في عمان؟ في الصيف؟ لا ترفع صوتك.' }] },
  { id: 'call-mum', kind: 'talk', who: 'واحد تلفونه طافي', look: { ...MAN, face: 'slim', width: 0.88 }, shout: 'معك شحن؟', open: 'أبغى أكلم أمي دقيقة. إذا ما رديت عليها بتطلع صورتي في قروب العايلة.', answers: [
    { label: 'خذ تلفوني', reply: 'تقول جيب خبز. وتقول من هذا اللي عطاك تلفونه؟ جيبه معك يتغدى.', rep: 5 }, { label: 'دقيقة بس', reply: 'خمس عشرة دقيقة. بس عرفت أخبار بنت خالتي كلها. تبغى تسمع؟', rep: 3 }, { label: 'بطاريتي ١٪', reply: 'الله يعينك. أنت حالتك أصعب.', rep: 1 }] },
  { id: 'riddle', kind: 'talk', who: 'راعي الألغاز', look: { ...OLD, robe: '#d9cdb9', accent: '#6a2c91' }, shout: 'وقف! لغز بريال!', open: 'شي يمشي بلا ريول ويبكي بلا عيون. موه هو؟', answers: [
    { label: 'السحاب', reply: 'صح. خذ ريالك. هذا كان ريالي الأخير، بس الكلمة كلمة.', money: 1, rep: 3 }, { label: 'الإيكو', reply: 'غلط. بس مشيتها قريبة، وعبرتها أقرب.', rep: 2 }, { label: 'ابو فرح في المحاضرة', reply: 'ابو فرح له ريول؟ ما شفته يستخدمها.', rep: 2 }] },
  { id: 'directions-truck', kind: 'talk', who: 'سواق معه كنبة', look: { ...MAN, robe: '#c9d2c0', accent: '#a5552a' }, shout: 'شفت كنبة طايحة في الشارع؟', open: 'طلعت بكنبتين ووصلت بوحدة. والزبون جالس على الأرض يطالعني.', answers: [
    { label: 'شفتها عند الدوار', reply: 'وعليها أحد؟ ثلاثة يشربوا كرك؟ خلاص، صارت مجلسهم.', rep: 3 }, { label: 'اربطها المرة الجاية', reply: 'ربطتها! في الكنبة الثانية.', rep: 2 }, { label: 'كم سعرها لو لقيتها؟', reply: 'خمسة. وإذا أنت اللي ماخذنها، ثلاثة.', rep: 1 }] },
  // People with a problem of their own. The second meeting shows what became of it.
  { id: 'sign', kind: 'talk', who: 'خطاط اللوحات', look: { ...OLD, accent: '#8c1c2f' }, shout: 'حد يعرف يقرا؟', open: 'كتبت لوحة المخبز: «خبز حار». الزبون يقول فيها غلط، وما يقول وين. ثلاث أيام أطالعها.', answers: [
    { label: 'ما فيها شي', reply: 'هذا اللي يخوفني.', rep: 2 }, { label: 'المخبز يبيع خبز بارد', reply: '...الغلط في الخبز! أربعين سنة أكتب، أول مرة يطلع الغلط في الخبز.', rep: 4 }, { label: 'اسأله هو', reply: 'سألته. قال: أنت الخطاط.', rep: 1 }] },
  { id: 'sign-2', after: 'sign', kind: 'talk', who: 'خطاط اللوحات', look: { ...OLD, accent: '#8c1c2f' }, shout: 'لقيت الغلط!', open: 'اللوحة صح. بس معلقة على محل المفاتيح. والحين الناس يطلبوا منه خبز.', answers: [
    { label: 'وموه سوا راعي المفاتيح؟', reply: 'اشترى فرن. يقول الدخل زين.', rep: 3 }, { label: 'انقلها', reply: 'ما أقدر. صار عنده طابور.', rep: 2 }, { label: 'والمخبز؟', reply: 'ينسخ مفاتيح. الحياة تمشي.', rep: 3 }] },
  { id: 'parrot', kind: 'talk', who: 'راعية الببغاء', look: LADY, shout: 'سعود! ارجع يا سعود!', open: 'ببغاء أخضر، يقول «موه تبغى؟». شرد أمس. كل ما أناديه يرد علي واحد من الشباب.', answers: [
    { label: 'بدوّر معك', reply: 'سمعته! ...لا، هذا راعي الدكان. نفس النبرة.', rep: 4 }, { label: 'يمكن راح يشتغل', reply: 'والله عنده خبرة. خمس سنين يرد على التلفون.', rep: 3 }, { label: 'سعود اسمه؟', reply: 'على اسم زوج أختي. لا تخبرها.', rep: 2 }] },
  { id: 'parrot-2', after: 'parrot', kind: 'talk', who: 'راعية الببغاء', look: LADY, shout: 'لقيت سعود!', open: 'كان في دكان الجوالات. باع ثلاث شواحن قبل ما ينتبهوا. والحين ما يبغى يرجع.', answers: [
    { label: 'مبروك الوظيفة', reply: 'راتبه لب. بس فخورة فيه.', rep: 4 }, { label: 'وزوج أختك؟', reply: 'بعده بدون شغل. الببغاء سبقه.', rep: 3 }, { label: 'موه يقول للزباين؟', reply: '«موه تبغى؟» وبعدها يسكت. يقولوا أحسن بايع عندهم.', rep: 3 }] },
  { id: 'letter', kind: 'talk', who: 'موزع البريد', look: { ...MAN, robe: '#c9d2c0', headgear: 'cap' }, shout: 'تعرف بيت أبو سالم؟', open: 'العنوان مكتوب: «البيت اللي قدامه نخلة». أنا في بركة الموز. عندي ألفين بيت.', answers: [
    { label: 'أي نخلة؟', reply: 'مكتوب: «النخلة المايلة». بقي ألف وخمسمية.', rep: 3 }, { label: 'اتصل به', reply: 'الرقم داخل الظرف. وما يجوز أفتحه. حفظت لونه من كثر ما أطالعه.', rep: 3 }, { label: 'أنا أبو سالم', reply: 'أنت سابع أبو سالم اليوم. وكلهم سألوا إذا فيها فلوس.', rep: -1 }] },
  { id: 'letter-2', after: 'letter', kind: 'talk', who: 'موزع البريد', look: { ...MAN, robe: '#c9d2c0', headgear: 'cap' }, shout: 'لقيت أبو سالم!', open: 'فتح الظرف قدامي. دعوة عرس، من سنتين. لبس وراح.', answers: [
    { label: 'راح وين؟', reply: 'العرس. قال الواجب واجب. رجع ومعه عشا.', rep: 4 }, { label: 'والحين؟', reply: 'عندي رسالة ثانية: «البيت اللي ورا بيت أبو سالم». هذي سهلة.', rep: 3 }, { label: 'شغلك صعب', reply: 'الشغل سهل. العناوين هي اللي تتدلع.', rep: 2 }] },
  { id: 'diet', kind: 'talk', who: 'واحد على رجيم', look: { ...MAN, width: 1.3 }, shout: 'امسكني، لا أدخل المشاكيك!', open: 'اليوم الأول في الرجيم. عبرت قدام المشاكيك أربع مرات. بالصدفة.', answers: [
    { label: 'امش من الشارع الثاني', reply: 'فيه حلوى.', rep: 3 }, { label: 'سيخ واحد ما يضر', reply: 'هذا اللي قاله لي السيخ!', rep: 1 }, { label: 'تعال معي أبعدك', reply: 'أنت طيب. وريحتك كرك. ابعد عني.', rep: 4 }] },
  { id: 'diet-2', after: 'diet', kind: 'talk', who: 'واحد على رجيم', look: { ...MAN, width: 1.3 }, shout: 'نزلت كيلو!', open: 'كيلو كامل! وبعدها انتبهت إني وزنت نفسي بدون جوال ومفاتيح ومشكاك.', answers: [
    { label: 'مشكاك؟!', reply: 'كان في جيبي. للطوارئ. ما صار طوارئ... لين الظهر.', rep: 3 }, { label: 'الكيلو كيلو', reply: 'شكرًا. أنت أول واحد يحتفل معي وما يضحك. ...ليش تضحك؟', rep: 4 }, { label: 'كمّل', reply: 'بكمل. بكرة. بكرة يوم زين حال الأشياء.', rep: 2 }] },
  { id: 'driver', kind: 'talk', who: 'متعلم سواقة', look: { ...MAN, face: 'young', width: 0.9 }, shout: 'كيف أرجع ورا؟', open: 'المدرب نزل يشتري ماي من ساعة. وأنا أعرف أمشي قدام بس.', answers: [
    { label: 'حط على R', reply: 'حسبتها حال الراديو!', rep: 4 }, { label: 'لف حول البلاد وارجع', reply: 'سويتها. مرتين. هو ما طلع.', rep: 3 }, { label: 'المدرب شرد', reply: 'ترك نعاله. اللي يشرد ياخذ نعاله.', rep: 2 }] },
  { id: 'driver-2', after: 'driver', kind: 'talk', who: 'متعلم سواقة', look: { ...MAN, face: 'young', width: 0.9 }, shout: 'نجحت! خذيت الليسن!', open: 'الفاحص قال: ما شاف حد يرجع ورا بهذي الثقة. رجعت من البيت لين المركز.', answers: [
    { label: 'كله ورا؟', reply: 'قلت لي R. ما قلت لي متى أشيلها.', rep: 4 }, { label: 'مبروك', reply: 'الله يبارك فيك. تبغى توصيلة؟ وين ظهرك متجه؟', rep: 3 }, { label: 'والمدرب؟', reply: 'رجع. يتعلم عندي الحين.', rep: 2 }] },
  { id: 'poet', kind: 'talk', who: 'شاعر واقف', look: { ...MAN, face: 'slim', robe: '#d9cdb9' }, shout: 'عطني كلمة على وزن «نخلة»!', open: 'قصيدة من أربعين بيت. باقي كلمة. واقف هنا من العصر، والنخلة بدت تطالعني.', answers: [
    { label: 'رحلة', reply: 'استخدمتها. تسع مرات.', rep: 2 }, { label: 'سخلة', reply: '«وقفت قدام النخلة، وعيني على السخلة». ...هذي أحسن من الأربعين بيت.', rep: 4 }, { label: 'غيّر النخلة', reply: 'إلى موه؟ إلى عمود؟ يا أخي في بركة الموز!', rep: 2 }] },
  { id: 'poet-2', after: 'poet', kind: 'talk', who: 'شاعر واقف', look: { ...MAN, face: 'slim', robe: '#d9cdb9' }, shout: 'القصيدة فازت!', open: 'المركز الثاني. الأول واحد كتب عن الإيكو. قصيدة قصيرة: «مشت».', answers: [
    { label: 'قصيدة قوية', reply: 'بكت اللجنة. واحد منهم عنده إيكو.', rep: 4 }, { label: 'المركز الثاني زين', reply: 'كنا اثنين. بس نعم.', rep: 3 }, { label: 'اكتب عن المركز الثاني', reply: 'عطني كلمة على وزن «ثاني».', rep: 3 }] },
];

const SEQUEL = 0.4, FIRST = 45, SHORTEST = 65, LONGEST = 125;
/** Seconds until something happens again. */
export const pause = (random: () => number = Math.random, first = false): number => (first ? FIRST : SHORTEST + random() * (LONGEST - SHORTEST));
/** The next scene: each one is seen once before any comes back. */
export function nextScene(seen: readonly string[], random: () => number = Math.random, played: readonly string[] = seen): { scene: Scene; seen: string[] } {
  const last = seen.at(-1), open = SCENES.filter((s) => s.after ? played.includes(s.after) && last !== s.after : !SCENES.some((later) => later.after === s.id && played.includes(s.id))), unseen = open.filter((s) => !seen.includes(s.id)), sequel = unseen.filter((s) => s.after), firsts = unseen.length < 3 ? unseen.filter((s) => SCENES.some((later) => later.after === s.id)) : [], fresh = firsts.length ? firsts : sequel.length && random() < SEQUEL ? sequel : unseen, from = fresh.length ? fresh : open.filter((s) => s.id !== last), scene = from[Math.floor(random() * from.length)];
  return { scene, seen: [...(fresh.length ? seen : []), scene.id] };
}
