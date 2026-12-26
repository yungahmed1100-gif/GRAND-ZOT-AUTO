import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { HAIDOZO } from '../src/entities/character';
import { LOOKS } from '../src/game/cast';

/** The names of everything in a model file, read from its first chunk. */
const names = (file: string): string[] => { const b = readFileSync(new URL(`../public/assets/${file}`, import.meta.url)); return (JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { nodes: { name: string }[] }).nodes.map((n) => n.name); };

test.each(['people-m.glb', 'people-m-mid.glb', 'people-m-small.glb'])('everybody without a hat has hair in %s', (file) => {
  const has = names(file), bare = [HAIDOZO, ...Object.values(LOOKS)].filter((l) => l.headgear === 'none');
  expect(bare.length).toBeGreaterThan(2); for (const { face } of bare) expect(has).toContain(`crown-${face}`);
});
test('Haidozo and Abboud wear no kumma', () => { expect([HAIDOZO.headgear, LOOKS.abboud.headgear]).toEqual(['none', 'none']); });
