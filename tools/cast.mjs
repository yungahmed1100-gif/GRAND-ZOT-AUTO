// Photographs people side by side into shots/cast.jpg: node tools/cast.mjs [id ...]   Without names: the friends and the parents.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const ids = process.argv.slice(2), who = ids.length ? ids : ['haidozo', 'tannah', 'abboud', 'arees', 'jaddo', 'abufarah', 'mother', 'father'];
mkdirSync('shots', { recursive: true });
const server = await createServer({ server: { port: 5198 }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1800, height: 1300 } });
page.on('pageerror', (e) => console.log(e.message)); page.on('console', (m) => m.type() === 'error' && console.log(m.text()));
try {
  await page.goto(server.resolvedUrls.local[0]); await page.waitForSelector('.title-screen', { timeout: 40000 });
  await page.evaluate(async (who) => {
    const g = window.game, { Character, HAIDOZO, isWomanFace } = await import('/src/entities/character.ts'), { LOOKS } = await import('/src/game/cast.ts');
    g.frame = () => {}; g.renderer.setAnimationLoop(null); g.scene.updateMatrixWorld(true); const cam = g.pipeline.camera.clone(), spot = g.world.places.pitch, y = g.world.field.at(...spot) + 0.02, gap = 1.15;
    who.forEach((id, i) => { const c = new Character(id === 'haidozo' ? HAIDOZO : LOOKS[id] ?? (isWomanFace(id) ? { ...LOOKS.mother, face: id } : { ...HAIDOZO, face: id })); c.root.position.set(spot[0] + (i - (who.length - 1) / 2) * gap, y, spot[1]); c.root.rotation.y = 0.25; for (let k = 0; k < 40; k++) c.animate(0, 0.05); g.scene.add(c.root); c.root.updateMatrixWorld(true); });
    document.body.innerHTML = '<div id="cast"></div>';
    const wide = who.length * gap;
    for (const [aim, high] of [[0.95, 2.3], [1.62, 0.62]]) for (const part of high < 1 ? [-1, 1] : [0]) {
      const across = part ? wide / 2 : wide, aspect = part ? 1800 / 390 : 1800 / 520; cam.aspect = aspect; cam.fov = 14; const d = Math.max(high, across / aspect) / 2 / Math.tan(cam.fov * Math.PI / 360);
      cam.position.set(spot[0] + part * wide / 4, y + aim, spot[1] + d); cam.lookAt(spot[0] + part * wide / 4, y + aim, spot[1]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      g.renderer.setRenderTarget(null); g.renderer.setPixelRatio(1); g.renderer.setSize(1800, Math.round(1800 / aspect), false); g.renderer.toneMapping = 4; g.renderer.render(g.scene, cam);
      const img = new Image(); img.src = g.renderer.domElement.toDataURL('image/jpeg'); img.style.cssText = 'display:block;width:1800px'; await img.decode(); document.querySelector('#cast').append(img);
    }
  }, who);
  await page.screenshot({ path: 'shots/cast.jpg', type: 'jpeg', quality: 85 });
} finally { await browser.close(); await server.close(); }
