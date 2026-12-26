import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { Air } from '../game/weather';

/**
 * The one wind of the town. Palms, wires, flags, robes, hair, rain, clouds, smoke and the sound all read it.
 * Gusts are long waves that travel with the wind. `gustAt` and `WIND_GLSL` hold the same formula, one for each processor.
 */
/** Metres after which the pattern repeats, so the distance the gusts have travelled never grows too large for a graphics card. */
export const PERIOD = 1200;
/** Rooms lie east of this line; the air there stands still. */
const INDOORS = 2700, SCALE = (Math.PI * 2) / PERIOD;
/** Whole numbers of waves per period in x and z, and how strong each is. The strengths add up to 1. */
const WAVES = [[11, 7, 0.5], [-5, 23, 0.3], [41, -29, 0.2]] as const;
/** Part of the wind that always blows, and part that comes in gusts. */
const STEADY = 0.35, GUSTY = 1.3, FRONT_PACE = 1.6;
/** Metres per second for each kind of weather. */
const BREEZE = 2.6, CLOUDY = 1.4, RAINY = 3.6, DUSTY = 8.5, NIGHT = 0.5, SETTLE = 0.35;
const WAKE_REACH = 3.2, WAKE_SHARE = 0.3, WAKE_MOST = 7;

/** A moving vehicle near the camera: x, z and its velocity. */
export const WAKE = new THREE.Vector4();
export const WIND = { uWindDrift: { value: new THREE.Vector2() }, uWindFlow: { value: new THREE.Vector2(BREEZE, 0) }, uWindTime: { value: 0 }, /** Phase of everything that flutters. It runs faster in a stronger wind and is added up here: time multiplied by a changing speed would jitter more the longer the game runs. */ uWindBeat: { value: 0 }, uWake: { value: WAKE } };

/** Both clocks wrap after whole turns of every wave whose pace has one decimal, so nothing jumps. Use only such paces with them. */
export const TURN = Math.PI * 20;
const LONG_TURN = TURN * 60, CALM_BEAT = 0.64, BEAT_PER_SPEED = 0.14, FASTEST_BEAT = 12;
const wrap = (v: number) => ((v % PERIOD) + PERIOD) % PERIOD;
/** Moves the wind on. The direction wanders slowly, so nothing leans one way for ever. */
export function stepWind(dt: number, time: number, air: Air, night: number): void {
  const angle = 0.7 + 0.55 * Math.sin(time * 0.011) + 0.22 * Math.sin(time * 0.037 + 2), speed = (BREEZE + air.cloud * CLOUDY + air.rain * RAINY + air.dust * DUSTY) * (1 - night * NIGHT * (1 - Math.max(air.rain, air.dust)));
  const flow = WIND.uWindFlow.value, drift = WIND.uWindDrift.value, k = damp(SETTLE, dt);
  flow.set(flow.x + (Math.cos(angle) * speed - flow.x) * k, flow.y + (Math.sin(angle) * speed - flow.y) * k);
  drift.set(wrap(drift.x + flow.x * FRONT_PACE * dt), wrap(drift.y + flow.y * FRONT_PACE * dt)); WIND.uWindTime.value = time % LONG_TURN;
  WIND.uWindBeat.value = (WIND.uWindBeat.value + dt * (CALM_BEAT + BEAT_PER_SPEED * Math.min(FASTEST_BEAT, flow.length()))) % TURN;
}
export const windSpeed = (): number => WIND.uWindFlow.value.length();
/** How strong the gust is here, 0 to 1. */
export function gustAt(x: number, z: number): number {
  const d = WIND.uWindDrift.value, px = (x - d.x) * SCALE, pz = (z - d.y) * SCALE;
  return 0.5 + 0.5 * WAVES.reduce((sum, [a, b, much]) => sum + much * Math.sin(px * a + pz * b), 0);
}
/** The wind at a place, in metres per second along x and z. */
export function windAt(x: number, z: number): [number, number] {
  if (x > INDOORS) return [0, 0];
  const f = WIND.uWindFlow.value, much = STEADY + GUSTY * gustAt(x, z), near = Math.exp(-((x - WAKE.x) ** 2 + (z - WAKE.y) ** 2) / (WAKE_REACH * WAKE_REACH)) * WAKE_SHARE, drag = (v: number) => clamp(v * near, -WAKE_MOST, WAKE_MOST);
  return [f.x * much + drag(WAKE.z), f.y * much + drag(WAKE.w)];
}

