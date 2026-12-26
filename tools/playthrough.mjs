// A bot plays every story mission in the real game without rendering, to prove each one can be finished.
// Usage: node tools/playthrough.mjs [mission-id | job:karak | job:water | job:campus | job:old | job:jebel | job:key ...] [--repeat=N]   Missions run in parallel pages.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

// Traffic and police are random, so like a player the bot may retry; it fails only if it never wins.
const WORKERS = 3, TRIES = 8, args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), REPEAT = Number(args.find((a) => a.startsWith('--repeat='))?.slice(9) ?? 1);
const server = await createServer({ server: { port: 5198, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });

async function openGame() {
  const context = await browser.newContext({ viewport: { width: 800, height: 600 } }), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(server.resolvedUrls.local[0]); await page.click('.title-screen .primary', { timeout: 15000 });
  return { page, errors };
}

/** Runs inside the page. */
async function play({ id, maxSeconds }) {
  const { MISSIONS } = await import('/src/game/missions/index.ts');
  const g = window.game, DT = 1 / 30, held = g.input.held, mission = id.startsWith('tale:') || id.startsWith('job:') ? null : id.split(':'), index = mission ? MISSIONS.findIndex((m) => m.id === mission[0]) : -1, steps = [];
  g.renderer.setAnimationLoop(null); g.pipeline.render = () => {}; g.mapView.drawRadar = () => {}; g.sky.refreshEnvironment = () => {};
  g.runner.abort(); g.dialog.unmount();
  let outcome = null, clock = 0, stuck = 0, reverse = 0, route = [], routeFor = '', thinkAt = 0, step = null, stepAt = 0, chaseGoal = 0;
  const trouble = [], log = (what) => { if (trouble.length < 12) trouble.push(`${Math.round(clock)}s ${what} at ${Math.round(g.ride.state.x)},${Math.round(g.ride.state.z)}`); };
  const done = g.onComplete.bind(g), dist = Math.hypot;
  g.runner.events.onComplete = (m) => { note(); outcome = 'completed'; done(m); };
  g.runner.events.onFail = (_, reason) => { note(); outcome = `failed: ${reason}`; };
  const note = () => { if (step) steps.push(`${step.type}${step.place ? `:${step.place}` : ''} ${Math.round(clock - stepAt)}s${step.limit ? `/${step.limit}` : ''}`); };
  const blocker = () => {
    const c = g.ride.state, near = (list, r) => list.some((o) => dist(o.x - c.x, o.z - c.z) < r), w = g.world;
    const solid = [1.6, 0, -1.6].some((o) => w.collision.resolve(c.x + Math.sin(c.heading) * o, c.z + Math.cos(c.heading) * o, 1.2).hit), slope = w.field.slope(c.x, c.z).map((v) => v.toFixed(2));
    return [near(g.traffic.drivers.map((d) => d.car.state), 5.5) && 'traffic', near(g.police.active.map((u) => u.state), 5.5) && 'police', solid && 'solid', `slope ${slope}`, `keys ${[...held]}`, `want ${lastWant.toFixed(0)}`].filter(Boolean).join(' ');
  };
  let lastWant = 0, lastLoad = 100;
  const press = (...codes) => { held.clear(); codes.forEach((c) => c && held.add(c)); };

  const LANE = 1.75, keepRight = (path) => path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[i + 1];
    if (!b) return p; // the stop itself is on the centre line
    const l = dist(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * LANE, p[1] + ((b[0] - a[0]) / l) * LANE];
  });
  const driveTo = (x, z, stop = true, way = null) => {
    const s = g.ride.state, v = g.ride.speed, key = `${Math.round(x)},${Math.round(z)}`;
    if (way) route = way.slice(1); else if (key !== routeFor || clock > thinkAt) { routeFor = key; thinkAt = clock + 4; route = keepRight(g.world.graph.route([s.x, s.z], [x, z])); }
    while (route.length > 1 && dist(route[0][0] - s.x, route[0][1] - s.z) < 5 + v * 0.35) route.shift();
    const [tx, tz] = route[0] ?? [x, z], after = route[1] ?? route[0] ?? [x, z];
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), turn = wrap(Math.atan2(tx - s.x, tz - s.z) - s.heading), bend = Math.abs(wrap(Math.atan2(after[0] - tx, after[1] - tz) - Math.atan2(tx - s.x, tz - s.z)));
    const toBend = dist(tx - s.x, tz - s.z), toEnd = dist(x - s.x, z - s.z);
    const gentle = g.jobs.haul || g.runner.step?.careful || g.runner.step?.type === 'earn'; let want = Math.abs(turn) > 0.5 ? 5 : gentle ? 15 : 27;
    if (route.length > 1) want = Math.min(want, Math.sqrt((bend > 0.9 ? 25 : bend > 0.35 ? 90 : 700) + 2 * 5 * toBend));
    if (stop) want = Math.min(want, Math.sqrt(9 + 2 * 5 * toEnd));
    const f = [Math.sin(s.heading), Math.cos(s.heading)], ahead = g.traffic.drivers.some(({ car: { state: o } }) => { const a = (o.x - s.x) * f[0] + (o.z - s.z) * f[1], b = Math.abs((o.x - s.x) * f[1] - (o.z - s.z) * f[0]); return a > 0 && a < 6 + v * 1.1 && b < 2.4; });
    if (ahead) want = Math.min(want, 5);
    lastWant = want;
    stuck = v < 0.7 ? stuck + DT : 0; if (stuck > 2) { reverse = 1.6; stuck = 0; log(`stuck (${blocker()})`); }
    const steer = Math.abs(turn) > 0.04 ? (turn > 0 ? 'KeyA' : 'KeyD') : '';
    if ((reverse -= DT) > 0) press('KeyS', turn > 0 ? 'KeyD' : 'KeyA'); else press(v < want ? 'KeyW' : v > want + 1.5 ? 'KeyS' : '', steer);
  };

  /** Blocks what it sees coming and hits back, as a careful player does. */
  const fightRowdy = (id) => {
    const npc = g.people.npcs.get(id), bout = g.brawl.bout;
    if (g.inCar) { press('KeyS'); if (g.ride.speed < 1) g.driving.leave(); return; }
    if (!bout) { press(); g.player.teleport(...g.world.free(npc.x + 1.3, npc.z)); const c = g.brawl.challenger(); if (c) void g.brawl.provoke(c.rowdy, c.npc); return; }
    const foe = bout.fight.foe, swinging = foe.move.startsWith('punch') && !foe.landed; press(swinging ? 'KeyK' : ''); if (!swinging && Math.random() < 0.25) g.input.pressed.add('KeyJ');
  };

  // Side jobs: two deliveries and Mazen's races.
  const { TRACKS } = await import('/src/game/jobs.ts');
  const tale = id.startsWith('tale:') ? id.split(':') : null, answer = Number((tale ? tale[2] : mission?.[1]) ?? 0), decided = MISSIONS.slice(0, Math.max(0, index)).flatMap((m) => m.steps).filter((s) => s.type === 'choose').map((s) => s.options[answer].id);
  const job = id.startsWith('job:') ? id.slice(4) : null, track = TRACKS.find((t) => t.id === job), mark = track ? `race:${job}` : `haul:${job}`;
  const gates = [];
  g.state = job ? { ...g.state, mission: MISSIONS.length, hour: 10, money: 50, garage: [], upgrades: { engine: 0, tyres: 0, brakes: 0, ...(job === 'key' && { engine: 2, tyres: 2, brakes: 2 }) }, visited: g.state.visited.filter((v) => v !== mark) } : { ...g.state, mission: index, plot: decided };
  if (tale) {
    const { taleOf } = await import('/src/game/tales/index.ts'), t = taleOf(tale[1]), part = t.chapters.findIndex((c) => c.id === tale[1]), before = t.chapters.slice(0, part).flatMap((c) => c.steps).filter((s) => s.type === 'choose').map((s) => s.options[answer].id);
    g.state = { ...g.state, mission: MISSIONS.length, money: 1, hour: 6, tales: { [t.id]: { part, choices: before, at: -99 } } };
  }
  g.stories.releaseAll(); g.goHome(); g.inCar = true; g.player.body.root.visible = false;
  if (tale) g.stories.start(tale[1]); else if (!job) void g.startMission();
  else if (track) { const r = g.world.graph.snap(...g.world.places.fuel); g.car.state = { ...g.car.state, x: r.x, z: r.z, heading: r.heading }; [g.player.x, g.player.z] = [r.x, r.z]; g.jobs.track = track; g.startRace(track.places, track.pace); } else { g.jobs.drop(); g.stopRace(); g.jobs.startHaul(job); }
  const t0 = performance.now();
  for (let i = 0; clock < maxSeconds && !outcome; i++) {
    const s = g.runner.step;
    if (g.dialog.open) {
      const next = document.querySelector('.dialog-layer .next'), q = s?.type === 'quiz' && s.questions.find((k) => document.querySelector('.dialog-layer p')?.textContent === k.q), pick = s?.type === 'choose' ? answer : q ? q.answer : 0;
      if (next) next.click(); else document.querySelectorAll('.dialog-layer .choice')[pick]?.click();
      await null; await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
      continue;
    }
    if (s !== step) { note(); step = s; stepAt = clock; }
    if (job) {
      if (g.jobs.haul?.next) { const { load, left, at } = g.jobs.haul, now = `load ${Math.round(load)}% stop ${at} left ${Math.round(left)}s`; if (load < lastLoad - 4 || left < 1) log(`${now} knock ${g.ride.impact.toFixed(1)} speed ${g.ride.speed.toFixed(1)} (${blocker()})`); lastLoad = load; }
      if (g.race && g.race.left !== gates.length) { gates.length = g.race.left; log(`gates left ${g.race.left}, rival ahead ${Math.round(g.race.lead)} m`); }
      const h = g.jobs.haul, t = g.race ? { x: g.race.target[0], z: g.race.target[1] } : g.jobs.targets?.[0];
      if (g.state.visited.includes(mark)) { outcome = 'completed'; steps.push(job); break; }
      if (!t) { outcome = 'failed: job'; steps.push(job); break; }
      if (h && !h.next) { if (g.inCar) g.driving.leave(); g.player.teleport(...g.world.free(t.x + 1.8, t.z)); g.driving.toggle();
        // It cannot see pumps and walls, so it starts from the road in front.
        if (g.ride !== g.car) { const c = g.ride.state, q = g.world.graph.snap(c.x, c.z); g.ride.state = { ...c, x: q.x, z: q.z, heading: q.heading, vx: 0, vz: 0 }; } } else if (!g.inCar) { press(); if (g.player.lift <= 0) g.driving.toggle(); } else if (h && dist(t.x - g.player.x, t.z - g.player.z) < 11) press(g.ride.speed > 2 ? 'KeyS' : ''); else driveTo(t.x, t.z, !g.race);
    }
    if (g.indoors.moving) press();
    else if (s && s.type !== 'enter' && g.indoors.room) { press(); g.indoors.leave(); }
    else if (s?.type === 'enter') { if (g.inCar) { press('KeyS'); if (g.ride.speed < 1) g.driving.leave(); } else { press(); const { outside } = g.world.rooms[s.room]; g.player.teleport(outside.x, outside.z, outside.heading); g.indoors.enter(s.room); } }
    else if (!g.inCar && (tale || ['goto', 'tour', 'earn'].includes(s?.type))) { press(); g.player.teleport(...g.world.free(g.car.state.x + 1.6, g.car.state.z)); if (g.player.lift <= 0) g.driving.toggle(); }
    else if (s?.type === 'goto' || s?.type === 'tour') { const [t] = g.runner.targets.map((p) => g.world.places[p]).sort((a, b) => dist(a[0] - g.player.x, a[1] - g.player.z) - dist(b[0] - g.player.x, b[1] - g.player.z)); driveTo(...t); }
    else if (s?.type === 'film') { const t = g.world.places[s.place]; driveTo(...t); if (dist(t[0] - g.player.x, t[1] - g.player.z) < 25 && g.car.speed < 6) { g.phone.aim(true); g.phone.shoot(); g.phone.aim(false); } }
    else if (s?.type === 'race') { const t = g.race?.target; if (t) driveTo(...t, false); }
    else if (s?.type === 'borrow') { const [t] = g.targets(); if (t) { if (g.inCar) { press('KeyS'); if (g.ride.speed < 1) g.driving.leave(); } else { g.player.teleport(...g.world.free(t.x + 1.6, t.z)); g.driving.toggle(); } } }
    else if (s?.type === 'throw') { const o = g.world.loose.filter((l) => l.name && !l.firm && !l.moved && !l.taken && (l.mass ?? 8) < 9).sort((a, b) => dist(a.x - g.player.x, a.z - g.player.z) - dist(b.x - g.player.x, b.z - g.player.z))[0]; if (g.inCar) { press('KeyS'); if (g.ride.speed < 1) g.driving.leave(); } else if (!g.hands.flying) { press(); if (!g.hands.held) g.player.teleport(...g.world.free(o.x + 0.7, o.z), Math.random() * 6); g.hands.grab(); } }
    else if (s?.type === 'topple') { if (!g.inCar) { g.player.teleport(...g.world.free(g.car.state.x + 1.6, g.car.state.z)); g.driving.toggle(); } else { const c = g.ride.state, o = g.world.loose.filter((l) => !l.moved && !l.firm && dist(l.x - g.targets()[0].x, l.z - g.targets()[0].z) < 40).sort((a, b) => dist(a.x - c.x, a.z - c.z) - dist(b.x - c.x, b.z - c.z))[0]; if (dist(g.targets()[0].x - c.x, g.targets()[0].z - c.z) > 45) driveTo(g.targets()[0].x, g.targets()[0].z, false); else if (o) { routeFor = `${Math.round(o.x)},${Math.round(o.z)}`; thinkAt = clock + 9; route = [[o.x, o.z]]; driveTo(o.x, o.z, false); } } }
    else if (s?.type === 'fight') fightRowdy(s.rowdy);
    else if (s?.type === 'tail') { const t = g.tail; if (t) { const c = t.car.state; driveTo(c.x, c.z, false, t.trail); const v = g.ride.speed, most = t.gap < 22 ? 0 : t.gap < 45 ? t.car.speed : 27; if (reverse <= 0 && v > most) { held.delete('KeyW'); if (v > most + 1) held.add('KeyS'); } } }
    else if (s?.type === 'penalties') { press(); const k = g.jobs.shootout; if (k?.aiming && Math.abs(k.aim) > 0.5 && Math.abs(k.aim) < 0.85) g.input.pressed.add('KeyE'); }
    else if (s?.type === 'earn') { const d = g.activities.delivery, k = g.world.places.karak; if (d) driveTo(d.x, d.z); else if (dist(k[0] - g.player.x, k[1] - g.player.z) < 12) g.activities.startDelivery(); else driveTo(...k); }
    else if (s?.type === 'drift') { const v = g.car.speed; if (v < 13 && !(g.car.slip > 0.2 && v > 7)) press('KeyW'); else press('KeyW', 'KeyA', 'Space'); if (v < 0.7 && (stuck += DT) > 2) { const p = g.world.graph.snap(-160, -78); g.car.state = { ...p, vx: 0, vz: 0, steer: 0 }; stuck = 0; } }
    else if (s?.type === 'chase') { const goals = ['castle', 'fuel', 'mountain', 'home'].map((p) => g.world.places[p]); if (dist(goals[chaseGoal % 4][0] - g.player.x, goals[chaseGoal % 4][1] - g.player.z) < 40) chaseGoal++; driveTo(...goals[chaseGoal % 4], false); }
    const damage = g.runner.damage; const was = JSON.stringify([g.ride.kind, g.ride.state, g.ride.spin, g.ride.lift]); g.frame(DT); clock += DT; if (![g.ride.state.x, g.ride.state.z, g.ride.state.vx, g.ride.state.vz, g.ride.state.heading, g.player.x, g.player.z, g.player.speed].every(Number.isFinite)) { outcome = 'position lost'; trouble.push(was, JSON.stringify([g.ride.state, g.player.x, g.player.z, g.player.speed, g.inCar])); } if (g.runner.damage > damage + 1) log(`hit ${Math.round(g.runner.damage - damage)}% ${[...g.traffic.drivers.map((d) => ['traffic', d.car]), ...g.police.active.map((c) => ['police', c]), ...g.driving.standing.filter((c) => c !== g.ride).map((c) => ['standing', c])].filter(([, c]) => Math.hypot(c.state.x - g.ride.state.x, c.state.z - g.ride.state.z) < 9).map(([n, c]) => `${n} ${c.kind} ${c.speed.toFixed(0)}m/s`).join(' ') || 'wall'} own ${g.ride.speed.toFixed(0)}`);
    if (i % 200 === 0) await new Promise((r) => setTimeout(r));
  }
  if (!outcome) { note(); outcome = 'gave up'; }
  return { id, outcome, gameSeconds: Math.round(clock), realSeconds: Math.round((performance.now() - t0) / 1000), steps: steps.join(', '), at: [Math.round(g.player.x), Math.round(g.player.z)], money: g.state.money, trouble };
}

