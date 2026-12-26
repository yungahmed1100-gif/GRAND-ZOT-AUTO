/** Notices when the last start took the browser down, as a phone does when it runs out of memory. */
const KEY = 'grand-zot-auto:starting', SAFE_AFTER = 60_000;

export interface StartGuard { /** The page died while loading or in its first minute of play last time. */ readonly died: boolean; /** The game is on the screen: the minute begins. */ playing(): void; /** The picture is lost, so leaving now is not a normal goodbye. */ broke(): void }

/** Leaves a mark in the storage while a crash would be the fault of the start. Call before loading. */
export function guardStart(): StartGuard {
  let died = false, state: 'risky' | 'safe' | 'broken' = 'risky';
  const mark = (on: boolean) => { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* storage can be switched off */ } };
  try { died = localStorage.getItem(KEY) !== null; } catch { /* the same */ }
  const away = (gone: boolean) => { if (state === 'risky') mark(!gone); }; // closing the page or another app in front is not a crash
  mark(true); addEventListener('pagehide', () => away(true)); addEventListener('pageshow', () => away(false)); document.addEventListener('visibilitychange', () => away(document.hidden));
  return { died, playing: () => { setTimeout(() => { if (state === 'risky') { state = 'safe'; mark(false); } }, SAFE_AFTER); }, broke: () => { state = 'broken'; mark(true); } };
}
