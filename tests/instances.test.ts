import * as THREE from 'three';
import { expect, test } from 'vitest';
import { swarm } from '../src/world/instances';

const at = (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, 0, z);
const build = (range: number) => swarm(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), [at(10, 10), at(20, 15), at(900, 900)], range, { cell: 100 });
const shown = (s: ReturnType<typeof build>) => (s.group.children as THREE.InstancedMesh[]).filter((m) => m.visible).reduce((n, m) => n + m.count, 0);

test('keeps every copy, grouped by ground cell', () => {
  const s = build(150);
  expect(s.group.children).toHaveLength(2);
  expect((s.group.children as THREE.InstancedMesh[]).reduce((n, m) => n + m.count, 0)).toBe(3);
});

test('draws only the copies near the player and swaps them as the player moves', () => {
  const s = build(150);
  s.update(0, 0); expect(shown(s)).toBe(2);
  s.update(900, 900); expect(shown(s)).toBe(1);
  s.update(-5000, 0); expect(shown(s)).toBe(0);
});
