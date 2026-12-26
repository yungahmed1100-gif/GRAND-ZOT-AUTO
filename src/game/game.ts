import * as THREE from 'three';
import { GameAudio } from '../core/audio';
import { Input } from '../core/input';
import { dist, type Vec2 } from '../core/math';
import { Car } from '../entities/car';
import { Character, HAIDOZO, PEOPLE_TIME, TRAIL } from '../entities/character';
import { stepWind, WAKE, windAt } from '../world/wind';
import { CLOUDS, driftClouds } from '../world/clouds';
import { Police } from '../entities/police';
import { CoffeePots } from './coffeePots';
import { RenderScale } from './renderScale';
import { Traffic } from '../entities/traffic';
import { Dialog } from '../ui/dialog';
import { arabicNumber } from '../ui/dom';
import { DEFAULTS, FEATURES, featuresOf, lookSpeed, loudness, type Features, type Settings } from '../core/settings';
import { Coach, type Hint } from './coach';
import { fullScreenButton } from '../ui/fullScreen';
import { Hud, type HudFrame } from '../ui/hud';
import type { Room } from '../world/rooms/room';
import { PauseMenu, type SettingsAccess } from '../ui/menu';
import { MapView, type Blip } from '../ui/minimap';
import type { MapData } from '../world/mapData';
import { SkySystem } from '../world/sky';
import { createWorld, PLACE_NAMES, type GameWorld } from '../world/createWorld';
import { newlyEarned } from './achievements';
import { Activities } from './activities';
import { Brawl } from './brawl';
import { ChaseCamera, type Shot } from './camera';
import { DriftMeter } from './drift';
import { Driving } from './driving';
import { Effects } from './effects';
import { blurOf } from './blur';
import { Drifting } from './drifting';
import { beamsOf, conesOf, dustLight, gradeOf } from './grading';
import { Mirrors } from './mirrors';
import { CONES } from '../world/cones';
import { RELIEF } from '../world/relief';
import { THROUGH } from '../world/through';
import { Guidance } from './guidance';
import { Chatter } from './chatter';
import { JunctionDuty } from './junction';
import { trafficShare } from '../entities/rhythm';
import { FAIL_TEXT, MissionRunner, type Happening } from './missionRunner';
import { NAMES } from './cast';
import { calling, taleOf } from './tales';
import { graduationOf, MISSIONS, type Mission, type PlaceId, type Step } from './missions';
import { People, type Mover } from './people';
import { Phone } from './phone';
import { Goats } from '../entities/goats';
import { Tail } from './tail';
import { Race } from './race';
import { Soundscape } from './soundscape';
import { Surprises } from './surprises';
import { MEET } from '../world/things';
import { isBike, VEHICLE_NAMES } from '../entities/vehicleKinds';
import { createHostel } from '../world/hostel';
import { Hands, LOAFING } from './hands';
import { Indoors } from './indoors';
import { Outing } from './outing';
import { Stories } from './stories';
import { Jobs } from './jobs';
import { Kickabout } from './kickabout';
import { CALM, shimmer, forecast, holdRain, SKY_NAMES, SKY_NEWS, stepAir, WADI_NEWS, type Air, type Sky } from './weather';
import { Pipeline } from './pipeline';
import { TouchPad } from '../ui/touchPad';
import type { Around } from '../core/touch';
import { VIEW } from '../world/reach';
import { Jostle } from './jostle';
import { Player } from './player';
import { Physics, type Shover } from '../physics/engine';
import { Tumbles } from './tumble';
import { Pleading } from './pleading';
import { SpeedCameras } from './speedCameras';
import { addStat, addUnique, applyReward, bestStat, newGame, OWN_PAINT, recordMoney, save, type GameState } from './state';

const HORN_REPLIES = ['سمعناك، والجيران سمعوك بعد!', 'العرس الأسبوع الجاي مو اليوم!', 'روّعت الماعز!', 'هرن هرن، يمكن الشارع يوسع.'] as const;
/** What the officer shouts as he gets out. */
const STOP_LINES = { car: ['وقف! طفّي السيارة ونزّل الجامة!', 'خلاص وصلنا. إيدك على السكان، والثانية بعد.', 'لا تتحرك! توني قافل الباب على ثوبي.'], foot: ['وقف! أنا متغدي مضبي، لا تركضني!', 'ارجع هنا! البوت جديد ويعوّر!', 'على وين؟ السيارة أسرع مني، بس أنا أعند!'] } as const;
/** Share of the sunlight that dust in the air shows, and the light on steam under a roof. */
const BEAM = 0.09, INDOOR = new THREE.Color(0.7, 0.64, 0.54), LIT = new THREE.Color(), SPOT = new THREE.Vector3();
interface Point { x: number; z: number }
/** Places that count as discovered once he has been there. */
const SIGHTS: readonly PlaceId[] = ['falaj', 'castle', 'mud', 'mountain'];
const MAX_STEP = 1 / 60, MAX_FRAME = 0.1, HOURS_PER_SECOND = 1 / 60, SPEED_LIMIT = 105, FINES = [5, 5, 8, 12, 18] as const, AUTOSAVE = 12, HORN_HEARD = 16, HORN_PITCH = 2.3, DETAIL_RANGE = 48, /** How much of the usual traffic is out during a race. */ RACE_TRAFFIC = 0.45, /** The hour behind the title screen. */ TITLE_HOUR = 17.35, /** Metres at which he discovers a place. */ DISCOVERS = 22, MEET_SIZE = 18, ARRIVED = 14, TAIL_GONE = 130;

const BUSTED = ['سوق بهدوء يا حيدوزو.', 'الشرطي طلب سيلفي مع الإيكو.', 'قال لك: أعرف أبوك.', 'والرخصة صورتك فيها راقد.'] as const;

