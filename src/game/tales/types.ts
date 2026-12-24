import type { SpeakerId } from '../cast';
import type { Mission } from '../missions';
import type { Reward } from '../state';

export type TaleId = 'tannah' | 'abboud' | 'arees' | 'jaddo' | 'abufarah' | 'racer' | 'prof' | 'layan' | 'wadha';
/** One part of a personal story: a small mission that begins with a phone message. */
export interface Chapter extends Mission { sms: string }
export interface Ending { /** The choice that leads here. */ when: string; title: string; text: string; reward: Reward }
export interface Tale { id: TaleId; /** Whom to talk to. */ who: SpeakerId; title: string; /** The mission that must be behind him first. */ after: string; chapters: readonly Chapter[]; endings: readonly Ending[] }
