// Plays the built game in headless Chrome: checks errors, frame rate, routes and takes screenshots into shots/.
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const only = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const server = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
// Players download all of this before the first frame, so it has a budget.
const LIMIT_MB = 60, megabytes = readdirSync('public', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).reduce((sum, f) => sum + statSync(`${f.parentPath}/${f.name}`).size, 0) / 1e6;
console.log(`Assets: ${megabytes.toFixed(1)} MB of ${LIMIT_MB}`);
if (megabytes > LIMIT_MB) errors.push(`Assets are over ${LIMIT_MB} MB`);
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
const shot = (name) => page.screenshot({ path: `shots/${name}.jpg`, type: 'jpeg', quality: 80 });
try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector('.title-screen', { timeout: 40000 });
  await page.waitForTimeout(1500);
  await shot('00-title');
  await page.click('.title-screen .primary', { timeout: 5000 });
  await page.waitForTimeout(1200);
  await shot('01-first-dialog');
  // Through the whole opening talk: an open dialog would hold still everything that is measured later.
  for (let i = 0; i < 40 && await page.evaluate(() => window.game.dialog.open); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(200); }
  if (await page.evaluate(() => window.game.dialog.open)) errors.push('The opening talk does not end');
  const report = await page.evaluate(() => {
    const g = window.game, len = (r) => r.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0), out = {};
    for (const [id, p] of Object.entries(g.world.places)) out[id] = `${p.map(Math.round)} home:${Math.round(len(g.world.graph.route(g.world.places.home, p)))}m uni:${Math.round(len(g.world.graph.route(g.world.places.lecture, p)))}m`;
    return out;
  });
  console.log(report);
  // Nothing solid may stand on a main road or on a mission destination.
  const blocked = await page.evaluate(() => {
    const { graph, collision, places } = window.game.world, CAR = 0.98, out = [], hit = (x, z) => collision.resolve(x, z, CAR).hit;
    for (const [id, [x, z]] of Object.entries(places)) if (hit(x, z)) out.push(id);
    // Both sides of every door, and every spot in a room that he walks to.
    for (const r of Object.values(window.game.world.rooms)) for (const [name, s] of [['outside', r.outside], ['inside', r.inside], ...Object.entries(r.stands).filter(([n]) => !['nap', 'mat', 'server'].includes(n))]) if (collision.resolve(s.x, s.z, 0.34).hit) out.push(`${r.id} ${name}`);
    graph.nodes.forEach((a, i) => a.links.forEach((j) => {
      const b = graph.nodes[j], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (j < i || !a.major || !b.major) return;
      for (let t = 0; t <= len; t++) { const x = a.x + ((b.x - a.x) * t) / len, z = a.z + ((b.z - a.z) * t) / len; if (hit(x, z)) { out.push(`road ${Math.round(x)},${Math.round(z)}`); break; } }
    }));
    return out;
  });
  if (blocked.length) errors.push(`Blocked: ${blocked.slice(0, 10).join(' | ')}`);
  // A dialog closed at once must not leave a key listener behind that closes the next menu unanswered.
  const survived = await page.evaluate(async () => {
    const d = window.game.dialog, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    d.line('', ''); document.querySelector('.dialog-layer .next').click();
    const answer = d.choose('', '', [{ label: '1' }]); await wait(200);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); const open = d.open;
    document.querySelector('.dialog-layer .choice')?.click(); await Promise.race([answer, wait(200)]);
    return open;
  });
  if (!survived) errors.push('A stale dialog key listener closed an unanswered menu');
  // Views: [name, x, z, heading, hour, on foot?]
  const VIEWS = { house: ['spawnBack'], road: [-60, -31, 1.1, 17.2], gate: [-445, -53, 1.55, 16.5], campus: [-350, 60, 0.2, 10], karak: [-1000, -1132, -1.6, 17.6], castle: [-1003, -1340, 2.6, 16.8], falaj: [-905, -1190, 1.2, 9], mud: [-200, -1322, -2.4, 8], fuel: [-745, -540, 0.7, 13], mountain: ['mountain'], night: [-900, -1160, -1.55, 20.5], hostelin: ['room', 'hostel'], karakin: ['room', 'karak'], lecturein: ['room', 'lecture'],
    wetday: [-1000, -1132, -1.6, 16.5], wetnight: [-900, -1160, -1.55, 20.5], wetroad: [-60, -31, 1.1, 17.2] };
  // What one frame may cost anywhere in town, counted with shadows and every other pass. These hold whatever else the computer is doing.
  const MAX_CALLS = 900, MAX_TRIANGLES = 3.2e6, SHOPS = [-440, -1192, -1.35, 16.5], TOWN = [-1700, 306, 1.5, 9];
  for (const [name, v] of Object.entries({ ...VIEWS, shops: SHOPS, town: TOWN })) {
    if (only.length && !only.includes(name)) continue;
    await page.evaluate(([v, wet]) => {
      const g = window.game; g.skyOverride = wet ? 'rain' : 'clear'; const full = wet ? 1 : 0; g.air = { cloud: full, dust: 0, rain: full, wet: full, pools: full, flow: 0 }; g.runner.abort(); g.police.clear(); g.indoors.reset();
      if (v[0] === 'room') { g.inCar = false; g.state = { ...g.state, hour: 9.2, hostel: ['plants', 'bulbs', 'carpet', 'ac', 'tv'] }; g.indoors.enter(v[1]); return; }
      if (v[0] === 'spawnBack') { const r = g.world.graph.snap(-24, -14); g.inCar = false; g.player.body.root.visible = true; g.player.teleport(r.x + 1, r.z - 1, Math.PI); g.chase.snap(r.x, r.z, -0.35); g.state = { ...g.state, hour: 16.9 }; return; }
      const [x, z, h, hour] = v[0] === 'mountain' ? [...g.world.places.mountain, Math.PI * 0.9, 6.6] : v;
      g.inCar = true; g.player.body.root.visible = false; g.car.state = { x, z, heading: h, vx: 0, vz: 0, steer: 0 }; g.chase.snap(x, z, h); g.state = { ...g.state, hour };
    }, [v, name.startsWith('wet')]);
    await page.waitForTimeout(900);
    await shot(`view-${name}`);
    const cost = await page.evaluate(() => { const g = window.game, r = g.renderer; r.info.autoReset = false; r.info.reset(); g.frame(0.016); const { calls, triangles } = r.info.render; r.info.autoReset = true; return { calls, triangles }; });
    console.log(`${name.padEnd(9)} ${String(cost.calls).padStart(5)} calls ${(cost.triangles / 1e6).toFixed(2)}M triangles`);
    if (cost.calls > MAX_CALLS || cost.triangles > MAX_TRIANGLES) errors.push(`${name} is over budget: ${cost.calls} calls, ${cost.triangles} triangles`);
  }
  if (!only.length || only.includes("drive")) {
    for (const wet of [1, 0]) { // the dry drive last, because the rest of this check goes on from it
    // The key pressed further up may have begun a talk with a friend who stood close.
    await page.evaluate((wet) => { const g = window.game; g.dialog.unmount(); g.skyOverride = wet ? 'rain' : 'clear'; g.air = { cloud: wet, dust: 0, rain: wet, wet, pools: wet, flow: 0 }; }, wet);
    // Drive for real with the keyboard and measure frame rate.
    await page.evaluate(() => { const g = window.game, r = g.world.graph.snap(-160, -78); g.inCar = true; g.car.state = { x: r.x, z: r.z, heading: r.heading, vx: 0, vz: 0, steer: 0 }; g.chase.snap(r.x, r.z, r.heading); g.state = { ...g.state, hour: 17.3 }; });
    await page.keyboard.down('KeyW');
    const fps = await page.evaluate(() => new Promise((done) => { const gaps = [], t0 = performance.now(); let last = t0; const tick = () => { const t = performance.now(); gaps.push(t - last); last = t; if (t - t0 > 5000) { gaps.sort((a, b) => a - b); done({ average: Math.round((gaps.length / (t - t0)) * 1000), p95ms: Math.round(gaps[Math.floor(gaps.length * 0.95)] * 10) / 10 }); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
    await shot(wet ? '02-driving-wet' : '02-driving');
    await page.keyboard.up('KeyW');
    console.log(await page.evaluate(() => { const g = window.game, r = g.renderer; r.info.autoReset = false; r.info.reset(); const t = performance.now(); g.frame(0.016); r.getContext().finish(); const out = { calls: r.info.render.calls, triangles: r.info.render.triangles, frameMs: Math.round(performance.now() - t) }; r.info.autoReset = true; return out; }));
    // Five seconds with the key held down must move the car; otherwise say what was in the way.
    const stuck = await page.evaluate(() => { const g = window.game; return g.car.kmh > 5 || g.state.stats.driven > 20 ? null : JSON.stringify({ dialog: g.dialog.open, said: document.querySelector('.dialog-layer')?.textContent?.slice(0, 80), menu: g.menu.open, phone: g.phone.view.open, room: g.indoors.room?.id, moving: g.indoors.moving, inCar: g.inCar, own: g.ride === g.car, pleading: g.pleading.active, held: [...g.input.held ?? []], focus: document.hasFocus(), at: [g.car.state.x, g.car.state.z] }); });
    if (stuck) errors.push(`The car did not move: ${stuck}`);
    console.log({ road: wet ? 'wet' : 'dry', fps: fps.average, p95ms: fps.p95ms, drivenMetres: await page.evaluate(() => Math.round(window.game.state.stats.driven)), kmh: await page.evaluate(() => Math.round(window.game.car.kmh)) });
    }
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await shot('03-achievements');
    await page.keyboard.press('Escape'); await page.keyboard.press('KeyM'); await page.waitForTimeout(400); await shot('04-map');
  }
} finally { await browser.close(); await server.close(); }
if (errors.length) { console.error('Errors:', [...new Set(errors)]); process.exit(1); }
console.log('No console errors.');
