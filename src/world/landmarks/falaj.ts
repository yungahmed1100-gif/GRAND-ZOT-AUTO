import * as THREE from 'three';
import type { HeightField } from '../heightField';
import type { MapData } from '../mapData';
import { surface } from '../surfaces';
import { ribbon } from '../terrain';
import { PlanarMirror } from '../mirror';
import { runningWater } from '../water';

/** Metres from the ground to the water. */
const LEVEL = 0.17;
/** The falaj: two low stone lips with clear, slowly running water between them. */
export function falaj(map: MapData, field: HeightField): { group: THREE.Group; mirror: PlanarMirror; level: number; flow(seconds: number): void } {
  const group = new THREE.Group(), mirror = new PlanarMirror(512, 288, 0), stone = surface('block', '#b7a083', 1.4), { material: water, time } = runningWater('#4a6a5c', 0.72, 'falaj-water', false, mirror.uniforms);
  Object.assign(stone, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 });
  for (const f of map.falaj) { const lips = new THREE.Mesh(ribbon(f, 2.1, field, 0.14), stone), run = new THREE.Mesh(ribbon(f, 1.05, field, LEVEL), water); lips.receiveShadow = run.receiveShadow = true; group.add(lips, run); }
  return { group, mirror, level: LEVEL, flow(seconds) { time.value = seconds; } };
}
