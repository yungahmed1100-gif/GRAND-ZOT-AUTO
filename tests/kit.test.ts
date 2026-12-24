import { expect, test } from 'vitest';
import { signBoard } from '../src/world/kit';

test('a sign takes two draws, and only its front and back carry the writing', () => {
  const board = signBoard(2, 1), index = board.index!, normal = board.attributes.normal;
  expect(board.groups).toHaveLength(2);
  expect(board.groups.reduce((n, g) => n + g.count, 0)).toBe(index.count);
  for (const g of board.groups) for (let i = g.start; i < g.start + g.count; i++) expect(Math.abs(normal.getZ(index.getX(i)))).toBe(g.materialIndex === 1 ? 1 : 0);
});
