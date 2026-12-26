// Presses random keys and buttons in the real game, without rendering, and looks for crashes, frozen screens,
// places he cannot leave, broken numbers and saves that do not load.
// Usage: node tools/monkey.mjs [--sessions=N] [--minutes=N game minutes each] [--seed=N] [--fault=throw|nan|wall|dialog]   The same seed plays the same session.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const option = (name, or) => Number(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? or);
const WORKERS = 3, SESSIONS = option('sessions', 9), MINUTES = option('minutes', 12), SEED = option('seed', 1), PORT = option('port', 5197), FAULT = process.argv.find((a) => a.startsWith('--fault='))?.slice(8);
const server = await createServer({ server: { port: PORT, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });

/** Runs inside the page. */
async function play({ seed, seconds, fault }) {
  let n = seed * 7919; Math.random = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const [{ MISSIONS, settlePlot }, { TALES }, { load, save }] = await Promise.all(['/src/game/missions/index.ts', '/src/game/tales/index.ts', '/src/game/state.ts'].map((m) => import(m)));
  const g = window.game, DT = 1 / 30, { held, pressed } = g.input, any = (list) => list[Math.floor(Math.random() * list.length)], chance = (p) => Math.random() < p;
  g.renderer.setAnimationLoop(null); g.pipeline.render = () => {}; g.mapView.drawRadar = () => {}; g.sky.refreshEnvironment = () => {};
  g.runner.abort(); g.dialog.unmount();
  g.state = { ...g.state, mission: any([0, 3, 7, 11, MISSIONS.length, MISSIONS.length]), hour: Math.random() * 24, money: any([0, 3, 40]), tales: Object.fromEntries(TALES.filter(() => chance(0.4)).map((t) => [t.id, { part: Math.floor(Math.random() * t.chapters.length), choices: t.chapters.flatMap((c) => c.steps).filter((s) => s.type === 'choose').map((s) => any(s.options).id), at: -99 }])) };
  g.state = { ...g.state, plot: settlePlot(g.state.mission, chance(0.5) ? ['father', 'hide'] : []) };
  const problems = [], trail = [], did = {}, seen = new Set(); let clock = 0;
  const note = (what) => { trail.push(`${Math.round(clock)}s ${what}`); if (trail.length > 14) trail.shift(); did[what.split(' ')[0]] = (did[what.split(' ')[0]] ?? 0) + 1; };
  const where = () => ({ at: [g.player.x, g.player.z].map((v) => Math.round(v * 10) / 10), car: g.inCar && g.ride.kind, room: g.indoors.room?.id ?? null, mission: g.runner.mission?.id, step: g.runner.step?.type, job: g.jobs.busy, brawl: g.brawl.active, race: Boolean(g.race), stars: g.police.stars, dialog: document.querySelector('.dialog-layer')?.textContent?.slice(0, 120) });
  const report = (kind, more) => { const key = `${kind}:${JSON.stringify(more ?? '')}`.slice(0, 60); if (seen.has(key) || problems.length > 7) return; seen.add(key); problems.push({ kind, more, clock: Math.round(clock), ...where(), trail: [...trail] }); };
  const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  const key = (code) => { pressed.add(code); window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); held.delete(code); };
  const tick = async (times = 1) => { for (let i = 0; i < times; i++) { try { g.frame(DT); } catch (e) { report('crash', String(e.stack ?? e).slice(0, 500)); g.input.endFrame(); } clock += DT; } await breathe(); };
  const paused = () => g.menu.open || g.dialog.open || g.phone.open || g.pleading.active || g.indoors.moving;
  const click = (selector) => { const b = [...document.querySelectorAll(selector)].filter((x) => !x.disabled); const one = any(b); if (one) one.click(); return Boolean(one); };

  /** Every screen must close again within a few answers. */
  const leaveScreens = async () => {
    held.clear();
    for (let i = 0; i < 260 && paused(); i++) {
      if (g.dialog.open) click('.dialog-layer .next, .dialog-layer .choice, .dialog-layer .leave'); else if (g.pleading.active) key(any(['KeyE', 'Space'])); else if (g.phone.open) g.phone.view.hide(); else if (g.menu.open) key('Escape');
      await tick(2);
    }
    if (g.phone.shooting) { key('KeyP'); await tick(); }
    if (paused()) report('frozen', { menu: g.menu.open, dialog: g.dialog.open, phone: g.phone.open, pleading: g.pleading.active, door: g.indoors.moving });
  };
  /** He must be able to get at least one step away from where he is, on foot or by car. */
  const canMove = async () => {
    await leaveScreens(); if (paused() || g.brawl.active || g.jobs.shootout || g.player.down || g.police.stars) return;
    const from = [g.player.x, g.player.z], gone = () => Math.hypot(g.player.x - from[0], g.player.z - from[1]);
    for (const keys of g.inCar ? [['KeyW'], ['KeyS'], ['KeyW', 'KeyA'], ['KeyS', 'KeyD']] : [['KeyW'], ['KeyS'], ['KeyA'], ['KeyD'], ['KeyW', 'KeyA'], ['KeyS', 'KeyD'], ['KeyW', 'KeyD'], ['KeyS', 'KeyA']]) {
      for (let i = 0; i < (g.inCar ? 90 : 24) && gone() < 0.9; i++) { held.clear(); keys.forEach((k) => held.add(k)); await tick(); if (paused()) return void held.clear(); }
      if (gone() >= 0.9) return void held.clear();
    }
    held.clear(); if (g.inCar && !g.race) { key('KeyF'); await tick(20); if (!g.inCar) return; }
    report('stuck', { moved: Math.round(gone() * 100) / 100 });
  };
  const jump = async () => {
    if (g.inCar || g.indoors.room || g.indoors.moving || g.brawl.active || g.player.down || g.jobs.shootout) return;
    const { rooms, places, free } = g.world, spot = any(['npc', 'npc', 'place', 'door', 'parked', 'echo', 'loose']); note(`jump ${spot}`); if (g.hands.seated) g.hands.sit();
    const o = spot === 'npc' ? any([...g.people.npcs.values()].filter((p) => p.body.root.visible && !p.hosted)) : spot === 'place' ? { x: any(Object.values(places))[0], z: any(Object.values(places))[1] } : spot === 'door' ? any(Object.values(rooms)).outside : spot === 'parked' ? any(g.world.parked)?.state ?? any(g.world.parked) : spot === 'echo' ? g.car.state : any(g.world.loose);
    if (o && Number.isFinite(o.x)) g.player.teleport(...free(o.x + (spot === 'parked' || spot === 'echo' ? 1.7 : 1.1), o.z), Math.random() * 6);
    held.clear(); await tick(4); if (chance(0.8)) { key(spot === 'parked' || spot === 'echo' ? 'KeyF' : spot === 'loose' ? 'KeyG' : 'KeyE'); await tick(2); }
  };
  const taps = ['KeyE', 'KeyE', 'KeyE', 'KeyF', 'KeyF', 'KeyG', 'KeyC', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'KeyP', 'KeyT', 'KeyR', 'KeyM', 'Escape', 'KeyE', 'KeyF', 'KeyJ', 'KeyG'], walks = ['KeyW', 'KeyW', 'KeyW', 'KeyA', 'KeyD', 'KeyS', 'ShiftLeft', 'Space'];
  // Planted faults, to prove that the bot would notice them.
  if (fault === 'throw') { const old = g.townLife.bind(g); g.townLife = (...a) => { if (clock > 30) throw new Error('planted'); old(...a); }; } if (fault === 'nan') setTimeout(() => { g.state = { ...g.state, money: NaN }; }, 300); if (fault === 'wall') g.player.move = () => {}; if (fault === 'dialog') g.dialog.unmount = () => {};
  let nextJump = 5, nextCheck = 30, nextStory = 20, nextClock = 60;
  while (clock < seconds) {
    if (g.dialog.open) { note(`answer ${document.querySelector('.dialog-layer h3')?.textContent ?? ''}`); click('.dialog-layer .next, .dialog-layer .choice, .dialog-layer .leave'); await tick(); }
    else if (g.phone.open) { if (chance(0.15)) g.phone.view.hide(); else click('.phone button'); note('phone'); await tick(); }
    else if (g.menu.open) { note('menu'); if (chance(0.3)) key('Escape'); else click('.pause nav button, .pause .primary, .pause-body button'); await tick(); }
    else {
      held.clear(); for (let i = 0; i < 3; i++) held.add(any(walks)); if (g.inCar && chance(0.7)) { held.add('KeyW'); held.delete('KeyS'); }
      if (chance(0.55)) { const k = any(taps); note(k); key(k); }
      g.input.lookX = (Math.random() - 0.5) * 300; await tick(3 + Math.floor(Math.random() * 25));
    }
    if (![g.player.x, g.player.z, g.player.heading, g.ride.state.x, g.ride.state.z, g.ride.state.vx, g.state.money, g.state.gpa, g.state.hour, g.chase.camera.position.x].every(Number.isFinite)) { report('not a number', [g.player.x, g.player.z, g.ride.state.x, g.state.money, g.state.gpa]); break; }
    if (g.player.x > 2500 && !g.indoors.room && !g.indoors.moving) report('outside the world');
    if (!g.indoors.room && !g.indoors.moving) { const lost = [...g.people.npcs.values()].find((p) => p.x > 2500 && p.body.root.visible); if (lost) report('left behind in a room', lost.id); }
    if (g.state.money < 0) report('money below zero', g.state.money);
    if (clock > nextJump) { nextJump = clock + 6 + Math.random() * 16; if (!paused()) await jump(); }
    if (clock > nextCheck) { nextCheck = clock + 45; await canMove(); }
    if (clock > nextStory) { nextStory = clock + 60 + Math.random() * 60; if (!g.runner.mission && !paused() && chance(0.7)) { const m = g.stories.messages()[0]; if (m && chance(0.6)) { note(`story ${m.action.who}`); g.stories.start(m.action.who); } else if (g.state.mission < MISSIONS.length) { note('mission'); void g.startMission(); } } else if (g.runner.mission && chance(0.3)) { note('drop'); g.stories.drop(); } }
    if (clock > nextClock) { nextClock = clock + 80; if (chance(0.3)) g.state = { ...g.state, money: any([0, 0.5, 60]) }; g.state = { ...g.state, hour: (g.state.hour + 5) % 24 }; }
  }
  await canMove(); save(g.state); const back = load();
  if (JSON.stringify(back) !== JSON.stringify(g.state)) report('save changed', Object.keys(g.state).filter((k) => JSON.stringify(back?.[k]) !== JSON.stringify(g.state[k])));
  return { seed, problems, did, minutes: Math.round(clock / 60), day: g.state.day, npcs: g.people.npcs.size, bodies: g.scene.children.length };
}

