import './style.css';
import './touch.css';
import { loadAssets } from './core/assets';
import { featuresOf, loadSettings, saveSettings, type Settings } from './core/settings';
import { guardStart } from './core/startGuard';
import { isTouchDevice } from './core/touch';
import { Game } from './game/game';
import { load, newGame } from './game/state';
import { LoadingScreen, troubleScreen } from './ui/loading';
import { titleScreen } from './ui/menu';
import { fillScreen } from './ui/fullScreen';
import { loadMap } from './world/mapData';

/** Lets the browser draw what was just changed before a long piece of work. */
const painted = () => new Promise<void>((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });

async function main() {
  document.body.classList.toggle('by-touch', isTouchDevice());
  const ui = document.getElementById('ui')!, canvas = document.getElementById('view') as HTMLCanvasElement, loading = new LoadingScreen(), guard = guardStart();
  if (!document.createElement('canvas').getContext('webgl2')) { ui.append(troubleScreen('graphics')); return; }
  ui.append(loading.root); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!document.hidden) guard.broke(); ui.append(troubleScreen('lost')); });
  let stage: 'files' | 'start' = 'files', settings = loadSettings();
  const tooMuch = guard.died && isTouchDevice() && settings.quality !== 'low'; if (tooMuch) { settings = { ...settings, quality: 'low', picked: true }; saveSettings(settings); }
  try {
    // Signs are painted onto canvases, so the fonts must be ready first.
    const [map, missing] = await Promise.all([loadMap(), loadAssets((done) => loading.progress(done), featuresOf(settings.quality).people), document.fonts.load('40px Lalezar', 'كرك'), document.fonts.load('600 20px "IBM Plex Sans Arabic"', 'كرك')]);
    stage = 'start'; loading.building(); await painted();
    const game = new Game(canvas, map);
    const change = (next: Settings) => { settings = next; saveSettings(next); game.configure(next); }; game.settings = { read: () => settings, change }; game.configure(settings);
    if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { game });
    game.run(); guard.playing(); loading.root.remove();
    const saved = load();
    if (isTouchDevice()) { // a phone goes straight into the game; the browser gives the whole screen only after a first touch
      addEventListener('pointerup', () => void fillScreen(), { once: true }); game.begin(saved ?? newGame());
    } else { const choice = await titleScreen(saved, game.settings); choice.close(); game.begin(choice.fresh ? newGame() : saved ?? newGame()); }
    if (tooMuch) game.hud.toast('خففنا الصورة', 'الجوال تعب المرة اللي فاتت. تقدر ترفعها من الإعدادات.');
    if (missing) game.hud.toast('بعض الأشكال ما وصلت', 'اللعبة تشتغل، بس حدّث الصفحة لو النت رجع', 'bad');
  } catch (error) {
    console.error(error); loading.root.remove(); ui.append(troubleScreen(stage));
  }
}
void main();
