import { clamp } from '../core/math';

export const MAX_STARS = 5;
/** How far an officer recognises the car he is after, and someone he has no description of. */
export const SIGHT = 45, SIGHT_PER_STAR = 9, SIGHT_UNKNOWN = 20;
/** Seconds after a report in which the radio still tells every patrol where he is. */
const RADIO = 3;
const LOSE_SIGHT = 1.6, HIDE_BASE = 3, HIDE_PER_STAR = 3, OUTSIDE_BONUS = 2, RADIUS_BASE = 70, RADIUS_PER_STAR = 18, BUST_RANGE = 6.5, BUST_SPEED = 2, BUST_TIME = 2;

export interface Suspect { x: number; z: number; speed: number; /** The car he sits in, or null on foot. */ vehicle: object | null }
export type PursuitEvent = 'busted' | 'escaped' | null;

/** The rules of a chase, without any cars: who is wanted, what the police know, and when it is over. */
export class Pursuit {
  heat = 0;
  /** Where he was last seen, and in what. */
  lastSeen = { x: 0, z: 0 };
  private described: object | null = null;
  private unseen = 0;
  private hidden = 0;
  private bust = 0;

  get stars() { return Math.ceil(this.heat); }
  get searching() { return this.heat > 0 && this.unseen > LOSE_SIGHT; }
  get radius() { return RADIUS_BASE + RADIUS_PER_STAR * this.stars; }
  /** 0 when just lost, 1 when they give up. */
  get cooled() { return clamp(this.hidden / (HIDE_BASE + HIDE_PER_STAR * this.stars), 0, 1); }
  sightRange(s: Suspect) { return s.vehicle === this.described ? SIGHT + SIGHT_PER_STAR * this.stars : SIGHT_UNKNOWN; }

  /** A crime is always reported with a place and a description. */
  report(amount: number, s: Suspect) {
    this.heat = clamp(this.heat + amount, 0, MAX_STARS); this.unseen = -RADIO; this.hidden = 0; this.lastSeen = { x: s.x, z: s.z }; this.described = s.vehicle;
  }
  /** New paint: the description no longer fits, unless an officer is watching. */
  forget(): boolean { if (!this.heat || !this.searching) return false; this.clear(); return true; }
  clear() { this.heat = this.unseen = this.hidden = this.bust = 0; this.described = null; }

  /** `nearest` is how far the closest officer on foot is, not the closest car. */
  update(dt: number, seen: boolean, nearest: number, s: Suspect): PursuitEvent {
    if (!this.heat) return null;
    if (seen) { this.unseen = this.hidden = 0; this.lastSeen = { x: s.x, z: s.z }; this.described = s.vehicle; }
    else {
      this.unseen += dt;
      if (this.searching) this.hidden += dt * (Math.hypot(s.x - this.lastSeen.x, s.z - this.lastSeen.z) > this.radius ? OUTSIDE_BONUS : 1);
    }
    this.bust = seen && nearest < BUST_RANGE && s.speed < BUST_SPEED ? this.bust + dt : 0;
    if (this.bust > BUST_TIME) { this.clear(); return 'busted'; }
    if (this.cooled >= 1) { this.clear(); return 'escaped'; }
    return null;
  }
}

/** Walks from the officer's eye to the suspect and asks whether anything solid stands between them. */
export function hasLineOfSight(ax: number, az: number, bx: number, bz: number, blocked: (x: number, z: number) => boolean, step = 2.5): boolean {
  const d = Math.hypot(bx - ax, bz - az), n = Math.floor(d / step);
  for (let i = 1; i < n; i++) if (blocked(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
  return true;
}
