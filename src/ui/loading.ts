import { arabicNumber, el } from './dom';

/** What is being fetched, more or less, by how far along it is. */
const STAGES: readonly (readonly [from: number, text: string])[] = [[0, 'نصحّي حيدوزو...'], [0.2, 'نفرش الشوارع...'], [0.45, 'نصف النخيل...'], [0.7, 'ندوّر سويچ الإيكو...'], [0.9, 'عبود يخلص ريوقه...']];
const TIPS = ['الشرطي اللي ما شافك، ما يقدر يخالفك.', 'العنز ما تبتعد عن طريقك. أنت ابتعد عن طريقها.', 'لو خربت السيارة، الشباب يصلحونها قبل كل مهمة. مجانًا، ومع كلام.', 'اجلس على أي كرسي والوقت يطير.', 'قول «آسف سيدي» كم مرة، والمخالفة تنزل.', 'الماطور يمر بين السيارات. وأحيانًا يمر من تحتك.'];
const FILES_SHARE = 0.92;

export class LoadingScreen {
  private readonly text = el('p', 'loading-text', STAGES[0][1]);
  private readonly share = el('b', '', arabicNumber(0));
  private readonly bar = el('div', 'loading-bar', el('i'));
  readonly root = el('main', 'loading', el('h1', '', 'جراند زوط أوتو'), this.text, this.bar, el('p', 'loading-share', this.share, '٪'), el('p', 'loading-tip', TIPS[Math.floor(Math.random() * TIPS.length)]));
  constructor() { this.bar.setAttribute('role', 'progressbar'); this.bar.setAttribute('aria-label', 'تحميل اللعبة'); this.bar.setAttribute('aria-valuemin', '0'); this.bar.setAttribute('aria-valuemax', '100'); this.draw(0); }
  progress(done: number): void { this.text.textContent = [...STAGES].reverse().find(([from]) => done >= from)![1]; this.draw(done * FILES_SHARE); }
  /** The files are here; now the town is put together. */
  building(): void { this.text.textContent = 'نركّب بركة الموز...'; this.draw(FILES_SHARE + 0.05); }
  private draw(done: number): void { const p = Math.round(done * 100); this.root.style.setProperty('--done', String(done)); this.share.textContent = arabicNumber(p); this.bar.setAttribute('aria-valuenow', String(p)); }
}

const TROUBLE = {
  graphics: ['المتصفح ما يقدر يرسم اللعبة', 'اللعبة تحتاج WebGL 2. جرّب كروم أو سفاري بآخر نسخة، وتأكد إن «تسريع الأجهزة» شغال في إعدادات المتصفح.'],
  files: ['ما وصلت ملفات اللعبة', 'غالبًا النت. تأكد منه وجرّب مرة ثانية.'],
  start: ['وصل كل شي، بس اللعبة ما اشتغلت', 'سكّر الألعاب والصفحات الثقيلة الثانية، وحدّث الصفحة.'],
  lost: ['كرت الشاشة تعب', 'المتصفح وقّف الرسم. تقدمك محفوظ، حدّث الصفحة وكمّل.'],
} as const;
/** Says what went wrong and what to do about it. */
export function troubleScreen(kind: keyof typeof TROUBLE): HTMLElement {
  const [title, advice] = TROUBLE[kind], again = el('button', 'primary', 'حدّث الصفحة'), root = el('main', 'loading trouble', el('h1', '', title), el('p', 'loading-text', advice), again);
  root.setAttribute('role', 'alert'); again.addEventListener('click', () => location.reload()); setTimeout(() => again.focus()); return root;
}
