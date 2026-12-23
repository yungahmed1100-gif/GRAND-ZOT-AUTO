import { readFileSync } from 'node:fs';
import type { MapData } from '../src/world/mapData';
/** The real generated map, so tests catch broken roads or misplaced landmarks. */
export const map = JSON.parse(readFileSync(new URL('../public/map.json', import.meta.url), 'utf8')) as MapData;
