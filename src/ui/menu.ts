import { ACHIEVEMENTS, type Category } from '../game/achievements';
import type { GameState } from '../game/state';
import { arabicNumber, el } from './dom';

const CONTROLS = [['W A S D', 'المشي والسواقة'], ['الماوس', 'الكاميرا'], ['Shift', 'اركض'], ['Space', 'نط / فرامل يد'], ['F', 'اركب وانزل من السيارة'], ['E', 'سولف / تفاعل'], ['H', 'هرن'], ['R', 'الراديو: ثلاث إذاعات'], ['T', 'رجّع السيارة جنبك'], ['P', 'الجوال'], ['J K Q', 'لكمة، صدّة، تفادي'], ['M', 'الخريطة'], ['Esc', 'القائمة']];

const PAD = [['العصا اليسار', 'المشي والدركسون'], ['العصا اليمين', 'الكاميرا'], ['RT / LT', 'بنزين / بريك'], ['A', 'نط / فرامل يد'], ['X', 'سولف / لكمة'], ['Y', 'اركب وانزل'], ['B / LB', 'تفادي / صدّة'], ['RB', 'هرن'], ['▲ / ▶', 'الجوال / الراديو'], ['▼', 'رجّع السيارة جنبك']];
const keyList = (title: string, keys: string[][]) => el('section', '', el('h3', '', title), el('dl', 'controls', ...keys.map(([k, v]) => el('div', '', el('dt', '', k), el('dd', '', v)))));

export function titleScreen(hasSave: boolean) {
  return new Promise<{ fresh: boolean; close: () => void }>((resolve) => {
    const start = el('button', 'primary', hasSave ? 'كمّل اللعب' : 'ابدا اللعب'), fresh = el('button', 'secondary', 'لعبة جديدة');
    const root = el('main', 'title-screen', el('div', 'title-block', el('p', 'kicker', 'بركة الموز · سلطنة عُمان'), el('h1', '', el('span', '', 'جراند'), el('span', 'big', 'زوط'), el('span', '', 'أوتو')), el('p', 'tagline', 'حيدوزو، زيراتو حمراء، ومعدل يحتاج دعاء.'), el('div', 'actions', start, hasSave && fresh)), el('footer', '', 'لعبة معجبين غير رسمية · الخريطة © مساهمو OpenStreetMap'));
    const go = (isFresh: boolean) => resolve({ fresh: isFresh, close: () => { root.classList.add('leaving'); setTimeout(() => root.remove(), 700); } });
    start.addEventListener('click', () => go(!hasSave)); fresh.addEventListener('click', () => go(true));
    document.getElementById('ui')!.append(root); start.focus();
  });
}

export class PauseMenu {
  readonly root = el('div', 'pause');
  private readonly body = el('div', 'pause-body');
  private readonly tabs: HTMLButtonElement[];
  private state!: GameState;
  private tab = 0;
  constructor(private readonly map: HTMLCanvasElement, onClose: () => void, onReset: () => void) {
    this.root.hidden = true;
    this.tabs = ['الخريطة', 'الإنجازات', 'التحكم'].map((label, i) => { const b = el('button', '', label); b.addEventListener('click', () => this.select(i)); return b; });
    const resume = el('button', 'primary', 'ارجع اللعبة'), reset = el('button', 'secondary', 'ارجع للسكن');
    resume.addEventListener('click', onClose); reset.addEventListener('click', onReset);
    this.root.append(el('header', '', el('h2', '', 'استراحة كرك'), el('nav', '', ...this.tabs), reset, resume), this.body);
  }
  get open() { return !this.root.hidden; }
  show(state: GameState, tab = 0) { this.state = state; this.root.hidden = false; document.exitPointerLock?.(); this.select(tab); }
  hide() { this.root.hidden = true; }
  private select(i: number) {
    this.tab = i; this.tabs.forEach((t, k) => t.setAttribute('aria-current', String(k === i)));
    this.body.replaceChildren([() => this.map, () => this.achievements(), () => el('div', 'control-lists', keyList('الكيبورد', CONTROLS), keyList('يد التحكم', PAD))][this.tab]());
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
