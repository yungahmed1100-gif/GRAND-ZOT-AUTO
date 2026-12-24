import { clamp, type Vec2 } from '../core/math';
import type { VehicleKind } from '../entities/carModel';

export type HaulId = 'karak' | 'water';
export interface HaulKind { kind: VehicleKind; stops: number; /** Side push in m/s² the load can take before it spills. */ calm: number; /** Percent lost per second for every m/s² beyond that. */ slosh: number; /** Percent lost per m/s of a crash. */ crash: number; pay: number; perKm: number; pace: number; slack: number }
/** Two ways to earn with something borrowed: cups on a motorcycle, water in a lorry. */
export const HAULS: Record<HaulId, HaulKind> = {
  karak: { kind: 'bike', stops: 3, calm: 10.5, slosh: 1.8, crash: 2, pay: 2.5, perKm: 1.4, pace: 10, slack: 45 },
  water: { kind: 'tanker', stops: 2, calm: 4.1, slosh: 2.2, crash: 1.6, pay: 6, perKm: 2.4, pace: 7, slack: 90 },
};
/** What is left in the tank after one step of being pushed around. */
export const spill = (load: number, push: number, dt: number, h: HaulKind): number => clamp(load - Math.max(0, push - h.calm) * h.slosh * dt, 0, 100);
export const haulPay = (metres: number, load: number, h: HaulKind): number => Math.round((h.pay + (metres / 1000) * h.perKm) * (0.3 + 0.7 * (clamp(load, 0, 100) / 100)) * 10) / 10;

/** One trip: get the right vehicle, visit every stop, keep the load inside. */
export class Haul {
  load = 100;
  left = 0;
  /** Which stop is next; -1 while still looking for the vehicle. */
  at = -1;
  private speed: Vec2 | null = null;
  private push = 0;
  constructor(readonly id: HaulId, readonly stops: readonly { x: number; z: number; name: string }[], readonly metres: number) {}
  get rules(): HaulKind { return HAULS[this.id]; }
  get next(): { x: number; z: number; name: string } | null { return this.at < 0 ? null : this.stops[this.at] ?? null; }
  begin(): void { this.at = 0; this.left = this.metres / this.rules.pace + this.rules.slack; }
  /** Feels how the vehicle was thrown about since the last step. */
  feel(vx: number, vz: number, dt: number): void {
    if (this.at < 0 || dt <= 0) return;
    if (this.speed) { const now = Math.hypot(vx - this.speed[0], vz - this.speed[1]) / dt; this.push += (Math.min(now, 16) - this.push) * Math.min(1, dt * 7); this.load = spill(this.load, this.push, dt, this.rules); }
    this.speed = [vx, vz];
  }
  bump(impact: number): void { if (this.at >= 0) this.load = clamp(this.load - impact * this.rules.crash, 0, 100); }
}
