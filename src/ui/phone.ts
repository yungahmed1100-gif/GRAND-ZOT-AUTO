import type { Contact, Message } from '../game/contacts';
import type { GameState, Post } from '../game/state';
import { formatHour } from '../game/state';
import { NAMES } from '../game/cast';
import { arabicNumber, el } from './dom';

export type AppId = 'map' | 'calls' | 'messages' | 'camera' | 'bank' | 'clips';
export interface Destination { id: string; name: string; far: number }
export interface PhoneActions {
  state(): GameState; contacts: readonly Contact[]; messages(): Message[]; destinations(): Destination[]; picture(post: Post): string | undefined;
  guide(id: string): void; openMap(): void; call(c: Contact): void; reply(m: Message): void; shoot(): void;
}
const APPS: readonly { id: AppId; name: string; icon: string }[] = [
  { id: 'map', name: 'الخريطة', icon: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2Z' },
  { id: 'calls', name: 'الاتصال', icon: 'M6.6 2.5 9.4 8 7.5 10a13 13 0 0 0 6.5 6.5l2-1.9 5.5 2.8-.9 3.400a1.6 1.6 0 0 1-1.7 1.200C10.5 21.5 2.5 13.5 2 5.100A1.6 1.6 0 0 1 3.2 3.400Z' },
  { id: 'messages', name: 'الرسايل', icon: 'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 5v-5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 5v2h10V8Zm0 4v2h7v-2Z' },
  { id: 'camera', name: 'الكاميرا', icon: 'M8.5 4 7 6.500H4a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8.500a2 2 0 0 0-2-2h-3L15.5 4ZM12 8.500a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z' },
  { id: 'bank', name: 'البنك', icon: 'M12 2 2 8v2h20V8ZM4 12v6h3v-6Zm6.5 0v6h3v-6ZM17 12v6h3v-6ZM2 20v2h20v-2Z' },
  { id: 'clips', name: 'زوط كليب', icon: 'M5 2h14a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Zm4.5 5.500v9l7.5-4.500Z' },
];
const digits = (s: string) => s.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const when = (o: { day: number; hour: number }) => `يوم ${arabicNumber(o.day)} · ${digits(formatHour(o.hour))}`;

/** Haidozo's cracked phone. Everything in it works with the mouse, the arrow keys or the number keys. */
export class PhoneView {
  readonly root = el('aside', 'phone');
  private readonly clock = el('span'); private readonly title = el('h2'); private readonly page = el('div', 'phone-page');
  private readonly back = el('button', 'phone-back', 'رجوع');
  private app: AppId | null = null;

  constructor(private readonly actions: PhoneActions) {
    this.root.hidden = true; this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-label', 'جوال حيدوزو');
    this.back.addEventListener('click', () => this.goBack());
    this.root.append(el('div', 'phone-status', this.clock, el('span', '', 'البطارية ٣٪ من سنتين')), el('header', '', this.title, this.back), this.page);
    addEventListener('keydown', (e) => { if (this.open) this.key(e); }, true);
  }
  get open() { return !this.root.hidden; }
  show(app: AppId | null = null) { this.root.hidden = false; document.exitPointerLock?.(); this.go(app); }
  hide() { if (!this.open) return; this.root.hidden = true; }
  private goBack() { if (this.app) this.go(null); else this.hide(); }

  private key(e: KeyboardEvent) {
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Tab') { e.stopImmediatePropagation(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'KeyP') { this.hide(); return; }
    if (e.code === 'Escape' || e.code === 'Backspace') { this.goBack(); return; }
    const buttons = [...this.page.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (n) { buttons[Number(n[1]) - 1]?.click(); return; }
    const columns = this.app ? 1 : 2, step = { ArrowDown: columns, ArrowUp: -columns, ArrowLeft: 1, ArrowRight: -1 }[e.code];
    if (!step) return;
    if (!buttons.length) { this.page.scrollBy({ top: step * 160 }); return; }
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement); buttons[Math.min(buttons.length - 1, Math.max(0, at + step))].focus();
  }
  private go(app: AppId | null) {
    this.app = app; this.clock.textContent = digits(formatHour(this.actions.state().hour)); this.title.textContent = app ? APPS.find((a) => a.id === app)!.name : 'جوال حيدوزو'; this.back.textContent = app ? 'رجوع' : 'سكّر';
    const pages: Record<AppId, () => Node[]> = { map: () => this.map(), calls: () => this.calls(), messages: () => this.messages(), camera: () => [], bank: () => this.bank(), clips: () => this.clips() };
    this.page.className = `phone-page ${app ?? 'home'}`; this.page.scrollTop = 0; this.page.replaceChildren(...(app ? pages[app]() : this.home())); this.page.querySelector('button')?.focus({ preventScroll: true });
  }
  private icon(path: string) { const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); p.setAttribute('d', path); p.setAttribute('fill-rule', 'evenodd'); svg.append(p); return svg; }
  private button(className: string, run: () => void, ...children: Parameters<typeof el>[2][]) { const b = el('button', className, ...children); b.addEventListener('click', run); return b; }

  private home() { return APPS.map((a) => this.button(`app ${a.id}`, () => { if (a.id === 'camera') { this.root.hidden = true; this.actions.shoot(); } else this.go(a.id); }, this.icon(a.icon), el('span', '', a.name))); }
  private map() {
    return [this.button('row strong', () => { this.hide(); this.actions.openMap(); }, el('strong', '', 'افتح الخريطة الكبيرة')),
      ...this.actions.destinations().map((d) => this.button('row', () => { this.actions.guide(d.id); this.hide(); }, el('strong', '', d.name), el('small', '', d.far < 1000 ? `${arabicNumber(Math.round(d.far / 10) * 10)} م` : `${arabicNumber(d.far / 1000, 1)} كم`)))];
  }
  private calls() { return this.actions.contacts.map((c) => this.button('row', () => { this.hide(); this.actions.call(c); }, el('strong', '', NAMES[c.id]), el('small', '', c.job), el('em', '', c.offer))); }
  private messages() {
    return this.actions.messages().map((m) => el('article', 'bubble', el('strong', '', m.from), el('p', '', m.text), m.action ? this.button('reply', () => { this.hide(); this.actions.reply(m); }, m.action.label) : null));
  }
  private bank() {
    const s = this.actions.state();
    return [el('p', 'balance', `${arabicNumber(s.money, 3)} ر.ع`), el('p', 'note', s.debt ? `عليك ${arabicNumber(s.debt)} ر.ع حال ابو فرح` : 'ما عليك دين. صوّر الشاشة قبل لا يتغير.'),
      ...(s.ledger.length ? s.ledger.map((l) => el('div', `entry ${l.amount > 0 ? 'in' : 'out'}`, el('span', '', l.amount > 0 ? 'دخل' : 'طار'), el('small', '', when(l)), el('b', '', `${l.amount > 0 ? '+' : '-'}${arabicNumber(Math.abs(l.amount), 3)}`))) : [el('p', 'note', 'لا توجد حركات. ولا فلوس تتحرك.')])];
  }
  private clips() {
    const s = this.actions.state();
    return [el('p', 'note', `${arabicNumber(s.followers)} متابع`), ...(s.posts.length ? s.posts.map((p) => this.clip(p)) : [el('p', 'note', 'سو شي يستاهل التصوير، والجمهور بيجي.')])];
  }
  private clip(p: Post) {
    const src = this.actions.picture(p), film = el('div', `film ${p.moment}`);
    if (src) { const img = el('img'); img.src = src; img.alt = p.caption; film.append(img); } else film.append(this.icon(APPS[5].icon));
    film.append(el('strong', '', p.caption));
    return el('article', 'clip', film, el('p', 'likes', `${arabicNumber(p.likes)} إعجاب`, el('small', '', when(p))), ...p.comments.map(([who, text]) => el('p', 'comment', el('b', '', who), ` ${text}`)));
  }
}
