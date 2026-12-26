import { dist, wrapAngle, type Vec2 } from '../core/math';
import { Car } from '../entities/car';
import type { Look } from '../entities/character';
import { arabicNumber } from '../ui/dom';
import type { Game } from './game';
import type { Npc } from './people';
import type { Spot } from './activities';
import { addUnique, applyReward } from './state';
import { nextScene, pause, SCENES, THIEF, type Scene } from './streetScenes';

const NEAREST = 55, FARTHEST = 120, FORGOTTEN = 230, HEARD = 32, TALK = 3, HIDDEN = 95, HOLY = 70;
const HEAD_START = 15, CAUGHT = 1.5, RUN = 5.3, STUMBLE = 2.6, STUMBLE_EVERY = 5, STUMBLE_FOR = 1.1, CHASE_TIME = 50;
const PUSH_KICK = 0.85, PUSH_MAX = 3.2, PUSH_DRAG = 1.5, PUSH_FAR = 20, SIDE = 4.4;

/** Small things that happen on the street: one at a time, only while he has nothing else to do. */
export class Surprises {
  private readonly cast = new Map<string, Npc>();
  private seen: string[] = [];
  private wait = pause(Math.random, true);
  private now: { scene: Scene; npc: Npc; heard: boolean; busy: boolean; car?: Car; chase?: { thief: Npc; left: number; from: number; to: number; stumble: number }; push?: { speed: number; gone: number } } | null = null;
  constructor(private readonly g: Game) {}

  get running(): boolean { return Boolean(this.now?.chase); }
  get left(): number | null { return this.now?.chase?.left ?? null; }
  get objective(): string | null { const c = this.now; return c?.chase && c.scene.kind === 'chase' ? `امسك ${c.scene.thief}، على ريولك` : c?.push ? `${this.g.input.name('E')} بسرعة، ادفع!` : null; }
  get meter(): { label: string; value: number } | null { const p = this.now?.push; return p ? { label: 'الدزّة', value: Math.min(1, p.gone / PUSH_FAR) } : null; }
  /** Where to look on the radar. */
  get mark(): { x: number; z: number } | null { const c = this.now; return c ? c.chase?.thief ?? c.npc : null; }
  get spot(): Spot | null {
    const c = this.now, { x, z } = this.g.player; if (!c || c.busy || c.chase) return null;
    if (c.push && c.car) return { x, z, r: 9, label: 'ادفع!', run: () => { c.push!.speed = Math.min(PUSH_MAX, c.push!.speed + PUSH_KICK); } };
    return dist(c.npc.x, c.npc.z, x, z) < TALK ? { x: c.npc.x, z: c.npc.z, r: TALK, label: `${c.scene.who}: موه صاير؟`, run: () => this.meet() } : null;
  }

  update(dt: number): void {
    const { g } = this, c = this.now, { x, z } = g.player;
    const busy = Boolean(g.runner.mission) || g.jobs.busy || g.police.stars > 0 || Boolean(g.brawl.bout);
    if (!c) { if (!busy && (this.wait -= dt) <= 0 && !this.start()) this.wait = 4; return; }
    if (c.busy) return;
    if (busy && !c.chase) { this.finish(); return; }
    const d = dist(c.npc.x, c.npc.z, x, z);
    if (!c.heard && d < HEARD) { c.heard = true; g.audio.blip(); g.hud.toast(c.scene.who, c.scene.shout); }
    if (c.car && g.ride === c.car) { g.hud.toast('طلب دزّة!', 'ما طلب حد يسرقها. راعيها يركض وراك.', 'bad'); g.police.report(1); this.finish(); return; }
    if (c.chase) this.run(dt); else if (c.push) this.shove(dt); else if (d > FORGOTTEN) this.finish();
  }
  /** Something bigger came up. */
  clear(): void { if (this.now) this.finish(); }

