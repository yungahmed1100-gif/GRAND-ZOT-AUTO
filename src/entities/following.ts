import { clamp } from '../core/math';

/**
 * How a driver uses his pedals: the Intelligent Driver Model of Treiber, Hennecke and Helbing.
 * He wants his own speed, keeps two metres and about a second to whoever is in front, and brakes earlier the faster he comes closer.
 */
export interface Leader { /** Metres between the bumpers. */ gap: number; /** His speed along the same way, in metres per second. */ speed: number }
const PULL = 1.9, COMFORT = 2.6, STAND_OFF = 2, HEADWAY = 1.05, HARDEST = 9, LEAST_GAP = 0.3;

/** Metres per second squared, negative when braking. */
export function pace(speed: number, wanted: number, lead: Leader | null): number {
  const free = 1 - (speed / Math.max(wanted, 0.5)) ** 4; if (!lead) return clamp(PULL * free, -COMFORT * 1.5, PULL);
  const room = STAND_OFF + Math.max(0, speed * HEADWAY + (speed * (speed - lead.speed)) / (2 * Math.sqrt(PULL * COMFORT)));
  return clamp(PULL * (free - (room / Math.max(lead.gap, LEAST_GAP)) ** 2), -HARDEST, PULL);
}
