import { lightStrips } from '../world/specials';
import * as THREE from 'three';
import { WETNESS } from '../world/wet';
import { rampAt } from '../world/ramps';
import { wetGrip } from './weather';
import { clamp, dist } from '../core/math';
import { Car } from '../entities/car';
import type { VehicleKind } from '../entities/carModel';
import { collide } from '../entities/crash';
import { canReachRoad } from '../world/escape';
import { isBike, VEHICLE_NAMES } from '../entities/vehicleKinds';
import type { CarSpec } from '../entities/carPhysics';
import { arabicNumber } from '../ui/dom';
import type { ParkedCar } from '../world/town';
import type { Game } from './game';
import { Knockables } from './knock';
import { Skids } from './skids';
import { addStat, bestStat, carSpec, type GameState } from './state';

/** Wetness at which tyres throw water, and the hit in m/s that strikes sparks. */
const WET_ROAD = 0.3, SPARKS = 4.5;
/** How each kind of borrowed car drives. The Echo has its own numbers, which the workshop improves. */
export const BORROWED: Record<VehicleKind, CarSpec> = {
  saloon: { power: 6.4, topSpeed: 40, grip: 6, brake: 11.5 }, echo: { power: 5.4, topSpeed: 36, grip: 5.8, brake: 11 }, suv: { power: 6.1, topSpeed: 39, grip: 5.3, brake: 11 }, patrol: { power: 6, topSpeed: 36, grip: 5.1, brake: 10.5 }, royal: { power: 7.2, topSpeed: 45, grip: 6, brake: 12 },
  pickup: { power: 5.9, topSpeed: 37, grip: 4.7, brake: 10 }, van: { power: 4.5, topSpeed: 31, grip: 4.3, brake: 9 },
  muscle: { power: 10.5, topSpeed: 56, grip: 5.7, brake: 12, wild: 0.9 }, fastback: { power: 9.8, topSpeed: 58, grip: 6.1, brake: 12.5, wild: 0.7 },
  bike: { power: 6.6, topSpeed: 27, grip: 6.6, brake: 10 }, sportbike: { power: 11.5, topSpeed: 60, grip: 6.8, brake: 12.5 },
  tanker: { power: 2.7, topSpeed: 22, grip: 3.7, brake: 5 }, tipper: { power: 2.6, topSpeed: 23, grip: 3.6, brake: 4.8 },
};
/** Grip and pull left on sand. The tall cars cope better. */
export const OFF_ROAD: Record<VehicleKind, number> = { saloon: 0.72, echo: 0.72, suv: 0.95, patrol: 0.98, royal: 0.68, pickup: 0.92, van: 0.66, muscle: 0.55, fastback: 0.58, bike: 0.8, sportbike: 0.5, tanker: 0.7, tipper: 0.78 };
/** Up to TOUGH a knock only looks bad. A complete wreck keeps WRECK_POWER, enough to finish any mission. */
const TOUGH = 40, WRECK_POWER = 0.94;
/** The most damage the car starts a mission with: the homies patch it up first. */
export const PATCHED = 30;
export const roadSpec = (spec: CarSpec, kind: VehicleKind, onTarmac: boolean, damage: number): CarSpec => {
  const ground = onTarmac ? 1 : OFF_ROAD[kind], health = 1 - (1 - WRECK_POWER) * clamp((damage - TOUGH) / (100 - TOUGH), 0, 1);
  return { ...spec, grip: spec.grip * ground, power: spec.power * (0.5 + 0.5 * ground) * health, topSpeed: spec.topSpeed * (0.45 + 0.55 * ground) * (0.5 + 0.5 * health) };
};

