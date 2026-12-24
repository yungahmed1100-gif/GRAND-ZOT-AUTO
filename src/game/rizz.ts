import { CRUSHES, type Crush, type Style, type Turn } from './crushes';

export { CRUSHES, type Crush, type Style };
export interface PickupLine { text: string; style: Style }
export const ROUNDS = 3, SUCCESS_SCORE = 4;

export const LINES: PickupLine[] = [
  { text: 'السموحة منك، ممكن آخذ من وقتك دقيقة؟ وإذا مشغولة عادي.', style: 'polite' }, { text: 'أنا حيدوزو. حبيت أسلّم عليك بكل احترام.', style: 'polite' }, { text: 'إذا ما مرتاحة قولي لي وبمشي على طول.', style: 'polite' },
  { text: 'سيارتي إيكو، يعني لو خربت علينا بيكون عندنا وقت نتعرف.', style: 'funny' }, { text: 'صاحبي عبود أكل غداي، فجيت أدوّر حد يواسيني.', style: 'funny' }, { text: 'حضرت المحاضرة اليوم بس عشان أقول حد إني حضرت.', style: 'funny' },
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

export interface Choice { label: string; score: number; mood: string }
/** What he can say in one round: her own conversation when she has one, otherwise three general lines. */
export function choicesFor(c: Crush, round: number, rnd: () => number, used: string[]): { she?: string; choices: Choice[] } {
  const turn: Turn | undefined = c.talk?.[round];
  if (turn) return { she: turn.she, choices: turn.answers.map(([label, score, mood]): Choice => ({ label, score, mood })).map((q) => [rnd(), q] as const).sort((a, b) => a[0] - b[0]).map(([, q]) => q) };
  return { choices: dealLines(rnd, used).map((l) => { const score = scoreLine(l.style, c.likes), pool = REACTIONS[score > 1 ? 'good' : score > 0 ? 'fine' : 'bad']; return { label: l.text, score, mood: pool[Math.floor(rnd() * pool.length)] }; }) };
}