let failed = 0;
const tries = new Map();
try {
  const first = await openGame(), all = await first.page.evaluate(async () => [...(await import('/src/game/missions/index.ts')).MISSIONS.flatMap((m) => (m.steps.some((s) => s.type === 'choose' || s.when) ? [`${m.id}:0`, `${m.id}:1`] : [m.id])), 'job:karak', 'job:water', 'job:campus', 'job:old', 'job:jebel', 'job:key', ...(await import('/src/game/tales/index.ts')).TALES.flatMap((t) => t.chapters.flatMap((c) => [`tale:${c.id}:0`, `tale:${c.id}:1`]))]);
  const queue = Array.from({ length: REPEAT }, () => all.filter((id) => !only.length || only.some((o) => o === id || id.startsWith(`${o}:`) || (o === 'tales' && id.startsWith('tale:')) || id.startsWith(`tale:${o}`)))).flat();
  await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, async (_, i) => {
    const { page, errors } = i ? await openGame() : first;
    for (let id = queue.shift(); id; id = queue.shift()) {
      const r = await page.evaluate(play, { id, maxSeconds: 900 });
      const won = r.outcome === 'completed', count = (tries.get(id) ?? 0) + 1;
      tries.set(id, count);
      if (!won && count < (r.outcome === 'gave up' ? 2 : TRIES) && !errors.length) { console.log(`retry ${id} (${r.outcome}) after ${r.gameSeconds}s | ${r.steps}`, r.trouble.slice(id.startsWith('job:') ? -8 : -3)); queue.unshift(id); continue; }
      tries.delete(id);
      if (!won || errors.length) failed++;
      console.log(`${r.outcome === 'completed' ? 'PASS' : 'FAIL'} ${r.id}: ${r.outcome} | game ${r.gameSeconds}s, real ${r.realSeconds}s | ${r.steps} | at ${r.at} money ${r.money}`, ...(r.outcome === 'completed' ? [] : [r.trouble]), ...errors.splice(0));
    }
  }));
} finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
