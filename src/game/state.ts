import { mend, type Shapes } from './mend';
import type { CarSpec } from '../entities/carPhysics';
import { clamp } from '../core/math';
import type { TaleId, TaleProgress } from './tales';
import { resumeAt, settlePlot, STORY } from './missions';

export type UpgradeId = 'engine' | 'tyres' | 'brakes';
export interface Stats { driven: number; topKmh: number; bestDrift: number; deliveries: number; onTime: number; late: number; numbers: number; roasts: number; fines: number; escapes: number; borrowed: number; props: number; fights: number; photos: number; fares: number; shootouts: number; /** Metres. */ bestJump: number; /** Metres. */ farthestThrow: number }
/** A clip in the feed. Its picture lives only in memory. */
export interface Post { id: number; moment: string; day: number; hour: number; caption: string; likes: number; comments: (readonly [who: string, text: string])[] }
export interface Entry { amount: number; day: number; hour: number }
export interface GameState {
  version: 1; money: number; gpa: number; attendance: number; rep: number; day: number; hour: number; /** An index into MISSIONS, valid for this `story`. */ mission: number; story?: number; /** What he decided in the main story. */ plot: string[];
  upgrades: Record<UpgradeId, number>; rims: string; paint: string; stats: Stats;
  visited: string[]; cafes: string[]; dallahs: number[]; achievements: string[]; attended: string[]; talkedTo: string[];
  posts: Post[]; followers: number; ledger: Entry[]; /** Owed to Abu Farah. */ debt: number; /** Bought for the hostel. */ hostel: string[]; /** Kinds of car won for good. */ garage: string[]; /** Personal stories. */ tales: Partial<Record<TaleId, TaleProgress>>;
}
export const MAX_LEVEL = 3;
export const UPGRADE_COST = [12, 28, 55] as const;
const SAVE_KEY = 'grand-zot-auto';
const SHAPES: Shapes = { dallahs: 0, posts: { id: 0, moment: '', caption: '', likes: 0, comments: [], day: 0, hour: 0 }, ledger: { amount: 0, day: 0, hour: 0 }, tales: { part: 0, choices: [], at: 0 } };

export const newGame = (): GameState => ({
  version: 1, money: 5, gpa: 2, attendance: 80, rep: 10, day: 1, hour: 7.4, mission: 0, story: STORY,
  upgrades: { engine: 0, tyres: 0, brakes: 0 }, rims: '#8f9499', paint: OWN_PAINT,
  stats: { driven: 0, topKmh: 0, bestDrift: 0, deliveries: 0, onTime: 0, late: 0, numbers: 0, roasts: 0, fines: 0, escapes: 0, borrowed: 0, props: 0, fights: 0, photos: 0, fares: 0, shootouts: 0, bestJump: 0, farthestThrow: 0 },
  visited: [], cafes: [], dallahs: [], achievements: [], attended: [], talkedTo: [], posts: [], followers: 37, ledger: [], debt: 0, hostel: [], garage: [], tales: {}, plot: [],
});

export interface Reward { money?: number; gpa?: number; rep?: number; attendance?: number }
export const applyReward = (s: GameState, r: Reward): GameState => ({
  ...s, money: Math.max(0, Math.round((s.money + (r.money ?? 0)) * 1000) / 1000), gpa: Math.round(clamp(s.gpa + (r.gpa ?? 0), 0, 4) * 100) / 100,
  rep: clamp(s.rep + (r.rep ?? 0), 0, 100), attendance: clamp(s.attendance + (r.attendance ?? 0), 0, 100),
});
export const addStat = (s: GameState, key: keyof Stats, by = 1): GameState => ({ ...s, stats: { ...s.stats, [key]: s.stats[key] + by } });
export const bestStat = (s: GameState, key: keyof Stats, value: number): GameState => (value > s.stats[key] ? { ...s, stats: { ...s.stats, [key]: value } } : s);
export const addUnique = <K extends 'visited' | 'cafes' | 'attended' | 'talkedTo' | 'achievements' | 'hostel' | 'garage'>(s: GameState, key: K, id: string): GameState => (s[key].includes(id) ? s : { ...s, [key]: [...s[key], id] });

/** The colour of his first car, in saves from before the Echo. */
const RED_ONCE = '#b5121f';
/** The grey the Echo left the factory in, more or less. */
export const OWN_PAINT = '#6a6f74';
/** The Echo starts tired and gets quicker with every workshop visit. */
export const carSpec = (u: GameState['upgrades']): CarSpec => ({ power: 5.4 + u.engine * 1.7, topSpeed: 33 + u.engine * 6.5, grip: 5.6 + u.tyres * 1.3, brake: 10 + u.brakes * 3.2 });

export function buyUpgrade(s: GameState, id: UpgradeId): GameState | null {
  const level = s.upgrades[id];
  if (level >= MAX_LEVEL || s.money < UPGRADE_COST[level]) return null;
  return { ...applyReward(s, { money: -UPGRADE_COST[level] }), upgrades: { ...s.upgrades, [id]: level + 1 } };
}

const SLOTS = [8, 10, 12, 14], GRACE = 0.35;
export type LectureResult = 'onTime' | 'late' | 'closed' | 'done';
/** Lectures start at 8, 10, 12 and 14; one per day counts. */
export function lectureStatus(s: Pick<GameState, 'hour' | 'day' | 'attended'>): LectureResult {
  if (s.attended.includes(`day${s.day}`)) return 'done';
  if (s.hour < 7 || s.hour >= 15.5) return 'closed';
  return SLOTS.some((h) => s.hour >= h - 1 && s.hour <= h + GRACE) ? 'onTime' : 'late';
}
export const formatHour = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

export function save(s: GameState) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { console.warn('Could not save progress', e); } }
const LEDGER_KEPT = 12;
/** Writes a change of money into the bank app. */
export function recordMoney(before: GameState, after: GameState): GameState {
  const amount = Math.round((after.money - before.money) * 1000) / 1000;
  return amount ? { ...after, ledger: [{ amount, day: after.day, hour: after.hour }, ...after.ledger].slice(0, LEDGER_KEPT) } : after;
}
export function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY), was = raw ? (JSON.parse(raw) as Partial<GameState> | null) : null; if (was?.version !== 1) return null;
    const s = mend(newGame(), was, SHAPES), top = applyReward({ ...s, day: Math.max(1, Math.floor(s.day)), hour: clamp(s.hour, 0, 23.99) }, {}); // the reward of nothing also brings every score back inside its limits
    const mission = resumeAt(Math.max(0, Math.floor(s.mission)), was.story);
    return { ...top, paint: s.paint !== RED_ONCE ? s.paint : OWN_PAINT, mission, plot: settlePlot(mission, s.plot), story: STORY };
  } catch (e) { console.warn('Saved game was unreadable; starting fresh', e); return null; }
}
