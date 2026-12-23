import type { Mission, PlaceId, Step } from './missions';

export type FailReason = 'timeout' | 'damage' | 'busted' | 'quiz';
export const FAIL_TEXT: Record<FailReason, string> = { timeout: 'خلص الوقت!', damage: 'خربت كل شي!', busted: 'مسكتك الشرطة!', quiz: 'رسبت... راجع وارجع.' };
export interface World { x: number; z: number; inCar: boolean; speed: number; money: number; stars: number; at(place: PlaceId): readonly [number, number] }
export interface RunnerEvents { onStep(step: Step): void; onComplete(m: Mission): void; onFail(m: Mission, reason: FailReason): void; onVisit(place: PlaceId): void }
const ARRIVE_CAR = 9, ARRIVE_FOOT = 5, MAX_DAMAGE = 100, DAMAGE_PER_IMPACT = 3.5, HARMLESS_IMPACT = 2;

/** Walks through a mission's steps. Knows nothing about rendering or UI. */
export class MissionRunner {
  mission: Mission | null = null;
  timeLeft: number | null = null;
  damage = 0;
  drift = 0;
  remaining: PlaceId[] = [];
  private index = 0;
  private chaseStarted = false;
  constructor(private readonly events: RunnerEvents) {}

  get step(): Step | null { return this.mission?.steps[this.index] ?? null; }
  get targets(): PlaceId[] { const s = this.step; return s?.type === 'goto' ? [s.place] : s?.type === 'tour' ? this.remaining : s?.type === 'earn' ? ['karak'] : []; }

  start(m: Mission) { this.mission = m; this.index = -1; this.damage = 0; this.advance(); }
  abort() { this.mission = null; this.timeLeft = null; }
  /** Moves on; `say` and `quiz` steps wait for the UI to call this. */
  advance() {
    if (!this.mission) return;
    const next = this.mission.steps[++this.index];
    if (!next) { const done = this.mission; this.abort(); this.events.onComplete(done); return; }
    this.timeLeft = next.type === 'goto' ? next.limit ?? null : null;
    this.drift = 0; this.chaseStarted = false;
    this.remaining = next.type === 'tour' ? [...next.places] : [];
    this.events.onStep(next);
  }
  fail(reason: FailReason) { const m = this.mission; if (!m) return; this.abort(); this.events.onFail(m, reason); }
  addDrift(points: number) { if (this.step?.type === 'drift') this.drift += points; }
  addImpact(force: number) {
    const s = this.step;
    if (s?.type !== 'goto' || !s.careful || force < HARMLESS_IMPACT) return;
    this.damage += force * DAMAGE_PER_IMPACT;
    if (this.damage >= MAX_DAMAGE) this.fail('damage');
  }

  update(dt: number, w: World) {
    const s = this.step;
    if (!s) return;
    if (this.timeLeft !== null && (this.timeLeft -= dt) <= 0) { this.fail('timeout'); return; }
    const reached = (p: PlaceId) => { const [x, z] = w.at(p); return Math.hypot(x - w.x, z - w.z) < (w.inCar ? ARRIVE_CAR : ARRIVE_FOOT) && w.speed < 7; };
    if (s.type === 'goto' && reached(s.place) && (!s.needsCar || w.inCar)) { this.events.onVisit(s.place); this.advance(); }
    else if (s.type === 'tour') {
      const hit = this.remaining.find(reached);
      if (hit) { this.remaining = this.remaining.filter((p) => p !== hit); this.events.onVisit(hit); if (!this.remaining.length) this.advance(); }
    } else if (s.type === 'drift' && this.drift >= s.points) this.advance();
    else if (s.type === 'earn' && w.money >= s.money) this.advance();
    else if (s.type === 'chase') { if (w.stars > 0) this.chaseStarted = true; else if (this.chaseStarted) this.advance(); }
  }
}