  private person(id: string, look: Look): Npc { let n = this.cast.get(id); if (!n) { n = this.g.people.join(`street-${id}`, look, 0, 0, 0); n.haunt = null; this.cast.set(id, n); } return n; }
  /** Finds a place beside a road, out of the way of prayer and of other people's business. */
  private place(straight: boolean): { road: Vec2; heading: number; at: Vec2 } | null {
    const { g } = this, { graph, map, tarmac, collision } = g.world, { x, z } = g.player;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, r = NEAREST + Math.random() * (FARTHEST - NEAREST), s = graph.snap(x + Math.sin(a) * r, z + Math.cos(a) * r), away = dist(s.x, s.z, x, z);
      if (s.distance > 25 || away < NEAREST - 10 || away > FARTHEST + 10 || map.places.some((p) => p.k === 'place_of_worship' && dist(p.x, p.z, s.x, s.z) < HOLY)) continue;
      const sin = Math.sin(s.heading), cos = Math.cos(s.heading);
      if (straight && Array.from({ length: 10 }, (_, k) => k * 3 - 3).some((k) => { const px = s.x + sin * k - cos * 1.75, pz = s.z + cos * k + sin * 1.75; return graph.snap(px, pz).distance > 2.6 || collision.resolve(px, pz, 1).hit; })) continue;
      const at: Vec2 = [s.x - cos * SIDE, s.z + sin * SIDE]; if (tarmac.has(...at) || collision.resolve(...at, 0.5).hit) continue;
      return { road: [s.x - cos * 1.75, s.z + sin * 1.75], heading: s.heading, at };
    }
    return null;
  }
  /** Begins a scene; `id` picks one, for tests. */
  start(id?: string): boolean {
    const { g } = this, next = id ? { scene: SCENES.find((s) => s.id === id)!, seen: this.seen } : nextScene(this.seen, Math.random, g.state.visited.filter((v) => v.startsWith('street:')).map((v) => v.slice(7))), { scene } = next, spot = this.place(scene.kind === 'push'); if (!spot) return false;
    this.seen = next.seen; const npc = this.person(scene.after ?? scene.id, scene.look), facing = Math.atan2(spot.road[0] - spot.at[0], spot.road[1] - spot.at[1]);
    Object.assign(npc, { x: spot.at[0], z: spot.at[1], heading: facing, rest: facing, haunt: undefined, chase: undefined, busy: false });
    this.now = { scene, npc, heard: false, busy: false };
    if (scene.kind === 'push') { const car = new Car({ color: scene.color, kind: 'saloon', close: true }, ...spot.road, spot.heading, g.world.field, g.world.collision); this.now.car = car; g.driving.stand(car); }
    return true;
  }
  private async meet(): Promise<void> {
    const { g } = this, c = this.now; if (!c) return;
    const { scene } = c; c.busy = true; c.heard = true;
    if (scene.kind === 'talk') {
      const i = await g.dialog.choose(scene.who, scene.open, scene.answers.map((a) => ({ label: a.label, disabled: g.state.money + (a.money ?? 0) < 0 }))), a = scene.answers[i];
      if (!a) { c.busy = false; return; }
      const end = a.twist && Math.random() < 0.5 ? a.twist : a; await g.dialog.line(scene.who, end.reply); this.reward(end.money ?? 0, end.rep ?? 0); this.finish(); return;
    }
    await g.dialog.line(scene.who, scene.open); c.busy = false; if (this.now !== c) return;
    if (scene.kind === 'push') { c.push = { speed: 0, gone: 0 }; return; }
    this.flee(c);
  }

  // ---- running after somebody ----
  private flee(c: NonNullable<typeof this.now>): void {
    const { g } = this, thief = this.person('thief', THIEF), { x, z } = g.player, { nodes } = g.world.graph, h = c.npc.heading + Math.PI / 2;
    // He starts where his way leads furthest from Haidozo.
    const starts = Array.from({ length: 10 }, (_, i) => { const [a, b] = g.world.free(x + Math.sin(i * 0.63) * HEAD_START, z + Math.cos(i * 0.63) * HEAD_START), to = this.onward(g.world.graph.snap(a, b).node, -1), t = nodes[to], gap = dist(a, b, x, z), l = dist(a, b, t.x, t.z) || 1; return { a, b, to, away: gap < HEAD_START * 0.7 || gap > HEAD_START * 1.6 ? -2 : ((t.x - a) * (a - x) + (t.z - b) * (b - z)) / l / gap }; });
    const { a, b, to } = starts.reduce((best, s) => (s.away > best.away ? s : best));
    Object.assign(thief, { x: a, z: b, heading: h, rest: h, haunt: undefined, busy: false }); c.chase = { thief, left: CHASE_TIME, from: -1, to, stumble: STUMBLE_EVERY }; thief.chase = { x: nodes[c.chase.to].x, z: nodes[c.chase.to].z, speed: RUN };
    g.audio.horn(); g.hud.toast('الحقه!', 'اركض وراه. بالسيارة ما ينفع، يدخل بين الجدران.');
  }
  /** The next corner on his way, as far from Haidozo as it gets. */
  private onward(at: number, from: number): number {
    const { nodes } = this.g.world.graph, { x, z } = this.g.player, links = nodes[at].links.filter((n) => n !== from);
    return (links.length ? links : [at]).reduce((best, n) => (dist(nodes[n].x, nodes[n].z, x, z) > dist(nodes[best].x, nodes[best].z, x, z) ? n : best));
  }
  private run(dt: number): void {
    const c = this.now!, r = c.chase!, { thief } = r, { g } = this, { nodes } = g.world.graph, { scene } = c; if (scene.kind !== 'chase') return;
    r.left -= dt; r.stumble -= dt; if (r.stumble < -STUMBLE_FOR) r.stumble = STUMBLE_EVERY;
    if (dist(thief.x, thief.z, nodes[r.to].x, nodes[r.to].z) < 2.5) { const next = this.onward(r.to, r.from); r.from = r.to; r.to = next; }
    thief.chase = { x: nodes[r.to].x, z: nodes[r.to].z, speed: r.stumble < 0 ? STUMBLE : RUN };
    const d = dist(thief.x, thief.z, g.player.x, g.player.z);
    if (d < CAUGHT && !g.inCar) { thief.chase = undefined; c.busy = true; void this.caught(scene.thief, scene.caught, scene.money, scene.rep); return; }
    if (r.left <= 0 || d > HIDDEN) { g.audio.fail(); g.hud.toast(scene.who, scene.escaped, 'bad'); this.finish(); }
  }
  private async caught(who: string, words: string, money: number, rep: number): Promise<void> { await this.g.dialog.line(who, words); this.reward(money, rep); this.finish(); }

  // ---- pushing a car ----
  private shove(dt: number): void {
    const c = this.now!, p = c.push!, car = c.car!, { g } = this, { scene } = c, s = car.state, sin = Math.sin(s.heading), cos = Math.cos(s.heading), back = car.body.half + 0.45; if (scene.kind !== 'push') return;
    if (g.inCar || dist(s.x, s.z, g.player.x, g.player.z) > 14) { c.push = undefined; return; }
    p.speed = Math.max(0, p.speed - PUSH_DRAG * dt);
    if (p.speed > 0) {
      const step = p.speed * dt, x = s.x + sin * step, z = s.z + cos * step, road = g.world.graph.snap(x, z), along = Math.abs(wrapAngle(road.heading - s.heading)) < Math.PI / 2 ? road.heading : road.heading + Math.PI;
      p.gone += step; car.state = { ...s, x, z, heading: s.heading + wrapAngle(along - s.heading) * Math.min(1, dt * 1.5), vx: 0, vz: 0 };
      Object.assign(g.player, { x: x - sin * back, z: z - cos * back, heading: s.heading, speed: p.speed });
    }
    if (p.gone < PUSH_FAR) return;
    g.audio.fanfare(); g.hud.toast(scene.who, scene.started, 'win'); this.reward(scene.money, scene.rep, false); this.finish();
  }

  private reward(money: number, rep: number, tell = true): void {
    const { g } = this, { scene } = this.now!; g.update((s) => addUnique(applyReward(s, { money, rep }), 'visited', `street:${scene.id}`));
    if (money > 0 && tell) { g.audio.fanfare(); g.hud.toast(`+${arabicNumber(money, Number.isInteger(money) ? 0 : 1)} ر.ع`, 'رزق الشارع', 'win'); }
  }
  /** Everybody goes their way once he looks elsewhere. */
  private finish(): void {
    const c = this.now; if (!c) return; this.now = null; this.wait = pause();
    for (const n of [c.npc, c.chase?.thief]) if (n) { n.chase = undefined; this.leaving.add(n); }
  }
  private readonly leaving = new Set<Npc>();
  /** Takes people away when nobody is watching. */
  tidy(): void { const { x, z } = this.g.player; for (const n of this.leaving) { if (this.now?.npc === n || this.now?.chase?.thief === n) this.leaving.delete(n); else if (dist(n.x, n.z, x, z) > HIDDEN) { n.haunt = null; this.leaving.delete(n); } } }
}
