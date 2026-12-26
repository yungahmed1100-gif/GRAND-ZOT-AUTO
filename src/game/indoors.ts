import type { Room, RoomId, Stand } from '../world/rooms';
import { HIS_SEAT } from '../world/rooms';
import type { Seat } from '../world/instances';
import { dist } from '../core/math';
import { el } from '../ui/dom';
import { HOMIES, NAMES, type HomieId } from './cast';
import type { Game } from './game';
import type { Hosted } from './people';
import { calledOf } from './smalltalk';
import type { Spot } from './activities';

/** Seconds until the picture is dark, and until it is back. */
const DARK = 0.28, BACK = 0.36, DOOR = 1.7, NEAR_HOME = 45, CLASS_SIZE = 16, TEACHING = 7, SEAT_REACH = 1.3;
export const DOOR_LABEL: Record<RoomId, string> = { hostel: 'ادخل السكن', karak: 'ادخل جلسة كرك ٧٧', lecture: 'ادخل القاعة' };
const GREETING: Record<RoomId, readonly string[]> = {
  hostel: ['ريحة كبسة، وزيت دراجة، وشي ثالث ما نعرفه.', 'خمسة رجال ولمبة وحدة تشتغل.', 'البيت بيتك. الغسيل بعد غسيلك.'],
  karak: ['المباراة شغالة من أمس. بعدها صفر صفر.', 'كل الطاولات محجوزة لناس يقولوا «بنقوم الحين».'], lecture: ['المكيف على ١٧، والدكتور على ١٠٠.', 'آخر صف محجوز من بداية الفصل.'],
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Being inside a building: the way in and out, who is there, and what can be done. */
export class Indoors {
  room: Room | null = null;
  private going: { to: Room | null; time: number; swapped: boolean } | null = null;
  private readonly curtain = el('div', 'curtain');
  constructor(private readonly g: Game, ui: HTMLElement) { this.curtain.setAttribute('aria-hidden', 'true'); ui.prepend(this.curtain); }

  /** Halfway through a door: the game waits. */
  get moving(): boolean { return this.going !== null; }
  /** Where he is as far as the town is concerned. */
  get townSpot(): { x: number; z: number } { return this.room?.outside ?? this.g.player; }
  private refusal(): string | null {
    const { g } = this; if (g.police.stars) return 'الشرطة وراك. ما حد بيفتح لك.'; if (g.activities.delivery || g.jobs.busy || g.race) return 'خلّص اللي في يدك أول.'; return null;
  }
  enter(id: RoomId): void {
    const { g } = this; if (this.going || this.room || g.inCar || g.player.down || g.brawl.active) return;
    const no = this.refusal(); if (no) { g.hud.toast('الباب مسكّر', no, 'bad'); return; }
    g.hands.drop(); this.going = { to: g.world.rooms[id], time: 0, swapped: false }; g.audio.door();
  }
  leave(): void { if (this.going || !this.room) return; this.g.hands.drop(); this.going = { to: null, time: 0, swapped: false }; this.g.audio.door(); }
  /** Straight out, without the short darkness, when something else needs him in town. */
  reset(): void { this.going = null; this.curtain.style.opacity = '0'; if (this.room) { this.g.hands.drop(); this.swap(null); } }

  /** Moves a change of place along; runs even while the rest of the game waits. */
  frame(dt: number): void {
    const m = this.going; if (!m) return; m.time += dt;
    if (!m.swapped && m.time >= DARK) { m.swapped = true; this.swap(m.to); }
    this.curtain.style.opacity = String(m.swapped ? Math.max(0, 1 - (m.time - DARK) / BACK) : Math.min(1, m.time / DARK));
    if (m.time >= DARK + BACK) { this.going = null; if (this.room) this.g.happened({ type: 'enter', room: this.room.id }); }
  }
  private swap(to: Room | null): void {
    const { g } = this, from = this.room; if (from) { from.group.visible = false; g.people.recall(g.state.hour); }
    this.room = to; for (const part of g.townGroups) part.visible = !to; const at: Stand = to ? to.inside : from!.outside;
    g.player.teleport(at.x, at.z, at.heading); g.chase.snap(at.x, at.z, at.heading);
    if (!to) { g.sky.open(); return; }
    to.group.visible = true; to.show?.(g.state.hostel); this.fill(to); g.hud.toast(to.name, pick(GREETING[to.id]));
  }

  // ---- who is there ----
  /** Puts everybody where they belong after time has passed. */
  refresh(): void { if (!this.room) return; this.g.people.recall(this.g.state.hour); this.fill(this.room); }
  private fill(room: Room): void { if (room.id === 'hostel') this.homies(room); else if (room.id === 'karak') this.customers(room); else this.classmates(room); this.g.stories.gather(room.id); }
  private homies(room: Room): void {
    const { g } = this, h = g.state.hour, { stands, seats } = room, night = h >= 23.5 || h < 5.5, step = g.runner.step, hidden = step?.type === 'enter' ? step.hidden ?? [] : [], on = (i: number): Hosted => this.onSeat(seats[i]), lying = (s: Stand, lie: number): Hosted => ({ ...s, lie });
    const [bed, floor] = [stands.nap, stands.mat], third: Stand = { ...stands.nap, x: stands.nap.x + 1.6 };
    const places: Record<HomieId, Hosted | null> = {
      tannah: night ? null : h < 17.5 ? on(3) : on(4), abboud: night ? lying(floor, 0.2) : h < 11 ? { ...stands.fridge } : on(0),
      arees: night ? null : { ...stands.mirror }, jaddo: night ? lying(third, 0.47) : h < 16 ? { ...stands.floor } : on(2), abufarah: night || h >= 15 ? lying(bed, 0.47) : { ...stands.kitchen },
    };
    for (const id of HOMIES) { const n = g.people.npcs.get(id)!, place = places[id]; if (place && !hidden.includes(id) && dist(n.x, n.z, ...g.world.home.spawn) < NEAR_HOME) g.people.host(id, place); }
  }
  private onSeat(seat: Seat): Hosted { const e = seat.place.elements; return { x: seat.x, z: seat.z, heading: Math.atan2(e[8], e[10]), seat }; }
  private customers(room: Room): void {
    const { g } = this, { server } = room.stands; g.people.host('karak', server);
    const guests = [...g.people.npcs.values()].filter((n) => (n.role === 'regular' || n.role === 'player') && n.haunt === 'karak').slice(0, TEACHING); guests.forEach((n, i) => g.people.host(n.id, this.onSeat(room.seats[(i * 2 + (i > 4 ? 1 : 0)) % room.seats.length])));
  }
  private classmates(room: Room): void {
    const { g } = this; g.people.host('prof', room.stands.teacher); if (g.state.hour < 7 || g.state.hour > 16) return;
    const free = room.seats.filter((_, i) => i !== HIS_SEAT && (i * 7) % 5 < 2); [...g.people.npcs.values()].filter((n) => n.haunt === 'campus' && n.role !== 'gardener').slice(0, CLASS_SIZE).forEach((n, i) => { if (free[i]) g.people.host(n.id, this.onSeat(free[i])); });
  }

  /** The nearest empty chair within reach. */
  chair(reach = SEAT_REACH): Seat | null {
    const { player } = this.g; return this.room?.seats.filter((s) => !s.taken && dist(s.x, s.z, player.x, player.z) < reach).sort((a, b) => dist(a.x, a.z, player.x, player.z) - dist(b.x, b.z, player.x, player.z))[0] ?? null;
  }
  /** What E does in here. */
  spots(): Spot[] {
    const { g, room } = this, out: Spot[] = [], p = g.player; if (!room || this.going) return out;
    const add = (s: { x: number; z: number }, r: number, label: string, run: Spot['run']) => { if (dist(s.x, s.z, p.x, p.z) < r) out.push({ x: s.x, z: s.z, r, label, run }); };
    add(room.inside, DOOR, 'اطلع برّع', () => this.leave());
    if (room.id === 'hostel') { add(room.stands.bed, 1.3, 'ارقد للصبح واحفظ', () => g.activities.sleep()); for (const id of HOMIES) { const n = g.people.npcs.get(id)!; if (n.hosted) add(n, 1.9, `سولف مع ${NAMES[id]}`, () => g.activities.chat(id)); } }
    if (room.id === 'karak') add(room.stands.order, 1.5, 'اطلب من راعي الكرك', () => g.activities.karak());
    if (room.id === 'lecture') { add(room.seats[HIS_SEAT], 1.6, 'اجلس، تبدا المحاضرة', () => g.activities.lecture()); add(room.stands.teacher, 2.4, `كلّم ${NAMES.prof}`, () => g.activities.askProf()); }
    if (!out.length) for (const n of g.people.npcs.values()) if (n.hosted && n.role) add(n, 1.7, `سولف مع ${calledOf(n)}`, () => g.activities.greet(n));
    return out.sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z));
  }
  /** Doors into rooms, seen from the street. */
  doors(): Spot[] { return Object.values(this.g.world.rooms).map((r) => ({ x: r.outside.x, z: r.outside.z, r: DOOR, label: DOOR_LABEL[r.id], run: () => this.enter(r.id) })); }
}
