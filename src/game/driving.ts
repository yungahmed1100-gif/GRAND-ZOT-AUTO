import { rampAt } from '../world/ramps';
import { wetGrip } from './weather';
import { clamp, dist } from '../core/math';
import { Car } from '../entities/car';
import type { VehicleKind } from '../entities/carModel';
import type { CarSpec } from '../entities/carPhysics';
import { arabicNumber } from '../ui/dom';
import type { ParkedCar } from '../world/town';
import type { Game } from './game';
import { Knockables } from './knock';
import { Skids } from './skids';
import { addStat, bestStat, carSpec, type GameState } from './state';

/** How each kind of borrowed car drives. The Cerato has its own numbers, which the workshop improves. */
export const BORROWED: Record<VehicleKind, CarSpec> = {
  saloon: { power: 6.4, topSpeed: 40, grip: 6, brake: 11.5 }, suv: { power: 6.1, topSpeed: 39, grip: 5.3, brake: 11 },
  pickup: { power: 5.9, topSpeed: 37, grip: 4.7, brake: 10 }, van: { power: 4.5, topSpeed: 31, grip: 4.3, brake: 9 },
};
/** Grip and pull left on sand. The tall cars cope better. */
export const OFF_ROAD: Record<VehicleKind, number> = { saloon: 0.72, suv: 0.95, pickup: 0.92, van: 0.66 };
/** Up to TOUGH a knock only looks bad. A complete wreck keeps WRECK_POWER, enough to finish any mission. */
const TOUGH = 40, WRECK_POWER = 0.94;
/** The most damage the car starts a mission with: the homies patch it up first. */
export const PATCHED = 30;
export const roadSpec = (spec: CarSpec, kind: VehicleKind, onTarmac: boolean, damage: number): CarSpec => {
  const ground = onTarmac ? 1 : OFF_ROAD[kind], health = 1 - (1 - WRECK_POWER) * clamp((damage - TOUGH) / (100 - TOUGH), 0, 1);
  return { ...spec, grip: spec.grip * ground, power: spec.power * (0.5 + 0.5 * ground) * health, topSpeed: spec.topSpeed * (0.45 + 0.55 * ground) * (0.5 + 0.5 * health) };
};

const REACH = 3.6, KEPT = 4, WITNESS = 26, SMOKING = 62, RAMMING = 9, WADING = 0.45, NOISY_CRASH = 5, CRASH_HEARD = 24, CLIP_CRASH = 11, CLIP_DRIFT = 220, SKID_SLIP = 0.17, HIT_SPEED = 2.4, NOSE = [1.5, -1.2] as const;
const COMPLAINTS = ['السيارة عليها أقساط يا ظالم!', 'باقي لي أربع سنين وأخلص قسطها!', 'خذها، بس الهندبريك ما يمسك.', 'الأغراض اللي ورا حق الوالدة، لا تلعب فيهن!', 'بترولها خالص أصلًا. موفق.', 'ولد عمي في المرور، بتصل عليه الحين!', 'طيب خلني آخذ نظارتي!'] as const;
const NEAR_MISSES = ['يا ساتر! شوف قدامك!', 'رخصتك من وين؟', 'كنت بموت وأنا ما تعشيت!', 'هذا شارع، ما بلايستيشن!'] as const;

export type Candidate = { car: Car; from: 'own' | 'left' | 'traffic' } | { parked: ParkedCar; from: 'parked' };

/** Shorter hops are not worth talking about. */
const REAL_JUMP = 5;
/** Everything about being behind a wheel: which car, how it grips, and what it leaves behind. */
export class Driving {
  /** The car Haidozo drives now or drove last. */
  ride: Car;
  readonly left: Car[] = [];
  readonly skids: Skids;
  readonly props: Knockables;
  private jumps = 0;
  private dustClock = 0;