/** How far away somebody may stand and still be in the picture of a conversation, and how much lower a seated face is. */
const TALK_RANGE = 4.5, SEATED = 0.42, LAMP_REACH = 24;
/** Vehicles faster than this, and this near, stir the air. */
const WAKE_FROM = 3, WAKE_NEAR = 40;
/** From where he is seen at the end of a chase: metres away from him, and radians off the line to his car. */
const WATCH_FROM = 4.2, WATCH_ANGLE = 0.7;
export class Game {
  state: GameState = newGame();
  readonly world: GameWorld;
  readonly player: Player;
  readonly car: Car;
  readonly people: People;
  private readonly jostle: Jostle;
  readonly police: Police;
  readonly traffic: Traffic;
  readonly hud: Hud;
  readonly dialog: Dialog;
  readonly audio = new GameAudio();
  readonly runner: MissionRunner;
  readonly missionSpot: Vec2;
  readonly driving: Driving;
  readonly brawl: Brawl;
  readonly phone: Phone;
  air: Air = CALM;
  /** Set from the console to try a kind of weather; otherwise the forecast decides. */
  skyOverride: Sky | null = null;
  private skyNow: Sky = 'clear';
  private readonly soundscape: Soundscape;
  readonly drifting: Drifting;
  private readonly mirrors: Mirrors;
  readonly goats: Goats;
  readonly kickabout: Kickabout;
  /** A place picked on the phone. */
  waypoint: { x: number; z: number; name: string } | null = null;
  inCar = false;
  /** Haidozo as seen through the windscreen; the walking figure hides while he drives. */
  readonly driver = new Character(HAIDOZO);
  time = 0;
  private playing = false;
  readonly scene = new THREE.Scene();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly pipeline: Pipeline;
  readonly sky: SkySystem;
  readonly chase: ChaseCamera;
  readonly input: Input;
  readonly effects = new Effects();
  readonly guidance: Guidance;
  readonly activities: Activities;
  private readonly mapView: MapView;
  private readonly menu: PauseMenu;
  readonly drift = new DriftMeter();
  readonly tumbles: Tumbles;
  readonly pleading: Pleading;
  private physics: Physics | null = null;
  /** A race being driven right now. */
  race: Race | null = null;
  /** A car being followed, or parked where it was followed to. */
  tail: Tail | null = null;
  readonly jobs: Jobs;
  readonly hands: Hands;
  readonly indoors: Indoors;
  /** What is hidden while he is in a room. */
  readonly townGroups: readonly THREE.Object3D[];
  settings: SettingsAccess = { read: () => DEFAULTS, change: () => undefined };
  private features: Features = FEATURES.high;
  readonly touchPad: TouchPad;
  private readonly coach = new Coach();
  private onFoot = 0;
  readonly outing: Outing;
  readonly stories: Stories;
  readonly chatter: Chatter;
  readonly sergeant: JunctionDuty;
  readonly surprises: Surprises;
  readonly cameras: SpeedCameras;
  readonly hostel: ReturnType<typeof createHostel>;
  private readonly pots: CoffeePots;
  /** Does the picture blur at speed? */
  private blurs = true;
  private route: Vec2[] = [];
  private routeClock = 0;
  private saveClock = 0;
  private last = 0;
  private readonly resize: () => void;
  private renderScale = new RenderScale();

