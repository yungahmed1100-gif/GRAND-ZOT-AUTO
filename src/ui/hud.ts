import type { GameState } from '../game/state';
import { formatHour } from '../game/state';
import { MAX_STARS } from '../entities/pursuit';
import type { Marker, Task } from '../game/guidance';
import { Glance, readingTime } from '../core/reading';
import { arabicNumber, el, setText } from './dom';

export interface HudFrame { /** Seconds since the last frame, 0 while the game stands still. */ dt: number; /** Instructions close once they have been read, because the screen is small. */ folds: boolean; state: GameState; /** What somebody says without being asked. */ caption: { who: string; text: string } | null; /** Explains a control the first time it is useful. */ hint: string | null; /** Weather in one word. */ sky: string; stars: number; kmh: number | null; prompt: string | null; /** What to do now, and the floating mark over the place. */ task: Task | null; marker: Marker | null; timeLeft: number | null; meter: { label: string; value: number } | null; drift: number; /** Police have lost sight of him; 1 means they give up. */ hidden: number | null; fight: { name: string; you: number; foe: number } | null }
const toArabicDigits = (s: string) => s.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/** Key names are the only Latin letters and arrows in an instruction; touch buttons stand between « and ». */
const KEY = /([A-Za-z0-9]+|[▲▼◀▶]|«[^»]+»)/;

/** Milliseconds a message takes to slide away. */
const LEAVING = 500;
/** Milliseconds of the `splash` animation in `style.css`. */
const SPLASH = 3600;

export class Hud {
  readonly root = el('div', 'hud');
  private readonly money = el('strong', 'money'); private readonly clock = el('span', 'clock'); private readonly stars = el('div', 'stars');
  private readonly gpa = el('b'); private readonly attendance = el('b'); private readonly rep = el('b');
  private readonly speed = el('b'); private readonly speedo = el('div', 'speedo', this.speed, el('span', '', 'كم/س'));
  private readonly prompt = el('div', 'prompt'); private readonly timer = el('div', 'timer');
  private readonly taskTitle = el('span'); private readonly taskCount = el('span', 'count'); private readonly taskGoal = el('p', 'goal'); private readonly taskNow = el('p', 'now'); private readonly taskFar = el('b', 'far');
  private readonly task = el('section', 'task', el('header', '', this.taskTitle, this.taskCount), this.taskGoal, el('div', 'next-step', this.taskNow, this.taskFar));
  private readonly markName = el('span'); private readonly markFar = el('b'); private readonly marker = el('div', 'marker', el('div', 'tag', this.markName, this.markFar), el('i'));
  private readonly meterLabel = el('span'); private readonly meterFill = el('i'); private readonly meter = el('div', 'meter', this.meterLabel, el('div', 'bar', this.meterFill));
  private readonly foeName = el('span'); private readonly foeBar = el('i'); private readonly youBar = el('i');
  private readonly fight = el('div', 'fight', el('div', 'fighter', el('span', '', 'حيدوزو'), el('div', 'bar', this.youBar)), el('b', '', 'ضد'), el('div', 'fighter', this.foeName, el('div', 'bar', this.foeBar)));
  private readonly hintText = el('p'); private readonly hint = el('aside', 'coach', el('strong', '', 'تلميح'), this.hintText);
  private readonly sayer = el('strong'); private readonly said = el('p'); private readonly caption = el('div', 'caption', this.sayer, this.said);
  private readonly drift = el('div', 'drift'); private readonly toasts = el('div', 'toasts'); private readonly splash = el('div', 'splash');

