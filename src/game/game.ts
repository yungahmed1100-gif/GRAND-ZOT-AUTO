import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GameAudio } from '../core/audio';
import { Input } from '../core/input';
import { dist, type Vec2 } from '../core/math';
import { Car } from '../entities/car';
import { Police } from '../entities/police';
import { Traffic } from '../entities/traffic';
import { Dialog } from '../ui/dialog';
import { arabicNumber } from '../ui/dom';
import { Hud } from '../ui/hud';
import { PauseMenu } from '../ui/menu';
import { MapView, type Blip } from '../ui/minimap';
import { standard } from '../world/kit';
import type { MapData } from '../world/mapData';
import { SkySystem } from '../world/sky';
import { createWorld, PLACE_NAMES, type GameWorld } from '../world/createWorld';
import { newlyEarned } from './achievements';
import { Activities } from './activities';
import { ChaseCamera } from './camera';
import { DriftMeter } from './drift';
import { Effects } from './effects';
import { FAIL_TEXT, MissionRunner } from './missionRunner';
import { MISSIONS, type Mission, type PlaceId, type Step } from './missions';
import { People } from './people';
import { Player } from './player';
import { addStat, addUnique, applyReward, bestStat, carSpec, newGame, save, type GameState } from './state';

const MAX_STEP = 1 / 60, MAX_FRAME = 0.1, HOURS_PER_SECOND = 1 / 60, SPEED_LIMIT = 105, FINE = 5, ENTER_RANGE = 3.6, AUTOSAVE = 12;
const DALLAHS: Vec2[] = [[24, 8], [-120, -30], [-402, 250], [-240, -330], [-555, -965], [-940, -1350], [-890, -1200], [-250, -1360], [40, -1440], [-1351, -1090], [-1060, -480], [-640, -1290]];

export class Game {
  state: GameState = newGame();
  readonly world: GameWorld;
  readonly player: Player;
  readonly car: Car;
  readonly people: People;
  readonly police: Police;
  readonly traffic: Traffic;
  readonly hud: Hud;
  readonly dialog: Dialog;
  readonly audio = new GameAudio();
  readonly runner: MissionRunner;
  readonly missionSpot: Vec2;
  inCar = false;
  time = 0;
  private playing = false;
  private readonly scene = new THREE.Scene();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly sky: SkySystem;
  private readonly chase: ChaseCamera;
  private readonly input: Input;
  private readonly effects = new Effects();
  private readonly activities: Activities;
  private readonly mapView: MapView;
  private readonly menu: PauseMenu;
  private readonly drift = new DriftMeter();
  private readonly dallahs: { mesh: THREE.Group; x: number; z: number }[] = [];
  private route: Vec2[] = [];
  private routeClock = 0;
  private saveClock = 0;
  private last = 0;

