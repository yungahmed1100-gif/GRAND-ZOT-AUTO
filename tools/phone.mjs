// Plays the game as a phone would: a small sideways screen, real touch events and the light graphics. Screenshots go into shots/.
// Usage: node tools/phone.mjs   It shows what a phone draws, not how fast a real phone is.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

/** The most one frame may draw on the lightest setting. */
const MAX_CALLS = 500, MAX_TRIANGLES = 1.8e6, IPHONE_CALLS = 700, IPHONE_TRIANGLES = 2.6e6;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
/** [x, z, heading, hour] in the busiest places. */
const VIEWS = { house: [-60, -31, 1.1, 17.2], karak: [-1000, -1132, -1.6, 17.6], falaj: [-905, -1190, 1.2, 9], fuel: [-745, -540, 0.7, 13], night: [-900, -1160, -1.55, 20.5], shops: [-440, -1192, -1.35, 16.5], town: [-1700, 306, 1.5, 9] };
mkdirSync('shots', { recursive: true });
const server = await createServer({ server: { port: 5198, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors = [], expect = (what, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(what); };
/** What one frame draws in the busiest places. */
async function measure(page, label, calls, triangles, shot) {
  for (const [name, view] of Object.entries(VIEWS)) {
    await page.evaluate(([x, z, h, hour]) => { const g = window.game; g.runner.abort(); g.police.clear(); g.indoors.reset(); g.inCar = true; g.player.body.root.visible = false; g.car.state = { x, z, heading: h, vx: 0, vz: 0, steer: 0 }; g.chase.snap(x, z, h); g.state = { ...g.state, hour }; }, view);
    await page.waitForTimeout(700); await shot(label + name);
    const cost = await page.evaluate(() => { const g = window.game, r = g.renderer; r.info.autoReset = false; r.info.reset(); g.frame(0.016); const c = { ...r.info.render }; r.info.autoReset = true; return c; });
    expect(`${(label + name).padEnd(13)} ${cost.calls} calls ${(cost.triangles / 1e6).toFixed(2)}M triangles`, cost.calls <= calls && cost.triangles <= triangles);
  }
}
/** An iPhone: a better picture, and a full-screen button that explains itself, because Safari gives no page the whole screen. */
async function iphone() {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: IPHONE }), page = await context.newPage(), models = [], shot = (name) => page.screenshot({ path: `shots/phone-${name}.jpg`, type: 'jpeg', quality: 80 });
  page.setDefaultTimeout(8000); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => r.url().endsWith('.glb') && models.push(r.url().split('/').pop()));
  await page.addInitScript(() => { delete Element.prototype.requestFullscreen; });
  await page.goto(server.resolvedUrls.local[0]); await page.waitForSelector('.talk', { timeout: 60000 }); expect('an iPhone loads the better people', models.includes('people-m-mid.glb'));
  await page.evaluate(() => { window.game.dialog.unmount(); window.game.runner.abort(); }); await page.waitForTimeout(500);
  const size = await page.evaluate(() => { const g = window.game; return { quality: g.settings.read().quality, picked: g.settings.read().picked, ratio: g.renderer.getPixelRatio() }; }); expect(`its picture is ${size.quality} at ${size.ratio} pixels`, size.quality === 'medium' && size.ratio === 2);
  await page.tap('.fill-button'); await page.waitForTimeout(300); expect('the full-screen button shows how', await page.locator('.fill-help').isVisible()); await shot('iphone-fill'); await page.waitForTimeout(17000); expect('the steps close by themselves', !await page.locator('.fill-help').isVisible());
  await measure(page, 'iphone-', IPHONE_CALLS, IPHONE_TRIANGLES, shot); await context.close();
}
/** Any other phone: the light picture, and every button. */
async function phone() {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), page = await context.newPage(), models = [];
  page.setDefaultTimeout(8000);
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => r.url().endsWith('.glb') && models.push(r.url().split('/').pop()));
  const cdp = await context.newCDPSession(page), touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const shot = (name) => page.screenshot({ path: `shots/phone-${name}.jpg`, type: 'jpeg', quality: 80 }), wait = (ms) => page.waitForTimeout(ms);
  const now = () => page.evaluate(() => { const g = window.game; return { x: g.player.x, z: g.player.z, car: g.inCar, speed: g.ride.speed, held: g.input.held.size, menu: g.menu.open, phone: g.phone.open, view: g.chase.yaw ?? null, clock: g.state.hour }; });
  const middle = async (code) => { const b = await page.locator(`.key-${code}`).boundingBox(); if (!b) throw new Error(`No button for ${code}`); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const tap = async (code) => { await touch('touchStart', [await middle(code)]); await wait(70); await touch('touchEnd'); await wait(350); };

  await page.goto(server.resolvedUrls.local[0]); await page.waitForSelector('.talk', { timeout: 60000 }); expect('a phone goes straight into the game', !await page.locator('.title-screen').count());
  expect('a phone loads the small people', models.includes('people-m-small.glb') && !models.includes('people-m.glb'));
  await wait(600);
  for (let i = 0; i < 30 && await page.evaluate(() => window.game.dialog.open); i++) { await page.locator('.talk .next, .choice').first().tap().catch(() => undefined); await wait(120); }
  await wait(300); const start = await now();
  await touch('touchStart', [[150, 260]]); await touch('touchMove', [[150, 200]]); await wait(900); await touch('touchEnd'); const walked = await now();
  expect('the thumb stick walks', Math.hypot(walked.x - start.x, walked.z - start.z) > 1); expect('letting go lets go of everything', walked.held === 0);
  await page.evaluate(() => { const g = window.game, c = g.car.state; g.player.x = c.x + 1.6; g.player.z = c.z; }); await wait(300); await tap('KeyF'); expect('the car button gets him in', (await now()).car);
  const gas = await middle('KeyW'); await touch('touchStart', [gas]); await wait(500); await touch('touchStart', [gas, [150, 250]]); await touch('touchMove', [gas, [180, 250]]); await wait(500); const driving = await now(); await shot('driving'); await touch('touchEnd');
  expect('pedal and steering work together', driving.speed > 3 && driving.held > 0);
  await tap('KeyP'); expect('the phone opens', (await now()).phone); await page.tap('.phone-back'); await wait(200);
  await tap('Escape'); expect('the menu opens', (await now()).menu); await page.tap('.pause .primary'); await wait(200); expect('the menu closes', !(await now()).menu);
  await page.tap('.radar'); await wait(300); expect('the small map opens the big one', (await now()).menu); await page.tap('.pause .primary'); await wait(200);
  await page.evaluate(() => window.game.phone.aim(true)); await wait(300); const photos = () => page.evaluate(() => window.game.state.stats.photos), before = await photos(); await shot('camera'); await tap('KeyE'); expect('the camera takes a picture', await photos() === before + 1); await tap('KeyP'); expect('the camera closes', !await page.evaluate(() => window.game.phone.shooting));
  // Every scene must keep its buttons on the screen and apart from each other.
  const crowded = await page.evaluate(() => { const g = window.game, pad = g.touchPad, out = []; g.renderer.setAnimationLoop(null);
    for (const scene of ['foot', 'car', 'fight', 'kick', 'camera']) for (const nearCar of [true, false]) { pad.update({ scene, act: true, nearCar, lift: true, sit: true }); const boxes = [...document.querySelectorAll('.touch-keys .key:not([hidden])')].map((b) => [b.className, b.getBoundingClientRect()]);
      for (const [name, r] of boxes) { if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${scene}: ${name} off screen`); if (Math.min(r.width, r.height) < 44) out.push(`${scene}: ${name} too small`); }
      boxes.forEach(([a, p], i) => boxes.slice(i + 1).forEach(([b, q]) => { const px = (p.left + p.right) / 2, py = (p.top + p.bottom) / 2, qx = (q.left + q.right) / 2, qy = (q.top + q.bottom) / 2; if (Math.hypot(px - qx, py - qy) < (p.width + q.width) / 2) out.push(`${scene}: ${a} touches ${b}`); })); }
    g.run(); return out; });
  expect(`buttons on screen, large enough and apart ${crowded.join(' | ')}`, !crowded.length);
  // The longest thing a passenger can say must leave every button and the speed free.
  const covered = await page.evaluate(async () => {
    const g = window.game, { EXCHANGES } = await import('/src/game/carTalk.ts'), { MISSIONS } = await import('/src/game/missions/index.ts'), longest = EXCHANGES.flatMap((e) => e.lines).reduce((a, b) => (b[1].length > a[1].length ? b : a));
    g.runner.abort(); g.dialog.unmount(); g.board(); g.runner.events.onStep = () => {}; g.runner.start(MISSIONS.find((m) => m.id === 'mountain')); g.runner.advance(); Object.assign(g.chatter.car, { now: ['abboud', longest[1]], left: 60 });
    await new Promise((r) => setTimeout(r, 500)); const box = document.querySelector('.caption')?.getBoundingClientRect(); if (!box?.width) return ['no caption'];
    const hit = (r) => r.width && r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top;
    return [...document.querySelectorAll('.touch-keys .key:not([hidden]), .radar, .timer:not([hidden])')].filter((b) => hit(b.getBoundingClientRect())).map((b) => b.className);
  });
  await shot('caption'); expect(`a passenger's words leave the buttons free ${covered.join(' | ')}`, !covered.length);
  await page.evaluate(() => { const g = window.game; g.runner.abort(); g.guideTo({ x: g.player.x + 400, z: g.player.z, name: 'مكان بعيد' }); }); await wait(500);
  const shown = () => page.locator('.task').isVisible();
  expect('a new goal is shown', await shown()); await shot('open'); await wait(3600); expect('and leaves after three seconds', !await shown()); await shot('gone'); await tap('Escape'); await page.tap('.pause .primary'); await wait(300); expect('closing the menu shows it again', await shown());
  const under = await page.evaluate(async () => { const g = window.game, bad = [], tag = document.querySelector('.marker .tag'); // the marker, all around him
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.guideTo({ x: g.player.x + Math.sin(a) * 300, z: g.player.z + Math.cos(a) * 300, name: 'مكان بعيد' }); await new Promise((r) => setTimeout(r, 120)); const b = tag.getBoundingClientRect();
      for (const n of document.querySelectorAll('.radar, .fill-button, .money, .chips')) { const r = n.getBoundingClientRect(); if (b.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) bad.push(n.className); } }
    return [...new Set(bad)]; });
  expect(`the marker stays off the map, numbers and full-screen button ${under.join(' | ')}`, !under.length);
  const both = await page.evaluate(async () => { const g = window.game; g.settings.change({ ...g.settings.read(), hints: true, seen: [] }); g.hud.announce('عنوان', 'كلام', 'info'); let clash = false; for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 100)); clash ||= !document.querySelector('.coach').hidden; } return clash; });
  expect('hints wait for the big title', !both);
  await page.evaluate(() => { window.game.waypoint = null; });
  await measure(page, '', MAX_CALLS, MAX_TRIANGLES, shot);
  await page.setViewportSize({ width: 390, height: 844 }); await wait(300); const held = (await now()).clock; await wait(400);
  expect('held upright, the game waits and asks to be turned', await page.locator('.turn-me').isVisible() && (await now()).clock === held);
  await context.close();
}
try {
  await Promise.all([phone(), iphone()]); // both count what is drawn, not how fast, so they may share the graphics card
} catch (e) { errors.push(String(e.message).slice(0, 500)); } finally { await browser.close(); await server.close(); }
if (errors.length) { console.error('Errors:', [...new Set(errors)]); process.exit(1); }
console.log('No errors.');
