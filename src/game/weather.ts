import { clamp } from '../core/math';

export type Sky = 'clear' | 'cloud' | 'dust' | 'rain';
/** How much of each thing is in the air or on the ground, from 0 to 1. */
export interface Air { cloud: number; dust: number; rain: number; /** Water on the streets. */ wet: number; /** How far the puddles have filled: slower than the streets get wet, and slower to dry. */ pools: number; /** Water running in the wadi. */ flow: number }
export const CALM: Air = { cloud: 0, dust: 0, rain: 0, wet: 0, pools: 0, flow: 0 };

const BLOCK_HOURS = 4, WET_GRIP = 0.16;
/** Chances out of 100. Rain is rare, as it is here. */
const ODDS: readonly (readonly [Sky, number])[] = [['clear', 62], ['cloud', 16], ['dust', 13], ['rain', 9]];
/** The first rain is promised, so everybody sees the wadi run once. */
const FIRST_RAIN = { day: 2, block: 4 };

/** The weather belongs to the day and hour, so it needs no place in the save and is the same for everyone. */
export function forecast(day: number, hour: number): Sky {
  const block = Math.floor(hour / BLOCK_HOURS);
  if (day <= 1) return 'clear';
  if (day === FIRST_RAIN.day && block === FIRST_RAIN.block) return 'rain';
  const mixed = Math.sin(day * 127.1 + block * 311.7) * 43758.5453;
  let roll = (mixed - Math.floor(mixed)) * 100;
  for (const [sky, odds] of ODDS) { roll -= odds; if (roll < 0) return sky; }
  return 'clear';
}
/** How much the air shimmers over the ground: around noon, on dry days. */
export const shimmer = (hour: number, air: Air): number => Math.max(0, 1 - Math.abs(hour - 13) / 3.4) * (1 - Math.max(air.cloud, air.wet, air.rain));
/** Rain waits behind the clouds while he is on a mission: slippery roads would decide it by luck. */
export const holdRain = (sky: Sky, onMission: boolean): Sky => (sky === 'rain' && onMission ? 'cloud' : sky);
const toward = (value: number, goal: number, rise: number, fall: number, dt: number) => (goal > value ? Math.min(goal, value + dt / rise) : Math.max(goal, value - dt / fall));

/** Lets the air follow the forecast slowly: clouds first, then rain, then wet streets, and last the wadi. */
export function stepAir(air: Air, sky: Sky, dt: number): Air {
  const cloud = toward(air.cloud, sky === 'rain' ? 1 : sky === 'cloud' ? 0.75 : 0, 18, 30, dt);
  const rain = toward(air.rain, sky === 'rain' && cloud > 0.7 ? 1 : 0, 10, 8, dt);
  return { cloud, rain, dust: toward(air.dust, sky === 'dust' ? 1 : 0, 25, 30, dt), wet: toward(air.wet, rain > 0.2 ? 1 : 0, 22, 110, dt), pools: toward(air.pools, rain > 0.2 ? 1 : 0, 45, 220, dt), flow: toward(air.flow, air.wet > 0.6 && rain > 0.2 ? 1 : 0, 35, 160, dt) };
}
export const wetGrip = (air: Air): number => 1 - WET_GRIP * clamp(air.wet, 0, 1);

export const SKY_NAMES: Record<Sky, string> = { clear: 'صحو', cloud: 'غيم', dust: 'غبار', rain: 'مطر' };
/** What the phone shows when the weather turns. */
export const SKY_NEWS: Record<Sky, readonly [title: string, text: string]> = {
  clear: ['صحا الجو', 'والغسيل اللي على السطح يشكركم.'],
  cloud: ['غيّمت', 'جدو يقول بتمطر. كان يشتغل في الأرصاد. يقول.'],
  dust: ['غبار', 'سكّر الدريشة. والثانية. واللي في المطبخ.'],
  rain: ['مطر!', 'البلاد كلها طلعت تصور. انتبه، الشارع زلق.'],
};
export const WADI_NEWS = ['الوادي نازل!', 'لا تقطعه بالسيارة، حتى لو قال لك عريس الجنة: عادي.'] as const;
