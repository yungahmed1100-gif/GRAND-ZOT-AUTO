import { readingTime } from '../core/reading';
import { el } from './dom';

const STEPS = 'في سفاري اضغط زر المشاركة، واختر «إضافة إلى الشاشة الرئيسية». بعدها افتح اللعبة من أيقونتها، بدون أشرطة المتصفح. تقدمك هنا ما ينتقل معها.';
/** Following steps on another part of the screen takes longer than reading them. */
const SLOWLY = 1.5;

/** Was the game opened from the home screen? Then there is nothing left to hide. */
const fromHomeScreen = (): boolean => Boolean((navigator as Navigator & { standalone?: boolean }).standalone) || (!document.fullscreenElement && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
const canFill = (): boolean => typeof document.documentElement.requestFullscreen === 'function' && document.fullscreenEnabled;

/** Fills the screen where the browser allows it, and turns it sideways. */
export async function fillScreen(): Promise<void> {
  if (!canFill() || document.fullscreenElement) return;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as ScreenOrientation & { lock?(way: string): Promise<void> }).lock?.('landscape'); } catch { /* the game works in a window too */ }
}

/** The button for the whole screen. An iPhone gives it to no page, only to games opened from the home screen, so there it shows how. */
export function fullScreenButton(): HTMLElement {
  const button = el('button', 'fill-button'), close = el('button', 'fill-close', '×'), help = el('aside', 'fill-help', el('strong', '', 'شاشة كاملة على الآيفون'), el('p', '', STEPS), close), root = el('div', 'fill', button, help);
  let timer = 0; const show = (on: boolean) => { clearTimeout(timer); help.hidden = !on; if (on) timer = window.setTimeout(() => show(false), readingTime(STEPS) * SLOWLY * 1000); };
  const draw = () => { const full = Boolean(document.fullscreenElement); button.classList.toggle('full', full); button.setAttribute('aria-label', full ? 'صغّر الشاشة' : 'شاشة كاملة'); };
  button.type = close.type = 'button'; close.setAttribute('aria-label', 'سكّر'); help.setAttribute('role', 'status'); show(false); draw();
  button.addEventListener('click', () => { if (!canFill()) show(Boolean(help.hidden)); else if (document.fullscreenElement) void document.exitFullscreen(); else void fillScreen(); });
  close.addEventListener('click', () => show(false)); document.addEventListener('fullscreenchange', draw);
  root.hidden = fromHomeScreen(); return root;
}
