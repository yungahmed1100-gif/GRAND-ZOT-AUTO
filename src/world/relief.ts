import * as THREE from 'three';

/** Steps into the relief, and where the sun stands. Set by the game; 0 steps leaves every surface flat. */
export const RELIEF = { uSteps: { value: 10 }, uSunAt: { value: new THREE.Vector3(0, 1, 0) } };
/** Metres within which stones and joints stand out, and within which the fine grain of a surface shows. */
const NEAR = 3.5, FAR = 9, GRAIN = 5;

/**
 * Height read from the blue channel of the `-r` textures. `sinkInto` walks along the line of sight until it is below the surface and returns the texture place found there;
 * `sunk` tells how much of the sun the relief itself keeps away.
 */
export const RELIEF_GLSL = /* glsl */`
  uniform int uSteps; uniform vec3 uSunAt; float sDeep = 0.0;
  float reliefNear() { return uSteps == 0 ? 0.0 : 1.0 - smoothstep( ${NEAR.toFixed(1)}, ${FAR.toFixed(1)}, distance( vW, cameraPosition ) ); }
  vec2 sinkInto( sampler2D t, vec2 p, vec3 view, float depth, float near ) {
    sDeep = 0.0; if ( near <= 0.0 || depth <= 0.0 ) return p;
    vec2 dx = dFdx( p ), dy = dFdy( p ), way = - view.xy / max( view.z, 0.22 ) * depth * near; float n = float( uSteps ), last = 0.0, lastGap = 0.0;
    for ( int i = 0; i <= uSteps; i ++ ) {
      float at = float( i ) / n, gap = ( 1.0 - textureGrad( t, p + way * at, dx, dy ).b ) - at;
      if ( gap <= 0.0 ) { float back = lastGap / max( lastGap - gap, 0.0001 ); sDeep = mix( last, at, back ); return p + way * sDeep; }
      last = at; lastGap = gap;
    }
    sDeep = 1.0; return p + way;
  }
  float sunk( sampler2D t, vec2 p, vec3 sun, float depth, float near ) {
    if ( near <= 0.0 || depth <= 0.0 || sun.z <= 0.02 ) return 1.0;
    vec2 way = sun.xy / max( sun.z, 0.25 ) * depth; float here = 1.0 - sDeep, shade = 0.0;
    for ( int i = 1; i <= 2; i ++ ) { float a = float( i ) / 2.0; shade = max( shade, textureLod( t, p + way * a * 0.7, 1.0 ).b - here - a * 0.7 * sun.z ); }
    return 1.0 - clamp( shade * 2.6, 0.0, 0.55 ) * near;
  }
  vec3 sGrain( sampler2D t, vec2 p, vec3 b ) { float near = 1.0 - smoothstep( ${(GRAIN * 0.4).toFixed(1)}, ${GRAIN.toFixed(1)}, distance( vW, cameraPosition ) ); if ( near > 0.0 ) b.xy += ( texture2D( t, p * 5.3 + 0.37 ).xy * 2.0 - 1.0 ) * 0.4 * near; return b; }`;
