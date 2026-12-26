import { dist } from '../core/math';
import type { Look } from '../entities/character';
import { busyJunction, onDuty, type Junction } from '../entities/rhythm';
import type { Game } from './game';
import type { Npc } from './people';

const LOOK: Look = { face: 'slim', headgear: 'peaked', outfit: 'vest', robe: '#ffffff', accent: '#141b2b', skin: '#a9714f', beard: 'short', width: 1.05 };
export const SERGEANT = 'العريف سالم صفارة';
export const SERGEANT_LINES = {
  talk: ['واقف هنا من الصبح. حتى الصفارة طلبت إجازة.', 'أأشر يمين، يروحوا يسار. أأشر يسار، يوقفوا يسلموا علي.', 'حد فتح الدريشة وسألني وين أحسن كرك. ووراه عشرين سيارة تهرّن.', 'الإيكو الرمادية مالتك؟ سمعتها قبل لا أشوفها.', 'إيدي اليمين صارت أطول من اليسار. قستها.', 'أمس وقّفت الشارع لدجاجة. شكرتني أكثر من السواق كلهم.', 'أحلم بالليل إني أصفر. حرمتي صارت توقف عند باب المطبخ.'],
  ran: ['صفرت لك! ما كانت نغمة جوالك!', 'أوقفك بإيديني الثنتين، وأنت تلوّح لي؟', 'حفظت رقمك! ...لا، هذا رقم اللي قدامك.', 'وين رايح؟ حتى الدجاجة وقفت!'],
  waited: ['شوفوا الإيكو! هذا يعرف يوقف. تعلموا منه!', 'وقفت زين. لو في شهادة للوقوف، أعطيتك إياها.', 'أول واحد اليوم وقف بدون صفارة. بكتب التاريخ.'],
} as const;
/** The shopping street, where most cars meet. */
const NEAR = [-1137, -1139] as const, UNSEEN = 95, /** Metres between him and the tarmac, so that cars pass without making him jump. */ ROOM = 1.7, INSIDE = 9, APPROACH = 32, MOVING = 4, PATIENT = 3, REST = 18;
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A policeman who waves cars through the busiest crossing in the rush hours. Traffic obeys him; Haidozo gets a comment either way. */
export class JunctionDuty {
  readonly junction: Junction;
  readonly npc: Npc;
  private readonly post: readonly [number, number];
  private inside = false;
  private stood = 0;
  private quiet = 0;
  private side = -1;
  constructor(private readonly g: Game) {
    this.junction = busyJunction(g.world.graph, [...NEAR]); this.post = this.corner(); this.npc = g.people.join('sergeant', LOOK, ...this.post, 0); this.npc.still = true; this.npc.haunt = null; this.npc.habit = 'traffic';
  }
  /** The nearest place beside the tarmac from which he sees every road. */
  private corner(): [number, number] {
    const { x, z } = this.junction, { tarmac, collision } = this.g.world;
    for (let r = 3; r < 14; r += 0.5) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (![[0, 0], [ROOM, 0], [-ROOM, 0], [0, ROOM], [0, -ROOM]].some(([dx, dz]) => tarmac.has(px + dx, pz + dz)) && !collision.resolve(px, pz, 0.5).hit) return [px, pz]; }
    return [x, z];
  }
  get active(): boolean { return this.npc.haunt !== null; }
  /** What the traffic has to obey, if he is there. */
  get control(): { junction: Junction; time: number } | null { return this.active ? { junction: this.junction, time: this.g.clockTime } : null; }
  talk(): Promise<void> { return this.g.dialog.line(SERGEANT, pick(SERGEANT_LINES.talk)); }

  update(dt: number): void {
    const { g, npc, junction: j } = this, me = g.inCar ? g.ride.state : g.player, away = dist(me.x, me.z, j.x, j.z), wanted = onDuty(g.state.day, g.state.hour);
    // He comes and goes only while nobody can see it.
    if (wanted !== this.active && away > UNSEEN) npc.haunt = wanted ? undefined : null;
    if (!this.active) return;
    const time = g.clockTime, waved = j.waved(time); npc.rest = waved + Math.PI; this.quiet -= dt;
    // A car that cut the corner may have made him jump: he walks back to his place.
    const strayed = dist(npc.x, npc.z, ...this.post); if (strayed > 1.2) npc.chase = { x: this.post[0], z: this.post[1], speed: 1.5 }; else if (strayed < 0.6) npc.chase = undefined;
    const side = j.ways.indexOf(waved); if (side !== this.side) { this.side = side; if (away < 60) g.audio.whistle(); }
    this.judge(dt, away, time);
  }
  /** Did he wait, or drive on regardless? */
  private judge(dt: number, away: number, time: number): void {
    const { g, junction: j } = this; if (!g.inCar || g.police.stars) { this.inside = away < INSIDE; this.stood = 0; return; }
    const { heading, x, z } = g.ride.state, towards = Math.sin(heading) * (j.x - x) + Math.cos(heading) * (j.z - z) > 0, open = j.open(heading, time);
    if (away > INSIDE && away < APPROACH && towards && !open && g.ride.speed < 1) this.stood += dt; else if (away > APPROACH) this.stood = 0;
    const entered = away < INSIDE && !this.inside; this.inside = away < INSIDE; if (!entered || g.ride.speed < 1) return;
    const kind = !open && g.ride.speed > MOVING ? 'ran' : open && this.stood > PATIENT ? 'waited' : null; this.stood = 0;
    if (!kind || this.quiet > 0) return; this.quiet = REST; if (kind === 'ran') g.audio.whistle(); g.hud.toast(SERGEANT, pick(SERGEANT_LINES[kind]), kind === 'ran' ? 'bad' : 'info');
  }
}
