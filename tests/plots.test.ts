import { describe, expect, test } from 'vitest';
import { closestOnSegment } from '../src/core/math';
import { DALLAHS } from '../src/game/dallahs';
import type { Plot, Road } from '../src/world/mapData';
import { CAR_GATE, DOOR_GATE, gateSpots, inGateway, toWorld } from '../src/world/plots';
import { HeightField } from '../src/world/heightField';
import { BoxBuilder } from '../src/world/town/builder';
import { FacadeBuilder } from '../src/world/town/facade';
import { buildVilla, type Parts } from '../src/world/town/villas';
import { map } from './helpers';

const roads = map.roads.filter((r) => r.d).map((r) => ({ r, x0: Math.min(...r.p.map((p) => p[0])) - 40, x1: Math.max(...r.p.map((p) => p[0])) + 40, z0: Math.min(...r.p.map((p) => p[1])) - 40, z1: Math.max(...r.p.map((p) => p[1])) + 40 }));
/** Gap in metres between a point and the edge of the nearest tarmac. */
function toTarmac(x: number, z: number) {
  let best = Infinity;
  for (const { r, x0, x1, z0, z1 } of roads as { r: Road; x0: number; x1: number; z0: number; z1: number }[]) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    for (let i = 1; i < r.p.length; i++) { const [a, b] = closestOnSegment(x, z, r.p[i - 1], r.p[i]); best = Math.min(best, Math.hypot(a - x, b - z) - r.w / 2); }
  }
  return best;
}
const outline = (p: Plot) => { const out: [number, number][] = []; for (let t = -0.5; t <= 0.5; t += 0.125) out.push([t * p.w, p.d / 2], [t * p.w, -p.d / 2], [p.w / 2, t * p.d], [-p.w / 2, t * p.d]); return out.map(([a, b]) => toWorld(p, a, b)); };

describe('house plots', () => {
  test('the town is full of them', () => { expect(map.plots.filter((p) => p.t === 'villa').length).toBeGreaterThan(700); expect(map.plots.filter((p) => p.t === 'shop').length).toBeGreaterThan(8); });
  test('walls leave room to turn a car wide', () => { for (const p of map.plots) for (const [x, z] of outline(p)) expect(toTarmac(x, z), `plot at ${p.x},${p.z}`).toBeGreaterThan(3); });
  test('every gate opens onto a street', () => { for (const p of map.plots) expect(toTarmac(...toWorld(p, 0, p.d / 2 + 1)), `plot at ${p.x},${p.z}`).toBeLessThan(p.t === 'shop' ? 14 : 22); });
  test('each house fits inside its own walls', () => { for (const p of map.plots.filter((q) => q.t === 'villa')) { expect(Math.abs(p.b.x) + p.b.w / 2).toBeLessThan(p.w / 2); expect(Math.abs(p.b.z) + p.b.d / 2).toBeLessThan(p.d / 2); } });
  test('both gates fit in the front wall without touching', () => { for (const p of map.plots.filter((q) => q.t === 'villa')) { const { carX, doorX } = gateSpots(p); expect(Math.abs(carX) + CAR_GATE / 2).toBeLessThan(p.w / 2); expect(Math.abs(doorX) + DOOR_GATE / 2).toBeLessThan(p.w / 2); expect(Math.abs(carX - doorX)).toBeGreaterThan((CAR_GATE + DOOR_GATE) / 2); } });
  test('a house is built the same way every time, with one door and only real numbers', () => {
    const field = new HeightField(map.near), build = (p: Plot) => { const facade = new FacadeBuilder(), trim = new BoxBuilder(), parts: Parts = { balusters: [], columns: [], doors: [], tanks: [], dishes: [], coolers: [] }; buildVilla(p, field, facade, trim, parts); return { walls: [...facade.geometry().getAttribute('position').array], trim: [...trim.geometry().getAttribute('position').array], doors: parts.doors.length }; };
    for (const p of map.plots.filter((q) => q.t === 'villa').slice(0, 60)) { const a = build(p); expect(build(p)).toEqual(a); expect(a.doors).toBe(1); expect([...a.walls, ...a.trim].every(Number.isFinite)).toBe(true); }
  });
  test('no hidden dallah is locked inside a yard', () => { for (const [x, z] of DALLAHS) for (const p of map.plots) { const c = Math.cos(p.a), s = Math.sin(p.a), dx = x - p.x, dz = z - p.z; expect(Math.abs(dx * c - dz * s) < p.w / 2 + 1 && Math.abs(dx * s + dz * c) < p.d / 2 + 1, `dallah at ${x},${z}`).toBe(false); } });
  test('kerbs stop at junctions', () => { for (const k of map.kerbs) for (const [x, z] of k.p) expect(toTarmac(x, z)).toBeGreaterThan(-0.2); });
});

describe('yard gates', () => {
  test('reports the way out in front of the car gate, and nowhere else', () => {
    const p = map.plots.find((q) => q.t === 'villa')!, { carX } = gateSpots(p);
    expect(inGateway(p, ...toWorld(p, carX, p.d / 2 + 2))).toBe(true);
    expect(inGateway(p, ...toWorld(p, -carX, p.d / 2 + 2))).toBe(false);
    expect(inGateway(p, ...toWorld(p, carX, p.d / 2 + 20))).toBe(false);
  });
});
