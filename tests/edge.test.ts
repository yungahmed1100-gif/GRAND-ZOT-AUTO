import { expect, test } from 'vitest';
import { HeightField } from '../src/world/heightField';

const field = new HeightField({ x0: -100, z0: -100, cell: 10, nx: 21, nz: 21, h: new Array(441).fill(0) } as unknown as ConstructorParameters<typeof HeightField>[0]);
test('walking stops 25 m before the edge of the map', () => { expect(field.allows(70, 0, 74, 0, 25)).toBe(true); expect(field.allows(74, 0, 76, 0, 25)).toBe(false); });
test('someone left at the very edge can walk back in, but not further out', () => {
  expect(field.allows(90, 0, 89, 0, 25)).toBe(true); expect(field.allows(90, 0, 91, 0, 25)).toBe(false);
  expect(field.allows(90, 90, 89, 90, 25)).toBe(true); expect(field.allows(90, 0, 90, 1, 25)).toBe(true);
});
