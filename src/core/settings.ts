/** Choices about how the game runs, kept apart from the story so a new game does not lose them. */
export type Quality = 'high' | 'medium' | 'low';
export interface Settings { /** Everything heard, 0 to 5. */ sound: number; /** The car radio, 0 to 5. */ radio: number; /** Camera speed, 1 to 5; 3 is normal. */ look: number; quality: Quality; hints: boolean; /** First-time hints already shown. */ seen: readonly string[] }

export const LEVELS = 5;
export const DEFAULTS: Settings = { sound: 4, radio: 4, look: 3, quality: 'high', hints: true, seen: [] };
/** How much of the full resolution each choice draws. */
export const DETAIL: Record<Quality, number> = { high: 1, medium: 0.8, low: 0.6 };
/** A level as a multiplier; the default level of 4 leaves the volume as it was mixed. */
export const loudness = (level: number): number => (level / 4) ** 1.6;
export const lookSpeed = (level: number): number => [0.4, 0.4, 0.7, 1, 1.5, 2.2][level];

const KEY = 'grand-zot-auto:settings';
const level = (v: unknown, low: number, fallback: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= low && v <= LEVELS ? v : fallback);
/** Accepts whatever was stored and replaces anything that makes no sense. */
export function readSettings(raw: string | null): Settings {
  let s: Partial<Record<keyof Settings, unknown>>;
  try { const parsed: unknown = raw ? JSON.parse(raw) : {}; s = typeof parsed === 'object' && parsed !== null ? parsed : {}; } catch { s = {}; } // unreadable settings are not worth a message
  return {
    sound: level(s.sound, 0, DEFAULTS.sound), radio: level(s.radio, 0, DEFAULTS.radio), look: level(s.look, 1, DEFAULTS.look),
    quality: typeof s.quality === 'string' && Object.hasOwn(DETAIL, s.quality) ? (s.quality as Quality) : DEFAULTS.quality, hints: typeof s.hints === 'boolean' ? s.hints : DEFAULTS.hints,
    seen: Array.isArray(s.seen) ? s.seen.filter((x): x is string => typeof x === 'string') : [],
  };
}
export function loadSettings(): Settings { try { return readSettings(localStorage.getItem(KEY)); } catch { return DEFAULTS; } } // storage can be switched off
export function saveSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn('Could not save settings', e); } }
