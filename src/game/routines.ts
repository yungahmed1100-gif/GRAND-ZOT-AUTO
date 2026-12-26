import type { Vec2 } from '../core/math';
import type { Whole } from '../entities/character';
import { MEET } from '../world/things';

export type Haunt = 'campus' | 'karak' | 'pitch' | 'castle' | 'site' | 'shops' | 'falaj' | 'mud' | 'meet';
export interface Shift { from: number; to: number; at: Haunt }
export type Role = 'student' | 'player' | 'regular' | 'elder' | 'worker' | 'courier' | 'gardener' | 'tourist' | 'shopper' | 'racer' | 'neighbour' | 'staff';
/** What somebody does with their hands while standing or sitting around. */
export type Habit = 'talk' | 'phone' | 'sweep' | 'photo' | 'sit' | /** Waves cars through. */ 'traffic';
/** Centre and radius of each place people hang around. */
export const HAUNTS: Record<Haunt, { at: Vec2; radius: number }> = {
  campus: { at: [-370, 120], radius: 95 }, karak: { at: [-960, -1132], radius: 45 }, pitch: { at: [-190, -365], radius: 24 }, castle: { at: [-1000, -1338], radius: 26 },
  site: { at: [-640, -540], radius: 16 }, shops: { at: [-560, -1150], radius: 40 }, falaj: { at: [-905, -1190], radius: 16 }, mud: { at: [-228, -1372], radius: 16 }, meet: { at: MEET, radius: 9 },
};

/** Where each kind of person spends the day. Outside these hours they are at home. */
const DAYS: Record<Role, readonly Shift[]> = {
  student: [{ from: 7, to: 16, at: 'campus' }],
  player: [{ from: 7, to: 15.5, at: 'campus' }, { from: 16, to: 18.2, at: 'pitch' }, { from: 19, to: 23, at: 'karak' }],
  regular: [{ from: 6.5, to: 18, at: 'karak' }, { from: 18.6, to: 24, at: 'karak' }],
  elder: [{ from: 6, to: 11, at: 'castle' }, { from: 16, to: 18, at: 'castle' }],
  worker: [{ from: 6, to: 12, at: 'site' }, { from: 14, to: 17.5, at: 'site' }],
  courier: [{ from: 9, to: 14, at: 'shops' }, { from: 16, to: 23, at: 'shops' }],
  gardener: [{ from: 6, to: 11, at: 'campus' }, { from: 15, to: 18, at: 'falaj' }],
  tourist: [{ from: 8.5, to: 12, at: 'castle' }, { from: 12, to: 14.5, at: 'falaj' }, { from: 15, to: 18, at: 'mud' }],
  shopper: [{ from: 8, to: 13, at: 'shops' }, { from: 16, to: 21.5, at: 'shops' }],
  racer: [{ from: 16.5, to: 24, at: 'meet' }],
  neighbour: [{ from: 6.5, to: 10.5, at: 'mud' }, { from: 15.5, to: 19, at: 'falaj' }],
  staff: [{ from: 7, to: 15.5, at: 'campus' }],
};
export const whereabouts = (role: Role, hour: number): Haunt | null => DAYS[role].find((s) => hour >= s.from && hour < s.to)?.at ?? null;

/** Habits are dealt out in this order among the people of a role; talkers come in pairs. */
export const HABITS: Record<Role, readonly (Habit | null)[]> = {
  student: ['talk', 'talk', 'phone', null], player: ['phone', null], regular: ['sit', 'sit', 'talk', 'talk', 'phone', 'sit'], elder: ['talk', 'talk'],
  worker: ['sweep', 'talk', 'talk', 'phone'], courier: ['phone', null], gardener: ['sweep', 'sweep'], tourist: ['photo', 'talk', 'talk', 'photo'], shopper: ['phone', 'talk', 'talk', null], racer: ['talk', 'talk', 'sit', 'phone', 'sit'],
  neighbour: ['talk', 'talk', 'phone', 'talk', 'talk', null, 'photo'], staff: ['phone', 'talk', 'talk', null, 'phone'],
};
/** The working clothes of a role, if it has any. */
export const UNIFORMS: Partial<Record<Role, readonly Whole[]>> = { worker: ['foreman', 'builder', 'foreman', 'builder'], courier: ['courier'], gardener: ['gardener'], racer: ['sporty', 'office'] };