  constructor(canvas: HTMLCanvasElement, map: MapData) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 16000);
    this.pipeline = new Pipeline(this.renderer, this.scene, camera);
    this.sky = new SkySystem(this.scene, this.renderer); this.pipeline.sun = this.sky.sun;
    this.world = createWorld(map, this.scene, this.renderer);
    const { field, collision, graph, home } = this.world;
    this.player = new Player(field, collision, this.world.footing); this.player.teleport(...home.spawn, home.facing);
    this.car = new Car({ color: OWN_PAINT, kind: 'echo', plate: '٧٧ ح ز', rims: this.state.rims }, ...home.carSpot, home.carHeading, field, collision, true);
    this.driver.root.visible = false; this.driver.ride(false); this.car.model.seat().add(this.driver.root);
    this.people = new People(this.world); this.jostle = new Jostle(this.people, collision, this.audio, (id) => this.chatter.bumped(id)); this.police = new Police(graph, field, collision); this.traffic = new Traffic(graph, field, collision);
    this.missionSpot = home.spots[3]; this.guidance = new Guidance(this); this.effects.group.add(this.guidance.beacons.group);
    this.scene.add(this.player.body.root, this.car.model.root, this.people.group, this.police.group, this.traffic.group, this.effects.group, this.effects.mesh);
    this.tumbles = new Tumbles((x, z) => field.at(x, z));
    this.phone = new Phone(this); this.brawl = new Brawl(this); this.pleading = new Pleading(this); this.driving = new Driving(this); this.scene.add(this.driving.skids.mesh, this.driving.props.group);
    this.goats = new Goats(this.world); this.kickabout = new Kickabout(this.world); this.soundscape = new Soundscape(this); this.drifting = new Drifting(this); this.mirrors = new Mirrors(this); this.pipeline.before3d = (renderer, scene, view, dt) => this.mirrors.draw(renderer, scene, view, dt); this.scene.add(this.goats.group, this.kickabout.ball);
    this.pots = new CoffeePots(this);
    this.chase = new ChaseCamera(camera, field, collision); this.chase.snap(...home.spawn, home.facing + Math.PI); this.chase.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.input = new Input(canvas);
    this.mapView = new MapView(map); this.hud = new Hud(this.mapView.radar); this.hud.root.hidden = true;
    this.touchPad = new TouchPad(this.input); this.mapView.radar.addEventListener('click', () => { if (this.input.usingTouch) { this.input.press('KeyM'); this.input.release('KeyM'); } });
    this.dialog = new Dialog(() => this.audio.blip());
    this.menu = new PauseMenu(this.mapView.full, { read: () => this.settings.read(), change: (s) => this.settings.change(s) }, () => this.closeMenu(), () => { this.menu.hide(); this.giveUp(); }, () => { this.state = newGame(); save(this.state); location.reload(); });
    document.getElementById('ui')!.append(this.touchPad.root, this.hud.root, fullScreenButton(), this.dialog.root, this.menu.root); this.phone.mount(document.getElementById('ui')!); this.cameras = new SpeedCameras(this, document.getElementById('ui')!);
    this.police.onStepOut = (inCar) => { this.audio.door(); const lines = STOP_LINES[inCar ? 'car' : 'foot']; this.hud.toast('الشرطي', lines[Math.floor(Math.random() * lines.length)], 'bad'); };
    this.runner = new MissionRunner({ onStep: (s) => void this.onStep(s), onComplete: (m) => this.onComplete(m), onFail: (m, r) => void this.onFail(m, FAIL_TEXT[r]), onVisit: (p) => this.update((s) => addUnique(s, 'visited', p)) });
    this.activities = new Activities(this); this.jobs = new Jobs(this); this.hands = new Hands(this); this.outing = new Outing(this); this.stories = new Stories(this); this.chatter = new Chatter(this); this.sergeant = new JunctionDuty(this); this.surprises = new Surprises(this); this.hostel = createHostel(this.world.home); this.scene.add(this.hostel.group); this.indoors = new Indoors(this, document.getElementById('ui')!);
    this.townGroups = [...this.world.town, this.hostel.group, this.traffic.group, this.police.group, this.goats.group, this.effects.group, this.driving.skids.mesh, this.driving.props.group, this.car.model.root];
    const resize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); const f = this.features; this.renderer.setPixelRatio(Math.min(devicePixelRatio, f.ratio)); this.renderer.setSize(innerWidth, innerHeight, false); this.pipeline.resize(innerWidth, innerHeight, f.scale * this.renderScale.value, f); };
    this.resize = resize; addEventListener('resize', resize); resize();
    addEventListener('pagehide', () => { if (this.playing) save(this.state); });
  }

  /** Seconds played since the page opened. */
  get clockTime() { return this.time; }
  guideTo(place: { x: number; z: number; name: string }) { this.waypoint = place; this.routeClock = 0; }
  openMap() { this.menu.show(this.state, 0); }
  addToScene(o: THREE.Object3D) { this.scene.add(o); }
  /** The car he is in, or the last one he drove. */
  get ride() { return this.driving.ride; }

  /** Puts the player's settings to work. */
  configure(s: Settings): void {
    const f = featuresOf(s.quality), { reach, fineShadows, feet, springs, hair } = f;
    this.audio.setLevels(loudness(s.sound), loudness(s.radio)); this.chase.look = lookSpeed(s.look);
    Object.assign(VIEW, { reach, fineShadows, feet, springs, hair }); this.sky.setShadows(f.shadowMap, f.shadowSpan);
    this.blurs = f.blur && s.blur; this.effects.setLimit(f.motes); this.mirrors.reach = f.mirrors;
    RELIEF.uSteps.value = f.relief; THROUGH.uThrough.value = f.through ? 1 : 0; CLOUDS.uCloudSteps.value = f.clouds;
    if (this.features !== f) { this.features = f; this.renderScale = new RenderScale(f.halves); this.resize(); }
  }
  /** The first-time hint for this moment, if there is one. */
  private hint(dt: number, spots: number, nearCar: boolean): string | null {
    const s = this.settings.read(); if (!s.hints || this.hud.announcing) return null;
    if (!this.inCar) this.onFoot += this.player.speed * dt;
    const moment = { inCar: this.inCar, nearCar, walked: this.onFoot, driven: this.state.stats.driven, radio: Boolean(this.audio.radio?.current), talkable: spots > 0, liftable: Boolean(this.hands.prompt()), mission: this.state.mission, busy: Boolean(this.runner.mission) || this.jobs.busy, stars: this.police.stars, atDoor: !this.inCar && !this.indoors.room && this.indoors.doors().some((d) => dist(d.x, d.z, this.player.x, this.player.z) < d.r + 1), stories: calling(this.state).length > 0 };
    const wording = (h: Hint) => h.text((k) => this.input.name(k), this.input.device), hint = this.coach.update(dt, moment, s.seen, (id) => this.settings.change({ ...this.settings.read(), seen: [...this.settings.read().seen, id] }), wording);
    return hint && wording(hint);
  }

  begin(state: GameState) {
    this.state = state; this.playing = true; this.hud.root.hidden = false; this.car.model.setRims(state.rims); this.car.model.setPaint(state.paint); this.hostel.show(state.hostel); if (state.garage.includes('muscle')) this.driving.keepPrize();
    this.pots.show();
    this.chase.snap(this.player.x, this.player.z, this.world.home.facing + Math.PI);
    this.audio.start();
    if (state.mission === 0) void this.startMission();
  }
  run() { void this.loadPhysics(); this.renderer.setAnimationLoop((t) => { const gap = (t - this.last) / 1000 || 0; if (!this.renderScale.due(gap)) return; const dt = Math.min(MAX_FRAME, gap); this.last = t; if (this.renderScale.sample(gap)) this.resize(); if (this.renderScale.struggling) this.lighten(); this.frame(dt); }); }

  /** Even 30 frames a second are too many for this device: draws a lighter picture, unless he chose this one himself. */
  private lighten(): void { const s = this.settings.read(); if (this.input.usingTouch && !s.picked && s.quality !== 'low') this.settings.change({ ...s, quality: 'low', picked: true }); }

  /** Real physics arrives once the first screen is up; everything works without it too. */
  async loadPhysics() { this.physics = await Physics.load(this.world.field, this.world.collision); this.driving.props.physics = this.physics; this.tumbles.physics = this.physics; }
  /** Things that fall, roll and get shoved about. */
  tumbleOn(dt: number, cars: readonly Car[] = [...new Set([this.ride, ...this.driving.standing]), ...this.police.active, ...this.traffic.drivers.map((d) => d.car)]) {
    const y = (x: number, z: number) => this.world.field.at(x, z), shovers: Shover[] = cars.filter((c) => c.model.root.visible).map((c) => ({ key: c, circles: c.footprint, y: y(c.state.x, c.state.z) + c.lift, height: c.body.mass > 5 ? 2.4 : 1.1 }));
    if (!this.inCar && !this.player.down) shovers.push({ key: this.player, circles: [{ x: this.player.x, z: this.player.z, r: 0.28 }], y: y(this.player.x, this.player.z) + this.player.lift, height: 1.5 });
    this.physics?.step(dt, this.player.x, this.player.z, shovers); this.tumbles.update(dt);
  }

  /** The single place where progress changes; it also hands out achievements. */
  update(change: (s: GameState) => GameState) {
    this.state = recordMoney(this.state, change(this.state));
    for (const a of newlyEarned(this.state)) { this.state = addUnique(this.state, 'achievements', a.id); this.hud.toast(`إنجاز: ${a.title}`, a.hint, 'win'); this.audio.fanfare(); }
  }

  // ---- missions ----
  async startMission() {
    const m = MISSIONS[this.state.mission];
    if (!m || this.runner.mission) return;
    this.stories.releaseAll(); this.play(m, this.state.plot);
  }
  /** Begins a mission or a part of a personal story. */
  play(m: Mission, choices: readonly string[] = []) {
    const first = m.steps[0]; if (first.type !== 'enter' || first.room !== this.indoors.room?.id) this.indoors.reset();
     this.driving.patchUp(); this.police.clear(); this.brawl.forgive(); this.stopRace(); this.jobs.drop(); this.surprises.clear();
    this.update((s) => (m.startHour === undefined ? s : { ...s, day: s.day + (m.startHour < s.hour - 0.5 ? 1 : 0), hour: m.startHour }));
    this.hud.announce(m.title, m.brief, 'info'); this.audio.fanfare();
    if (m.steps.some((q) => q.type === 'topple')) { this.hands.drop(); this.driving.props.restore(...MEET, MEET_SIZE); }
    if (m.id === 'stranded') { const [x, z] = this.world.landmarks.sites.fuel.toWorld(2, 7); this.people.send('tannah', x, z); }
    this.indoors.refresh(); this.runner.start(m, choices);
  }
  private async onStep(step: Step) {
    this.routeClock = 0; if (!['say', 'choose', 'quiz'].includes(step.type)) this.audio.blip();
    this.stories.prepare(step);
    if (step.type === 'enter' && this.indoors.room?.id === step.room) { this.runner.advance(); return; }
    if (step.type === 'say') { await this.dialog.talk(step.lines.map(([who, text, gesture]) => [who, text.replace('{gpa}', arabicNumber(this.state.gpa, 2)), gesture] as const), (l) => this.stories.act(l)); this.stories.calm(); this.runner.advance(); }
    else if (step.type === 'choose') {
      this.stories.speaker = step.who;
      const i = await this.dialog.choose(NAMES[step.who], step.text, step.options.map((o) => ({ label: o.label, ...(o.cost ? { note: `${arabicNumber(o.cost)} ر.ع`, disabled: this.state.money < o.cost } : {}) })), false), { id, cost = 0 } = step.options[i]; this.stories.calm();
      if (cost) this.update((s) => applyReward(s, { money: -cost })); this.runner.choose(id);
    }
    else if (step.type === 'chase') { this.police.clear(); this.police.report(step.stars); } // clear() first, so the chase starts with a head start
    else if (step.type === 'race') this.startRace(step.places, step.pace, step.rival);
    else if (step.type === 'tail') { this.board(); this.stopRace(); this.tail = new Tail(this, step.places.map((p) => [...this.world.places[p]] as Vec2), step.pace, { color: '#eceae4', kind: 'saloon' }); }
    else if (step.type === 'penalties') { this.driving.leave(); this.jobs.kickOff(); }
    else if (step.type === 'quiz') {
      let right = 0;
      for (const [i, q] of step.questions.entries()) if (await this.dialog.choose(`سؤال ${arabicNumber(i + 1)}`, q.q, q.options.map((label) => ({ label })), false) === q.answer) right++;
      if (right >= step.pass) this.runner.advance(); else this.runner.fail('quiz');
    }
  }
  /** Tells the running mission about a fight, a photo or a race. */
  happened(e: Happening) { this.runner.happened(e, { x: this.player.x, z: this.player.z, at: (p) => this.world.places[p] }); }
  /** Puts him behind the Echo's wheel. */
  board() { if (!this.inCar) { this.driving.reset(); this.inCar = true; this.player.body.root.visible = false; this.player.x = this.car.state.x; this.player.z = this.car.state.z; this.audio.door(); } }
  startRace(places: readonly PlaceId[], pace: number, rival: 'racer' | 'wadha' = 'racer') { this.stopRace(); this.race = new Race(this, places.map((p) => [...this.world.places[p]] as Vec2), pace, rival === 'wadha' ? { color: '#1c6b63', kind: 'fastback' } : { color: '#e2a615', kind: this.state.garage.includes('muscle') ? 'van' : 'muscle' }, rival); this.routeClock = 0; this.audio.horn(); }
  stopRace() { this.race?.end(); this.race = null; this.tail?.end(); this.tail = null; }
  /** The car in front of him, and what its driver suspects. */
  private tailing(dt: number): void {
    const { tail } = this; if (!tail) return; const result = tail.update(dt, this.sky.night);
    if (tail.done && !result && tail.gap > TAIL_GONE) { this.stopRace(); return; }
    if (result) this.happened({ type: 'tail', result });
  }
  private onComplete(m: Mission) {
    this.audio.fanfare(); this.phone.film('mission');
    if (taleOf(m.id)) { this.stories.finish(m); save(this.state); return; }
    this.people.sendHome((id) => this.stories.moved(id));
    this.update((s) => ({ ...applyReward(s, m.reward), mission: s.mission + 1, plot: [...this.runner.choices] })); save(this.state);
    const end = m.ending ? graduationOf(this.state.plot) : null; this.hud.announce(end?.title ?? 'مهمة ناجحة', end?.text ?? m.title, 'win');
  }
  private async onFail(m: Mission, reason: string) {
    this.stopRace(); this.people.sendHome(); this.stories.releaseAll(); this.audio.fail(); this.hud.announce('فشلت المهمة', reason, 'bad');
    const i = await this.dialog.choose(m.title, reason, [{ label: 'عيدها من البداية' }, { label: 'خلّيها بعدين' }], false);
    if (i === 0) { this.goHome(); if (taleOf(m.id)) this.stories.start(m.id); else void this.startMission(); }
  }
  private async onBusted(stars: number) {
    const fine = FINES[Math.max(0, stars - 1)], due = await this.pleading.beg(fine); this.audio.fail(); this.update((s) => addStat(applyReward(s, { money: -due, rep: -2 }), 'fines'));
    this.hud.toast('مخالفة مرورية', `-${arabicNumber(due)} ر.ع. ${BUSTED[Math.floor(Math.random() * BUSTED.length)]}`, 'bad'); if (this.runner.step?.type === 'chase') this.runner.fail('busted');
  }
  /** Home by choice, from the menu. What only works where he was is lost with it. */
  private giveUp(): void {
    const step = this.runner.step?.type; this.jobs.endShootout(); this.goHome();
    if (step === 'tail') this.runner.fail('lost'); else if (step === 'penalties') this.runner.fail('missed');
  }
  goHome() {
    this.indoors.reset(); const { home } = this.world; this.inCar = false; this.driving.reset(); this.player.body.root.visible = true; this.police.clear(); if (this.driving.prize) this.driving.keepPrize();
    this.player.teleport(...home.spawn, home.facing); this.car.state = { x: home.carSpot[0], z: home.carSpot[1], heading: home.carHeading, vx: 0, vz: 0, steer: 0 }; this.chase.snap(...home.spawn, home.facing + Math.PI);
  }

  // ---- frame ----
  frame(dt: number) {
    this.input.poll(this.inCar); document.body.classList.toggle('by-touch', this.input.usingTouch);
    const upright = this.playing && this.input.usingTouch && innerHeight > innerWidth; // a phone held upright shows the turn-me screen
    const paused = upright || !this.playing || this.menu.open || this.dialog.open || this.phone.open || this.pleading.active || this.indoors.moving;
    this.time += dt; this.indoors.frame(dt); const inside = this.indoors.room;
    if (this.playing) this.keys();
    const step = paused ? 0 : dt;
    for (let left = step; left > 1e-6; left -= MAX_STEP) this.simulate(Math.min(left, MAX_STEP));
    const night = this.sky.night, at = this.inCar ? this.ride.state : this.player;
    this.player.body.root.visible = !this.inCar; this.driver.root.visible = this.inCar && (this.ride.model.showsDriver ?? !this.driving.borrowed); if (this.inCar) this.driver.animate(0, step);
    if (step) this.tumbleOn(step);
    this.hands.update(step);
    this.driving.place(step, night, this.input.down('KeyS', 'ArrowDown', 'Space'));
    if (paused) this.player.speed = 0; this.player.place(step);
    const cars = [...new Set([this.ride, ...this.driving.standing]), ...this.police.active, ...(this.race ? [this.race.car] : []), ...(this.tail ? [this.tail.car] : [])], solid = cars.flatMap((c) => c.footprint);
    for (const c of [...cars, ...this.traffic.drivers.map((d) => d.car)]) c.model.simplify?.(dist(c.state.x, c.state.z, at.x, at.z) > DETAIL_RANGE * VIEW.reach);
    if (!inside) this.traffic.update(step, night, at, this.inCar ? solid : [...solid, { x: this.player.x, z: this.player.z, r: 0.5 }], (this.race ? RACE_TRAFFIC : 1) * trafficShare(this.state.day, this.state.hour), this.sergeant.control);
    const riding = new Set<string>(this.runner.mission?.passengers && this.inCar && !this.awaitingPickup ? this.runner.mission.passengers : []); if (this.race) riding.add(this.race.rival);
    const movers = [...cars, ...this.traffic.drivers.map((d) => d.car)].map((c) => ({ ...c.state, long: Math.max(0, c.body.half - 2.4), wide: Math.max(0, c.body.width - 0.98) }));
    this.people.update(step, this.player, riding, inside ? [] : movers);
    if (this.dialog.open) this.people.talking(dt, this.player, this.inCar ? null : this.player.body, this.partner); else this.partner = null;
    if (step) { this.shoulders(step); if (!inside) this.townLife(step, movers); }
    if (step && !inside) this.sergeant.update(step);
    if (step) { this.live(step); this.chatter.update(step); }
    if (!this.playing) { const a = this.time * 0.04; this.chase.yaw = this.world.home.facing + Math.PI + Math.sin(a) * 0.5; }
    this.film(at, dt, step, paused);
    this.player.sank = 0; this.pleading.frame(dt);
    this.surround(at, dt, inside, paused);
    const around = this.playing ? this.soundscape.read(dt) : null; if (around && step) this.drifting.update(step, around.breeze, around.green);
    const said = this.audio.update(dt, { around, inCar: this.inCar && !paused, speed: this.ride.speed, throttle: this.throttle(), slip: this.ride.slip, siren: this.police.stars > 0 && !this.police.pursuit.searching && !paused, time: this.time, voice: this.ride.body.voice });
    if (said) this.hud.toast(this.audio.radio?.current?.name ?? '', said);
    this.present(step);
    this.pipeline.render(dt); this.phone.afterRender(this.renderer.domElement); this.input.endFrame();
  }
  /** Moves the camera to where the player, his vehicle or the talk needs it. */
  private film({ x, z }: Point, dt: number, step: number, paused: boolean): void {
    const { inCar, input } = this, { heading } = inCar ? this.ride.state : this.player, talk = this.dialog.open && this.playing ? (inCar ? this.stakeout() : this.conversation()) : null;
    this.chase.update(dt, {
      x, z, heading, speed: inCar ? this.ride.speed : this.player.speed, inCar: inCar || !this.playing, talk,
      push: inCar && step ? this.ride.push : undefined, drop: !step ? 0 : inCar ? this.ride.sank : this.player.sank, seat: inCar ? this.ride.body.camera : undefined,
      lookX: paused ? 0 : input.lookX, lookY: paused ? 0 : input.lookY, zoom: paused ? 0 : input.zoom,
    });
  }
  /** Sky, weather, birds and lamps around the player, or the room he is in. */
  private surround({ x, z }: Point, dt: number, inside: Room | null, paused: boolean): void {
    const y = this.world.field.at(x, z), { sky, air, world, time } = this, hour = this.playing ? this.state.hour : TITLE_HOUR;
    sky.update(hour, x, y, z, air); this.breathe(dt); PEOPLE_TIME.value = time;
    world.weathering.update(air, time, sky.night, x, z); world.birds.update(time, x, z, sky.night, Math.max(air.rain, air.dust)); world.aircraft.update(time, x, z, sky.night, Math.max(air.cloud, air.dust, air.rain));
    this.pipeline.heat = shimmer(hour, air); world.setNight(sky.night); this.lightTalk(); this.atmosphere(Boolean(inside), paused);
    if (!inside) { world.focus(x, z); return; }
    sky.shelter(x, y, z); this.pipeline.heat = 0; inside.update?.(time, this.state.hour);
  }
  /** What dust, lamps, speed and the hour do to the picture. */
  private atmosphere(inside: boolean, paused: boolean): void {
    const { pipeline: p, sky, air } = this, [shade, lit] = gradeOf(inside ? 1 : sky.height, inside ? 0 : sky.night, inside ? 0 : air.dust);
    p.tints.shade.set(...shade); p.tints.lit.set(...lit); p.dark = inside ? 0 : sky.night; CONES.uCone.value = conesOf(sky.night, air.dust, air.rain);
    p.beams.power = inside ? 0 : beamsOf({ sunHeight: sky.height, dust: air.dust, cloud: air.cloud, rain: air.rain }); p.beams.colour.copy(sky.sun.color).multiplyScalar(sky.sun.intensity * BEAM); p.beams.sun.copy(sky.towardsSun);
    p.blur = blurOf({ kmh: this.ride.kmh, driving: this.inCar && !paused, allowed: this.blurs, calm: this.chase.calm }); p.sharp = this.chase.camera.position.distanceTo(SPOT.set(this.ride.state.x, this.chase.camera.position.y, this.ride.state.z)) + 3.4;
    if (inside) this.effects.light(INDOOR); else this.effects.light(dustLight(sky.sun, sky.hemi, LIT));
  }
  /** Moves the wind on, with the air that the fastest vehicle nearby drags along and Haidozo's robe trailing behind him. */
  private breathe(dt: number): void {
    const { heading, speed, x, z } = this.player, { camera } = this.chase; stepWind(dt, this.time, this.air, this.sky.night); driftClouds(dt); let most = WAKE_FROM; WAKE.set(0, 0, 0, 0); const calm = windAt(x, z);
    for (const c of [this.ride, ...this.police.active, ...this.traffic.drivers.map((d) => d.car)]) if (c.speed > most && dist(c.state.x, c.state.z, camera.position.x, camera.position.z) < WAKE_NEAR) { most = c.speed; WAKE.set(c.state.x, c.state.z, c.state.vx, c.state.vz); }
    if (!this.inCar) { TRAIL.value.set(Math.sin(heading) * speed, Math.cos(heading) * speed); return; }
    // On a motorcycle the air comes from the front, and what the vehicle drags along does not count. In a car it stands still.
    const [ax, az] = windAt(x, z), { vx, vz } = this.ride.state; if (isBike(this.ride.kind)) TRAIL.value.set(vx + ax - calm[0], vz + az - calm[1]); else TRAIL.value.set(ax, az);
  }
  /** Who is filmed while people talk: whoever speaks, over the other one's shoulder. */
  private conversation(): Shot | null {
    const { player, people } = this, told = this.stories.speaker, near = (id: string) => { const n = people.npcs.get(id); return n?.body.root.visible && !n.hosted?.lie && dist(n.x, n.z, player.x, player.z) < TALK_RANGE ? n : undefined; };
    // A voice on the phone has no face: never let a passer-by stand in for whoever is speaking.
    if (told && told !== 'haidozo') this.partner = told; if (told && (!this.partner || !near(this.partner))) return null;
    if (!this.partner || !near(this.partner)) this.partner = [...people.npcs.values()].filter((n) => near(n.id)).sort((a, b) => dist(a.x, a.z, player.x, player.z) - dist(b.x, b.z, player.x, player.z))[0]?.id ?? null;
    const other = this.partner ? near(this.partner) : undefined; if (!other) return null;
    const low = other.seat ? SEATED : 0; return told === 'haidozo' && !low ? { from: other, to: { x: player.x, z: player.z, drop: 0 } } : { from: player, to: { x: other.x, z: other.z, drop: low } };
  }
  /** At the end of a chase he stays in the car and looks at whoever got out of the other one. */
  private stakeout(): Shot | null {
    const step = this.tail?.done ? this.runner.mission?.steps.find((s) => s.type === 'tail') : undefined, who = step?.type === 'tail' && step.meet?.[0], n = who && this.people.npcs.get(who); if (!n || !this.tail) return null;
    // From his far side, so that his car stands behind him.
    const { x, z } = this.tail.car.state, side = Math.atan2(n.x - x, n.z - z) + WATCH_ANGLE;
    return { from: { x: n.x + Math.sin(side) * WATCH_FROM, z: n.z + Math.cos(side) * WATCH_FROM }, to: { x: n.x, z: n.z, drop: 0 } };
  }
  /** Who he is talking with, for the camera. */
  partner: string | null = null;
  private lent = false;
  /** A little warm light on the faces of people who talk at night. */
  private lightTalk(): void {
    const { home } = this.world, shot = !this.indoors.room && this.sky.night > 0.3 && this.dialog.open && dist(this.player.x, this.player.z, ...home.spawn) > LAMP_REACH ? (this.inCar ? this.stakeout() : this.conversation()) : null;
    if (shot) { const { camera } = this.chase, { to } = shot; home.lend({ x: to.x + (camera.position.x - to.x) * 0.6, y: this.world.field.at(to.x, to.z) + 2.5, z: to.z + (camera.position.z - to.z) * 0.6 }, this.sky.night); this.lent = true; } else if (this.lent) { home.lend(null); this.lent = false; }
  }
  /** Whether the passengers are still to be picked up. */
  get awaitingPickup(): boolean { return this.runner.awaiting || (this.runner.mission?.id === 'stranded' && this.runner.targets[0] === 'fuel'); }
  private throttle() { return this.input.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']); }

  private keys() {
    const i = this.input;
    if (this.dialog.open || this.indoors.moving) return;
    if (i.hit('Escape')) { if (this.menu.open) this.closeMenu(); else this.menu.show(this.state, 1); }
    if (i.hit('KeyM')) { if (this.menu.open) this.closeMenu(); else this.menu.show(this.state, 0); }
    if (this.menu.open) return;
    if (this.phone.shooting) { if (i.hit('KeyP')) this.phone.aim(false); else if (i.hit('KeyE') || i.hit('Mouse0')) this.phone.shoot(); return; }
    if (i.hit('KeyP') && !this.brawl.active) { this.phone.view.show(); return; }
    if (i.hit('KeyF') && !this.player.down && !this.race && !this.jobs.shootout && !(this.inCar && this.runner.step?.type === 'tail')) this.driving.toggle();
    if (i.hit('KeyG')) this.hands.grab();
    if (i.hit('KeyC')) this.hands.sit();
    if (i.hit('KeyH')) this.honk();
    if (i.hit('KeyR') && this.inCar) { this.hud.toast(this.audio.radio?.turn()?.name ?? 'الراديو مسكّر'); }
    if (i.hit('KeyT') && !this.inCar) { const p = this.world.graph.snap(this.player.x, this.player.z); if (p.distance < 80) this.car.state = { x: p.x, z: p.z, heading: p.heading, vx: 0, vz: 0, steer: 0 }; else this.hud.toast('بعيد عن الشارع', 'قرّب من الشارع أول'); }
    if (i.hit('KeyE') && !this.inCar && !this.brawl.active && !this.jobs.shootout) void this.activities.spots()[0]?.run();
  }
  private honk() {
    const { x, z } = this.player; this.audio.horn(this.inCar ? HORN_PITCH / this.ride.body.half : 1);
    if (this.people.startle(x, z, HORN_HEARD) && Math.random() < 0.5) this.hud.toast('واحد في الشارع', HORN_REPLIES[Math.floor(Math.random() * HORN_REPLIES.length)]);
    if (this.goats.nearest(x, z) < HORN_HEARD) setTimeout(() => this.audio.bleat(), 700);
  }
  /** Bodies in each other's way, and landings that were too hard. */
  private shoulders(dt: number) {
    const { player } = this, free = !this.inCar && !player.down && !player.perch && !this.brawl.active && !this.jobs.shootout; this.jostle.update(dt, player, free ? player : null);
    if (player.sank > 3 && !this.inCar) this.audio.land(player.sank);
    if (!player.sprawled) return; player.sprawled = false; const a = player.heading; this.hands.drop(); void this.tumbles.fall(player.body, new THREE.Vector3(Math.sin(a) * 2.4, 0.4, Math.cos(a) * 2.4), 1.5);
  }
  /** Weather, goats and the evening game: what goes on whether or not he is there. */
  private townLife(dt: number, movers: readonly Mover[]) {
    const sky = this.skyOverride ?? holdRain(forecast(this.state.day, this.state.hour), Boolean(this.runner.mission)), flowed = this.air.flow > 0.3;
    this.air = stepAir(this.air, sky, dt);
    if (sky !== this.skyNow) { this.skyNow = sky; this.hud.toast(...SKY_NEWS[sky]); }
    if (!flowed && this.air.flow > 0.3) this.hud.toast(...WADI_NEWS);
    this.people.follow(this.state.hour, this.player); this.goats.update(dt, this.player, movers); this.kickabout.update(dt, this.people.at('pitch'), this.inCar ? null : this.player);
  }
  private simulate(dt: number) {
    const i = this.input, side = i.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    this.driving.settle(dt);
    if (this.inCar) { this.driving.simulate(dt, this.throttle(), side); return; }
    if (this.jobs.shootout || this.player.down) return;
    if (this.hands.seated) { if (side || this.throttle()) this.hands.sit(); return; }
    this.player.move(dt, side, this.throttle(), this.chase.yaw, i.down('ShiftLeft', 'ShiftRight'), i.down('Space'));
    if (this.player.speed > 0.5) { const { x, z, heading, speed } = this.player, vx = Math.sin(heading) * speed, vz = Math.cos(heading) * speed; this.driving.props.nudge(x, z, vx, vz); this.driving.props.disturb(x, z, 0.1, vx, vz); }
    for (const c of [...this.driving.standing, ...this.traffic.drivers.map((d) => d.car)]) for (const o of c.footprint) this.player.pushFrom(o.x, o.z, o.r + 0.27);
  }

  /** The clock, the story and saving go on in a room; everything in town waits. */
  private liveInside(dt: number) {
    this.runner.update(dt, { x: this.player.x, z: this.player.z, inCar: false, speed: 0, money: this.state.money, stars: 0, kind: null, at: (p) => this.world.places[p] });
    if ((this.saveClock += dt) > AUTOSAVE) { this.saveClock = 0; save(this.state); }
  }
  /** Slow-moving systems: clock, police, missions, collectibles, autosave. */
  private live(dt: number) {
    this.state = { ...this.state, hour: this.state.hour + dt * (this.hands.seated ? LOAFING : HOURS_PER_SECOND) };
    if (this.state.hour >= 24) this.state = { ...this.state, hour: this.state.hour - 24, day: this.state.day + 1 };
    if (this.indoors.room) { this.liveInside(dt); return; }
    this.watchSpeed(); this.cameras.update(dt);
    if (this.policing(dt)) return;
    this.brawl.update(dt);
    if (this.waypoint && dist(this.waypoint.x, this.waypoint.z, this.player.x, this.player.z) < ARRIVED) { this.hud.toast('وصلت', this.waypoint.name); this.waypoint = null; }
    this.runner.update(dt, { x: this.player.x, z: this.player.z, inCar: this.inCar && (!this.driving.borrowed || !this.runner.mission?.passengers), speed: this.inCar ? this.ride.speed : 0, money: this.state.money, stars: this.police.stars, kind: this.inCar ? this.ride.kind : null, at: (p) => this.world.places[p] });
    this.racing(dt);
    this.tailing(dt); this.activities.updateDelivery(dt); this.jobs.update(dt); this.outing.update(); this.stories.update(dt); this.surprises.update(dt); this.surprises.tidy();
    this.discover(); this.pots.update(dt);
    if ((this.saveClock += dt) > AUTOSAVE) { this.saveClock = 0; save(this.state); }
    this.routeClock -= dt; if (this.routeClock <= 0) this.findRoute();
  }
  private watchSpeed(): void {
    if (!this.inCar) return; const { kmh } = this.ride;
    if (kmh > this.state.stats.topKmh + 5) this.update((s) => bestStat(s, 'topKmh', Math.round(kmh)));
    if (kmh > SPEED_LIMIT && !this.police.stars && this.police.watching) { this.hud.toast('الدورية وراك!', 'الشرطة شافت سرعتك', 'bad'); this.police.report(1); }
  }
  /** Moves the police on. True when they have caught him. */
  private policing(dt: number): boolean {
    const { stars } = this.police, { x, z } = this.player, vehicle = this.inCar ? this.ride : null;
    const event = this.police.update(dt, this.sky.night, this.time, { x, z, speed: vehicle ? vehicle.speed : this.player.speed, vehicle }, vehicle?.state);
    if (event) this.phone.film(event === 'busted' ? 'busted' : 'escape');
    if (event === 'busted') { void this.onBusted(stars); return true; }
    if (event === 'escaped') {
      this.update((s) => { const next = addStat(s, 'escapes'); return stars > 3 ? addUnique(next, 'visited', 'escape-4') : next; }); this.chatter.jolt('escaped');
      this.hud.toast('ضيّعتهم!', stars > 3 ? 'أربع نجوم وطلعت منها. لا تعيدها.' : 'اختفيت بين النخيل', 'win');
    }
    return false;
  }
  private racing(dt: number): void {
    const result = this.race?.update(dt, this.sky.night); if (!result) return;
    this.stopRace(); if (this.runner.step?.type === 'race') this.happened({ type: 'race', won: result === 'won' }); else this.jobs.raceOver(result === 'won');
  }
  private discover(): void {
    for (const id of SIGHTS) {
      if (this.state.visited.includes(id) || dist(this.player.x, this.player.z, ...this.world.places[id]) >= DISCOVERS) continue;
      this.update((s) => addUnique(s, 'visited', id)); this.hud.toast('مكان جديد', PLACE_NAMES[id]);
    }
  }
  /** The line on the map: the way to the goal, or the way the followed car took. */
  private findRoute(): void {
    this.routeClock = this.tail ? 0.4 : 1.5; const t = this.nearestTarget();
    this.route = this.tail && !this.tail.done ? this.tail.trail : t ? this.world.graph.route([this.player.x, this.player.z], t) : [];
  }
  /** Everything the present task is about; `guidance` adds the detours. */
  targets(): { x: number; z: number; name: string }[] {
    const d = this.activities.delivery;
    if (d) return [d];
    if (this.jobs.targets) return this.jobs.targets;
    if (this.race) { const [x, z] = this.race.target; return [{ x, z, name: 'نقطة السباق' }]; }
    const ids = this.runner.targets, step = this.runner.step;
    if (step?.type === 'tail') return this.tail ? [{ x: this.tail.car.state.x, z: this.tail.car.state.z, name: 'السيارة البيضا' }] : [];
    if (step?.type === 'enter') { const { outside } = this.world.rooms[step.room]; return [{ ...outside, name: this.world.rooms[step.room].name }]; }
    if (step?.type === 'fight') { const n = this.people.npcs.get(step.rowdy); return n ? [{ x: n.x, z: n.z, name: 'صاحب الهوشة' }] : []; }
    if (step?.type === 'borrow') return this.world.parked.filter((p) => p.kind === step.kind).sort((a, b) => dist(a.x, a.z, this.player.x, this.player.z) - dist(b.x, b.z, this.player.x, this.player.z)).slice(0, 1).map((p) => ({ x: p.x, z: p.z, name: VEHICLE_NAMES[p.kind] }));
    if (step?.type === 'throw' || step?.type === 'topple') return [{ x: MEET[0], z: MEET[1], name: 'ساحة الشباب' }];
    if (this.runner.mission) return ids.map((id) => ({ x: this.world.places[id][0], z: this.world.places[id][1], name: PLACE_NAMES[id] }));
    if (this.waypoint) return [this.waypoint];
    return MISSIONS[this.state.mission] ? [{ x: this.missionSpot[0], z: this.missionSpot[1], name: 'ابدا المهمة' }] : [];
  }
  /** Something else has the screen. */
  /** Back from a break he may have forgotten what he was doing. */
  private closeMenu(): void { this.menu.hide(); this.hud.recall(); }
  get quiet(): boolean { return this.dialog.open || this.menu.open || this.phone.open || this.pleading.active; }
  private nearestTarget(): Vec2 | null { const t = this.guidance.aims()[0]; return t && !this.indoors.room && dist(t.x, t.z, this.player.x, this.player.z) > 30 ? [t.x, t.z] : null; }

  /** What the thumbs can do right now, or nothing while a menu or a talk has the screen. */
  private around(act: boolean, nearCar: boolean): Around | null {
    if (this.phone.shooting) return { scene: 'camera', act, nearCar, lift: false, sit: false };
    if (!this.playing || this.dialog.open || this.menu.open || this.phone.open || this.pleading.active || this.indoors.moving) return null;
    const hint = this.hands.prompt() ?? '';
    return { scene: this.brawl.active ? 'fight' : this.jobs.shootout ? 'kick' : this.inCar ? 'car' : 'foot', act, nearCar, lift: hint.includes(this.input.name('G')), sit: hint.includes(this.input.name('C')) };
  }
  private present(dt: number) {
    this.effects.update(dt); if (!this.playing) return;
    const { quiet, input } = this, away = this.inCar || this.pleading.active || this.dialog.open || Boolean(this.jobs.shootout), spot = away || this.brawl.active ? undefined : this.activities.spots()[0], nearCar = away ? null : this.driving.nearest();
    this.touchPad.update(this.around(Boolean(spot), Boolean(nearCar)));
    const { task, marker } = this.guidance.update(dt, this.time, quiet), { bout } = this.brawl, { pursuit } = this.police;
    this.hud.render({
      dt, state: this.state, sky: SKY_NAMES[this.skyNow], stars: this.police.stars, kmh: this.inCar ? this.ride.kmh : null, task, marker, drift: this.drift.current, meter: this.meter(),
      caption: quiet ? null : this.chatter.caption, hint: quiet ? null : this.hint(dt, spot ? 1 : 0, Boolean(nearCar && 'car' in nearCar && nearCar.car === this.car)),
      timeLeft: this.activities.delivery?.left ?? this.jobs.left ?? this.surprises.left ?? this.runner.timeLeft, hidden: pursuit.searching ? pursuit.cooled : null,
      fight: bout ? { name: bout.name, you: bout.fight.playerHealth, foe: bout.fight.foeHealth } : null,
      prompt: spot ? `${input.name('E')} · ${spot.label}` : nearCar ? `${input.name('F')} · ${this.driving.label(nearCar)}` : this.pleading.active || this.dialog.open ? null : this.hands.prompt(),
    });
    this.drawMap();
  }
  /** The bar under the task: what is being carried, chased, wrecked or won. */
  private meter(): HudFrame['meter'] {
    const { runner: r, race, tail } = this, { step } = r;
    if (step?.type === 'goto' && step.careful) return { label: step.careful, value: 1 - r.damage / 100 };
    if (race) return { label: race.lead > 0 ? `${NAMES[race.rival]} قدّامك` : 'أنت قدّام', value: Math.max(0.04, Math.min(1, 0.5 - race.lead / 160)) };
    if (step?.type === 'tail' && tail) return tail.meter;
    if (step?.type === 'topple') return { label: 'الكركبة', value: r.toppled / step.count };
    if (step?.type === 'drift') return { label: 'التفحيط', value: Math.min(1, r.drift / step.points) };
    return this.jobs.meter ?? this.surprises.meter;
  }
  private blips(): Blip[] {
    const targets = this.indoors.room ? [] : this.guidance.aims(), flash = Math.sin(this.time * 12) > 0 ? '#ff3b3b' : '#3b7bff', { mark } = this.surprises;
    return [
      ...targets.map((t) => ({ x: t.x, z: t.z, color: '#ff4f8b', label: t.name, edge: true })),
      ...(this.police.stars ? this.police.active : []).map((c) => ({ x: c.state.x, z: c.state.z, color: flash })),
      ...(this.inCar ? this.cameras.near() : []).map((r) => ({ x: r.x, z: r.z, color: '#ffd23f' })),
      ...(mark ? [{ x: mark.x, z: mark.z, color: '#7fe0c3', label: 'موه صاير هناك؟' }] : []),
      ...(!this.inCar || this.driving.borrowed ? [{ x: this.car.state.x, z: this.car.state.z, color: '#c4202f', edge: true }] : []),
    ];
  }
  /** The round map in the corner, or the whole town in the menu. */
  private drawMap(): void {
    const { x, z } = this.indoors.townSpot, { heading } = this.inCar ? this.ride.state : this.player, { pursuit } = this.police, blips = this.blips();
    if (this.menu.open) {
      const named = (Object.keys(PLACE_NAMES) as PlaceId[]).map((id) => ({ x: this.world.places[id][0], z: this.world.places[id][1], color: '#ffb469', label: PLACE_NAMES[id] }));
      this.mapView.drawFull(x, z, heading, [...named, ...blips.filter((b) => !b.label)], this.route); return;
    }
    this.mapView.drawRadar(x, z, this.chase.yaw, heading, blips, this.route, this.inCar ? 1.35 : 2.1, this.police.stars ? { ...pursuit.lastSeen, r: pursuit.radius, hot: !pursuit.searching } : null);
  }
}
