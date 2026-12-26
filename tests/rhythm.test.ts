import { describe, expect, test } from 'vitest';
import { busyJunction, isFriday, onDuty, trafficShare } from '../src/entities/rhythm';
import { RoadGraph } from '../src/world/roadGraph';
import { map } from './helpers';

const SUNDAY = 1, FRIDAY = 6;
describe('traffic by the hour', () => {
  test('is always between nothing and everybody', () => { for (let day = 1; day < 8; day++) for (let h = 0; h < 24; h += 0.1) { const s = trafficShare(day, h); expect(s).toBeGreaterThan(0); expect(s).toBeLessThanOrEqual(1); } });
  test('has no jumps, not even at midnight', () => { for (let day = 1; day < 8; day++) for (let h = 0; h < 24; h += 0.05) { const next = h + 0.05 >= 24 ? trafficShare(day + 1, 0) : trafficShare(day, h + 0.05); expect(Math.abs(next - trafficShare(day, h))).toBeLessThan(0.12); } });
  test('fills the roads on the way to work, home and in the evening', () => { for (const h of [7, 13.6, 19]) expect(trafficShare(SUNDAY, h)).toBeGreaterThan(0.85); });
  test('leaves them almost empty late at night', () => { for (const h of [1, 3]) expect(trafficShare(SUNDAY, h)).toBeLessThan(0.15); });
  test('is quieter at prayer times than before and after', () => { for (const h of [12.4, 17.9]) { expect(trafficShare(SUNDAY, h)).toBeLessThan(trafficShare(SUNDAY, h - 0.8)); expect(trafficShare(SUNDAY, h)).toBeLessThan(trafficShare(SUNDAY, h + 0.8)); } });
  test('Friday morning is asleep and Friday evening is not', () => { expect(isFriday(FRIDAY)).toBe(true); expect(isFriday(SUNDAY)).toBe(false); expect(trafficShare(FRIDAY, 8)).toBeLessThan(0.3); expect(trafficShare(FRIDAY, 19)).toBeGreaterThan(0.85); });
});
describe('the policeman at the junction', () => {
  test('stands there only while it is busy, and not on Friday morning', () => { for (const h of [7, 13.6, 17]) expect(onDuty(SUNDAY, h)).toBe(true); for (const h of [3, 10.5, 23]) expect(onDuty(SUNDAY, h)).toBe(false); expect(onDuty(FRIDAY, 7)).toBe(false); });
  test('lets one road go while the other waits, then changes', () => {
    const graph = new RoadGraph(map.roads), j = busyJunction(graph, [-1137, -1139]); expect(graph.nodes[j.node].links.length).toBeGreaterThan(2);
    const [a] = j.ways, across = j.ways.find((w) => Math.abs(Math.cos(w - a)) < 0.7)!; expect(across).toBeDefined(); let first = 0, second = 0, both = 0, none = 0;
    for (let t = 0; t < 120; t += 0.5) { const x = j.open(a, t), y = j.open(across, t); if (x && y) both++; else if (x) first++; else if (y) second++; else none++; }
    expect(both).toBe(0); expect(first).toBeGreaterThan(60); expect(second).toBeGreaterThan(60); expect(none).toBeGreaterThan(5);
  });
});
