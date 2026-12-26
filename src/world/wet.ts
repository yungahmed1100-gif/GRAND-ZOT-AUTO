import * as THREE from 'three';
import { WIND, WIND_GLSL } from './wind';

/** Water on the streets, 0 to 1, shared by everything that gets wet. */
export const WETNESS = { value: 0 };
/** How far the puddles have filled, how hard it rains, and seconds for the rings the drops make. */
export const PUDDLES = { value: 0 }, RAINING = { value: 0 }, WET_TIME = { value: 0 };
/** The last frame, from which wet roads read what they mirror: colour, metres from the camera in alpha, and the camera it was seen by. No steps means only the sky is mirrored. */
export const ECHO = { picture: { value: null as THREE.Texture | null }, view: { value: new THREE.Matrix4() }, steps: { value: 0 } };
/** Rooms lie east of this line, where it never rains. */
const DRY_EAST = 2700;
/** `soaked` is how wet things are where the camera is. */
export const SOAKED = `uniform float uWet; float soaked() { return uWet * step( cameraPosition.x, ${DRY_EAST}.0 ); }`;

/** Water on roads: rings from the drops, and a search through the last frame for whatever stands in the reflected direction. */
export const WATER = /* glsl */`
  uniform float uPools, uRain, uWetTime; uniform sampler2D tEcho; uniform mat4 uEchoView; uniform int uEchoSteps; float sPool = 0.0;
  ${WIND_GLSL}
  /** Small waves that the wind drives over a puddle; still water in still air. */
  vec2 sRipple( vec2 p ) {
    vec2 air = windAt( p ); float force = length( air ); float lively = smoothstep( 0.35, 0.75, sNoise( p * 0.45 - uWindTime * 0.13 ) ) * min( force, 9.0 ); if ( lively < 0.05 ) return vec2( 0.0 );
    p += vec2( sNoise( p * 1.9 ), sNoise( p * 1.9 + 31.0 ) ) * 0.55; vec2 a = air / force, b = normalize( a + vec2( - a.y, a.x ) * 0.7 ), c = normalize( a - vec2( - a.y, a.x ) * 0.5 );
    vec2 sum = a * sin( dot( p, a ) * 21.0 - uWindTime * 5.1 ) + b * sin( dot( p, b ) * 33.0 - uWindTime * 6.7 ) * 0.7 + c * sin( dot( p, c ) * 47.0 - uWindTime * 8.3 ) * 0.5; return sum * lively * 0.0045;
  }
  vec2 sRings( vec2 p ) {
    vec2 sum = vec2( 0.0 );
    for ( int k = 0; k < 2; k ++ ) {
      vec2 q = p * ( 2.6 + float( k ) * 1.7 ) + float( k ) * 5.3, id = floor( q ), f = fract( q ) - 0.5 - ( vec2( sHash( id + 1.0 ), sHash( id + 2.0 ) ) - 0.5 ) * 0.5;
      float t = fract( uWetTime * 1.2 + sHash( id ) ), d = length( f ), off = d - t * 0.45; sum += f / max( d, 0.02 ) * sin( off * 45.0 ) * exp( - abs( off ) * 20.0 ) * ( 1.0 - t );
    }
    return sum;
  }
  vec4 sEcho( vec3 from, vec3 dir, float rough ) {
    float pace = 0.3, grow = 1.35, before = 0.0, t = pace * ( 0.85 + 0.3 * sHash( gl_FragCoord.xy ) ); vec4 q; vec2 at;
    for ( int i = 0; i < uEchoSteps; i ++ ) {
      q = uEchoView * vec4( from + dir * t, 1.0 ); if ( q.w < 0.1 ) break; at = q.xy / q.w * 0.5 + 0.5; if ( at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 ) break;
      float behind = q.w - textureLod( tEcho, at, 0.0 ).a;
      if ( behind > 0.03 && behind < pace * 1.2 + 0.9 ) {
        float a = before, b = t;
        for ( int k = 0; k < 4; k ++ ) { float m = ( a + b ) * 0.5; q = uEchoView * vec4( from + dir * m, 1.0 ); at = q.xy / q.w * 0.5 + 0.5; if ( q.w > textureLod( tEcho, at, 0.0 ).a ) b = m; else a = m; }
        vec2 rim = smoothstep( vec2( 0.0 ), vec2( 0.1 ), at ) * smoothstep( vec2( 0.0 ), vec2( 0.1 ), 1.0 - at );
        return vec4( min( textureLod( tEcho, at, rough * 9.0 ).rgb, vec3( 12.0 ) ), rim.x * rim.y * ( 1.0 - smoothstep( 0.32, 0.42, rough ) ) );
      }
      before = t; pace *= grow; t += pace;
    }
    return vec4( 0.0 );
  }`;
/** Mixes the mirrored street into the light that the sky gives the surface, so the material decides how much of it is seen. */
export const mirrored = (): string => THREE.ShaderChunk.lights_fragment_maps.replace('radiance += iblRadiance;', `
  // Straight down, asphalt mirrors too little to be worth the search; puddles always do.
  vec3 eyeRay = normalize( vW - cameraPosition ); float worth = max( smoothstep( 0.02, 0.3, sPool ), smoothstep( -0.24, -0.12, eyeRay.y ) ) * uWet;
  if ( uEchoSteps > 0 && worth > 0.02 && roughnessFactor < 0.42 ) { vec4 seen = sEcho( vW, reflect( eyeRay, wn ), roughnessFactor ); iblRadiance = mix( iblRadiance, seen.rgb, seen.a * worth ); }
  radiance += iblRadiance;`);
export const WATER_UNIFORMS = { uPools: PUDDLES, uRain: RAINING, uWetTime: WET_TIME, tEcho: ECHO.picture, uEchoView: ECHO.view, uEchoSteps: ECHO.steps, ...WIND };

/** Drops that stand on a car's lacquer, seen from close by. For a shader that already has `vBody`, the place on the body. */
export function addDrops(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.uniforms.uWet = WETNESS;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying mat3 vToView;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvToView = normalMatrix;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying mat3 vToView; ${SOAKED}\nfloat bHash( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }`)
    .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
      float beads = soaked() * ( 1.0 - smoothstep( 5.0, 13.0, length( vViewPosition ) ) );
      if ( beads > 0.0 ) { vec3 q = vBody * 34.0; q += sin( q.yzx * 1.7 ) * 0.45; vec3 id = floor( q ), f = fract( q ) - 0.5 - ( vec3( bHash( id + 1.0 ), bHash( id + 2.0 ), bHash( id + 3.0 ) ) - 0.5 ) * 0.6; float d = length( f ), size = 0.12 + 0.16 * bHash( id + 4.0 );
        if ( bHash( id ) > 0.35 && d < size ) { vec3 tilt = vToView * f / size * beads; normal = normalize( normal + tilt * 0.25 ); clearcoatNormal = normalize( clearcoatNormal + tilt * 0.5 ); } }`);
}
