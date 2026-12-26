import * as THREE from 'three';
import { clamp } from '../core/math';

const SKY = new THREE.Color();

type Tone = readonly [shade: readonly [number, number, number], lit: readonly [number, number, number]];
/** Colours that shade and light lean towards. Differences are small on purpose: the light itself already changes. */
const NOON: Tone = [[0.97, 0.99, 1.035], [1.02, 1, 0.97]], SUNSET: Tone = [[0.955, 0.965, 1.06], [1.05, 0.995, 0.93]], NIGHT: Tone = [[0.94, 0.985, 1.07], [1.03, 1, 0.96]], DUST: Tone = [[1.01, 0.99, 0.95], [1.03, 1, 0.94]];
/** How far evening has come, 1 when the sun stands on the horizon. `sunHeight` is the sine of its angle. */
export const lowSun = (sunHeight: number): number => clamp(1 - Math.abs(sunHeight - 0.08) / 0.32, 0, 1);
export function gradeOf(sunHeight: number, night: number, dust: number): Tone {
  const low = lowSun(sunHeight) * (1 - night), mix = (part: 0 | 1, i: number): number => { const day = NOON[part][i] + (SUNSET[part][i] - NOON[part][i]) * low, dark = day + (NIGHT[part][i] - day) * night; return dark + (DUST[part][i] - dark) * clamp(dust, 0, 1) * (1 - night * 0.7); };
  const all = (part: 0 | 1) => [mix(part, 0), mix(part, 1), mix(part, 2)] as const;
  return [all(0), all(1)];
}
/** Strength of visible sunbeams: a hint on a clear noon, plain in the evening and in dust, none under clouds or at night. */
export const beamsOf = (o: { sunHeight: number; dust: number; cloud: number; rain: number }): number => o.sunHeight < 0.01 ? 0 : (0.1 + lowSun(o.sunHeight) * 0.5 + o.dust * 0.7) * (1 - o.cloud * 0.9) * (1 - o.rain) * clamp(o.sunHeight * 12, 0, 1);
/** Light in the air around lamps after dark; dust and rain show more of it. */
export const conesOf = (night: number, dust: number, rain: number): number => night * (0.55 + dust * 0.9 + rain * 0.5);
/** Light that falls on flying dust: sun and sky together. */
export const dustLight = (sun: THREE.DirectionalLight, sky: THREE.HemisphereLight, into: THREE.Color): THREE.Color => into.copy(sun.color).multiplyScalar(sun.intensity * 0.2).add(SKY.copy(sky.color).multiplyScalar(sky.intensity * 0.42 + 0.05));