  constructor(private readonly g: Game) {
    const { world } = g, height = (x: number, z: number) => world.field.at(x, z);
    this.ride = g.car; this.skids = new Skids(height); this.props = new Knockables(world.loose, height);
  }
  /** Cars nobody drives that belong to this story: the Cerato and whatever was borrowed. */
  get standing(): Car[] { return [this.g.car, ...this.left].filter((c) => !(this.g.inCar && c === this.ride)); }
  get borrowed(): boolean { return this.ride !== this.g.car; }

  nearest(): Candidate | null {
    const { g } = this, { x, z } = g.player, reach = (c: { x: number; z: number }) => dist(x, z, c.x, c.z); let best: Candidate | null = null, near = REACH;
    const offer = (d: number, c: Candidate) => { if (d < near) { near = d; best = c; } };
    offer(reach(g.car.state) - 0.6, { car: g.car, from: 'own' });
    for (const car of this.left) offer(reach(car.state), { car, from: 'left' });
    for (const d of g.traffic.drivers) if (d.car.speed < 9) offer(reach(d.car.state), { car: d.car, from: 'traffic' });
    for (const parked of g.world.parked) offer(reach(parked), { parked, from: 'parked' });
    return best;
  }
  label(c: Candidate): string { return c.from === 'own' ? 'اركب الزيراتو' : c.from === 'traffic' ? 'استلف السيارة من راعيها' : c.from === 'left' ? 'ارجع للسيارة' : 'استلف السيارة'; }

  toggle(): void {
    const { g } = this;
    if (g.inCar) { this.leave(); return; }
    const c = this.nearest(); if (!c) return;
    if (c.from === 'parked') this.takeParked(c.parked); else { if (c.from === 'traffic') this.takeFromDriver(c.car); this.ride = c.car; }
    if (g.car.model.lights) this.ride.model.root.add(g.car.model.lights);
    g.inCar = true; g.player.body.root.visible = false; g.audio.door();
    if (this.borrowed && g.runner.mission?.passengers) g.hud.toast('الشباب ما يركبون إلا الزيراتو', 'يقولون ريحتها تعودوا عليها');
    if (c.from === 'parked' || c.from === 'traffic') { g.update((s) => addStat(s, 'borrowed')); g.phone.film('borrowed'); }
  }
  private keep(car: Car) {
    this.left.push(car); if (this.left.length <= KEPT) return;
    const far = this.left.filter((c) => c !== this.ride && c !== car).sort((a, b) => dist(b.state.x, b.state.z, car.state.x, car.state.z) - dist(a.state.x, a.state.z, car.state.x, car.state.z))[0];
    this.left.splice(this.left.indexOf(far), 1); far.model.root.removeFromParent();
  }
  private takeParked(p: ParkedCar) {
    const { g } = this, i = g.world.parked.indexOf(p); if (i < 0) return;
    g.world.parked.splice(i, 1); p.take();
    this.ride = new Car({ color: p.color, kind: p.kind }, p.x, p.z, p.yaw, g.world.field, g.world.collision); g.addToScene(this.ride.model.root); this.keep(this.ride);
    const seen = [...g.people.npcs.values()].some((n) => n.body.root.visible && dist(n.x, n.z, p.x, p.z) < WITNESS);
    const lent = g.runner.step?.type === 'borrow' && g.runner.step.kind === p.kind;
    if (lent) g.hud.toast('المفتاح تحت الدعّاسة', 'وراعيه يدري. تقريبًا.'); else if (seen) { g.police.report(1); g.hud.toast('حد شافك!', 'واتصل على الشرطة قبل ما تلبس الحزام', 'bad'); } else g.hud.toast('استلفتها', 'محد شاف. ناوي ترجعها، صح؟');
  }
  private takeFromDriver(car: Car) {
    const { g } = this, s = car.state, x = s.x + Math.cos(s.heading) * 2.1, z = s.z - Math.sin(s.heading) * 2.1;
    g.traffic.release(car); g.addToScene(car.model.root); car.state = { ...s, vx: 0, vz: 0 }; this.keep(car);
    g.people.stranger(x, z, Math.atan2(g.player.x - x, g.player.z - z)); g.hud.toast('راعي السيارة', COMPLAINTS[Math.floor(Math.random() * COMPLAINTS.length)], 'bad'); g.police.report(1);
  }
  leave(): void {
    const { g } = this, s = this.ride.state;
    if (this.ride.speed > 4) { g.hud.toast('وقّف السيارة أول'); return; }
    const [x, z] = g.world.free(s.x + Math.cos(s.heading) * 1.9, s.z - Math.sin(s.heading) * 1.9);
    g.inCar = false; g.player.teleport(x, z, s.heading); g.player.body.root.visible = true; this.ride.state = { ...s, vx: 0, vz: 0 }; g.audio.door();
  }
  /** Before a mission: a wreck becomes a car again, though the dents stay until somebody pays for them. */
  patchUp(): void {
    const { car, hud } = this.g; if (car.damage <= PATCHED) return;
    car.damage = PATCHED; hud.toast('طناح رقّع الزيراتو', 'شطرطون ودعاء الوالدة');
  }
  /** Back in the Cerato, wherever it stands. */
  reset(): void { this.ride = this.g.car; if (this.g.car.model.lights) this.g.car.model.root.add(this.g.car.model.lights); }