const num = (v: number) => v.toFixed(8);
export const WIND_GLSL = /* glsl */`
  uniform vec2 uWindDrift, uWindFlow; uniform vec4 uWake; uniform float uWindTime, uWindBeat;
  float windGust( vec2 p ) { vec2 q = ( p - uWindDrift ) * ${num(SCALE)}; return 0.5 + 0.5 * ( ${WAVES.map(([a, b, much]) => `${num(much)} * sin( dot( q, vec2( ${a}.0, ${b}.0 ) ) )`).join(' + ')} ); }
  vec2 windAt( vec2 p ) { vec2 d = p - uWake.xy; return ( uWindFlow * ( ${STEADY} + ${GUSTY} * windGust( p ) ) + clamp( uWake.zw * exp( - dot( d, d ) / ${num(WAKE_REACH * WAKE_REACH)} ) * ${WAKE_SHARE}, vec2( -${WAKE_MOST}.0 ), vec2( ${WAKE_MOST}.0 ) ) ) * step( p.x, ${INDOORS}.0 ); }`;

/** Where this vertex' object stands, for single, copied and batched meshes. */
const PLACE = /* glsl */`
  mat4 wPlace = modelMatrix;
  #ifdef USE_INSTANCING
    wPlace = wPlace * instanceMatrix;
  #endif
  #ifdef USE_BATCHING
    wPlace = wPlace * batchingMatrix;
  #endif
  vec2 wAir = windAt( wPlace[ 3 ].xz ); float wForce = length( wAir ), wPhase = dot( wPlace[ 3 ].xz, vec2( 0.37, 0.53 ) );`;
/** Turns a push in world directions into the object's own frame, whatever its size. */
const APPLY = 'transformed += vec3( dot( wPlace[ 0 ].xyz, wPush ) / dot( wPlace[ 0 ].xyz, wPlace[ 0 ].xyz ), dot( wPlace[ 1 ].xyz, wPush ) / dot( wPlace[ 1 ].xyz, wPlace[ 1 ].xyz ), dot( wPlace[ 2 ].xyz, wPush ) / dot( wPlace[ 2 ].xyz, wPlace[ 2 ].xyz ) );';

const PALM_TRUNK = 'float wUp = clamp( position.y / 6.5, 0.0, 1.4 ); vec3 wPush = vec3( wAir.x, 0.0, wAir.y ) * wUp * wUp * ( 0.016 + 0.006 * sin( uWindTime * 1.1 + wPhase ) );';
const SWAYS = {
  /** The trunk bends as a whole, most at the top. */
  trunk: PALM_TRUNK,
  /** Fronds ride on the trunk, stream away from the wind and flutter towards their tips. */
  frond: `${PALM_TRUNK} float wOut = clamp( length( position.xz ) / 3.6, 0.0, 1.0 ), wTurn = atan( position.x, position.z ) * 3.0;
    wPush += vec3( wAir.x, - 0.35 * wForce, wAir.y ) * wOut * wOut * ( 0.05 + 0.022 * sin( uWindTime * 1.9 + wPhase + wTurn ) );
    wPush.y += sin( uWindBeat * 5.9 + wTurn * 2.0 + wOut * 3.0 + wPhase ) * wOut * wForce * 0.012;`,
  /** A leafy crown leans, and every spray of leaves shakes for itself. */
  leaves: `float wUp = clamp( position.y / 4.5, 0.0, 1.2 ); vec3 wCell = floor( position * 1.7 );
    vec3 wPush = vec3( wAir.x, 0.0, wAir.y ) * wUp * wUp * ( 0.012 + 0.005 * sin( uWindTime * 1.5 + wPhase ) );
    wPush += sin( uWindTime * vec3( 5.3, 6.1, 4.7 ) + dot( wCell, vec3( 1.7, 2.3, 3.1 ) ) + wPhase + position.yzx * 1.3 ) * min( wForce, 9.0 ) * 0.0045;`,
} as const;
export type Sway = keyof typeof SWAYS;

/** Bends a shader's vertices with the wind. */
export function bend(shader: THREE.WebGLProgramParametersWithUniforms, kind: Sway): void {
  Object.assign(shader.uniforms, WIND);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${WIND_GLSL}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLACE}\n${SWAYS[kind]}\n${APPLY}`);
}
/** Adds the wind to a material, after whatever else changes its shader. */
export function sway<M extends THREE.Material>(material: M, kind: Sway): M {
  const before = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material)();
  material.onBeforeCompile = (shader, renderer) => { before(shader, renderer); bend(shader, kind); };
  material.customProgramCacheKey = () => `${key}|sway-${kind}`;
  return material;
}
const depths = new Map<string, THREE.MeshDepthMaterial>();
/** The same movement for the shadow, which is drawn with a material of its own. */
export function swayShadow(source: THREE.MeshStandardMaterial, kind: Sway): THREE.MeshDepthMaterial {
  const id = `${kind}|${source.map?.uuid ?? ''}`, known = depths.get(id); if (known) return known;
  const m = sway(new THREE.MeshDepthMaterial({ map: source.alphaTest ? source.map : null, alphaTest: source.alphaTest, side: source.side }), kind); depths.set(id, m); return m;
}