  constructor(radar: HTMLCanvasElement) {
    for (let i = 0; i < MAX_STARS; i++) this.stars.append(el('span', '', '★'));
    this.toasts.setAttribute('role', 'status'); this.task.setAttribute('aria-label', 'المهمة'); this.task.addEventListener('click', () => this.glance.toggle(`${this.taskGoal.textContent} ${this.taskNow.textContent}`)); this.taskGoal.setAttribute('aria-live', 'polite'); this.taskNow.setAttribute('aria-live', 'polite'); this.marker.setAttribute('aria-hidden', 'true'); this.root.append(this.marker);
    const chip = (label: string, value: HTMLElement) => el('div', 'chip', el('span', '', label), value);
    this.hint.setAttribute('role', 'status'); this.root.append(this.hint);
    this.root.append(el('div', 'status', this.clock, this.money, this.stars, el('div', 'chips', chip('المعدل', this.gpa), chip('الحضور', this.attendance), chip('السمعة', this.rep))), radar, this.speedo, el('div', 'lower', this.drift, this.meter, this.timer, this.prompt), this.fight, el('div', 'side', this.task, this.caption, this.toasts), this.splash);
  }
  render(f: HudFrame) {
    const s = f.state;
    setText(this.money, `${arabicNumber(s.money, 3)} ر.ع`); setText(this.clock, `اليوم ${arabicNumber(s.day)} · ${toArabicDigits(formatHour(s.hour))} · ${f.sky}`);
    setText(this.gpa, arabicNumber(s.gpa, 2)); setText(this.attendance, `${arabicNumber(s.attendance)}٪`); setText(this.rep, arabicNumber(s.rep));
    [...this.stars.children].forEach((c, i) => c.classList.toggle('on', i < f.stars)); this.stars.classList.toggle('hot', f.stars > 0 && f.hidden === null); this.stars.classList.toggle('lost', f.hidden !== null); this.stars.style.setProperty('--left', String(1 - (f.hidden ?? 0)));
    this.fight.hidden = !f.fight; if (f.fight) { setText(this.foeName, f.fight.name); this.youBar.style.transform = `scaleX(${Math.max(0, f.fight.you)})`; this.foeBar.style.transform = `scaleX(${Math.max(0, f.fight.foe)})`; }
    this.caption.hidden = !f.caption; if (f.caption) { setText(this.sayer, f.caption.who); setText(this.said, f.caption.text); }
    this.hint.hidden = !f.hint; if (f.hint) setText(this.hintText, f.hint);
    this.speedo.hidden = f.kmh === null; if (f.kmh !== null) setText(this.speed, arabicNumber(Math.round(f.kmh)));
    this.show(this.prompt, f.prompt); this.guide(f.task, f.marker); this.fold(f);
    this.show(this.timer, f.timeLeft === null ? null : toArabicDigits(`${Math.floor(f.timeLeft / 60)}:${String(Math.floor(f.timeLeft % 60)).padStart(2, '0')}`)); this.timer.classList.toggle('low', (f.timeLeft ?? 99) < 20);
    this.meter.hidden = !f.meter; if (f.meter) { setText(this.meterLabel, f.meter.label); this.meterFill.style.transform = `scaleX(${Math.max(0, f.meter.value)})`; }
    this.show(this.drift, f.drift > 15 ? `تفحيط ${arabicNumber(Math.round(f.drift))}` : null);
  }
  private guide(t: Task | null, m: Marker | null) {
    this.task.hidden = !t; this.marker.hidden = !m;
    if (t) {
      const fresh = this.taskGoal.textContent !== t.goal; setText(this.taskTitle, t.title); setText(this.taskCount, t.count); setText(this.taskGoal, t.goal); this.write(t.now); setText(this.taskFar, t.distance);
      this.taskCount.hidden = !t.count; this.taskNow.parentElement!.hidden = !t.now; this.taskFar.hidden = !t.distance; this.task.classList.toggle('warn', t.warn); this.task.classList.toggle('nudge', t.nudge);
      if (fresh) { this.task.classList.remove('fresh'); void this.task.offsetWidth; this.task.classList.add('fresh'); }
    }
    if (m) { this.marker.style.transform = `translate(${Math.round(m.x)}px, ${Math.round(m.y)}px)`; this.marker.dataset.side = m.side ?? ''; setText(this.markName, m.name); setText(this.markFar, m.distance); this.markFar.hidden = !m.distance; }
  }
  private readonly glance = new Glance();
  /** On a small screen the instructions open when they are new and close by themselves. A tap brings them back. */
  private fold({ dt, folds, task }: HudFrame) {
    const open = !task || this.glance.update(dt, `${task.goal} ${task.now}`, task.warn) || !folds;
    this.task.classList.toggle('folded', !open); this.task.setAttribute('aria-expanded', String(open));
  }
  private written = '';
  /** Shows the keys inside an instruction as key caps. */
  private write(text: string) {
    if (text === this.written) return; this.written = text;
    this.taskNow.replaceChildren(...text.split(KEY).map((part, i) => (i % 2 ? el('kbd', '', part.replace(/[«»]/g, '')) : part)));
  }
  private show(node: HTMLElement, text: string | null) { node.hidden = text === null; if (text !== null) setText(node, text); }
  toast(title: string, body = '', kind: 'info' | 'win' | 'bad' = 'info') {
    const node = el('div', `toast ${kind}`, el('strong', '', title), body && el('span', '', body));
    this.toasts.append(node); const shown = readingTime(`${title} ${body}`) * 1000; setTimeout(() => node.classList.add('gone'), shown); setTimeout(() => node.remove(), shown + LEAVING);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
  }
  private splashEnd = 0;
  /** A big title is on the screen, so smaller words should wait. */
  get announcing(): boolean { return performance.now() < this.splashEnd; }
  announce(title: string, body: string, kind: 'win' | 'bad' | 'info') {
    this.splashEnd = performance.now() + SPLASH;
    this.splash.className = 'splash'; void this.splash.offsetWidth;
    this.splash.replaceChildren(el('h2', '', title), el('p', '', body)); this.splash.className = `splash show ${kind}`;
  }
}