  simulate(dt: number, throttle: number, side: number): void {
    const { g } = this, own = !this.borrowed, car = this.ride, before = car.state, onTarmac = g.world.tarmac.has(before.x, before.z), handbrake = g.input.down('Space');
    const spec = roadSpec(own ? carSpec(g.state.upgrades) : BORROWED[car.kind], car.kind, onTarmac, car.damage), wading = g.world.weathering.floods(g.air, before.x, before.z), slow = wading ? WADING : 1;
    car.ramp = rampAt; car.drive({ throttle, steer: -side, handbrake }, { ...spec, grip: spec.grip * wetGrip(g.air), power: spec.power * slow, topSpeed: spec.topSpeed * slow }, dt);
    if (wading && car.speed > 2) for (const s of [-1, 1]) g.effects.smoke(before.x + Math.cos(before.heading) * s, g.world.field.at(before.x, before.z), before.z - Math.sin(before.heading) * s, '#b9a68a');
    if (car.landed) { g.chase.shake(Math.min(0.4, car.landed * 0.02)); g.audio.thud(4 + car.landed * 0.3); g.input.rumble(0.8); if (car.landed > REAL_JUMP) g.jobs.jumped(car.landed); }
    this.hitCars();
    const s = car.state; g.player.x = s.x; g.player.z = s.z;
    if (car.impact > 2.5) { g.audio.thud(car.impact); g.input.rumble(car.impact / 16); g.runner.addImpact(car.impact); g.jobs.bump(car.impact); g.drift.crash(); g.chase.shake(car.impact * 0.03); if (car.impact > NOISY_CRASH) g.people.startle(s.x, s.z, CRASH_HEARD); if (car.impact > CLIP_CRASH) g.phone.film('crash'); }
    this.hitProps(); this.trail(dt, onTarmac, handbrake);
    const { gained, banked } = g.drift.update(car.slip, car.speed, dt);
    if (gained) g.runner.addDrift(gained);
    if (banked > CLIP_DRIFT) g.phone.film('drift');
    if (banked > 60) { g.hud.toast(`تفحيطة ${arabicNumber(banked)}`); g.update((st) => bestStat(st, 'bestDrift', banked)); }
    g.state = drove(g.state, dist(before.x, before.z, s.x, s.z));
  }
  /** Cars rolling or being pushed while nobody is in them. */
  settle(dt: number): void { for (const c of this.standing) if (c.speed > 0.05) c.drive({ throttle: 0, steer: 0, handbrake: true }, BORROWED.saloon, dt); }

