import { dist, type Vec2 } from '../core/math';
import type { RoadGraph } from '../world/roadGraph';

type Course = readonly (readonly [hour: number, share: number])[];
/** How full the roads are, from an empty road to every car there is. The dips are the prayer times. */
const WORKDAY: Course = [[0, 0.1], [2, 0.05], [4, 0.05], [5.2, 0.15], [6.6, 0.95], [7.4, 1], [8.4, 0.8], [10, 0.7], [11.6, 0.75], [12.3, 0.35], [12.6, 0.4], [13.2, 0.95], [14.2, 0.95], [15.3, 0.7], [16.4, 0.85], [17.2, 0.9], [17.8, 0.45], [18.1, 0.5], [18.7, 0.95], [19.6, 0.95], [21, 0.65], [22.5, 0.3], [24, 0.1]];
const FRIDAY: Course = [[0, 0.1], [2, 0.08], [6, 0.05], [9, 0.18], [10.8, 0.35], [11.6, 0.5], [12.2, 0.1], [12.9, 0.12], [13.5, 0.6], [15.3, 0.4], [16.6, 0.9], [17.2, 0.95], [17.8, 0.45], [18.1, 0.5], [18.7, 1], [20.5, 0.95], [22.5, 0.4], [24, 0.1]];
/** The first day of the game is a Sunday, when the week at the university starts. */
export const isFriday = (day: number): boolean => day % 7 === 6;

/** Share of all cars that are on the road at this time. */
export function trafficShare(day: number, hour: number): number {
  const course = isFriday(day) ? FRIDAY : WORKDAY, i = Math.max(1, course.findIndex(([h]) => h >= hour)), [h0, a] = course[i - 1], [h1, b] = course[i];
  return a + (b - a) * Math.min(1, Math.max(0, (hour - h0) / (h1 - h0)));
}

const SHIFTS: readonly (readonly [from: number, to: number])[] = [[6.3, 8.4], [12.9, 14.6], [16.2, 19.8]];
/** Is the policeman at the busy junction? */
export const onDuty = (day: number, hour: number): boolean => SHIFTS.some(([from, to]) => hour >= from && hour < to && !(isFriday(day) && from < 15));

/** Seconds that one road may go, and the pause until those still crossing are gone. */
const TURN = 15, CLEAR = 3, ALONG = 0.7;
export interface Junction { node: number; x: number; z: number; /** Headings in which cars arrive. */ ways: readonly number[]; /** May somebody who arrives in this direction go now? */ open(heading: number, time: number): boolean; /** The direction that is waved through. */ waved(time: number): number }
/** The crossing nearest to a place, with two roads that take turns. */
export function busyJunction(graph: RoadGraph, [x, z]: Vec2): Junction {
  const crossings = graph.nodes.flatMap((n, i) => (n.major && n.links.filter((l) => graph.nodes[l].major).length >= 4 ? [i] : [])), node = crossings.reduce((a, b) => (dist(graph.nodes[b].x, graph.nodes[b].z, x, z) < dist(graph.nodes[a].x, graph.nodes[a].z, x, z) ? b : a));
  const at = graph.nodes[node], ways = at.links.filter((l) => graph.nodes[l].major).map((l) => Math.atan2(at.x - graph.nodes[l].x, at.z - graph.nodes[l].z)), main = ways[0];
  const onMain = (heading: number) => Math.abs(Math.cos(heading - main)) > ALONG, phase = (time: number) => { const t = time % (2 * TURN); return { main: t < TURN, moving: t % TURN > CLEAR }; };
  return { node, x: at.x, z: at.z, ways, open: (heading, time) => { const p = phase(time); return p.moving && onMain(heading) === p.main; }, waved: (time) => (phase(time).main ? main : ways.find((w) => !onMain(w)) ?? main) };
}