const REACH = 3.6, KEPT = 4, WITNESS = 26, SMOKING = 62, RAMMING = 9, WADING = 0.45, NOISY_CRASH = 5, CRASH_HEARD = 24, CLIP_CRASH = 11, CLIP_DRIFT = 220, SKID_SLIP = 0.17, HIT_SPEED = 2.4, STUNNING = 3, THROWN = 7.5, TOO_FAR = 16, LAMP_KNOCK = 4, STEP_OUT = 0.95;
const COMPLAINTS = ['السيارة عليها أقساط يا ظالم!', 'باقي لي أربع سنين وأخلص قسطها!', 'خذها، بس الهندبريك ما يمسك.', 'الأغراض اللي ورا حق الوالدة، لا تلعب فيهن!', 'بترولها خالص أصلًا. موفق.', 'ولد عمي في المرور، بتصل عليه الحين!', 'طيب خلني آخذ نظارتي!'] as const;
const FALLS = ['الخوذة سليمة. الكرامة تحت الصيانة.', 'القاع حضنك قبل ما تحضنك المخدة.', 'واحد صوّر، واثنين ضحكوا، ومحد ساعد.', 'الدباب وقف. أنت لا.'] as const;
const LAMPS = ['كان واقف هنا من سنة ٩٢. كان.', 'البلدية بتحسبه عليك، بالقسط.', 'الحارة أظلمت. القمر يقوم بالواجب.'] as const;
const NEAR_MISSES = ['يا ساتر! شوف قدامك!', 'رخصتك من وين؟', 'كنت بموت وأنا ما تعشيت!', 'هذا شارع، ما بلايستيشن!'] as const;

export type Candidate = { car: Car; from: 'own' | 'left' | 'prize' | 'traffic' } | { parked: ParkedCar; from: 'parked' };

/** Shorter hops are not worth talking about. */
const REAL_JUMP = 5;
/** Everything about being behind a wheel: which car, how it grips, and what it leaves behind. */
const SORE = 240;
export class Driving {
  /** The car Haidozo drives now or drove last. */
  ride: Car;
  readonly left: Car[] = [];
  /** Won from Mazen, and his to keep. */
  prize: Car | null = null;
  readonly skids: Skids;
  readonly props: Knockables;
  private jumps = 0;
  private dustClock = 0;

  constructor(private readonly g: Game) {
    const { world } = g, height = (x: number, z: number) => world.field.at(x, z);
    this.ride = g.car; this.skids = new Skids(height); this.props = new Knockables(world.loose, height);
  }
  /** Cars nobody drives that belong to this story: the Echo and whatever was borrowed. */
  get standing(): Car[] { return [this.g.car, ...(this.prize ? [this.prize] : []), ...this.left].filter((c) => !(this.g.inCar && c === this.ride)); }
  get borrowed(): boolean { return this.ride !== this.g.car; }

  /** Puts the won car outside the hostel. */
  keepPrize(): void {
    const { g } = this, at = g.world.prizeSpot; if (!at) return;
    if (!this.prize) { this.prize = new Car({ color: '#e2a615', kind: 'muscle', plate: '١ حيدوزو', close: true }, 0, 0, 0, g.world.field, g.world.collision); g.addToScene(this.prize.model.root); }
    if (!(g.inCar && this.ride === this.prize)) this.prize.state = { x: at.x, z: at.z, heading: at.yaw, vx: 0, vz: 0, steer: 0 };
  }

  nearest(): Candidate | null {
    const { g } = this, { x, z } = g.player, reach = (c: { x: number; z: number }) => dist(x, z, c.x, c.z); let best: Candidate | null = null, near = REACH;
    const offer = (d: number, c: Candidate) => { if (d < near) { near = d; best = c; } };
    offer(reach(g.car.state) - 0.6, { car: g.car, from: 'own' });
    if (this.prize) offer(reach(this.prize.state) - 0.6, { car: this.prize, from: 'prize' });
    for (const car of this.left) offer(reach(car.state), { car, from: 'left' });
    for (const d of g.traffic.drivers) if (d.car.speed < 9) offer(reach(d.car.state) - (d.car.body.half - 2.3), { car: d.car, from: 'traffic' });
    for (const parked of g.world.parked) offer(reach(parked), { parked, from: 'parked' });
    return best;
  }
  label(c: Candidate): string {
    const name = VEHICLE_NAMES[c.from === 'parked' ? c.parked.kind : c.car.kind];
    if (c.from === 'parked' && c.parked.friend) return 'خذ دباب عريس الجنة';
    return c.from === 'own' ? 'اركب الإيكو' : c.from === 'prize' ? `اركب ${name}` : c.from === 'traffic' ? `استلف ${name} من راعيه` : c.from === 'left' ? `ارجع إلى ${name}` : `استلف ${name}`;
  }

