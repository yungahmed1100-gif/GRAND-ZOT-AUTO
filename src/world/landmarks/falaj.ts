import * as THREE from 'three';
import type { HeightField } from '../heightField';
import type { MapData } from '../mapData';
import { surface } from '../surfaces';
import { ribbon } from '../terrain';
import { runningWater } from '../water';

/** The falaj: two low stone lips with clear, slowly running water between them. */
export function falaj(map: MapData, field: HeightField): { group: THREE.Group; flow(seconds: number): void } {
  const group = new THREE.Group(), stone = surface('block', '#b7a083', 1.4), { material: water, time } = runningWater('#4a6a5c', 0.72, 'falaj-water');
  Object.assign(stone, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 });
  for (const f of map.falaj) { const lips = new THREE.Mesh(ribbon(f, 2.1, field, 0.14), stone), run = new THREE.Mesh(ribbon(f, 1.05, field, 0.17), water); lips.receiveShadow = run.receiveShadow = true; group.add(lips, run); }
  return { group, flow(seconds) { time.value = seconds; } };
}
