import * as THREE from 'three';
import { clamp, dist, wrapAngle, type Vec2 } from '../core/math';
import { arabicNumber } from '../ui/dom';
import { PLACE_NAMES } from '../world/createWorld';
import { GOAL_HEIGHT, GOAL_WIDTH, GOALS } from '../world/pitch';
import { RAMPS } from '../world/ramps';
import type { Game } from './game';
import { Haul, HAULS, haulPay, type HaulId } from './haul';
import type { PlaceId } from './missions';
import type { Npc } from './people';
import { newPhotos, PHOTO_PRIZE } from './photoContest';
import { KICKS, Shootout, TO_WIN, type Kick } from './shootout';
import { addStat, addUnique, applyReward, bestStat } from './state';

export interface Target { x: number; z: number; name: string }
export interface Track { id: string; name: string; places: PlaceId[]; pace: number; prize: number; /** Winning it wins the rival's car, once every other race is won. */ key?: true }
/** Mazen's races all start from the fuel station. */
export const TRACKS: readonly Track[] = [
  { id: 'campus', name: 'المحطة إلى الجامعة', places: ['gate', 'lecture'], pace: 13.6, prize: 6 },
  { id: 'old', name: 'المحطة إلى الحصن', places: ['karak', 'castle'], pace: 16, prize: 9 },
  { id: 'jebel', name: 'المحطة إلى طريق الجبل', places: ['bus', 'mountain'], pace: 17.5, prize: 13 },
  { id: 'key', name: 'سباق المفتاح', places: ['karak', 'castle', 'bus'], pace: 18.5, prize: 5, key: true },
];
/** Mazen only bets his car against somebody who has won all the other races. */
export const keyReady = (visited: readonly string[]): boolean => TRACKS.every((t) => t.key || visited.includes(`race:${t.id}`));
export const ENTRY = 2;
const PICK_UP = 9, WAITING = 100, TAXI_SPEED = 10, TAXI_SLACK = 30, BUMP = 6, SPOT = 11, SEES = 90, IN_PICTURE = 0.6, CLOSE = 14, GOAT_NEAR = 9, WADI_NEAR = 70;
/** A ride pays by distance, and the tip melts with every bump. */
export const fare = (metres: number, comfort: number): number => Math.round((1.2 + metres / 550 + (clamp(comfort, 0, 100) / 100) * 1.5) * 10) / 10;

const HAIL = ['من زمان وأنا واقف. حتى ظلي مشى عني.', 'الإيكو تكسي الحين؟ الله يرحم الذوق.', 'سوق على مهلك، شايل بيض.', 'لا تكلمني، أنا أمثّل إني في تكسي غالي.'];
const CHAT = ['هذا الصوت من السيارة ولا منك؟', 'ولد عمي عنده نفس السيارة. باعها وصار سعيد.', 'لف يمين. لا، يميني أنا.', 'أعرف طريق مختصر، بس أنساه كل مرة.', 'المكيف شغّال؟ أها، هذا الشباك.'];
const THANKS = ['الله يعطيك العافية. ريولي ترجف بس وصلت.', 'خمس نجوم. أربع للسواقة وواحدة للشجاعة.', 'بحكي عيالي عن هذا المشوار.'];
const KICK_WORDS: Record<Kick, readonly [string, string]> = { goal: ['قووول!', 'والشبك يسأل: موه صار؟'], saved: ['صدّها!', 'والحارس مغمض عيونه أصلًا'], wide: ['برّع!', 'الكرة الحين في مزرعة نخيل'] };
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

interface Ride { npc: Npc; from: Vec2; to: Target; metres: number; left: number; aboard: boolean; comfort: number; chatIn: number }

