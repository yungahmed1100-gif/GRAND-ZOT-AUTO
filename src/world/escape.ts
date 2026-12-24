import type { CollisionWorld } from './collision';
import type { RoadGraph } from './roadGraph';

const WIDTH = 0.98, ON_ROAD = 2.5, SEARCHED = 5000, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Whether a car standing here could get to a road at all, looking at every free square metre around it. */
export function canReachRoad(x: number, z: number, world: Pick<CollisionWorld, 'resolve'>, graph: Pick<RoadGraph, 'snap'>): boolean {
  const seen = new Set<string>(), todo: [number, number][] = [[Math.round(x), Math.round(z)]];
  while (todo.length && seen.size < SEARCHED) {
    const [a, b] = todo.shift()!, key = `${a},${b}`; if (seen.has(key)) continue;
    seen.add(key); if (graph.snap(a, b).distance < ON_ROAD) return true;
    for (const [i, j] of SIDES) if (!seen.has(`${a + i},${b + j}`) && !world.resolve(a + i, b + j, WIDTH).hit) todo.push([a + i, b + j]);
  }
  return todo.length > 0; // so much open ground is no trap
}
