import { expect, test } from 'vitest';
import { onRoad } from '../src/world/landmarks/lamps';
import { railPieces } from '../src/world/landmarks/rails';
import { map } from './helpers';

const pieces = railPieces(map);
test('guard rails follow the mountain road on both sides', () => { for (const side of [1, -1]) expect(pieces.filter((p) => p.side === side).length).toBeGreaterThan(120); });
test('no rail stands on or across a road', () => { for (const p of pieces) for (const t of [0, 0.5, 1]) expect(onRoad(map, p.ax + (p.bx - p.ax) * t, p.az + (p.bz - p.az) * t, 0.3)).toBe(false); });
test('no rail reaches into a yard', () => { for (const p of pieces) for (const q of map.plots) expect(Math.hypot(p.ax - q.x, p.az - q.z)).toBeGreaterThan(Math.min(q.w, q.d) / 2); });