/** Work and fun outside the story: taxi rides, races, penalties, the photo contest and jumps. */
export class Jobs {
  ride: Ride | null = null;
  shootout: Shootout | null = null;
  haul: Haul | null = null;
  private track: Track | null = null;
  readonly keeper: Npc;
  /** Shows where the ball will go. */
  private readonly mark = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 24), new THREE.MeshBasicMaterial({ color: '#ff4f8b' }));
  private readonly goal = GOALS[1];
  constructor(private readonly g: Game) {
    const [x, z] = this.onLine(0); this.mark.visible = false; g.addToScene(this.mark);
    this.keeper = g.people.join('keeper', { face: 'calm', outfit: 'kurta', headgear: 'cap', robe: '#3f8f3a', accent: '#f4f2ec', skin: '#a9714f', width: 1.2, beard: 'short' }, x, z, this.goal.shoot + Math.PI);
  }
  get busy(): boolean { return Boolean(this.ride || this.haul || this.shootout || this.g.race || this.g.activities.delivery); }
  get targets(): Target[] | null { if (this.haul) return this.haul.next ? [this.haul.next] : this.vehicles(this.haul.id); const r = this.ride; return r ? [r.aboard ? r.to : { x: r.from[0], z: r.from[1], name: 'الراكب' }] : null; }
  get objective(): string | null {
    if (this.shootout) return `${this.g.input.name('E')} تصوّت. ضربة ${arabicNumber(Math.min(KICKS, this.shootout.results.length + 1))} من ${arabicNumber(KICKS)} · قول: ${arabicNumber(this.shootout.goals)}`;
    if (this.haul) return this.haul.next ? `${this.haul.id === 'water' ? 'وصّل الماي' : 'وصّل الكرك'}: ${this.haul.next.name} (${arabicNumber(this.haul.at + 1)}/${arabicNumber(this.haul.stops.length)})` : this.haul.id === 'water' ? 'دوّر تنكر ماي' : 'دوّر دباب توصيل';
    if (this.track) return `سباق: ${this.track.name}`;
    return this.ride ? (this.ride.aboard ? `وصّل الراكب: ${this.ride.to.name}` : 'روح خذ الراكب') : null;
  }
  get left(): number | null { return this.ride?.left ?? (this.haul?.next ? this.haul.left : null); }
  get meter(): { label: string; value: number } | null {
    if (this.shootout) return { label: 'يسار القول ... يمين القول', value: clamp((1.12 - this.shootout.aim) / 2.24, 0, 1) };
    if (this.haul?.next) return { label: this.haul.id === 'water' ? 'الماي الباقي' : 'الكرك الباقي', value: this.haul.load / 100 };
    return this.ride?.aboard ? { label: 'راحة الراكب', value: this.ride.comfort / 100 } : null;
  }

  update(dt: number): void { this.drive(dt); this.carry(dt); this.play(dt); }
  /** Work stops when a mission starts. */
  drop(): void { if (this.ride && !this.ride.aboard) this.ride.npc.haunt = undefined; this.ride = null; this.haul = null; this.track = null; this.endShootout(); }

  // ---- taxi ----
  startTaxi(): void {
    const { g } = this, { graph, places } = g.world;
    if (g.runner.mission || this.busy) { g.hud.toast('مشغول', 'خلّص اللي في يدك أول'); return; }
    const spots = g.world.map.places.map((p) => graph.snap(p.x, p.z)).filter((s) => { const d = dist(s.x, s.z, g.player.x, g.player.z); return s.distance < 60 && d > 90 && d < 600; });
    if (!spots.length) { g.hud.toast('ما في ركاب هنا', 'قرّب من البلاد شوي'); return; }
    const s = pick(spots), side: Vec2 = [s.x + Math.cos(s.heading) * 4.2, s.z - Math.sin(s.heading) * 4.2], far = (Object.keys(PLACE_NAMES) as PlaceId[]).filter((id) => dist(...places[id], s.x, s.z) > 450), id = pick(far);
    const metres = graph.route([s.x, s.z], [...places[id]]).reduce((sum, p, i, all) => (i ? sum + dist(...p, ...all[i - 1]) : 0), 0);
    this.ride = { npc: g.people.stranger(...side, s.heading), from: [s.x, s.z], to: { x: places[id][0], z: places[id][1], name: PLACE_NAMES[id] }, metres, left: WAITING, aboard: false, comfort: 100, chatIn: 14 };
    g.hud.toast('وصّلني', 'واحد يبغى تكسي. ما اشترط أي تكسي.');
  }
  private drive(dt: number) {
    const r = this.ride, { g } = this; if (!r) return;
    r.left -= dt;
    if (r.left <= 0) { this.ride = null; g.audio.fail(); if (r.aboard) this.letOut(r); g.hud.toast('الراكب زعل', r.aboard ? 'نزل وقال المشي أسرع' : 'ركب مع حمار جارهم', 'bad'); return; }
    if (!g.inCar || g.ride.speed > 3) { this.chat(r, dt); return; }
    const goal = r.aboard ? r.to : { x: r.from[0], z: r.from[1] };
    if (dist(goal.x, goal.z, g.player.x, g.player.z) > PICK_UP) return;
    if (!r.aboard) { Object.assign(r, { aboard: true, left: r.metres / TAXI_SPEED + TAXI_SLACK }); r.npc.haunt = null; g.audio.door(); g.hud.toast(r.to.name, pick(HAIL)); return; }
    const pay = fare(r.metres, r.comfort); this.ride = null; this.letOut(r); g.audio.fanfare();
    g.update((s) => addStat(applyReward(s, { money: pay, rep: r.comfort > 60 ? 2 : 0 }), 'fares')); g.hud.toast(`وصل الراكب · +${arabicNumber(pay, 1)} ر.ع`, r.comfort > 40 ? pick(THANKS) : 'نزل وباس الأرض.', 'win');
  }
  private chat(r: Ride, dt: number) { if (r.aboard && (r.chatIn -= dt) <= 0) { r.chatIn = 22; this.g.hud.toast('الراكب', pick(CHAT)); } }
  private letOut(r: Ride) { const { g } = this, h = g.ride.state.heading; g.people.stranger(g.player.x + Math.cos(h) * 2.4, g.player.z - Math.sin(h) * 2.4, h); g.audio.door(); }
  bump(impact: number): void { this.haul?.bump(impact); const r = this.ride; if (r?.aboard && impact > 2.5) r.comfort = Math.max(0, r.comfort - impact * BUMP); }

  // ---- karak by motorcycle, water by lorry ----
  startHaul(id: HaulId): void {
    const { g } = this, rules = HAULS[id], { graph } = g.world;
    if (g.runner.mission || this.busy) { g.hud.toast('مشغول', 'خلّص اللي في يدك أول'); return; }
    const from = this.vehicles(id)[0]; if (!from) { g.hud.toast(id === 'water' ? 'ما في تنكر فاضي' : 'ما في دباب فاضي', 'جرّب بعد شوي'); return; }
    const spots = g.world.map.places.filter((p) => /[؀-ۿ]/.test(p.n) && p.k !== 'place_of_worship').map((p) => ({ name: p.n, s: graph.snap(p.x, p.z) })).filter(({ s }) => s.distance < 60 && graph.nodes.some((n) => n.major && dist(n.x, n.z, s.x, s.z) < 40));
    const stops: Target[] = []; let metres = 0, x = from.x, z = from.z;
    for (let i = 0; i < rules.stops; i++) {
      const near = spots.filter(({ name, s }) => { const d = dist(s.x, s.z, x, z); return d > 260 && d < 1100 && !stops.some((t) => t.name === name); }); if (!near.length) break;
      const { name, s } = pick(near); metres += graph.route([x, z], [s.x, s.z]).reduce((sum, p, k, all) => (k ? sum + dist(...p, ...all[k - 1]) : 0), 0); stops.push({ x: s.x, z: s.z, name }); ({ x, z } = s);
    }
    if (!stops.length) { g.hud.toast('ما في طلبات', 'الناس كلها نايمة'); return; }
    this.haul = new Haul(id, stops, metres); g.hud.toast(id === 'water' ? 'توصيل ماي' : 'كرك بالدباب', id === 'water' ? 'خذ التنكر. البريك القوي يسقي الشارع بدل البيت.' : 'الكرك ورا في الصندوق. كل مطب ينقص كوب.');
  }
  /** Lorries or motorcycles that could be taken, nearest first. */
  private vehicles(id: HaulId): Target[] {
    const { g } = this, { kind } = HAULS[id], { x, z } = g.player;
    return [...g.world.parked.filter((p) => p.kind === kind), ...g.driving.standing.filter((c) => c.kind === kind).map((c) => c.state)].map((p) => ({ x: p.x, z: p.z, name: kind === 'tanker' ? 'التنكر' : 'الدباب' })).sort((a, b) => dist(a.x, a.z, x, z) - dist(b.x, b.z, x, z)).slice(0, 1);
  }
  private carry(dt: number) {
    const h = this.haul, { g } = this; if (!h) return;
    if (!h.next) { if (g.inCar && g.ride.kind === h.rules.kind) { h.begin(); g.audio.blip(); g.hud.toast(h.stops[0].name, h.id === 'water' ? 'الخزان مليان. سوق كأن جدتك راكبة ورا.' : 'الأكواب مرتبة. الحين دورك تخرّبها.'); } return; }
    h.left -= dt;
    if (h.left <= 0 || h.load <= 0) { this.haul = null; g.audio.fail(); g.hud.toast(h.load <= 0 ? 'ما بقى شي توصّله' : 'تأخرت', h.load <= 0 ? (h.id === 'water' ? 'الشارع ارتوى. الزبون لا.' : 'الدباب شرب الكرك كله') : 'الزبون طلب من واحد ثاني', 'bad'); return; }
    if (!g.inCar || g.ride.kind !== h.rules.kind || g.ride.speed > 3 || dist(h.next.x, h.next.z, g.player.x, g.player.z) > PICK_UP + 3) return;
    h.at++; if (h.next) { g.audio.blip(); g.hud.toast('وصل الطلب', `باقي: ${h.next.name}`); return; }
    const pay = haulPay(h.metres, h.load, h.rules); this.haul = null; g.audio.fanfare();
    g.update((s) => addStat(addUnique(applyReward(s, { money: pay, rep: h.load > 70 ? 2 : 1 }), 'visited', `haul:${h.id}`), 'deliveries')); g.hud.toast(`خلصت الطلبات · +${arabicNumber(pay, 1)} ر.ع`, h.load > 70 ? 'ما نقص شي. الزبون شك فيك.' : 'وصل نصه. النص الثاني في الشارع.', 'win');
  }

  // ---- races ----
  async challenge(): Promise<void> {
    const { g } = this;
    if (g.runner.mission || this.busy) { g.hud.toast('مشغول', 'خلّص اللي في يدك أول'); return; }
    const tracks = TRACKS.filter((t) => !t.key || !g.state.garage.includes('muscle')), ready = keyReady(g.state.visited);
    const i = await g.dialog.choose('مازن تيربو', `ترجع؟ حلو، محتاج فلوس بترول. الدخول ${arabicNumber(ENTRY)} ريال.`, tracks.map((t) => ({ label: t.name, note: !t.key ? `${arabicNumber(t.prize)} ر.ع` : ready ? 'الفايز ياخذ المتحدّي' : 'افوز بالثلاثة أول', disabled: g.state.money < ENTRY || Boolean(t.key && !ready) })));
    if (i < 0) return;
    if (dist(g.car.state.x, g.car.state.z, g.player.x, g.player.z) > 60) { g.hud.toast('وين السيارة؟', 'مازن ما يسابق المشاة. مرة وحدة وخسر.'); return; }
    this.track = tracks[i]; g.update((s) => applyReward(s, { money: -ENTRY })); g.board(); g.startRace(this.track.places, this.track.pace);
  }
  raceOver(won: boolean): void {
    const { g, track } = this; this.track = null; if (!track) return;
    if (!won) { g.audio.fail(); g.hud.toast('سبقك مازن', 'ويصوّر ستوري الحين', 'bad'); return; }
    if (track.key) { g.update((s) => addUnique(s, 'garage', 'muscle')); g.driving.keepPrize(); g.hud.announce('المتحدّي صار لك', 'مازن رمى المفتاح وراح يكلم أبوه عن الباص. السيارة عند السكن.', 'win'); }
    g.audio.fanfare(); g.update((s) => addUnique(applyReward(s, { money: track.prize, rep: 3 }), 'visited', `race:${track.id}`)); g.hud.toast(`فزت بالسباق · +${arabicNumber(track.prize)} ر.ع`, 'مازن يقول المكينة كانت راقدة', 'win');
  }

  // ---- penalties ----
  /** A point on the goal line; -1 and 1 are the posts. */
  private onLine(aim: number, out = 0.5): [number, number] { const { x, z, shoot } = this.goal, u = (aim * GOAL_WIDTH) / 2; return [x + Math.cos(shoot) * u - Math.sin(shoot) * out, z - Math.sin(shoot) * u - Math.cos(shoot) * out]; }
  startShootout(): void {
    if (this.g.runner.mission || this.busy) { this.g.hud.toast('مشغول', 'خلّص اللي في يدك أول'); return; } this.kickOff();
  }
  /** Where friends stand to watch: behind the ball, a little to the side. */
  sideline(i: number): { x: number; z: number; heading: number } { const [x, z] = this.onLine(0.75 + i * 0.35, SPOT + 1.6); return { x, z, heading: this.goal.shoot }; }
  /** The first of five kicks, for fun or for a mission. */
  kickOff(): void {
    const { g, goal } = this; this.shootout = new Shootout(); this.keeper.busy = true; const [x, z] = this.onLine(-0.42, SPOT + 1.3); g.player.teleport(x, z, goal.shoot); g.chase.snap(x, z, goal.shoot);
    g.hud.toast('ضربات جزاء', `سجّل ${arabicNumber(TO_WIN)} من ${arabicNumber(KICKS)}. الحارس خباز، يده طويلة.`);
  }
  private play(dt: number) {
    const s = this.shootout, { g } = this; if (!s) return;
    const i = g.input, flying = s.flight > 0 && s.flight < 1, result = s.update(dt, i.hit('KeyE') || i.hit('Space') || i.hit('Mouse0'));
    const [kx, kz] = this.onLine(s.keeper), [bx, bz] = this.onLine(s.aim * s.flight, SPOT * (1 - s.flight)), high = GOAL_HEIGHT * 0.3 * Math.sin(s.flight * 2.2);
    Object.assign(this.keeper, { x: kx, z: kz, heading: this.goal.shoot + Math.PI, walking: flying ? 3 : 0 }); g.kickabout.held = { x: bx, z: bz, y: high }; g.chase.yaw = this.goal.shoot; g.chase.pitch = 0.36;
    const [mx, mz] = this.onLine(s.aim, 0.1); this.mark.visible = s.aiming; this.mark.position.set(mx, g.world.field.at(mx, mz) + 0.75, mz); this.mark.rotation.y = this.goal.shoot;
    g.player.heading = this.goal.shoot; if (!flying && s.flight > 0 && !result) return;
    if (result) { g.audio.punch(0.5); if (result === 'goal') g.audio.fanfare(); else g.audio.fail(); g.hud.toast(...KICK_WORDS[result], result === 'goal' ? 'win' : 'bad'); }
    if (s.over) this.finishShootout(s);
  }
  private finishShootout(s: Shootout) {
    const { g } = this, won = s.goals >= TO_WIN; this.endShootout(); if (g.runner.step?.type === 'penalties') { if (won) g.update((st) => addStat(st, 'shootouts')); g.happened({ type: 'penalties', won }); return; }
    if (won) g.update((st) => addStat(applyReward(st, { money: 2, rep: 2 }), 'shootouts'));
    g.hud.toast(won ? 'كسبت التحدي · +٢ ر.ع' : 'الحارس كسب', won ? 'الحارس يقول الشمس. الشمس وراه.' : 'ويوزع خبز على الجمهور', won ? 'win' : 'bad');
  }
  endShootout() { if (!this.shootout) return; this.shootout = null; this.mark.visible = false; this.keeper.busy = false; this.keeper.walking = 0; [this.keeper.x, this.keeper.z] = this.onLine(0); this.g.kickabout.held = null; }

  // ---- photo contest and jumps ----
  photo(): void {
    const { g } = this, { x, z } = g.player, wadi = g.world.map.wadi.some((l) => l.some((p) => dist(p[0], p[1], x, z) < WADI_NEAR));
    const sees = (id: PlaceId) => { const [px, pz] = g.world.places[id], d = dist(px, pz, x, z); return d < CLOSE || (d < SEES && Math.abs(wrapAngle(Math.atan2(px - x, pz - z) - g.chase.yaw)) < IN_PICTURE); };
    for (const t of newPhotos(g.state, { hour: g.state.hour, flow: g.air.flow, sees, goat: g.goats.nearest(x, z) < GOAT_NEAR, wadi })) {
      g.update((s) => addUnique(applyReward(s, { money: PHOTO_PRIZE, rep: 2 }), 'visited', `photo:${t.id}`)); g.audio.fanfare(); g.hud.toast(`مسابقة التصوير: ${t.title}`, `اللجنة عجبتها. +${arabicNumber(PHOTO_PRIZE)} ر.ع`, 'win');
    }
  }
  jumped(metres: number): void {
    const { g } = this, { x, z } = g.player, near = RAMPS.map((r, i) => ({ i, r, d: dist(r.x, r.z, x, z) })).sort((a, b) => a.d - b.d)[0], first = !g.state.visited.includes(`jump:${near.i}`), m = Math.round(metres);
    g.phone.film('jump'); g.update((s) => bestStat(first ? addUnique(applyReward(s, { money: 3, rep: 2 }), 'visited', `jump:${near.i}`) : s, 'bestJump', m));
    g.hud.toast(`${near.r.name}: ${arabicNumber(m)} متر`, first ? 'أول مرة هنا! +٣ ر.ع' : 'المساعدين يطلبون إجازة', 'win');
  }
}
