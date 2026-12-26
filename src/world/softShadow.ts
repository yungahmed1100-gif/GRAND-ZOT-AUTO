import * as THREE from 'three';

/** Widest half shadow in metres. The real sun is sharper, but a town in haze is not. */
export const WIDEST = 0.4;
/** Depth of the light's camera; `SkySystem.setShadows` uses the same. */
export const LIGHT_DEPTH = 699;
/** Whatever stands this many metres towards the sun softens the shadow: `LOW` a little, `HIGH` fully. */
const LOW = 1.3, HIGH = 6;
const TAPS = /shadow = \(\s*texture\( shadowMap[\s\S]*?\) \* 0\.2;/, depth = (metres: number): string => (metres / LIGHT_DEPTH).toFixed(6);

/**
 * Shadows that are sharp where a thing touches the ground and soften with its height. Six probes ask how high the thing in the way stands, which sets the width for the six taps that follow.
 * `shadow.radius` is the widest half shadow in texels; small ones, as on weak devices, keep three.js's own five taps.
 */
export function installSoftShadow(): void {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment; if (chunk.includes('sWide')) return;
  if (!TAPS.test(chunk)) { console.warn('three.js changed its shadow shader: shadows keep one softness'); return; }
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.replace(TAPS, (plain) => /* glsl */`
    if ( shadowRadius > 5.0 ) {
      float sLow = 0.0, sHigh = 0.0;
      for ( int i = 0; i < 3; i ++ ) {
        vec2 sTo = vogelDiskSample( i, 3, phi ) * radius;
        sLow += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + sTo * 0.4, shadowCoord.z - ${depth(LOW)} ) ); sHigh += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + sTo * 0.9, shadowCoord.z - ${depth(HIGH)} ) );
      }
      float sWide = clamp( 0.1 + sLow * 0.08 + sHigh * 0.24, 0.1, 1.0 ), sSum = 0.0, sOff = shadowCoord.z - ( sWide - 0.1 ) * ${depth(WIDEST * 0.8)};
      for ( int i = 0; i < 6; i ++ ) sSum += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 6, phi ) * max( radius * sWide, texelSize * 1.3 ), sOff ) );
      shadow = sSum / 6.0;
    } else { ${plain} }`);
}
