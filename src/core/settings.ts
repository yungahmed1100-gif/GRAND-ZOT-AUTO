import { isTouchDevice } from './touch';

/** Choices about how the game runs, kept apart from the story so a new game does not lose them. */
export type Quality = 'high' | 'medium' | 'low';
export interface Settings { /** Everything heard, 0 to 5. */ sound: number; /** The car radio, 0 to 5. */ radio: number; /** Camera speed, 1 to 5; 3 is normal. */ look: number; quality: Quality; /** He chose the quality himself, or the device could not take more. */ picked: boolean; hints: boolean; /** Streaks at high speed, where the picture quality has them. */ blur: boolean; /** First-time hints already shown. */ seen: readonly string[] }

export const LEVELS = 5;
export const DEFAULTS: Settings = { sound: 4, radio: 4, look: 3, quality: 'high', picked: false, hints: true, blur: true, seen: [] };
/** What each choice costs the computer or phone. Everything that can be drawn lighter reads it from here. */
export interface Features {
  /** Most screen pixels per CSS pixel, and the part of them that is drawn before `Pipeline` enlarges the picture. */ ratio: number; scale: number;
  msaa: number; /** Contact shading and glow. */ glow: boolean; /** Steps a wet road takes through the last frame to find what it mirrors; 0 mirrors only the sky. */ echo: number;
  /** Sunbeams in dusty air, streaks at high speed. */ beams: boolean; blur: boolean; /** Steps into the relief of the ground near the camera; 0 leaves it flat. */ relief: number; /** Light that shines through skin, cloth and leaves. */ through: boolean; /** Metres within which still water and mirrors show the world; 0 for never. */ mirrors: number; /** Puffs, drops and sparks at once. */ motes: number;
  shadowMap: number; /** Metres from the middle to the edge of the shadows. */ shadowSpan: number;
  /** How far things are drawn, against the full distance. */ reach: number; /** Small parts cast shadows too. */ fineShadows: boolean;
  /** Steps through the clouds; 0 draws flat ones. */ clouds: number;
  /** Metres within which feet find the ground, and within which cars rock on their springs. */ feet: number; springs: number; /** Strands of hair that move in the wind. */ hair: boolean;
  /** File ending of the people models. */ people: '' | '-mid' | '-small';
  /** May settle for an even 30 frames a second when 60 is out of reach. */ halves: boolean;
}
export const FEATURES: Record<Quality, Features> = {
  high: { ratio: 1.5, scale: 0.85, msaa: 4, glow: true, echo: 16, beams: true, blur: true, relief: 6, through: true, mirrors: 11, motes: 600, shadowMap: 4096, shadowSpan: 75, reach: 1, fineShadows: true, clouds: 18, feet: 32, springs: 110, hair: true, people: '', halves: false },
  medium: { ratio: 1.25, scale: 0.75, msaa: 2, glow: true, echo: 0, beams: false, blur: false, relief: 4, through: true, mirrors: 7, motes: 320, shadowMap: 2048, shadowSpan: 60, reach: 0.8, fineShadows: true, clouds: 9, feet: 20, springs: 70, hair: true, people: '-mid', halves: true },
  low: { ratio: 1, scale: 0.75, msaa: 2, glow: false, echo: 0, beams: false, blur: false, relief: 0, through: false, mirrors: 0, motes: 140, shadowMap: 1024, shadowSpan: 34, reach: 0.5, fineShadows: false, clouds: 0, feet: 9, springs: 35, hair: false, people: '-small', halves: true },
};
/** A phone has a small screen with very fine pixels: drawn like a laptop's it looks blurred, and drawn finer it still has fewer of them. */
const ON_PHONE: Record<Quality, Features> = {
  high: { ...FEATURES.high, ratio: 2.5, shadowMap: 2048, halves: true },
  medium: { ...FEATURES.medium, ratio: 2, scale: 0.8, reach: 0.7 },
  low: { ...FEATURES.low, ratio: 1.5 },
};
const PHONE_SIDE = 600, SMALL_MEMORY = 4;
interface Device { coarse: boolean; /** In CSS pixels. */ shortSide: number; /** In gigabytes. */ memory?: number; iphone?: boolean }
const isPhone = (d: Device): boolean => d.coarse && d.shortSide < PHONE_SIDE;
const device = (): Device => ({ coarse: isTouchDevice(), shortSide: Math.min(screen.width, screen.height), memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, iphone: /iPhone/.test(navigator.userAgent) });
/** What this choice means on this device. */
export const featuresOf = (quality: Quality, d: Device = device()): Features => (isPhone(d) ? ON_PHONE : FEATURES)[quality];
/** The choice for somebody who has not chosen: iPhones, tablets and small laptops in between, other phones light because they differ so much. */
export function suggestQuality(d: Device): Quality {
  if (d.coarse) return isPhone(d) && !d.iphone ? 'low' : 'medium';
  return (d.memory ?? Infinity) <= SMALL_MEMORY ? 'medium' : 'high';
}
const here = (): Quality => suggestQuality(device());
/** A level as a multiplier; the default level of 4 leaves the volume as it was mixed. */
export const loudness = (level: number): number => (level / 4) ** 1.6;
export const lookSpeed = (level: number): number => [0.4, 0.4, 0.7, 1, 1.5, 2.2][level];

const KEY = 'grand-zot-auto:settings';
const level = (v: unknown, low: number, fallback: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= low && v <= LEVELS ? v : fallback);
/** Accepts whatever was stored and replaces anything that makes no sense. */
export function readSettings(raw: string | null, suggested: Quality = DEFAULTS.quality, iphone = false): Settings {
  let s: Partial<Record<keyof Settings, unknown>>;
  try { const parsed: unknown = raw ? JSON.parse(raw) : {}; s = typeof parsed === 'object' && parsed !== null ? parsed : {}; } catch { s = {}; } // unreadable settings are not worth a message
  const stored = typeof s.quality === 'string' && Object.hasOwn(FEATURES, s.quality) ? (s.quality as Quality) : null;
  // Older saves do not say who chose. Every phone was given `low` then, so on an iPhone that was nobody's choice.
  const picked = stored !== null && (typeof s.picked === 'boolean' ? s.picked : !(iphone && stored === 'low'));
  return {
    sound: level(s.sound, 0, DEFAULTS.sound), radio: level(s.radio, 0, DEFAULTS.radio), look: level(s.look, 1, DEFAULTS.look),
    quality: picked && stored ? stored : suggested, picked, hints: typeof s.hints === 'boolean' ? s.hints : DEFAULTS.hints, blur: typeof s.blur === 'boolean' ? s.blur : DEFAULTS.blur,
    seen: Array.isArray(s.seen) ? s.seen.filter((x): x is string => typeof x === 'string') : [],
  };
}
export function loadSettings(): Settings { try { return readSettings(localStorage.getItem(KEY), here(), device().iphone); } catch { return { ...DEFAULTS, quality: here() }; } } // storage can be switched off
export function saveSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn('Could not save settings', e); } }
