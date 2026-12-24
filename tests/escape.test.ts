import { expect, test } from 'vitest';
import { canReachRoad } from '../src/world/escape';

const road = { snap: (x: number) => ({ distance: Math.abs(x - 20) }) } as unknown as Parameters<typeof canReachRoad>[3];
const world = (blocked: (x: number, z: number) => boolean) => ({ resolve: (x: number, z: number) => ({ x, z, hit: blocked(x, z) }) }) as unknown as Parameters<typeof canReachRoad>[2];
test('a car in the open reaches the road', () => { expect(canReachRoad(0, 0, world(() => false), road)).toBe(true); });
test('a car boxed in on all sides does not', () => { expect(canReachRoad(0, 0, world((x, z) => Math.max(Math.abs(x), Math.abs(z)) === 4), road)).toBe(false); });
test('a gap in the wall is enough', () => { expect(canReachRoad(0, 0, world((x, z) => Math.max(Math.abs(x), Math.abs(z)) === 4 && !(x === 4 && z === 1)), road)).toBe(true); });