let bad = 0; const queue = Array.from({ length: SESSIONS }, (_, i) => SEED + i), total = {};
try {
  await Promise.all(Array.from({ length: Math.min(WORKERS, SESSIONS) }, async () => {
    for (let seed = queue.shift(); seed; seed = queue.shift()) {
      const context = await browser.newContext({ viewport: { width: 800, height: 600 } }), page = await context.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push((e.stack ?? e.message).slice(0, 500))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
      await page.goto(server.resolvedUrls.local[0]); await page.click('.title-screen .primary', { timeout: 30000 });
      const r = await page.evaluate(play, { seed, seconds: MINUTES * 60, fault: FAULT });
      // The save it left behind must open again.
      await page.reload(); const day = await page.click('.title-screen .primary', { timeout: 20000 }).then(() => page.evaluate(() => window.game.state.day), () => 'the game did not open'); if (day !== r.day && day !== r.day + 1) /* midnight may pass */ r.problems.push({ kind: 'reload lost the save', day, was: r.day });
      for (const [k, v] of Object.entries(r.did)) total[k] = (total[k] ?? 0) + v;
      const all = [...r.problems, ...[...new Set(errors)].map((e) => ({ kind: 'page error', e }))]; if (all.length) bad++;
      console.log(`${all.length ? 'BAD ' : 'OK  '} seed ${seed}: ${r.minutes} game minutes, scene ${r.bodies}`); for (const p of all) console.log(JSON.stringify(p)); await context.close();
    }
  }));
  console.log('done', JSON.stringify(total));
} finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
