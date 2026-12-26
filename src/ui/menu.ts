import { ACHIEVEMENTS, type Category } from '../game/achievements';
import { NAMES } from '../game/cast';
import { calling, endingOf, nextChapter, progressOf, TALES } from '../game/tales';
import type { GameState } from '../game/state';
import { MISSIONS } from '../game/missions';
import type { Settings } from '../core/settings';
import { isTouchDevice } from '../core/touch';
import { arabicNumber, el } from './dom';
import { settingsPanel } from './settings';

const CONTROLS = [['W A S D', 'المشي والسواقة'], ['الماوس', 'الكاميرا'], ['Shift', 'اركض'], ['Space', 'نط / فرامل يد'], ['F', 'اركب وانزل من السيارة'], ['E', 'سولف / تفاعل'], ['H', 'هرن'], ['R', 'الراديو: ثلاث إذاعات'], ['T', 'رجّع السيارة جنبك'], ['P', 'الجوال'], ['J K Q', 'لكمة، صدّة، تفادي'], ['M', 'الخريطة'], ['Esc', 'القائمة']];

const PAD = [['العصا اليسار', 'المشي والدركسون'], ['العصا اليمين', 'الكاميرا'], ['RT / LT', 'بنزين / بريك'], ['A', 'نط / فرامل يد'], ['X', 'سولف / لكمة'], ['Y', 'اركب وانزل'], ['B / LB', 'تفادي / صدّة'], ['RB', 'هرن'], ['▲ / ▶', 'الجوال / الراديو'], ['▼', 'رجّع السيارة جنبك']];
const TOUCH = [['الإبهام اليسار', 'المشي والدركسون. ادفعه لآخره واركض'], ['اسحب يمين الشاشة', 'الكاميرا'], ['بنزين / بريك', 'يمين الشاشة وأنت تسوق'], ['تفاعل', 'سولف وافتح الأبواب'], ['السيارة', 'اركب وانزل'], ['نادها', 'رجّع السيارة جنبك'], ['شيل وارمي', 'الأغراض، بدون شهود'], ['الخريطة الصغيرة', 'اضغطها تكبر'], ['☰', 'القائمة']];
const keyList = (title: string, keys: string[][]) => el('section', '', el('h3', '', title), el('dl', 'controls', ...keys.map(([k, v]) => el('div', '', el('dt', '', k), el('dd', '', v)))));

/** Reads and changes the settings from wherever a panel is shown. */
export interface SettingsAccess { read(): Settings; change(next: Settings): void }

/** A line about where he left off. */
const progress = (s: GameState) => `اليوم ${arabicNumber(s.day)} · ${s.mission < MISSIONS.length ? `المهمة ${arabicNumber(s.mission + 1)} من ${arabicNumber(MISSIONS.length)}` : 'خريج رسمي'} · ${arabicNumber(s.money, 3)} ر.ع`;

export function titleScreen(saved: GameState | null, settings: SettingsAccess): Promise<{ fresh: boolean; close: () => void }> {
  return new Promise((resolve) => {
    const start = el('button', 'primary', saved ? 'كمّل اللعب' : 'ابدا اللعب'), fresh = freshButton(() => go(true)), options = el('button', 'secondary', 'الإعدادات'), back = el('button', 'primary', 'تمام');
    const panel = el('section', 'title-settings', el('h2', '', 'الإعدادات'), settingsPanel(settings.read, settings.change), back); panel.hidden = true; panel.setAttribute('aria-label', 'الإعدادات');
    const front = el('div', 'title-block', el('p', 'kicker', 'بركة الموز · سلطنة عُمان'), el('h1', '', el('span', '', 'جراند'), el('span', 'big', 'زوط'), el('span', '', 'أوتو')), el('p', 'tagline', 'حيدوزو، إيكو رمادية، ومعدل يحتاج دعاء.'), saved && el('p', 'progress', progress(saved)), el('div', 'actions', start, saved && fresh, options));
    const root = el('main', 'title-screen', front, panel, el('footer', '', 'لعبة معجبين غير رسمية · الخريطة © مساهمو OpenStreetMap'));
    const showPanel = (on: boolean) => { panel.hidden = !on; front.hidden = on; (on ? back : options).focus(); };
    const escape = (e: KeyboardEvent) => { if (e.code === 'Escape' && !panel.hidden) showPanel(false); }; addEventListener('keydown', escape);
    const go = (isFresh: boolean) => { removeEventListener('keydown', escape); resolve({ fresh: isFresh, close: () => { root.classList.add('leaving'); setTimeout(() => root.remove(), 700); } }); };
    start.addEventListener('click', () => go(!saved)); options.addEventListener('click', () => showPanel(true)); back.addEventListener('click', () => showPanel(false));
    document.getElementById('ui')!.append(root); start.focus();
  });
}

