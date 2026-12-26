import './style.css';
import './touch.css';
import { loadAssets } from './core/assets';
import { FEATURES, loadSettings, saveSettings, type Settings } from './core/settings';
import { isTouchDevice } from './core/touch';
import { Game } from './game/game';
import { load, newGame } from './game/state';
import { LoadingScreen, troubleScreen } from './ui/loading';
import { titleScreen } from './ui/menu';
import { fillScreen } from './ui/touchPad';
import { loadMap } from './world/mapData';

/** Lets the browser draw what was just changed before a long piece of work. */
const painted = () => new Promise<void>((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });

async function main() {
  document.body.classList.toggle('by-touch', isTouchDevice());
  const ui = document.getElementById('ui')!, canvas = document.getElementById('view') as HTMLCanvasElement, loading = new LoadingScreen();
  if (!document.createElement('canvas').getContext('webgl2')) { ui.append(troubleScreen('graphics')); return; }
  ui.append(loading.root); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ui.append(troubleScreen('lost')); });
  let stage: 'files' | 'start' = 'files', settings = loadSettings();
  try {
    // Signs are painted onto canvases, so the fonts must be ready first.
    const [map, missing] = await Promise.all([loadMap(), loadAssets((done) => loading.progress(done), FEATURES[settings.quality].people), document.fonts.load('40px Lalezar', 'كرك'), document.fonts.load('600 20px "IBM Plex Sans Arabic"', 'كرك')]);
    stage = 'start'; loading.building(); await painted();
    const game = new Game(canvas, map);
    const change = (next: Settings) => { settings = next; saveSettings(next); game.configure(next); }; game.settings = { read: () => settings, change }; game.configure(settings);
    if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { game });
    game.run(); loading.root.remove();
    const saved = load(), choice = await titleScreen(saved, game.settings);
    if (game.input.usingTouch) void fillScreen();
    choice.close(); game.begin(choice.fresh ? newGame() : saved ?? newGame());
    if (missing) game.hud.toast('بعض الأشكال ما وصلت', 'اللعبة تشتغل، بس حدّث الصفحة لو النت رجع', 'bad');
  } catch (error) {
    console.error(error); loading.root.remove(); ui.append(troubleScreen(stage));
  }
}
void main();