  toggle(): void {
    const { g } = this;
    if (g.inCar) { this.leave(); return; }
    const c = this.nearest(); if (!c) return;
    if (c.from === 'parked') this.takeParked(c.parked); else { if (c.from === 'traffic') this.takeFromDriver(c.car); this.ride = c.car; }
    this.settleIn(); g.inCar = true; g.player.body.root.visible = false; g.audio.door();
    if (this.borrowed && g.runner.mission?.passengers) g.hud.toast('الشباب ما يركبون إلا الإيكو', 'يقولون ريحتها تعودوا عليها');
    if (c.from === 'parked' || c.from === 'traffic') { g.update((s) => addStat(s, 'borrowed')); g.phone.film('borrowed'); }
  }
  /** Moves the headlights and Haidozo himself into whatever he drives now. */
  settleIn(): void {
    const { g, ride } = this, { lights } = g.car.model; if (lights) { ride.model.root.add(lights); lights.position.z = ride.body.half - 2.3; }
    ride.model.seat().add(g.driver.root); g.driver.ride(isBike(ride.kind));
  }
  /** Puts somebody else's car on the road. */
  stand(car: Car): void { this.g.addToScene(car.model.root); this.keep(car); }
  private keep(car: Car) {
    this.left.push(car); if (this.left.length <= KEPT) return;
    // The one that a mission needs stays, however far away it is.
    const { step } = this.g.runner, needed = step?.type === 'goto' ? step.kind : undefined, far = this.left.filter((c) => c !== this.ride && c !== car && c.kind !== needed).sort((a, b) => dist(b.state.x, b.state.z, car.state.x, car.state.z) - dist(a.state.x, a.state.z, car.state.x, car.state.z))[0]; if (!far) return;
    this.left.splice(this.left.indexOf(far), 1); far.model.root.removeFromParent();
  }
  private takeParked(p: ParkedCar) {
    const { g } = this, i = g.world.parked.indexOf(p); if (i < 0) return;
    g.world.parked.splice(i, 1); p.take();
    this.ride = new Car({ color: p.color, kind: p.kind, close: true }, p.x, p.z, p.yaw, g.world.field, g.world.collision); g.addToScene(this.ride.model.root); this.keep(this.ride); if (p.friend) { this.ride.model.root.add(lightStrips()); g.hud.toast('دباب عريس الجنة', 'خذه. بس لو رجع بخدش، هو بيصلحه وأنت بتسمع.'); return; }
    if (!canReachRoad(p.x, p.z, g.world.collision, g.world.graph)) { const s = g.world.graph.snap(p.x, p.z); this.ride.state = { ...this.ride.state, x: s.x, z: s.z, heading: s.heading }; g.hud.toast('محبوسة بين الجدران', 'عريس الجنة طلّعها. لا تسأل كيف، ولا تسأل الجدار.'); }
    const seen = [...g.people.npcs.values()].some((n) => n.body.root.visible && dist(n.x, n.z, p.x, p.z) < WITNESS);
    const lent = (g.runner.step?.type === 'borrow' && g.runner.step.kind === p.kind) || g.jobs.haul?.rules.kind === p.kind;
    if (lent) g.hud.toast('المفتاح تحت الدعّاسة', 'وراعيه يدري. تقريبًا.'); else if (seen) { g.police.report(1); g.hud.toast('حد شافك!', 'واتصل على الشرطة قبل ما تلبس الحزام', 'bad'); } else g.hud.toast('استلفتها', 'محد شاف. ناوي ترجعها، صح؟');
  }
  private takeFromDriver(car: Car) {
    const { g } = this, s = car.state, x = s.x + Math.cos(s.heading) * 2.1, z = s.z - Math.sin(s.heading) * 2.1;
    car.model.seat().clear(); g.traffic.release(car); g.addToScene(car.model.root); car.state = { ...s, vx: 0, vz: 0 }; this.keep(car);
    g.people.stranger(x, z, Math.atan2(g.player.x - x, g.player.z - z)); g.hud.toast('راعي السيارة', COMPLAINTS[Math.floor(Math.random() * COMPLAINTS.length)], 'bad'); g.police.report(1);
  }
  leave(): void {
    const { g } = this, s = this.ride.state;
    const out = this.ride.body.width + STEP_OUT;
    if (this.ride.speed > 4) { g.hud.toast('وقّف السيارة أول'); return; }
    const [x, z] = g.world.free(s.x + Math.cos(s.heading) * out, s.z - Math.sin(s.heading) * out);
    g.inCar = false; g.player.teleport(x, z, s.heading); g.player.body.root.visible = true; this.ride.state = { ...s, vx: 0, vz: 0 }; g.audio.door();
  }
  /** Before a mission: a wreck becomes a car again, though the dents stay until somebody pays for them. */
  patchUp(): void {
    const { car, hud } = this.g; if (car.damage <= PATCHED) return;
    car.damage = PATCHED; hud.toast('حد رقّع الإيكو بالليل', 'عريس الجنة يقول ما هو. ويده فيها صبغ.');
  }
  /** Back in the Echo, wherever it stands. */
  reset(): void { this.ride = this.g.car; this.settleIn(); }
  /** A motorcycle stops at the wall. Haidozo does not. */
  private thrown(before: Car['state']): void {
    const { g } = this, s = this.ride.state, [x, z] = g.world.free(s.x - Math.sin(s.heading) * 0.7, s.z - Math.cos(s.heading) * 0.7);
    this.ride.state = { ...s, vx: 0, vz: 0 }; g.inCar = false; g.player.teleport(x, z, s.heading); g.player.body.root.visible = true; g.player.place(0);
    void g.tumbles.fall(g.player.body, new THREE.Vector3(before.vx * 0.55, 2.2 + Math.hypot(before.vx, before.vz) * 0.1, before.vz * 0.55), 5);
    g.player.sore = SORE; g.audio.fail(); g.hud.toast('طحت من الدباب', `${FALLS[Math.floor(Math.random() * FALLS.length)]} د. بدرية عند عيادة الجامعة.`, 'bad'); g.phone.film('crash');
  }

