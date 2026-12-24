/** Shapes of the things kept in lists, so that a broken entry can be told from a good one. */
export type Shapes = Readonly<Record<string, unknown>>;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const alike = (v: unknown, sample: unknown): boolean => {
  if (Array.isArray(sample)) return Array.isArray(v);
  if (isObject(sample)) return isObject(v) && Object.entries(sample).every(([k, s]) => alike(v[k], s));
  return typeof v === typeof sample && (typeof v !== 'number' || Number.isFinite(v));
};
/** A saved object with every missing or broken value taken from `base`, so one bad field never costs the whole save. */
export function mend<T extends object>(base: T, saved: unknown, shapes: Shapes = {}): T {
  if (!isObject(saved)) return base;
  const out: Record<string, unknown> = { ...saved };
  for (const [key, standard] of Object.entries(base)) {
    const value = saved[key], shape = shapes[key];
    if (Array.isArray(standard)) out[key] = Array.isArray(value) ? value.filter((v) => alike(v, shape ?? '')) : standard;
    else if (isObject(standard)) out[key] = isObject(value) ? (shape ? Object.fromEntries(Object.entries(value).filter(([, v]) => alike(v, shape))) : mend(standard, value)) : standard;
    else out[key] = alike(value, standard) ? value : standard;
  }
  return out as T;
}
