import * as THREE from 'three';
import type { Air } from '../game/weather';
import type { HeightField } from './heightField';
import type { MapData } from './mapData';
import { RoadMask } from './roadMask';
import { freeze } from './still';
import { PUDDLES, RAINING, WET_TIME, WETNESS } from './wet';
import { ribbon } from './terrain';
import { runningWater } from './water';
import { windAt } from './wind';

const DROPS = 5200, BOX = [46, 24, 46] as const, STREAK = 0.75, FALL = 17, SLANT = 0.62, WADI_WIDTH = 11, WADI_LIFT = 0.16;

/** Rain is one set of short lines that wraps around the camera, moved entirely on the graphics card. */
function rainfall() {
  const at = new Float32Array(DROPS * 6), end = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) { const p = BOX.map((s) => Math.random() * s); at.set([...p, ...p], i * 6); end[i * 2 + 1] = 1; }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)).setAttribute('end', new THREE.BufferAttribute(end, 1));
  const uniforms = { uGone: { value: new THREE.Vector3() }, uFall: { value: new THREE.Vector3(0, -FALL, 0) }, uAmount: { value: 0 }, uLight: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute float end; uniform vec3 uGone, uFall; uniform float uAmount; varying float vFade;
      void main() {
        vec3 size = vec3( ${BOX.map((b) => b.toFixed(1)).join(', ')} );
        vec3 p = mod( position + uGone - cameraPosition, size ) - size * 0.5 + cameraPosition;
        vFade = ( 1.0 - end * 0.8 ) * step( fract( position.x * 7.13 ), uAmount );
        p -= uFall / ${FALL}.0 * end * ${STREAK};
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: 'uniform float uLight; varying float vFade; void main() { gl_FragColor = vec4( vec3( 0.72, 0.78, 0.84 ) * uLight, vFade * 0.34 ); }',
  });
  const lines = new THREE.LineSegments(geometry, material); lines.frustumCulled = false; lines.visible = false; lines.renderOrder = 45;
  return { lines, uniforms };
}

/** What the weather does to the town: rain in the air, water on the streets and a wadi that runs. */
export class Weathering {
  readonly group = new THREE.Group();
  private readonly rain = rainfall();
  private readonly water = runningWater('#38261a', 0.95, 'wadi-water', true);
  private readonly wadi = new THREE.Group();
  private readonly bed: RoadMask;

  constructor(map: MapData, field: HeightField) {
    for (const p of map.wadi) this.wadi.add(new THREE.Mesh(ribbon(p, WADI_WIDTH, field, WADI_LIFT), this.water.material));
    this.wadi.children.forEach((m) => { m.receiveShadow = true; m.renderOrder = 7; });
    this.wadi.visible = false; this.bed = new RoadMask(map.wadi.map((p) => ({ k: 'wadi', w: WADI_WIDTH - 4, d: 1, p })));
    this.group.add(this.wadi, this.rain.lines); freeze(this.wadi);
  }
  private before = 0;
  /** Drops fly with the wind. What they have travelled is added up, so a gust bends the rain without throwing it about. */
  private blow(time: number, x: number, z: number): void {
    const { uGone, uFall } = this.rain.uniforms, dt = Math.min(0.1, Math.max(0, time - this.before)), [wx, wz] = windAt(x, z); this.before = time;
    uFall.value.x += (wx * SLANT - uFall.value.x) * Math.min(1, dt * 2); uFall.value.z += (wz * SLANT - uFall.value.z) * Math.min(1, dt * 2);
    const go = (axis: 'x' | 'y' | 'z', size: number) => { uGone.value[axis] = (uGone.value[axis] + uFall.value[axis] * dt) % size; }; go('x', BOX[0]); go('y', BOX[1]); go('z', BOX[2]);
  }
  update(air: Air, time: number, night: number, x: number, z: number): void {
    WETNESS.value = air.wet; PUDDLES.value = air.pools; RAINING.value = air.rain; WET_TIME.value = time % 600;
    this.rain.lines.visible = air.rain > 0.02; if (this.rain.lines.visible) this.blow(time, x, z); this.rain.uniforms.uAmount.value = air.rain; this.rain.uniforms.uLight.value = 1 - night * 0.72;
    this.wadi.visible = air.flow > 0.02; this.water.level.value = air.flow; this.water.time.value = time;
  }
  /** Is this spot under running water? */
  floods(air: Air, x: number, z: number): boolean { return air.flow > 0.35 && this.bed.has(x, z); }
}
