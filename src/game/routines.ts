import type { Vec2 } from '../core/math';

export type Haunt = 'campus' | 'karak' | 'pitch' | 'castle';
export interface Shift { from: number; to: number; at: Haunt }
export type Role = 'student' | 'player' | 'regular' | 'elder';
/** Centre and radius of each place people hang around. */
export const HAUNTS: Record<Haunt, { at: Vec2; radius: number }> = { campus: { at: [-370, 120], radius: 95 }, karak: { at: [-960, -1132], radius: 45 }, pitch: { at: [-190, -365], radius: 24 }, castle: { at: [-1000, -1338], radius: 26 } };

/** Where each kind of person spends the day. Outside these hours they are at home. */
const DAYS: Record<Role, readonly Shift[]> = {
  student: [{ from: 7, to: 16, at: 'campus' }],
  player: [{ from: 7, to: 15.5, at: 'campus' }, { from: 16, to: 18.2, at: 'pitch' }, { from: 19, to: 23, at: 'karak' }],
  regular: [{ from: 6.5, to: 18, at: 'karak' }, { from: 18.6, to: 24, at: 'karak' }],
  elder: [{ from: 6, to: 11, at: 'castle' }, { from: 16, to: 18, at: 'castle' }],
};
export const whereabouts = (role: Role, hour: number): Haunt | null => DAYS[role].find((s) => hour >= s.from && hour < s.to)?.at ?? null;
