import { ACT_ONE } from './act1';
import { ACT_TWO } from './act2';
import { ACT_THREE } from './act3';
import type { Mission } from './types';

export type { Line, Mission, PlaceId, Question, Step } from './types';

/** The whole story in order. A save stores an index into this list. */
export const MISSIONS: readonly Mission[] = [...ACT_ONE, ...ACT_TWO, ...ACT_THREE];

/** The story as it was in earlier versions; old saves count along these lists. */
const FIRST_STORY = ['wake-up', 'karak-run', 'stranded', 'jaddo-tour', 'debt', 'groom', 'drift-night', 'mountain', 'final', 'graduation'];
const SECOND_STORY = ['wake-up', 'karak-run', 'stranded', 'parking', 'jaddo-tour', 'debt', 'influencer', 'groom', 'fridge', 'drift-night', 'turbo', 'mountain', 'final', 'graduation'];
const THIRD_STORY = ['wake-up', 'karak-run', 'stranded', 'parking', 'jaddo-tour', 'debt', 'influencer', 'olympics', 'groom', 'fridge', 'drift-night', 'turbo', 'procession', 'mountain', 'final', 'graduation'];
const FOURTH_STORY = ['wake-up', 'karak-run', 'stranded', 'parking', 'jaddo-tour', 'debt', 'honours', 'influencer', 'olympics', 'trophy', 'groom', 'fridge', 'oil', 'drift-night', 'turbo', 'inspection', 'procession', 'dinner', 'mountain', 'last-bus', 'final', 'graduation'];
const STORIES: Readonly<Record<number, readonly string[]>> = { 1: FIRST_STORY, 2: SECOND_STORY, 3: THIRD_STORY, 4: FOURTH_STORY };
/** Which story an index in a save belongs to. */
export const STORY = 5;
/** Finds the same mission again for a save from an older story. A finished story stays finished. */
export function resumeAt(index: number, story: number | undefined): number {
  if (story === STORY) return Math.min(index, MISSIONS.length);
  const id = (STORIES[story ?? 1] ?? FIRST_STORY)[index], at = MISSIONS.findIndex((m) => m.id === id);
  return at < 0 ? MISSIONS.length : at;
}

/** What is taken as decided when an older save is already past a decision. */
const USUAL: Readonly<Record<string, string>> = { oil: 'car', dinner: 'table' };
/** The decisions of the main story up to a mission: exactly one for each that is behind him. */
export function settlePlot(mission: number, plot: readonly string[]): string[] {
  return MISSIONS.slice(0, mission).flatMap((m) => m.steps.flatMap((s) => (s.type === 'choose' ? [s.options.find((o) => plot.includes(o.id))?.id ?? USUAL[m.id]] : [])));
}

/** How the graduation ends. Whoever heard the truth first is there first. */
export function graduationOf(plot: readonly string[]): { title: string; text: string } {
  if (plot.includes('father')) return { title: 'ثمان كلمات', text: 'أبوك قالها قدام الكل، وراح يفحص الزيت. حيدوزو صار خريج، والبلاد كلها مفتوحة لك.' };
  if (plot.includes('hide')) return { title: 'أول صف', text: 'الكرتون معلق في السكن، فوق دفتر الديون. حيدوزو صار خريج، والبلاد كلها مفتوحة لك.' };
  return { title: 'القصة الرسمية', text: 'أمك تحكيها كل مرة أطول، والجمل صار اثنين. حيدوزو صار خريج، والبلاد كلها مفتوحة لك.' };
}