  simulate(dt: number, throttle: number, side: number): void {
    const { g } = this, own = !this.borrowed, car = this.ride, before = car.state, onTarmac = g.world.tarmac.has(before.x, before.z), handbrake = g.input.down('Space');
    const spec = roadSpec(own ? carSpec(g.state.upgrades) : BORROWED[car.kind], car.kind, onTarmac, car.damage), wading = g.world.weathering.floods(g.air, before.x, before.z), slow = wading ? WADING : 1;
    car.rough = onTarmac ? 0 : 1; this.hitProps(dt);
    car.ramp = rampAt; car.drive({ throttle, steer: -side, handbrake }, { ...spec, grip: spec.grip * wetGrip(g.air), power: spec.power * slow, topSpeed: spec.topSpeed * slow }, dt);
    if (wading && car.speed > 2) for (const s of [-1, 1]) g.effects.smoke(before.x + Math.cos(before.heading) * s, g.world.field.at(before.x, before.z), before.z - Math.sin(before.heading) * s, '#b9a68a');
    if (car.landed) { g.chase.shake(Math.min(0.4, car.landed * 0.02)); g.audio.thud(4 + car.landed * 0.3); g.input.rumble(0.8); if (car.landed > REAL_JUMP) g.jobs.jumped(car.landed); }
    this.hitCars();
    const s = car.state; g.player.x = s.x; g.player.z = s.z;
    if (car.impact > SPARKS) { const f = car.body.half * 0.9; g.effects.sparks(s.x + Math.sin(before.heading) * f, g.world.field.at(s.x, s.z) + 0.5, s.z + Math.cos(before.heading) * f, before.vx, before.vz, car.impact); }
    if (car.impact > 2.5) { g.audio.thud(car.impact); g.input.rumble(car.impact / 16); if (!this.excused) g.runner.addImpact(car.impact); g.jobs.bump(car.impact); g.drift.crash(); g.chase.shake(car.impact * 0.03); if (car.impact > NOISY_CRASH) g.people.startle(s.x, s.z, CRASH_HEARD); if (car.impact > CLIP_CRASH) g.phone.film('crash'); g.chatter.crashed(car.impact, s.x, s.z); }
    this.excused = false;
    g.jobs.haul?.feel(s.vx, s.vz, dt);
    if (isBike(car.kind) && (car.impact > THROWN || car.landed > TOO_FAR)) { this.thrown(before); return; }
    this.trail(dt, onTarmac, handbrake || (Boolean(spec.wild) && throttle > 0 && car.speed > 0.5 && car.speed < 10));
    const { gained, banked } = g.drift.update(car.slip, car.speed, dt);
    if (gained) g.runner.addDrift(gained);
    if (banked > CLIP_DRIFT) { g.phone.film('drift'); g.chatter.jolt('drift'); }
    if (banked > 60) { g.hud.toast(`تفحيطة ${arabicNumber(banked)}`); g.update((st) => bestStat(st, 'bestDrift', banked)); }
    g.state = drove(g.state, dist(before.x, before.z, s.x, s.z));
  }
  /** Cars rolling or being pushed while nobody is in them. */
  settle(dt: number): void { for (const c of this.standing) if (c.speed > 0.05) c.drive({ throttle: 0, steer: 0, handbrake: true }, BORROWED[c.kind], dt); }

