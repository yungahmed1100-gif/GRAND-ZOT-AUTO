import * as THREE from 'three';
import type { HeightField } from '../heightField';
import type { MapData } from '../mapData';
import { surface } from '../surfaces';
import { ribbon } from '../terrain';

const lift = (n: number) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 3 });
/** The falaj: two low stone lips with clear, slowly running water between them. */
export function falaj(map: MapData, field: HeightField): { group: THREE.Group; flow(seconds: number): void } {
  const group = new THREE.Group(), time = { value: 0 }, stone = surface('block', '#b7a083', 1.4), water = new THREE.MeshStandardMaterial({ color: '#4f8f86', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.86, ...lift(6) });
  Object.assign(stone, lift(4));
  water.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lane; varying vec3 vLane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLane = lane;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float time; varying vec3 vLane;').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      float s = vLane.z * 3.0 - time * 2.6; vec2 r = vec2(sin(s + sin(vLane.x * 7.0 + s * 0.4) * 1.3), sin(s * 1.7 + vLane.x * 11.0)) * 0.035;
      normal = normalize(normal + vec3(r.x, 0.0, r.y));
      diffuseColor.rgb *= 0.95 + 0.07 * smoothstep(0.5, 1.0, sin(s * 0.8 + vLane.x * 5.0) * 0.5 + 0.5);`);
  };
  water.customProgramCacheKey = () => 'falaj-water';
  for (const f of map.falaj) { const lips = new THREE.Mesh(ribbon(f, 2.1, field, 0.14), stone), run = new THREE.Mesh(ribbon(f, 1.05, field, 0.17), water); lips.receiveShadow = run.receiveShadow = true; group.add(lips, run); }
  return { group, flow(seconds) { time.value = seconds; } };
}
