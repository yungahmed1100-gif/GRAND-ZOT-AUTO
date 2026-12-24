import { clamp } from '../core/math';

export const KICKS = 5, TO_WIN = 3;
const SWING = 1.9, FLIGHT = 0.55, PAUSE = 1.5, STEADY = 0.4, POST = 0.94, REACH = 0.4, DIVES = [-0.62, 0, 0.62] as const;
export type Kick = 'goal' | 'saved' | 'wide';
/** Where the ball ends up against where the keeper went; both run from post (-1) to post (1). */
export const judge = (aim: number, keeper: number): Kick => (Math.abs(aim) > POST ? 'wide' : Math.abs(aim - keeper) < REACH ? 'saved' : 'goal');

/** Five penalties. The aim swings from side to side until he kicks, and the keeper has to guess. */
export class Shootout {
  readonly results: Kick[] = [];
  aim = 0;
  keeper = 0;
  /** 0 on the spot, 1 at the goal. */
  flight = 0;
  private dive = 0;
  private clock = 0;
  /** Time since the ball was put down, so the key that started this does not kick too. */
  private ready = 0;
  private phase: 'aim' | 'fly' | 'rest' = 'aim';
  constructor(private readonly random: () => number = Math.random) {}
  get goals(): number { return this.results.filter((r) => r === 'goal').length; }
  get over(): boolean { return this.phase === 'aim' && this.results.length >= KICKS; }
  get aiming(): boolean { return this.phase === 'aim' && !this.over; }

  /** Returns the result in the moment the ball arrives. Every kick swings faster than the last one. */
  update(dt: number, kick: boolean): Kick | null {
    if (this.over) return null;
    this.clock += dt;
    if (this.phase === 'aim') {
      this.ready += dt;
      this.aim = Math.sin(this.clock * (SWING + this.results.length * 0.35)) * 1.12;
      if (!kick || this.ready < STEADY) return null;
      this.dive = DIVES[Math.min(2, Math.floor(this.random() * 3))]; this.phase = 'fly'; this.clock = this.ready = 0; return null;
    }
    if (this.phase === 'fly') {
      this.flight = clamp(this.clock / FLIGHT, 0, 1); this.keeper = this.dive * this.flight;
      if (this.flight < 1) return null;
      const result = judge(this.aim, this.dive); this.results.push(result); this.phase = 'rest'; this.clock = 0; return result;
    }
    if (this.clock > PAUSE) { this.phase = 'aim'; this.clock = this.random() * 3; this.flight = this.keeper = 0; }
    return null;
  }
}
