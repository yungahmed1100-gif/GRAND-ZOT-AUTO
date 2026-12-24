import type { Look } from '../entities/character';

/** What an answer leads to. With `twist`, half the time the second ending happens instead. */
export interface Answer { label: string; reply: string; money?: number; rep?: number; twist?: { reply: string; money?: number; rep?: number } }
interface Base { id: string; who: string; look: Look; /** Called out when he comes near. */ shout: string; open: string }
export interface TalkScene extends Base { kind: 'talk'; answers: readonly Answer[] }
/** Somebody runs away with something and has to be caught on foot. */
export interface ChaseScene extends Base { kind: 'chase'; thief: string; loot: string; caught: string; escaped: string; money: number; rep: number }
/** A car that only starts when it is pushed. */
export interface PushScene extends Base { kind: 'push'; color: string; started: string; money: number; rep: number }
export type Scene = TalkScene | ChaseScene | PushScene;

const MAN: Look = { face: 'calm', headgear: 'kumma', robe: '#f3efe5', accent: '#8c1c2f', skin: '#b98260', width: 1.1, beard: 'short' };
const OLD: Look = { face: 'old', headgear: 'massar', robe: '#ffffff', accent: '#1f5f8b', skin: '#a9714f', beard: 'grey' };
const VISITOR: Look = { whole: 'tourist', headgear: 'none', robe: '#ffffff', skin: '#d9a27e', accent: '#2f4858' };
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
    { label: 'السحاب', reply: 'صح. خذ ريالك. هذا كان ريالي الأخير، بس الكلمة كلمة.', money: 1, rep: 3 }, { label: 'الإيكو', reply: 'غلط. بس مشيتها قريبة، وعبرتها أقرب.', rep: 2 }, { label: 'طناح يوم النتايج', reply: 'طناح له ريول؟ ما شفته يستخدمها.', rep: 2 }] },
  { id: 'directions-truck', kind: 'talk', who: 'سواق معه كنبة', look: { ...MAN, robe: '#c9d2c0', accent: '#a5552a' }, shout: 'شفت كنبة طايحة في الشارع؟', open: 'طلعت بكنبتين ووصلت بوحدة. والزبون جالس على الأرض يطالعني.', answers: [
    { label: 'شفتها عند الدوار', reply: 'وعليها أحد؟ ثلاثة يشربوا كرك؟ خلاص، صارت مجلسهم.', rep: 3 }, { label: 'اربطها المرة الجاية', reply: 'ربطتها! في الكنبة الثانية.', rep: 2 }, { label: 'كم سعرها لو لقيتها؟', reply: 'خمسة. وإذا أنت اللي ماخذنها، ثلاثة.', rep: 1 }] },
];

const FIRST = 45, SHORTEST = 65, LONGEST = 125;
/** Seconds until something happens again. */
export const pause = (random: () => number = Math.random, first = false): number => (first ? FIRST : SHORTEST + random() * (LONGEST - SHORTEST));
/** The next scene: each one is seen once before any comes back. */
export function nextScene(seen: readonly string[], random: () => number = Math.random): { scene: Scene; seen: string[] } {
  const last = seen.at(-1), fresh = SCENES.filter((s) => !seen.includes(s.id)), from = fresh.length ? fresh : SCENES.filter((s) => s.id !== last), scene = from[Math.floor(random() * from.length)];
  return { scene, seen: [...(fresh.length ? seen : []), scene.id] };
}
