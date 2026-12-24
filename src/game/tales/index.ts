import { MISSIONS } from '../missions';
import type { GameState } from '../state';
import { HOMIE_TALES } from './homies';
import { NEIGHBOUR_TALES } from './neighbours';
import type { Chapter, Ending, Tale, TaleId } from './types';

export type { Chapter, Ending, Tale, TaleId } from './types';
export const TALES: readonly Tale[] = [...HOMIE_TALES, ...NEIGHBOUR_TALES];
/** How far he is in one personal story. */
export interface TaleProgress { part: number; choices: readonly string[]; /** Hours since the first day when the last part ended. */ at: number }
/** Hours between two parts, and how many stories may call at the same time. */
export const REST = 5, CALLING = 2;

const clock = (s: Pick<GameState, 'day' | 'hour'>): number => s.day * 24 + s.hour;
export const taleOf = (chapter: string): Tale | undefined => TALES.find((t) => t.chapters.some((c) => c.id === chapter));
export const progressOf = (s: GameState, id: TaleId): TaleProgress => s.tales[id] ?? { part: 0, choices: [], at: -REST };
/** The next part of a story, once the main story and enough time allow it. */
export function nextChapter(s: GameState, tale: Tale): Chapter | null {
  const done = progressOf(s, tale.id); if (s.mission <= MISSIONS.findIndex((m) => m.id === tale.after) || clock(s) - done.at < REST) return null;
  return tale.chapters[done.part] ?? null;
}
/** Every story he could go on with by visiting the person, those already begun first. */
export function ready(s: GameState): { tale: Tale; chapter: Chapter }[] {
  return TALES.flatMap((tale) => { const chapter = nextChapter(s, tale); return chapter ? [{ tale, chapter }] : []; }).sort((a, b) => Number(progressOf(s, b.tale.id).part > 0) - Number(progressOf(s, a.tale.id).part > 0));
}
/** The stories that call him by phone now: never more than two. */
export const calling = (s: GameState): { tale: Tale; chapter: Chapter }[] => ready(s).slice(0, CALLING);
export const endingOf = (tale: Tale, choices: readonly string[]): Ending | undefined => tale.endings.find((e) => choices.includes(e.when));
export const finished = (s: GameState): TaleId[] => TALES.filter((t) => progressOf(s, t.id).part >= t.chapters.length).map((t) => t.id);
/** The save after a part of a story. */
export const closeChapter = (s: GameState, tale: Tale, choices: readonly string[]): GameState => ({ ...s, tales: { ...s.tales, [tale.id]: { part: progressOf(s, tale.id).part + 1, choices: [...choices], at: clock(s) } } });