  /** What stands in the way goes flying before it can stop him, unless it stands firm. */
  private hitProps(dt: number) {
    const { ride } = this, s = ride.state; for (const o of ride.footprint) this.props.disturb(o.x, o.z, o.r, s.vx, s.vz);
    if (ride.speed < HIT_SPEED) return;
    const power = ride.speed * Math.sqrt(ride.body.mass / 1.35);
    const hit = ride.footprint.flatMap((o) => this.props.hit(o.x + s.vx * dt * 1.5, o.z + s.vz * dt * 1.5, o.r + 0.06, s.vx, s.vz, power)), hits = hit.length, lamps = hit.filter((t) => t.firm).length;
    if (!hits) return;
    const drag = lamps ? clamp(1 - 0.42 / ride.body.mass, 0.2, 0.97) : clamp(1 - 0.095 / ride.body.mass, 0.6, 1);
    if (lamps) { ride.crash(LAMP_KNOCK + ride.speed * 0.25); this.g.audio.thud(12); if (Math.random() < 0.6) this.g.hud.toast('عمود الإنارة', LAMPS[Math.floor(Math.random() * LAMPS.length)]); }
    this.ride.state = { ...this.ride.state, vx: s.vx * drag, vz: s.vz * drag }; this.g.audio.clatter(this.ride.speed); this.g.chase.shake(0.12); this.g.update((st) => addStat(st, 'props', hits)); this.g.happened({ type: 'topple', count: hits });
  }
  private trail(dt: number, onTarmac: boolean, handbrake: boolean) {
    const { g, ride } = this, s = ride.state, sin = Math.sin(s.heading), cos = Math.cos(s.heading), [along, across] = ride.body.rear, slide = ride.speed > 3 && (ride.slip > SKID_SLIP || handbrake), y = g.world.field.at(s.x, s.z);
    const wheel = (side: number): [number, number] => [s.x + sin * along + cos * side * across, s.z + cos * along - sin * side * across];
    ([-1, 1] as const).forEach((side, i) => this.skids.mark(i as 0 | 1, ...wheel(side), slide && onTarmac ? clamp(0.3 + ride.slip, 0.3, 0.75) : !onTarmac && ride.speed > 0.5 && WETNESS.value < WET_ROAD ? 0.2 : 0, !onTarmac));
    ride.dirt = clamp(ride.dirt + (onTarmac ? 0 : ride.speed * dt * 0.0016), 0, 0.85); ride.model.setDirt?.(ride.dirt);
    if (!onTarmac && ride.speed > 8) g.chase.shake(Math.min(0.07, ride.speed * 0.0022));
    if ((this.dustClock -= dt) > 0) return;
    this.dustClock = 0.035;
    if (WETNESS.value > WET_ROAD) { if (ride.speed > 6) for (const side of [-1, 1]) { const [x, z] = wheel(side); g.effects.spray(x, y, z, s.vx, s.vz, Math.min(1.4, ride.speed / 16)); } }
    else if (slide || (!onTarmac && ride.speed > 4)) for (const side of [-1, 1]) { const [x, z] = wheel(side); g.effects.smoke(x, y, z, onTarmac ? '#cfcac4' : '#c6a47a'); }
    if (ride.damage > SMOKING && Math.random() < 0.35) g.effects.smoke(s.x + sin * 1.7, y + 0.8, s.z + cos * 1.7, '#4a4744');
  }
  /** The last knock came from an officer, which no passenger would blame on him. */
  private excused = false;
  /** Touching vehicles share their speed by weight: a lorry hardly notices, a motorcycle does. */
  private hitCars() {
    const { g, ride } = this, traffic = g.traffic.drivers.map((d) => d.car), police = new Set(g.police.active);
    for (const other of [...traffic, ...g.police.active, ...(g.race ? [g.race.car] : []), ...(g.tail ? [g.tail.car] : []), ...this.standing]) {
      const near = ride.body.half + other.body.half + 1; if (other === ride || dist(other.state.x, other.state.z, ride.state.x, ride.state.z) > near) continue;
      const total = ride.body.mass + other.body.mass, reach = ride.body.width + other.body.width;
      for (const a of ride.body.bumpers) for (const b of other.body.bumpers) {
        const r = ride.state, o = other.state, dx = r.x + Math.sin(r.heading) * a - o.x - Math.sin(o.heading) * b, dz = r.z + Math.cos(r.heading) * a - o.z - Math.cos(o.heading) * b, d = Math.hypot(dx, dz) || 0.01; if (d > reach) continue;
        const nx = dx / d, nz = dz / d, mine = ((reach - d) * other.body.mass) / total, theirs = reach - d - mine;
        const chaser = police.has(other), itself = chaser ? { ...o, vx: 0, vz: 0 } : o, crash = collide({ ...r, mass: ride.body.mass, half: ride.body.half }, { ...itself, mass: other.body.mass, half: other.body.half }, [nx, nz], chaser ? 0 : a, b); // officers block the way but never spin him round
        ride.state = { ...r, x: r.x + nx * mine, z: r.z + nz * mine }; other.state = { ...o, x: o.x - nx * theirs, z: o.z - nz * theirs }; if (!crash.closing) continue;
        if (chaser) this.excused = true; const mySpeed = ride.speed, before = ride.impact, into = Math.max(0, -(r.vx * nx + r.vz * nz)), itsSpeed = other.speed; ride.struck(crash.a, nx, nz); ride.impact = Math.max(before, Math.min(crash.a.felt, into)); // passengers and fridges only suffer from his own driving
        other.struck(crash.b, -nx, -nz);
        if (crash.closing > STUNNING) g.traffic.stun(other);
        if (crash.closing > 5) { if (traffic.includes(other)) g.police.report(0.6); else if (crash.closing > RAMMING && mySpeed > itsSpeed && !this.standing.includes(other)) g.police.report(0.3); }
      }
    }
  }
  /** Places every car that is not traffic or police, and lets bystanders comment. */
  place(dt: number, night: number, braking: boolean): void {
    const { g } = this, driving = g.inCar;
    for (const c of new Set([this.ride, ...this.standing])) { const used = driving && c === this.ride; c.place(dt, night, { braking: used && braking, lightsOn: used, beams: c === g.car ? (driving ? night : 0) : undefined }); }
    for (const c of [this.ride, ...this.standing, ...g.traffic.drivers.map((d) => d.car)]) { for (const piece of c.dropped) this.props.throw(piece, new THREE.Vector3(c.state.vx * 0.7 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, c.state.vz * 0.7 + (Math.random() - 0.5) * 3), new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3)); c.dropped = []; }
    this.props.update(dt);
    if (g.people.jumped > this.jumps) { this.jumps = g.people.jumped; if (driving && Math.random() < 0.5) g.hud.toast('واحد في الشارع', NEAR_MISSES[Math.floor(Math.random() * NEAR_MISSES.length)]); }
  }
}
const drove = (s: GameState, metres: number): GameState => ({ ...s, stats: { ...s.stats, driven: s.stats.driven + metres } });
