import { expect, test } from 'vitest';
import { aside } from '../src/game/aside';

const free = (x: number, z: number): [number, number] => [x, z];
test('somebody placed on a road is moved to its edge and no further', () => { const [x, z] = aside([0, 0], (px) => Math.abs(px) < 5, free); expect(Math.abs(x)).toBeGreaterThanOrEqual(5); expect(Math.hypot(x, z)).toBeLessThan(7); });
test('somebody beside the road stays exactly there', () => { expect(aside([8, 3], (px) => Math.abs(px) < 5, free)).toEqual([8, 3]); });
test('asphalt everywhere still gives a spot', () => { expect(aside([1, 2], () => true, free)).toEqual([1, 2]); });
