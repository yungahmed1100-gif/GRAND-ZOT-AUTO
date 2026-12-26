// Photographs the story: plays a mission up to one of its talks and takes a picture into shots/scene-*.jpg.
// Usage: node tools/scenes.mjs [name ...]   The names are the keys of SCENES below.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

/** [mission, choices made so far, step to stop at, line to show, hour]; or a spot in town to look at. */
const SCENES = {
  honours: ['honours', [], 3, 1, 13], trophy: ['trophy', [], 0, 1, 17], oil: ['oil', [], -1, 0, 17], inspection: ['inspection', [], -1, 1, 12], dinner: ['dinner', ['car'], 5, 0, 19.5], dinnerTable: ['dinner', ['car', 'table'], 7, 1, 19.5],
  busHide: ['last-bus', ['car', 'hide'], 4, 2, 17.8], busTable: ['last-bus', ['car', 'table'], 5, 0, 17.8], endFather: ['graduation', ['father', 'table'], -1, 0, 9], endTable: ['graduation', ['car', 'table'], -1, 0, 9], endHide: ['graduation', ['car', 'hide'], -1, 0, 9],
  water: ['water', [], 0, 0, 10.4], dateKarak: ['date', [], 2, 0, 16.6], dateCastle: ['date', [], 4, 1, 17], keeper: ['keeper', [], 2, 0, 17], keeperEnd: ['keeper', [], 4, 0, 17.2], awake: ['awake', [], 2, 0, 9], awakeEnd: ['awake', [], -1, 1, 11], thursday: ['thursday', [], 2, 2, 22.6], interview: ['interview', [], 2, 0, 9.5], interviewEnd: ['interview', [], 4, 0, 9.6], gamer: ['gamer', [], 5, 1, 19.9],
  bikeDay: 'bike', bikeNight: 'bike', hostel: 'hostel', shout: 'shout', caption: 'caption',
};
const only = process.argv.slice(2); mkdirSync('shots', { recursive: true });
const server = await createServer({ server: { port: 5197, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
try {
  await page.goto(server.resolvedUrls.local[0]); await page.waitForSelector('.title-screen', { timeout: 60000 }); await page.click('.title-screen .primary');
  for (const [name, scene] of Object.entries(SCENES)) {
    if (only.length && !only.includes(name)) continue;
    const info = await page.evaluate(async ([name, scene]) => {
      const g = window.game, { MISSIONS } = await import('/src/game/missions/index.ts'), pause = (ms) => new Promise((r) => setTimeout(r, ms));
      g.runner.abort(); g.dialog.unmount(); g.indoors.reset(); g.police.clear(); g.skyOverride = 'clear'; g.driving.reset(); g.inCar = false; g.player.body.root.visible = true;
      if (typeof scene === 'string') {
        g.state = { ...g.state, mission: 5, hour: name === 'bikeNight' ? 21 : 10 }; const bike = g.world.parked.find((p) => p.friend);
        if (scene === 'bike') { if (!bike) return 'no motorcycle'; const side = bike.yaw + 1.9; g.player.teleport(bike.x + Math.sin(side) * 1.7, bike.z + Math.cos(side) * 1.7, side + Math.PI); g.chase.snap(g.player.x, g.player.z, side + Math.PI + 0.75); return `${Math.round(bike.x)},${Math.round(bike.z)}`; }
        if (scene === 'hostel') { g.indoors.enter('hostel'); await pause(1500); const c = g.world.rooms.hostel.inside; g.player.teleport(c.x - 5.6, c.z - 1.6, -1.9); g.chase.snap(g.player.x, g.player.z, -1.9); return ''; }
        g.inCar = true; g.car.state = { x: -60, z: -31, heading: 1.1, vx: 0, vz: 0, steer: 0 }; g.chase.snap(-60, -31, 1.1);
        if (scene === 'caption') { g.runner.start(MISSIONS.find((m) => m.id === 'mountain'), []); g.dialog.unmount(); g.runner.advance(); g.chatter.jolt('crash'); return g.chatter.caption?.text; }
        const n = [...g.people.npcs.values()].find((p) => p.role && p.haunt); Object.assign(n, { x: -52, z: -28 }); await pause(80); g.chatter.crashed(9, -60, -31); return g.chatter.caption?.text ?? 'nobody shouted';
      }
      const [id, choices, wanted, line, hour] = scene, index = MISSIONS.findIndex((m) => m.id === id), plot = choices; g.state = { ...g.state, mission: index, plot, hour };
      const m = MISSIONS[index], at = wanted < 0 ? m.steps.findLastIndex((s) => s.type === 'say' && (!s.when || plot.includes(s.when))) : wanted, talk = g.dialog.talk.bind(g.dialog), choose = g.dialog.choose.bind(g.dialog);
      // The real runner plays everything before the picture; he is carried from stop to stop.
      g.dialog.talk = async () => {}; g.dialog.choose = async (who, text, options) => Math.max(0, options.findIndex((o) => m.steps.some((s) => s.type === 'choose' && s.options.some((c) => c.label === o.label && plot.includes(c.id)))));
      let step = null; const go = async (s, onStep) => { step = s; if (g.runner.at === at) { g.dialog.talk = async (lines, act) => { void talk(lines, act); await new Promise(() => {}); }; } if (s.type !== 'quiz') return onStep(s); }; // the loop below answers exams
      const original = g.onStep.bind(g); g.runner.events.onStep = (s) => void go(s, original); g.state = { ...g.state, plot }; g.indoors.reset(); g.goHome(); g.play(m, plot);
      for (let i = 0; i < 60 && g.runner.at < at; i++) {
        await pause(60); const s = g.runner.step; if (!s || g.runner.at >= at) break;
        if (s.type === 'goto' || s.type === 'film' || s.type === 'tail') { if (g.indoors.room) g.indoors.reset(); const [x, z] = g.world.places[s.place ?? s.places.at(-1)]; if (s.needsCar || s.type === 'tail') { g.board(); g.car.state = { ...g.car.state, x, z, vx: 0, vz: 0 }; if (g.tail) { g.tail.car.state = { ...g.tail.car.state, x, z }; g.car.state = { ...g.car.state, x: x + 18, z: z + 14, heading: Math.atan2(-18, -14) }; g.chase.snap(x + 18, z + 14, Math.atan2(-18, -14)); await pause(700); continue; } } else { g.inCar = false; g.player.teleport(...g.world.free(x + 2.6, z + 1.5), 0); } g.runner.advance(); }
        else if (s.type === 'enter') { g.driving.reset(); g.inCar = false; g.indoors.enter(s.room); await pause(1500); } else if (s.type !== 'say' && s.type !== 'choose') g.runner.advance();
      }
      await pause(500); g.dialog.choose = choose; g.dialog.talk = talk;
      for (let i = 0; i < Math.min(line, step.lines.length - 1); i++) { await pause(250); document.querySelector('.talk .next')?.click(); }
      return `${step.type} ${step.lines[line]?.[1] ?? ''}`;
    }, [name, scene]);
    await page.waitForTimeout(name === 'shout' || name === 'caption' ? 900 : 1900); await page.screenshot({ path: `shots/scene-${name}.jpg`, type: 'jpeg', quality: 82 }); console.log(name, info);
  }
} finally { await browser.close(); await server.close(); }
if (errors.length) { console.error([...new Set(errors)].join('\n')); process.exit(1); }
