import { LEVELS, type Quality, type Settings } from '../core/settings';
import { arabicNumber, el } from './dom';

const QUALITIES: readonly (readonly [Quality, string, string])[] = [['high', 'عالية', 'كل حصاة لها ظل'], ['medium', 'متوسطة', 'أخف على الجهاز'], ['low', 'خفيفة', 'حال اللابتوب اللي صوته مروحة']];

/** The settings as buttons only, so mouse, keyboard and controller all work the same way. */
export function settingsPanel(read: () => Settings, change: (next: Settings) => void): HTMLElement {
  const root = el('div', 'settings');
  const stepper = (label: string, note: string, key: 'sound' | 'radio' | 'look', low: number) => {
    const dots = el('div', 'level'), less = el('button', '', '−'), more = el('button', '', '+'), row = el('div', 'setting', el('div', '', el('strong', '', label), el('small', '', note)), el('div', 'stepper', less, dots, more));
    less.setAttribute('aria-label', `${label}: أقل`); more.setAttribute('aria-label', `${label}: أكثر`); dots.setAttribute('role', 'status');
    const draw = () => { const v = read()[key]; dots.replaceChildren(...Array.from({ length: LEVELS }, (_, i) => el('i', i < v ? 'on' : ''))); dots.setAttribute('aria-label', `${arabicNumber(v)} من ${arabicNumber(LEVELS)}`); less.disabled = v <= low; more.disabled = v >= LEVELS; };
    const by = (d: number) => { change({ ...read(), [key]: Math.min(LEVELS, Math.max(low, read()[key] + d)) }); draw(); };
    less.addEventListener('click', () => by(-1)); more.addEventListener('click', () => by(1)); draw(); return row;
  };
  const pick = (label: string, note: string, options: readonly (readonly [name: string, title: string, on: () => boolean, set: () => void])[]) => {
    const buttons = options.map(([name, title, , set]) => { const b = el('button', '', name); b.title = title; b.addEventListener('click', () => { set(); draw(); }); return b; }), draw = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][2]())));
    draw(); return el('div', 'setting', el('div', '', el('strong', '', label), el('small', '', note)), el('div', 'options', ...buttons));
  };
  root.append(
    stepper('الصوت', 'كل شي: المكينة، الناس، والعنز', 'sound', 0), stepper('الراديو', 'ثلاث إذاعات وجدو يغني فوقهن', 'radio', 0), stepper('سرعة الكاميرا', 'لو تدوخ، نزّلها', 'look', 1),
    pick('جودة الصورة', 'نزّلها لو اللعبة تتقطع', QUALITIES.map(([id, name, title]) => [name, title, () => read().quality === id, () => change({ ...read(), quality: id, picked: true })] as const)),
    pick('سحبة السرعة', 'الشارع ينسحب لما تدعس. تطلع مع الجودة العالية', [['شغالة', '', () => read().blur, () => change({ ...read(), blur: true })], ['مسكّرة', '', () => !read().blur, () => change({ ...read(), blur: false })]]),
    pick('التلميحات', 'شرح الأزرار أول مرة', [['شغالة', 'تبدا من أول', () => read().hints, () => change({ ...read(), hints: true, seen: [] })], ['مسكّرة', '', () => !read().hints, () => change({ ...read(), hints: false })]]),
  );
  return root;
}
