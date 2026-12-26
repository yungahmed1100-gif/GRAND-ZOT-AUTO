// Plays the game as a phone would: a small sideways screen, real touch events and the light graphics. Screenshots go into shots/.
// Usage: node tools/phone.mjs   It shows what a phone draws, not how fast a real phone is.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

/** The most one frame may draw on the lightest setting. */
const MAX_CALLS = 500, MAX_TRIANGLES = 1.8e6;
/** [x, z, heading, hour] in the busiest places. */
const VIEWS = { house: [-60, -31, 1.1, 17.2], karak: [-1000, -1132, -1.6, 17.6], falaj: [-905, -1190, 1.2, 9], fuel: [-745, -540, 0.7, 13], night: [-900, -1160, -1.55, 20.5], shops: [-440, -1192, -1.35, 16.5], town: [-1700, 306, 1.5, 9] };
mkdirSync('shots', { recursive: true });
const server = await createServer({ server: { port: 5198, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors = [], expect = (what, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(what); };
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), page = await context.newPage(), models = [];
  page.setDefaultTimeout(8000);
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => r.url().endsWith('.glb') && models.push(r.url().split('/').pop()));
  const cdp = await context.newCDPSession(page), touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const shot = (name) => page.screenshot({ path: `shots/phone-${name}.jpg`, type: 'jpeg', quality: 80 }), wait = (ms) => page.waitForTimeout(ms);
  const now = () => page.evaluate(() => { const g = window.game; return { x: g.player.x, z: g.player.z, car: g.inCar, speed: g.ride.speed, held: g.input.held.size, menu: g.menu.open, phone: g.phone.open, view: g.chase.yaw ?? null, clock: g.state.hour }; });
  const middle = async (code) => { const b = await page.locator(`.key-${code}`).boundingBox(); if (!b) throw new Error(`No button for ${code}`); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const tap = async (code) => { await touch('touchStart', [await middle(code)]); await wait(70); await touch('touchEnd'); await wait(350); };

  await page.goto(server.resolvedUrls.local[0]); await page.waitForSelector('.title-screen', { timeout: 60000 });
  expect('a phone loads the small people', models.includes('people-m-small.glb') && !models.includes('people-m.glb'));
  await page.tap('.title-screen .primary'); await page.waitForSelector('.talk'); await wait(600);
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
  for (const [name, view] of Object.entries(VIEWS)) {
    await page.evaluate(([x, z, h, hour]) => { const g = window.game; g.runner.abort(); g.police.clear(); g.indoors.reset(); g.inCar = true; g.player.body.root.visible = false; g.car.state = { x, z, heading: h, vx: 0, vz: 0, steer: 0 }; g.chase.snap(x, z, h); g.state = { ...g.state, hour }; }, view);
    await wait(700); await shot(name);
    const { calls, triangles } = await page.evaluate(() => { const g = window.game, r = g.renderer; r.info.autoReset = false; r.info.reset(); g.frame(0.016); const c = { ...r.info.render }; r.info.autoReset = true; return c; });
    expect(`${name.padEnd(6)} ${calls} calls ${(triangles / 1e6).toFixed(2)}M triangles`, calls <= MAX_CALLS && triangles <= MAX_TRIANGLES);
  }
  await page.setViewportSize({ width: 390, height: 844 }); await wait(300); const held = (await now()).clock; await wait(400);
  expect('held upright, the game waits and asks to be turned', await page.locator('.turn-me').isVisible() && (await now()).clock === held);
} catch (e) { errors.push(String(e.message).slice(0, 500)); } finally { await browser.close(); await server.close(); }
if (errors.length) { console.error('Errors:', [...new Set(errors)]); process.exit(1); }
console.log('No errors.');