/** Wipes the old game, so it asks once. */
function freshButton(act: () => void): HTMLButtonElement {
  const b = el('button', 'secondary', 'لعبة جديدة'); let sure = false;
  const ask = (on: boolean) => { sure = on; b.textContent = on ? 'متأكد؟ بينمسح تقدمك' : 'لعبة جديدة'; b.classList.toggle('danger', on); };
  b.addEventListener('click', () => { if (sure) act(); else ask(true); }); b.addEventListener('blur', () => ask(false)); return b;
}

export class PauseMenu {
  readonly root = el('div', 'pause');
  private readonly body = el('div', 'pause-body');
  private readonly tabs: HTMLButtonElement[];
  private state!: GameState;
  private tab = 0;
  private readonly settings: SettingsAccess;
  constructor(private readonly map: HTMLCanvasElement, settings: SettingsAccess, onClose: () => void, onReset: () => void, private readonly onFresh: () => void) {
    this.settings = settings;
    this.root.hidden = true;
    this.tabs = ['الخريطة', 'القصص', 'الإنجازات', 'التحكم', 'الإعدادات'].map((label, i) => { const b = el('button', '', label); b.addEventListener('click', () => this.select(i)); return b; });
    const resume = el('button', 'primary', 'ارجع اللعبة'), reset = el('button', 'secondary', 'ارجع للسكن');
    resume.addEventListener('click', onClose); reset.addEventListener('click', onReset);
    this.root.append(el('header', '', el('h2', '', 'استراحة كرك'), el('nav', '', ...this.tabs), reset, resume), this.body);
  }
  get open() { return !this.root.hidden; }
  show(state: GameState, tab = 0) { this.state = state; this.root.hidden = false; document.exitPointerLock?.(); this.select(tab); }
  hide() { this.root.hidden = true; }
  private select(i: number) {
    this.tab = i; this.tabs.forEach((t, k) => t.setAttribute('aria-current', String(k === i)));
    this.body.replaceChildren([() => this.map, () => this.tales(), () => this.achievements(), () => el('div', 'control-lists', ...(isTouchDevice() ? [keyList('اللمس', TOUCH)] : []), keyList('الكيبورد', CONTROLS), keyList('يد التحكم', PAD)), () => el('div', 'settings-page', settingsPanel(this.settings.read, this.settings.change), freshButton(this.onFresh))][this.tab]());
  }
  /** How far he is in everybody's story, and how the finished ones ended. */
  private tales() {
    const s = this.state, done = TALES.filter((t) => progressOf(s, t.id).part >= t.chapters.length).length;
    return el('div', 'achievements', el('p', 'total', `${arabicNumber(done)} من ${arabicNumber(TALES.length)} قصص خلصت`), el('ul', '', ...TALES.map((t) => {
      const { part, choices } = progressOf(s, t.id), over = part >= t.chapters.length, next = nextChapter(s, t), end = over ? endingOf(t, choices) : undefined, fill = el('i'); fill.style.transform = `scaleX(${part / t.chapters.length})`;
      const note = over ? `${end?.title ?? 'خلصت'}. ${end?.text ?? ''}` : next ? `الجزء الجاي: ${next.title}. ${calling(s).some((c) => c.tale === t) ? 'الرسالة في جوالك.' : 'القصة عند صاحبها. قرّب وسولف.'}` : part ? 'يفكر في الباقي. خلّه ساعات ويرجع لك.' : 'ما يعرفك زين بعد. كمّل مهماتك.';
      return el('li', over ? 'done' : '', el('strong', '', over || part || next ? `${NAMES[t.who]}: ${t.title}` : NAMES[t.who]), el('span', '', note), el('div', 'bar', fill));
    })));
  }
  private achievements() {
    const groups = new Map<Category, HTMLElement[]>();
    for (const a of ACHIEVEMENTS) {
      const done = this.state.achievements.includes(a.id), value = Math.min(a.goal, a.progress(this.state)), fill = el('i'); fill.style.transform = `scaleX(${done ? 1 : value / a.goal})`;
      groups.set(a.category, [...(groups.get(a.category) ?? []), el('li', done ? 'done' : '', el('strong', '', a.title), el('span', '', a.hint), el('div', 'bar', fill))]);
    }
    return el('div', 'achievements', el('p', 'total', `${arabicNumber(this.state.achievements.length)} من ${arabicNumber(ACHIEVEMENTS.length)}`), ...[...groups].map(([name, items]) => el('section', '', el('h3', '', name), el('ul', '', ...items))));
  }
}
