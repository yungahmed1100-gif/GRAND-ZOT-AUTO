import './style.css';
import { loadAssets } from './core/assets';
import { Game } from './game/game';
import { load, newGame } from './game/state';
import { el } from './ui/dom';
import { titleScreen } from './ui/menu';
import { loadMap } from './world/mapData';

async function main() {
  const ui = document.getElementById('ui')!, canvas = document.getElementById('view') as HTMLCanvasElement, loading = el('div', 'loading', 'نجهّز لك البلاد...');
  ui.append(loading);
  try {
    // Signs are painted onto canvases, so the fonts must be ready first.
    const [map] = await Promise.all([loadMap(), loadAssets((done) => { loading.style.setProperty('--done', String(done)); }), document.fonts.load('40px Lalezar', 'كرك'), document.fonts.load('600 20px "IBM Plex Sans Arabic"', 'كرك')]);
    const game = new Game(canvas, map);
    if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { game });
    game.run(); loading.remove();
    const saved = load(), choice = await titleScreen(saved !== null);
    choice.close(); game.begin(choice.fresh ? newGame() : saved ?? newGame());
  } catch (error) {
    console.error(error);
    loading.textContent = 'ما قدرنا نشغّل اللعبة. حدّث الصفحة أو جرّب متصفح ثاني.';
  }
}
void main();
