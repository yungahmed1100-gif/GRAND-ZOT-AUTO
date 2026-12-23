import type { Look } from '../entities/character';

/** Light comedy: every character here is an adult, final-year or postgraduate student. */
export type Style = 'funny' | 'polite' | 'smart' | 'cringe';
export interface Crush { id: string; name: string; about: string; likes: Style; look: Look; near: readonly [number, number]; yes: string; no: string }
export interface PickupLine { text: string; style: Style }
export const ROUNDS = 3, SUCCESS_SCORE = 4;

const girl = (accent: string, robe = '#17161a', skin = '#c4936f'): Look => ({ headgear: 'hijab', robe, accent, skin, width: 0.86, height: 0.94 });
export const CRUSHES: Crush[] = [
  { id: 'reem', name: 'ريم', about: 'هندسة معمارية، سنة خامسة', likes: 'smart', look: girl('#7a5c8e'), near: [-352, 118], yes: 'كلامك غير. خذ رقمي، بس لو أرسلت «هلا» وسكتّ، بحظرك.', no: 'عندي تسليم بكرة، وأنت مضيّع خمس دقايق من عمري.' },
  { id: 'maha', name: 'مها', about: 'ماجستير إدارة', likes: 'polite', look: girl('#c9b18f', '#2a2430'), near: [-425, 175], yes: 'محترم وواثق... نادر هالأيام. هذا رقمي.', no: 'شكرًا، بس لا. يوم سعيد.' },
  { id: 'shahad', name: 'شهد', about: 'إعلام، سنة رابعة', likes: 'funny', look: girl('#b5475c'), near: [-398, 36], yes: 'هههههه خلاص خلاص، أقنعتني. سجّل الرقم.', no: 'النكتة هذي سمعتها من جدّي، وكان يقولها أحسن.' },
  { id: 'noor', name: 'نور', about: 'صيدلة، سنة خامسة', likes: 'smart', look: girl('#3f7f86'), near: [-262, 210], yes: 'أول واحد يسألني سؤال عدل. خذ رقمي نكمل السالفة.', no: 'أصرف لك بنادول؟ لأنك تسبب صداع.' },
  { id: 'joud', name: 'جود', about: 'تصميم، سنة رابعة', likes: 'funny', look: girl('#e0a63a', '#30333f'), near: [-303, -190], yes: 'أنت مصيبة، بس مصيبة تضحّك. هذا رقمي.', no: 'لا. وهذا اللا نهائي ومختوم.' },
];
export const LINES: PickupLine[] = [
  { text: 'السموحة منك، ممكن آخذ من وقتك دقيقة؟ وإذا مشغولة عادي.', style: 'polite' }, { text: 'أنا حيدوزو. حبيت أسلّم عليك بكل احترام.', style: 'polite' }, { text: 'إذا ما مرتاحة قولي لي وبمشي على طول.', style: 'polite' },
  { text: 'سيارتي زيراتو، يعني لو خربت علينا بيكون عندنا وقت نتعرف.', style: 'funny' }, { text: 'صاحبي عبود أكل غداي، فجيت أدوّر حد يواسيني.', style: 'funny' }, { text: 'حضرت المحاضرة اليوم بس عشان أقول حد إني حضرت.', style: 'funny' },
  { text: 'شفت مشروعك في المعرض، كيف جاتك الفكرة؟', style: 'smart' }, { text: 'موه رأيك، التخصص يختارنا ولا نحن نختاره؟', style: 'smart' }, { text: 'أي كتاب غيّر تفكيرك هالسنة؟', style: 'smart' },
  { text: 'أبوك راعي فلج؟ لأنك سقيتي قلبي.', style: 'cringe' }, { text: 'عندك خريطة؟ ضعت في عيونك وما حصلت مخرج.', style: 'cringe' }, { text: 'أنتِ محاضرة الساعة ٨؟ لأني ما أنام من كثر ما أفكر فيك.', style: 'cringe' },
];
export const scoreLine = (style: Style, likes: Style) => (style === likes ? 2 : style === 'cringe' ? -2 : 1);
export const REACTIONS: Record<'good' | 'fine' | 'bad', string[]> = { good: ['ابتسمت 👀', 'ضحكت، كمّل!', 'عجبها الكلام.'], fine: ['امم... طيب.', 'تسمعك.', 'ما بطّال.'], bad: ['صمت مخيف.', 'رفعت حاجبها.', 'صاحبتها تصوّر!'] };

/** One line per round from three different styles, so there is always a choice. */
export function dealLines(rnd: () => number, used: readonly string[]): PickupLine[] {
  const styles = (['funny', 'polite', 'smart', 'cringe'] as Style[]).map((s) => [rnd(), s] as const).sort((a, b) => a[0] - b[0]).slice(0, 3);
  return styles.map(([, s]) => { const pool = LINES.filter((l) => l.style === s && !used.includes(l.text)); return pool[Math.floor(rnd() * pool.length)]; });
}
