import type { VehicleKind } from '../entities/carModel';
import type { RoomId } from '../world/rooms';
import type { Mission, PlaceId, Step } from './missions';
import { STOPPED } from './nextStep';

export type FailReason = 'timeout' | 'damage' | 'busted' | 'quiz' | 'beaten' | 'outrun' | 'noticed' | 'lost' | 'missed';
export const FAIL_TEXT: Record<FailReason, string> = { timeout: 'خلص الوقت!', damage: 'خربت كل شي!', busted: 'مسكتك الشرطة!', quiz: 'رسبت... راجع وارجع.', beaten: 'الأرض باردة، صح؟', outrun: 'سبقك، وهرّن لك بعد.', noticed: 'حس بك! يا حيدوزو، حتى الإيكو كانت تهمس.', lost: 'ضاع منك. سيارة بيضا في بلاد كلها سيارات بيضا.', missed: 'الخباز صدّها. وبعده يسألك: خبز ولا بدون؟' };
export interface World { x: number; z: number; inCar: boolean; speed: number; money: number; stars: number; /** What he is driving. */ kind?: VehicleKind | null; at(place: PlaceId): readonly [number, number] }
export interface RunnerEvents { onStep(step: Step): void; onComplete(m: Mission): void; onFail(m: Mission, reason: FailReason): void; onVisit(place: PlaceId): void }
/** Things that happen elsewhere in the game and may finish a step. */
export type Happening = { type: 'fight'; rowdy: string; won: boolean } | { type: 'photo' } | { type: 'throw'; metres: number } | { type: 'topple'; count: number } | { type: 'race'; won: boolean } | { type: 'paid'; money: number } | { type: 'tail'; result: 'arrived' | 'noticed' | 'lost' } | { type: 'penalties'; won: boolean } | { type: 'enter'; room: RoomId };
/** How close counts as there, by car and on foot. */
export const ARRIVE_CAR = 9, ARRIVE_FOOT = 5;
const MAX_DAMAGE = 100, DAMAGE_PER_IMPACT = 3.5, HARMLESS_IMPACT = 2, IN_FRAME = 60;

/** Walks through a mission's steps. Knows nothing about rendering or UI. */
export class MissionRunner {
  mission: Mission | null = null;
  timeLeft: number | null = null;
  damage = 0;
  drift = 0;
  /** Things knocked over in this step. */
  toppled = 0;
  /** Paid for work in this step. */
  earned = 0;
  remaining: PlaceId[] = [];
  private index = 0;
  private chaseStarted = false;
  /** What he decided, in this part and in earlier ones. */
  choices: readonly string[] = [];
  constructor(private readonly events: RunnerEvents) {}

  /** Which step he is at. */
  get at(): number { return this.index; }
  get step(): Step | null { return this.mission?.steps[this.index] ?? null; }
  get targets(): PlaceId[] { const s = this.step; return s?.type === 'goto' || s?.type === 'film' ? [s.place] : s?.type === 'tour' ? this.remaining : s?.type === 'earn' ? ['karak'] : []; }

  start(m: Mission, choices: readonly string[] = []) { this.choices = choices; this.mission = m; this.index = -1; this.damage = 0; this.advance(); }
  abort() { this.mission = null; this.timeLeft = null; }
  /** Moves on; `say` and `quiz` steps wait for the UI to call this. */
  advance() {
    if (!this.mission) return;
    const { steps } = this.mission; do this.index++; while (steps[this.index]?.when && !this.choices.includes(steps[this.index].when!));
    const next = steps[this.index];
    if (!next) { const done = this.mission; this.abort(); this.events.onComplete(done); return; }
    this.timeLeft = next.type === 'goto' || next.type === 'tour' ? next.limit ?? null : null;
    this.drift = 0; this.toppled = 0; this.earned = 0; this.chaseStarted = false;
    this.remaining = next.type === 'tour' ? [...next.places] : [];
    this.events.onStep(next);
  }
  fail(reason: FailReason) { const m = this.mission; if (!m) return; this.abort(); this.events.onFail(m, reason); }
  /** Answers a `choose` step. */
  choose(id: string) { if (this.step?.type !== 'choose') return; this.choices = [...this.choices, id]; this.advance(); }
  /** Whether the passengers are still waiting to be picked up. */
  get awaiting(): boolean { const at = this.mission?.pickup; return at !== undefined && this.index <= this.mission!.steps.findIndex((s) => s.type === 'goto' && s.place === at); }
  addDrift(points: number) { if (this.step?.type === 'drift') this.drift += points; }
  addImpact(force: number) {
    const s = this.step;
    if (s?.type !== 'goto' || !s.careful || force < HARMLESS_IMPACT) return;
    this.damage += force * DAMAGE_PER_IMPACT;
    if (this.damage >= MAX_DAMAGE) this.fail('damage');
  }

  happened(e: Happening, w: Pick<World, 'x' | 'z' | 'at'>): void {
    const s = this.step;
    if (e.type === 'fight' && s?.type === 'fight' && s.rowdy === e.rowdy) { if (e.won) this.advance(); else this.fail('beaten'); }
    else if (e.type === 'race' && s?.type === 'race') { if (e.won) this.advance(); else this.fail('outrun'); }
    else if (e.type === 'tail' && s?.type === 'tail') { if (e.result === 'arrived') this.advance(); else this.fail(e.result); }
    else if (e.type === 'penalties' && s?.type === 'penalties') { if (e.won) this.advance(); else this.fail('missed'); }
    else if (e.type === 'paid' && s?.type === 'earn') { this.earned += e.money; if (s.work && this.earned >= s.money) this.advance(); }
    else if (e.type === 'enter' && s?.type === 'enter') { if (e.room === s.room) this.advance(); }
    else if (e.type === 'throw' && s?.type === 'throw') { if (e.metres >= s.metres) this.advance(); }
    else if (e.type === 'topple' && s?.type === 'topple') { this.toppled += e.count; if (this.toppled >= s.count) this.advance(); }
    else if (e.type === 'photo' && s?.type === 'film') { const [x, z] = w.at(s.place); if (Math.hypot(x - w.x, z - w.z) < IN_FRAME) { this.events.onVisit(s.place); this.advance(); } }
  }

  update(dt: number, w: World) {
    const s = this.step;
    if (!s) return;
    if (this.timeLeft !== null && (this.timeLeft -= dt) <= 0) { this.fail('timeout'); return; }
    const reached = (p: PlaceId) => { const [x, z] = w.at(p); return Math.hypot(x - w.x, z - w.z) < (w.inCar ? ARRIVE_CAR : ARRIVE_FOOT) && w.speed < STOPPED; };
    if (s.type === 'goto' && reached(s.place) && (!s.needsCar || w.inCar) && (!s.kind || w.kind === s.kind)) { this.events.onVisit(s.place); this.advance(); }
    else if (s.type === 'tour') {
      const hit = this.remaining.find(reached);
      if (hit) { this.remaining = this.remaining.filter((p) => p !== hit); this.events.onVisit(hit); if (!this.remaining.length) this.advance(); }
    } else if (s.type === 'drift' && this.drift >= s.points) this.advance();
    else if (s.type === 'borrow' && w.kind === s.kind) this.advance();
    else if (s.type === 'earn' && !s.work && w.money >= s.money) this.advance();
    else if (s.type === 'chase') { if (w.stars > 0) this.chaseStarted = true; else if (this.chaseStarted) this.advance(); }
  }
}
