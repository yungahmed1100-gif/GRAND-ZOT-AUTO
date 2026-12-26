import type { SpeakerId } from '../cast';
import type { VehicleKind } from '../../entities/carModel';
import type { RoomId } from '../../world/rooms';
import type { Gesture } from '../../entities/character';
import type { Reward } from '../state';

export type PlaceId = 'home' | 'lecture' | 'gate' | 'karak' | 'fuel' | 'castle' | 'falaj' | 'mud' | 'bus' | 'council' | 'mountain' | 'pitch';
/** Who says what, and a gesture that goes with it. */
export type Line = readonly [SpeakerId, string, Gesture?];
/** Only for somebody who made this choice earlier in the same story. */
interface Branch { when?: string }
export interface Question { q: string; options: readonly string[]; answer: number }
export type Step = Branch & (
  | { type: 'say'; lines: Line[] }
  | { type: 'goto'; place: PlaceId; text: string; limit?: number; needsCar?: boolean; /** Only this vehicle will do, because of what is on it. */ kind?: VehicleKind; careful?: string; /** Who waits there. */ meet?: readonly SpeakerId[]; /** Everybody who stands around him for the talk that follows, instead of talking in the car. */ outside?: readonly SpeakerId[] }
  | { type: 'tour'; places: PlaceId[]; text: string; limit?: number }
  | { type: 'drift'; points: number; text: string }
  | { type: 'chase'; stars: number; text: string }
  /** Have this much; with `work`, earn it by deliveries from now on, whatever is in his pocket. */
  | { type: 'earn'; money: number; text: string; work?: true }
  /** Win a fist fight against one of the ROWDIES. */
  | { type: 'fight'; rowdy: string; text: string }
  /** Take a picture close to a place. */
  | { type: 'film'; place: PlaceId; text: string; /** Who has been standing behind him. */ meet?: readonly SpeakerId[] }
  /** Get into somebody else's car of this kind. */
  | { type: 'borrow'; kind: VehicleKind; text: string }
  /** Throw anything this far. */
  | { type: 'throw'; metres: number; text: string }
  /** Knock over this many loose things. */
  | { type: 'topple'; count: number; text: string }
  /** Pass every place in order before the rival reaches the last one. */
  | { type: 'race'; places: PlaceId[]; pace: number; text: string; rival?: 'wadha' }
  /** Follow a car through these places, neither so close that the driver notices nor so far that he is lost. */
  | { type: 'tail'; places: PlaceId[]; pace: number; text: string; /** Who gets out at the end. */ meet?: readonly SpeakerId[] }
  /** Score three of five against the baker. */
  | { type: 'penalties'; text: string }
  /** Walk into a room. */
  | { type: 'enter'; room: RoomId; text: string; meet?: readonly SpeakerId[]; /** Friends who are not to be seen in there. */ hidden?: readonly SpeakerId[] }
  /** A decision that the rest of the story remembers. */
  | { type: 'choose'; who: SpeakerId; text: string; options: readonly { id: string; label: string; /** Rials it costs to choose this. */ cost?: number }[] }
  | { type: 'quiz'; pass: number; questions: Question[] });
export interface Mission { /** Passengers get in only at this place. */ pickup?: PlaceId; id: string; title: string; from: SpeakerId; brief: string; startHour?: number; passengers?: SpeakerId[]; steps: Step[]; reward: Reward; ending?: boolean }