  constructor(canvas: HTMLCanvasElement, map: MapData) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 16000);
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, camera)); this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.45, 1.6)); this.composer.addPass(new OutputPass());
    this.sky = new SkySystem(this.scene, this.renderer);
    this.world = createWorld(map, this.scene);
    const { field, collision, graph, home, free } = this.world;
    this.player = new Player(field, collision); this.player.teleport(...home.spawn, home.facing);
    this.car = new Car({ color: '#b5121f', plate: '٧٧ ح ز', rims: this.state.rims }, ...home.carSpot, home.carHeading, field, collision, true);
    this.people = new People(this.world); this.police = new Police(graph, field, collision); this.traffic = new Traffic(graph, field, collision);
    this.missionSpot = home.spots[3];
    this.scene.add(this.player.body.root, this.car.model.root, this.people.group, this.police.group, this.traffic.group, this.effects.group);
    this.makeDallahs(free);
    this.chase = new ChaseCamera(camera, field, collision); this.chase.snap(...home.spawn, home.facing + Math.PI);
    this.input = new Input(canvas);
    this.mapView = new MapView(map); this.hud = new Hud(this.mapView.radar); this.hud.root.hidden = true;
    this.dialog = new Dialog(() => this.audio.blip());
    this.menu = new PauseMenu(this.mapView.full, () => this.menu.hide(), () => { this.menu.hide(); this.goHome(); });
    document.getElementById('ui')!.append(this.hud.root, this.dialog.root, this.menu.root);
    this.runner = new MissionRunner({ onStep: (s) => void this.onStep(s), onComplete: (m) => this.onComplete(m), onFail: (m, r) => void this.onFail(m, FAIL_TEXT[r]), onVisit: (p) => this.update((s) => addUnique(s, 'visited', p)) });
    this.activities = new Activities(this);
    const resize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight, false); this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(innerWidth, innerHeight); };
    addEventListener('resize', resize); resize();
    addEventListener('pagehide', () => { if (this.playing) save(this.state); });
  }

  begin(state: GameState) {
    this.state = state; this.playing = true; this.hud.root.hidden = false; this.car.model.setRims(state.rims);
    this.dallahs.forEach((d, i) => { d.mesh.visible = !state.dallahs.includes(i); });
    this.chase.snap(this.player.x, this.player.z, this.world.home.facing + Math.PI);
    this.audio.start();
    if (state.mission === 0) void this.startMission();
  }
  run() { this.renderer.setAnimationLoop((t) => { const dt = Math.min(MAX_FRAME, (t - this.last) / 1000 || 0); this.last = t; this.frame(dt); }); }

  /** The single place where progress changes; it also hands out achievements. */
  update(change: (s: GameState) => GameState) {
    this.state = change(this.state);
    for (const a of newlyEarned(this.state)) { this.state = addUnique(this.state, 'achievements', a.id); this.hud.toast(`إنجاز: ${a.title}`, a.hint, 'win'); this.audio.fanfare(); }
  }

  // ---- missions ----
  async startMission() {
    const m = MISSIONS[this.state.mission];
    if (!m || this.runner.mission) return;
    this.police.clear();
    this.update((s) => (m.startHour === undefined ? s : { ...s, day: s.day + (m.startHour < s.hour - 0.5 ? 1 : 0), hour: m.startHour }));
    this.hud.announce(m.title, m.brief, 'info'); this.audio.fanfare();
    if (m.id === 'stranded') { const [x, z] = this.world.landmarks.sites.fuel.toWorld(2, 7); this.people.send('tannah', x, z); }
    this.runner.start(m);
  }
  private async onStep(step: Step) {
    this.routeClock = 0;
    if (step.type === 'say') { await this.dialog.talk(step.lines); this.runner.advance(); }
    else if (step.type === 'chase') this.police.report(step.stars);
    else if (step.type === 'quiz') {
      let right = 0;
      for (const [i, q] of step.questions.entries()) if (await this.dialog.choose(`سؤال ${arabicNumber(i + 1)}`, q.q, q.options.map((label) => ({ label })), false) === q.answer) right++;
      if (right >= step.pass) this.runner.advance(); else this.runner.fail('quiz');
    }
  }
  private onComplete(m: Mission) {
    this.people.sendHome(); this.audio.fanfare();
    this.update((s) => ({ ...applyReward(s, m.reward), mission: s.mission + 1 })); save(this.state);
    this.hud.announce(m.ending ? 'مبروك التخرج!' : 'مهمة ناجحة', m.ending ? 'حيدوزو صار خريج. البلاد كلها مفتوحة لك.' : m.title, 'win');
  }
  private async onFail(m: Mission, reason: string) {
    this.people.sendHome(); this.audio.fail(); this.hud.announce('فشلت المهمة', reason, 'bad');
    const i = await this.dialog.choose(m.title, reason, [{ label: 'عيدها من البداية' }, { label: 'خلّيها بعدين' }], false);
    if (i === 0) { this.goHome(); void this.startMission(); }
  }
  goHome() {
    const { home } = this.world; this.inCar = false; this.player.body.root.visible = true; this.police.clear();
    this.player.teleport(...home.spawn, home.facing); this.car.state = { x: home.carSpot[0], z: home.carSpot[1], heading: home.carHeading, vx: 0, vz: 0, steer: 0 }; this.chase.snap(...home.spawn, home.facing + Math.PI);
  }

  // ---- frame ----
  frame(dt: number) {
    const paused = !this.playing || this.menu.open || this.dialog.open;
    this.time += dt;
    if (this.playing) this.keys();
    const step = paused ? 0 : dt;
    for (let left = step; left > 1e-6; left -= MAX_STEP) this.simulate(Math.min(left, MAX_STEP));
    const night = this.sky.night, at = this.inCar ? this.car.state : this.player;
    this.car.place(step, night, { braking: this.inCar && this.input.down('KeyS', 'ArrowDown', 'Space'), lightsOn: this.inCar });
    this.player.place(step);
    this.traffic.update(step, night, at, [{ x: this.car.state.x, z: this.car.state.z, r: 1.2 }, ...(this.inCar ? [] : [{ x: this.player.x, z: this.player.z, r: 0.5 }]), ...this.police.active.map((c) => ({ x: c.state.x, z: c.state.z, r: 1.2 }))]);
    const riding = new Set(this.runner.mission?.passengers && this.inCar && !this.isAwaitingPickup() ? this.runner.mission.passengers : []);
    this.people.update(step, this.player, riding);
    if (step) this.live(step);
    if (!this.playing) { const a = this.time * 0.04; this.chase.yaw = this.world.home.facing + Math.PI + Math.sin(a) * 0.5; }
    this.chase.update(dt, { x: at.x, z: at.z, heading: this.inCar ? this.car.state.heading : this.player.heading, speed: this.inCar ? this.car.speed : this.player.speed, inCar: this.inCar || !this.playing, lookX: paused ? 0 : this.input.lookX, lookY: paused ? 0 : this.input.lookY, zoom: paused ? 0 : this.input.zoom });
    const y = this.world.field.at(at.x, at.z);
    this.sky.update(this.playing ? this.state.hour : 17.35, at.x, y, at.z); this.world.setNight(this.sky.night); this.world.palms.update(at.x, at.z);
    this.audio.update(dt, { inCar: this.inCar && !paused, speed: this.car.speed, throttle: this.throttle(), slip: this.car.slip, siren: this.police.active.length > 0 && !paused, time: this.time });
    this.present(step);
    this.composer.render(dt); this.input.endFrame();
  }
  private isAwaitingPickup() { return this.runner.mission?.id === 'stranded' && this.runner.targets[0] === 'fuel'; }
  private throttle() { return this.input.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']); }

  private keys() {
    const i = this.input;
    if (this.dialog.open) return;
    if (i.hit('Escape')) { if (this.menu.open) this.menu.hide(); else this.menu.show(this.state, 1); }
    if (i.hit('KeyM')) { if (this.menu.open) this.menu.hide(); else this.menu.show(this.state, 0); }
    if (this.menu.open) return;
    if (i.hit('KeyF')) this.toggleCar();
    if (i.hit('KeyH')) this.audio.horn();
    if (i.hit('KeyR') && this.inCar) { this.audio.radioOn = !this.audio.radioOn; this.hud.toast(this.audio.radioOn ? 'إذاعة عود السيباني' : 'الراديو مسكّر'); }
    if (i.hit('KeyT') && !this.inCar) { const p = this.world.graph.snap(this.player.x, this.player.z); if (p.distance < 80) this.car.state = { x: p.x, z: p.z, heading: p.heading, vx: 0, vz: 0, steer: 0 }; else this.hud.toast('بعيد عن الشارع', 'قرّب من الشارع أول'); }
    if (i.hit('KeyE') && !this.inCar) void this.activities.spots()[0]?.run();
  }
  private toggleCar() {
    const s = this.car.state;
    if (!this.inCar) { if (dist(this.player.x, this.player.z, s.x, s.z) < ENTER_RANGE) { this.inCar = true; this.player.body.root.visible = false; this.audio.tone(120, 0.15, 0.2, 'square', 60); } return; }
    if (this.car.speed > 4) { this.hud.toast('وقّف السيارة أول'); return; }
    const [x, z] = this.world.free(s.x + Math.cos(s.heading) * 1.7, s.z - Math.sin(s.heading) * 1.7);
    this.inCar = false; this.player.teleport(x, z, s.heading); this.player.body.root.visible = true; this.car.state = { ...s, vx: 0, vz: 0 };
  }

  private simulate(dt: number) {
    const i = this.input, side = i.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    if (this.inCar) {
      const before = this.car.state;
      this.car.drive({ throttle: this.throttle(), steer: -side, handbrake: i.down('Space') }, carSpec(this.state.upgrades), dt);
      this.hitCars();
      const s = this.car.state;
      this.player.x = s.x; this.player.z = s.z;
      if (this.car.impact > 2.5) { this.audio.thud(this.car.impact); this.runner.addImpact(this.car.impact); this.drift.crash(); }
      const { gained, banked } = this.drift.update(this.car.slip, this.car.speed, dt);
      if (gained) { this.runner.addDrift(gained); if (Math.random() < 0.6) for (const o of [-0.75, 0.75]) this.effects.smoke(s.x - Math.sin(s.heading) * 1.3 + Math.cos(s.heading) * o, this.world.field.at(s.x, s.z), s.z - Math.cos(s.heading) * 1.3 - Math.sin(s.heading) * o); }
      if (banked > 60) { this.hud.toast(`تفحيطة ${arabicNumber(banked)}`); this.update((st) => bestStat(st, 'bestDrift', banked)); }
      this.state = { ...this.state, stats: { ...this.state.stats, driven: this.state.stats.driven + dist(before.x, before.z, s.x, s.z) } };
    } else {
      this.player.move(dt, side, this.throttle(), this.chase.yaw, i.down('ShiftLeft', 'ShiftRight'), i.down('Space'));
      if (this.car.speed > 0.05) this.car.drive({ throttle: 0, steer: 0, handbrake: true }, carSpec(this.state.upgrades), dt);
      for (const c of [this.car, ...this.traffic.drivers.map((d) => d.car)]) for (const o of [1.2, 0, -1.2]) this.player.pushFrom(c.state.x + Math.sin(c.state.heading) * o, c.state.z + Math.cos(c.state.heading) * o, 1.25);
    }
  }
  private hitCars() {
    const s = this.car.state;
    for (const other of [...this.traffic.drivers.map((d) => d.car), ...this.police.active]) {
      const o = other.state;
      if (dist(o.x, o.z, s.x, s.z) > 5) continue;
      for (const a of [1.2, -1.2]) for (const b of [1.2, -1.2]) {
        const ax = this.car.state.x + Math.sin(s.heading) * a, az = this.car.state.z + Math.cos(s.heading) * a, bx = o.x + Math.sin(o.heading) * b, bz = o.z + Math.cos(o.heading) * b, d = dist(ax, az, bx, bz) || 0.01;
        if (d > 1.95) continue;
        const force = this.car.impact; this.car.impact = 0;
        this.car.bounce(((ax - bx) / d) * (1.95 - d), ((az - bz) / d) * (1.95 - d), (ax - bx) / d, (az - bz) / d, 0.3);
        if (this.car.impact > 5) this.police.report(0.6);
        this.car.impact = Math.max(force, this.car.impact);
      }
    }
  }

  /** Slow-moving systems: clock, police, missions, collectibles, autosave. */
  private live(dt: number) {
    this.state = { ...this.state, hour: this.state.hour + dt * HOURS_PER_SECOND };
    if (this.state.hour >= 24) this.state = { ...this.state, hour: this.state.hour - 24, day: this.state.day + 1 };
    if (this.inCar) { const kmh = this.car.kmh; if (kmh > this.state.stats.topKmh + 5) this.update((s) => bestStat(s, 'topKmh', Math.round(kmh))); if (kmh > SPEED_LIMIT && Math.random() < dt * 0.09) { if (!this.police.stars) this.hud.toast('رادار!', 'الشرطة شافت سرعتك', 'bad'); this.police.report(1); } }
    const event = this.police.update(dt, this.sky.night, this.time, { x: this.player.x, z: this.player.z, speed: this.inCar ? this.car.speed : this.player.speed });
    if (event === 'busted') { this.audio.fail(); this.update((s) => addStat(applyReward(s, { money: -FINE, rep: -2 }), 'fines')); this.hud.toast('مخالفة مرورية', `-${arabicNumber(FINE)} ر.ع. سوق بهدوء يا حيدوزو.`, 'bad'); if (this.runner.step?.type === 'chase') this.runner.fail('busted'); }
    if (event === 'escaped') { this.update((s) => addStat(s, 'escapes')); this.hud.toast('ضيّعتهم!', 'اختفيت بين النخيل', 'win'); }
    this.runner.update(dt, { x: this.player.x, z: this.player.z, inCar: this.inCar, speed: this.inCar ? this.car.speed : 0, money: this.state.money, stars: this.police.stars, at: (p) => this.world.places[p] });
    this.activities.updateDelivery(dt);
    for (const id of ['falaj', 'castle', 'mud', 'mountain'] as PlaceId[]) if (!this.state.visited.includes(id) && dist(this.player.x, this.player.z, ...this.world.places[id]) < 22) { this.update((s) => addUnique(s, 'visited', id)); this.hud.toast('مكان جديد', PLACE_NAMES[id]); }
    this.dallahs.forEach((d, i) => { if (!d.mesh.visible) return; d.mesh.rotation.y += dt * 1.6; if (dist(d.x, d.z, this.player.x, this.player.z) < 2.6) { d.mesh.visible = false; this.audio.fanfare(); this.hud.toast('حصّلت دلّة!', `${arabicNumber(this.state.dallahs.length + 1)} من ${arabicNumber(DALLAHS.length)}`, 'win'); this.update((s) => applyReward({ ...s, dallahs: [...s.dallahs, i] }, { money: 2, rep: 1 })); } });
    if ((this.saveClock += dt) > AUTOSAVE) { this.saveClock = 0; save(this.state); }
    if ((this.routeClock -= dt) <= 0) { this.routeClock = 1.5; const t = this.nearestTarget(); this.route = t ? this.world.graph.route([this.player.x, this.player.z], t) : []; }
  }
  private targets(): { x: number; z: number; name: string }[] {
    const d = this.activities.delivery;
    if (d) return [d];
    const ids = this.runner.targets;
    if (this.runner.mission) return ids.map((id) => ({ x: this.world.places[id][0], z: this.world.places[id][1], name: PLACE_NAMES[id] }));
    return MISSIONS[this.state.mission] ? [{ x: this.missionSpot[0], z: this.missionSpot[1], name: 'مهمة' }] : [];
  }
  private nearestTarget(): Vec2 | null { const t = this.targets().sort((a, b) => dist(a.x, a.z, this.player.x, this.player.z) - dist(b.x, b.z, this.player.x, this.player.z))[0]; return t && dist(t.x, t.z, this.player.x, this.player.z) > 30 ? [t.x, t.z] : null; }

  private present(dt: number) {
    const targets = this.playing ? this.targets() : [], r = this.runner, step = r.step, delivery = this.activities.delivery;
    this.effects.update(dt, this.time, targets.map((t) => ({ x: t.x, y: this.world.field.at(t.x, t.z), z: t.z, color: r.mission || delivery ? '#ff4f8b' : '#ffb469' })));
    if (!this.playing) return;
    const spot = this.inCar || this.dialog.open ? undefined : this.activities.spots()[0], nearCar = !this.inCar && dist(this.player.x, this.player.z, this.car.state.x, this.car.state.z) < ENTER_RANGE;
    const objective = delivery ? `وصّل الكرك: ${delivery.name}` : step && 'text' in step ? step.text + (step.type === 'tour' ? ` (باقي ${arabicNumber(r.remaining.length)})` : '') : null;
    this.hud.render({
      state: this.state, stars: this.police.stars, kmh: this.inCar ? this.car.kmh : null, objective, subtitle: null, timeLeft: delivery?.left ?? r.timeLeft, drift: this.drift.current,
      prompt: spot ? `E · ${spot.label}` : nearCar ? 'F · اركب الزيراتو' : null,
      meter: step?.type === 'goto' && step.careful ? { label: step.careful, value: 1 - r.damage / 100 } : step?.type === 'drift' ? { label: 'التفحيط', value: Math.min(1, r.drift / step.points) } : null,
    });
    const blips: Blip[] = [...targets.map((t) => ({ x: t.x, z: t.z, color: '#ff4f8b', label: t.name, edge: true })), ...this.police.active.map((c) => ({ x: c.state.x, z: c.state.z, color: Math.sin(this.time * 12) > 0 ? '#ff3b3b' : '#3b7bff' }))];
    if (!this.inCar) blips.push({ x: this.car.state.x, z: this.car.state.z, color: '#c4202f', edge: true });
    if (this.menu.open) { const named = (Object.keys(PLACE_NAMES) as PlaceId[]).map((id) => ({ x: this.world.places[id][0], z: this.world.places[id][1], color: '#ffb469', label: PLACE_NAMES[id] })); this.mapView.drawFull(this.player.x, this.player.z, this.inCar ? this.car.state.heading : this.player.heading, [...named, ...blips.filter((b) => !b.label)], this.route); }
    else this.mapView.drawRadar(this.player.x, this.player.z, this.chase.yaw, this.inCar ? this.car.state.heading : this.player.heading, blips, this.route, this.inCar ? 1.35 : 2.1);
  }

  private makeDallahs(free: GameWorld['free']) {
    const brass = standard('#e0a93b', { metalness: 0.9, roughness: 0.22, emissive: '#6b4408' });
    for (const [wx, wz] of DALLAHS) {
      const [x, z] = free(wx, wz, 0.8), mesh = new THREE.Group(), part = (g: THREE.BufferGeometry, px: number, py: number, rz = 0) => { const m = new THREE.Mesh(g, brass); m.position.set(px, py, 0); m.rotation.z = rz; m.castShadow = true; mesh.add(m); };
      part(new THREE.LatheGeometry([[0.2, 0], [0.27, 0.12], [0.24, 0.26], [0.1, 0.4], [0.14, 0.56], [0.15, 0.6]].map(([a, b]) => new THREE.Vector2(a, b)), 20), 0, 0); part(new THREE.ConeGeometry(0.15, 0.24, 16), 0, 0.72); part(new THREE.ConeGeometry(0.05, 0.36, 8), 0.26, 0.42, -0.9); part(new THREE.TorusGeometry(0.16, 0.022, 8, 18, Math.PI), -0.13, 0.36, Math.PI / 2);
      mesh.position.set(x, this.world.field.at(x, z) + 0.7, z); this.scene.add(mesh); this.dallahs.push({ mesh, x, z });
    }
  }
}