  private hitProps() {
    const s = this.ride.state; if (this.ride.speed < HIT_SPEED) return;
    let hits = 0; for (const o of NOSE) hits += this.props.hit(s.x + Math.sin(s.heading) * o, s.z + Math.cos(s.heading) * o, 1, s.vx, s.vz);
    if (!hits) return;
    this.ride.state = { ...this.ride.state, vx: s.vx * 0.93, vz: s.vz * 0.93 }; this.g.audio.clatter(this.ride.speed); this.g.chase.shake(0.12); this.g.update((st) => addStat(st, 'props', hits));
  }
  private trail(dt: number, onTarmac: boolean, handbrake: boolean) {
    const { g, ride } = this, s = ride.state, sin = Math.sin(s.heading), cos = Math.cos(s.heading), slide = ride.speed > 3 && (ride.slip > SKID_SLIP || handbrake), y = g.world.field.at(s.x, s.z);
    const wheel = (side: number): [number, number] => [s.x - sin * 1.35 + cos * side * 0.76, s.z - cos * 1.35 - sin * side * 0.76];
    ([-1, 1] as const).forEach((side, i) => this.skids.mark(i as 0 | 1, ...wheel(side), slide && onTarmac ? clamp(0.3 + ride.slip, 0.3, 0.75) : 0));
    ride.dirt = clamp(ride.dirt + (onTarmac ? 0 : ride.speed * dt * 0.0016), 0, 0.85); ride.model.setDirt?.(ride.dirt);
    if (!onTarmac && ride.speed > 8) g.chase.shake(Math.min(0.07, ride.speed * 0.0022));
    if ((this.dustClock -= dt) > 0) return;
    this.dustClock = 0.035;
    if (slide || (!onTarmac && ride.speed > 4)) for (const side of [-1, 1]) { const [x, z] = wheel(side); g.effects.smoke(x, y, z, onTarmac ? '#cfcac4' : '#c6a47a'); }
    if (ride.damage > SMOKING && Math.random() < 0.35) g.effects.smoke(s.x + sin * 1.7, y + 0.8, s.z + cos * 1.7, '#4a4744');
  }
  private hitCars() {
    const { g, ride } = this, heading = ride.state.heading;
    for (const other of [...g.traffic.drivers.map((d) => d.car), ...g.police.active, ...(g.race ? [g.race.car] : []), ...this.standing]) {
      const o = other.state; if (other === ride || dist(o.x, o.z, ride.state.x, ride.state.z) > 5) continue;
      for (const a of [1.2, -1.2]) for (const b of [1.2, -1.2]) {
        const ax = ride.state.x + Math.sin(heading) * a, az = ride.state.z + Math.cos(heading) * a, bx = o.x + Math.sin(o.heading) * b, bz = o.z + Math.cos(o.heading) * b, d = dist(ax, az, bx, bz) || 0.01;
        if (d > 1.95) continue;
        const force = ride.impact, nx = (ax - bx) / d, nz = (az - bz) / d; ride.impact = 0;
        ride.bounce(nx * (1.95 - d), nz * (1.95 - d), nx, nz, 0.3);
        if (ride.impact > 5) { if (g.traffic.drivers.some((t) => t.car === other)) g.police.report(0.6); else if (ride.impact > RAMMING && ride.speed > other.speed && !this.standing.includes(other)) g.police.report(0.3); other.bounce(0, 0, -nx, -nz, 0); other.state = { ...other.state, vx: other.state.vx - nx * ride.impact * 0.5, vz: other.state.vz - nz * ride.impact * 0.5 }; }
        ride.impact = Math.max(force, ride.impact);
      }
    }
  }
  /** Places every car that is not traffic or police, and lets bystanders comment. */
  place(dt: number, night: number, braking: boolean): void {
    const { g } = this, driving = g.inCar;
    for (const c of new Set([this.ride, ...this.standing])) { const used = driving && c === this.ride; c.place(dt, night, { braking: used && braking, lightsOn: used, beams: c === g.car ? (driving ? night : 0) : undefined }); }
    this.props.update(dt);
    if (g.people.jumped > this.jumps) { this.jumps = g.people.jumped; if (driving && Math.random() < 0.5) g.hud.toast('واحد في الشارع', NEAR_MISSES[Math.floor(Math.random() * NEAR_MISSES.length)]); }
  }
}
const drove = (s: GameState, metres: number): GameState => ({ ...s, stats: { ...s.stats, driven: s.stats.driven + metres } });
