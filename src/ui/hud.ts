import type { GameState } from '../game/state';
import { formatHour } from '../game/state';
import { MAX_STARS } from '../entities/pursuit';
import { arabicNumber, el, setText } from './dom';

export interface HudFrame { state: GameState; /** Explains a control the first time it is useful. */ hint: string | null; /** Weather in one word. */ sky: string; stars: number; kmh: number | null; prompt: string | null; objective: string | null; timeLeft: number | null; meter: { label: string; value: number } | null; drift: number; subtitle: string | null; /** Police have lost sight of him; 1 means they give up. */ hidden: number | null; fight: { name: string; you: number; foe: number } | null }
const toArabicDigits = (s: string) => s.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

export class Hud {
  readonly root = el('div', 'hud');
  private readonly money = el('strong', 'money'); private readonly clock = el('span', 'clock'); private readonly stars = el('div', 'stars');
  private readonly gpa = el('b'); private readonly attendance = el('b'); private readonly rep = el('b');
  private readonly speed = el('b'); private readonly speedo = el('div', 'speedo', this.speed, el('span', '', 'كم/س'));
  private readonly prompt = el('div', 'prompt'); private readonly objective = el('div', 'objective'); private readonly timer = el('div', 'timer');
  private readonly meterLabel = el('span'); private readonly meterFill = el('i'); private readonly meter = el('div', 'meter', this.meterLabel, el('div', 'bar', this.meterFill));
  private readonly foeName = el('span'); private readonly foeBar = el('i'); private readonly youBar = el('i');
  private readonly fight = el('div', 'fight', el('div', 'fighter', el('span', '', 'حيدوزو'), el('div', 'bar', this.youBar)), el('b', '', 'ضد'), el('div', 'fighter', this.foeName, el('div', 'bar', this.foeBar)));
  private readonly hintText = el('p'); private readonly hint = el('aside', 'coach', el('strong', '', 'تلميح'), this.hintText);
  private readonly drift = el('div', 'drift'); private readonly toasts = el('div', 'toasts'); private readonly splash = el('div', 'splash');

  constructor(radar: HTMLCanvasElement) {
    for (let i = 0; i < MAX_STARS; i++) this.stars.append(el('span', '', '★'));
    this.toasts.setAttribute('role', 'status'); this.objective.setAttribute('aria-live', 'polite');
    const chip = (label: string, value: HTMLElement) => el('div', 'chip', el('span', '', label), value);
    this.hint.setAttribute('role', 'status'); this.root.append(this.hint);
    this.root.append(el('div', 'status', this.clock, this.money, this.stars, el('div', 'chips', chip('المعدل', this.gpa), chip('الحضور', this.attendance), chip('السمعة', this.rep))), radar, this.speedo, el('div', 'lower', this.drift, this.meter, this.timer, this.prompt, this.objective), this.fight, this.toasts, this.splash);
  }
  render(f: HudFrame) {
    const s = f.state;
    setText(this.money, `${arabicNumber(s.money, 3)} ر.ع`); setText(this.clock, `اليوم ${arabicNumber(s.day)} · ${toArabicDigits(formatHour(s.hour))} · ${f.sky}`);
    setText(this.gpa, arabicNumber(s.gpa, 2)); setText(this.attendance, `${arabicNumber(s.attendance)}٪`); setText(this.rep, arabicNumber(s.rep));
    [...this.stars.children].forEach((c, i) => c.classList.toggle('on', i < f.stars)); this.stars.classList.toggle('hot', f.stars > 0 && f.hidden === null); this.stars.classList.toggle('lost', f.hidden !== null); this.stars.style.setProperty('--left', String(1 - (f.hidden ?? 0)));
    this.fight.hidden = !f.fight; if (f.fight) { setText(this.foeName, f.fight.name); this.youBar.style.transform = `scaleX(${Math.max(0, f.fight.you)})`; this.foeBar.style.transform = `scaleX(${Math.max(0, f.fight.foe)})`; }
    this.hint.hidden = !f.hint; if (f.hint) setText(this.hintText, f.hint);
    this.speedo.hidden = f.kmh === null; if (f.kmh !== null) setText(this.speed, arabicNumber(Math.round(f.kmh)));
    this.show(this.prompt, f.prompt); this.show(this.objective, f.subtitle ?? f.objective);
    this.show(this.timer, f.timeLeft === null ? null : toArabicDigits(`${Math.floor(f.timeLeft / 60)}:${String(Math.floor(f.timeLeft % 60)).padStart(2, '0')}`)); this.timer.classList.toggle('low', (f.timeLeft ?? 99) < 20);
    this.meter.hidden = !f.meter; if (f.meter) { setText(this.meterLabel, f.meter.label); this.meterFill.style.transform = `scaleX(${Math.max(0, f.meter.value)})`; }
    this.show(this.drift, f.drift > 15 ? `تفحيط ${arabicNumber(Math.round(f.drift))}` : null);
  }
  private show(node: HTMLElement, text: string | null) { node.hidden = text === null; if (text !== null) setText(node, text); }
  toast(title: string, body = '', kind: 'info' | 'win' | 'bad' = 'info') {
    const node = el('div', `toast ${kind}`, el('strong', '', title), body && el('span', '', body));
    this.toasts.append(node); setTimeout(() => node.classList.add('gone'), 4200); setTimeout(() => node.remove(), 4700);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
  }
  announce(title: string, body: string, kind: 'win' | 'bad' | 'info') {
    this.splash.className = 'splash'; void this.splash.offsetWidth;
    this.splash.replaceChildren(el('h2', '', title), el('p', '', body)); this.splash.className = `splash show ${kind}`;
  }
}
