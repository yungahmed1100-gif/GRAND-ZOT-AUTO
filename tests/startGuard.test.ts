import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { guardStart } from '../src/core/startGuard';

describe('a start that takes the browser down', () => {
  let store: Map<string, string>, page: EventTarget, doc: EventTarget & { hidden: boolean };
  /** A fresh page over the same storage, as after a crash or a reload. */
  const open = () => { page = new EventTarget(); doc = Object.assign(new EventTarget(), { hidden: false }); vi.stubGlobal('document', doc); vi.stubGlobal('addEventListener', page.addEventListener.bind(page)); return guardStart(); };
  const leave = () => page.dispatchEvent(new Event('pagehide')), hide = (hidden: boolean) => { doc.hidden = hidden; doc.dispatchEvent(new Event('visibilitychange')); };
  beforeEach(() => { vi.useFakeTimers(); store = new Map(); vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  test('is noticed the next time', () => { expect(open().died).toBe(false); expect(open().died).toBe(true); });
  test('closing the page is no crash', () => { open(); leave(); expect(open().died).toBe(false); });
  test('a slow download does not use up the minute', () => { open(); vi.advanceTimersByTime(300_000); expect(open().died).toBe(true); });
  test('a minute of play is safe', () => { open().playing(); vi.advanceTimersByTime(61_000); hide(true); hide(false); expect(open().died).toBe(false); });
  test('looking at another app for a moment changes nothing', () => { open(); hide(true); hide(false); expect(open().died).toBe(true); });
  test('a lost picture counts even if he reloads himself', () => { open().broke(); leave(); expect(open().died).toBe(true); });
  test('works without storage', () => { vi.stubGlobal('localStorage', { getItem: () => { throw new Error('off'); }, setItem: () => { throw new Error('off'); }, removeItem: () => { throw new Error('off'); } }); expect(open().died).toBe(false); });
});
