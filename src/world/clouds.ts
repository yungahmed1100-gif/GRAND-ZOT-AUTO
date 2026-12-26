import * as THREE from 'three';
import { clamp, createRng } from '../core/math';
import { WIND } from './wind';

/**
 * Clouds with a body: a layer of air between two heights that every ray of the sky walks through.
 * A wide map says where clouds stand, which the computer reads as well to dim the sun, and a small block of noise gives them their shape.
 */
/** Metres after which the cover repeats. The block of noise fits into it a whole number of times, so the drift can wrap. */
export const COVER_SPAN = 14000;
const SIZE = 128, BLOCK = 48, BLOCKS = 5, BASE = 1300, THICK = 620, PACE = 3.2, HIGH_PACE = 0.0005, SOFT = 0.24;

/** Smooth noise on a grid that joins up at its edges, a few sizes on top of each other. */
function layered(size: number, dims: 2 | 3, first: number, octaves: number, seed: number): Float32Array {
  const rnd = createRng(seed), out = new Float32Array(size ** dims), ease = (t: number) => t * t * (3 - 2 * t); let weight = 0.5;
  for (let o = 0; o < octaves; o++, weight *= 0.5) {
    const cells = first * 2 ** o, grid = Float32Array.from({ length: cells ** dims }, rnd), at = (x: number, y: number, z: number) => grid[(x % cells) + (y % cells) * cells + (dims === 3 ? (z % cells) * cells * cells : 0)];
    for (let i = 0; i < out.length; i++) {
      const p = [i % size, Math.floor(i / size) % size, Math.floor(i / (size * size))].map((v) => (v / size) * cells), [x, y, z] = p.map(Math.floor), [u, v, w] = p.map((q) => ease(q - Math.floor(q)));
      const flat = (k: number) => (at(x, y, k) * (1 - u) + at(x + 1, y, k) * u) * (1 - v) + (at(x, y + 1, k) * (1 - u) + at(x + 1, y + 1, k) * u) * v;
      out[i] += weight * (dims === 3 ? flat(z) * (1 - w) + flat(z + 1) * w : flat(0));
    }
  }
  const low = out.reduce((a, b) => Math.min(a, b), 9), high = out.reduce((a, b) => Math.max(a, b), -9);
  return out.map((v) => (v - low) / (high - low));
}
const bytes = (values: Float32Array) => Uint8Array.from(values, (v) => Math.round(v * 255));
const cover = bytes(layered(SIZE, 2, 5, 4, 77));

function coverTexture(): THREE.DataTexture {
  const t = new THREE.DataTexture(cover as Uint8Array<ArrayBuffer>, SIZE, SIZE, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function shapeTexture(): THREE.Data3DTexture {
  const t = new THREE.Data3DTexture(bytes(layered(BLOCK, 3, 4, 3, 5)) as Uint8Array<ArrayBuffer>, BLOCK, BLOCK, BLOCK); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export const CLOUDS = { uCover: { value: 0.3 }, uCloudDrift: { value: new THREE.Vector2() }, /** Travel of the thin clouds far above, in the units of their pattern. */ uHighDrift: { value: new THREE.Vector2() }, /** Steps through the layer; 0 draws the light flat clouds. */ uCloudSteps: { value: 0 }, tCover: { value: coverTexture() }, tShape: { value: shapeTexture() } };

const wrap = (v: number) => ((v % COVER_SPAN) + COVER_SPAN) % COVER_SPAN;
export function driftClouds(dt: number): void { const f = WIND.uWindFlow.value, d = CLOUDS.uCloudDrift.value; d.set(wrap(d.x + f.x * PACE * dt), wrap(d.y + f.y * PACE * dt)); CLOUDS.uHighDrift.value.addScaledVector(f, dt * HIGH_PACE); }
const threshold = () => 1 - CLOUDS.uCover.value * 1.05;
/** How much cloud stands over a place, 0 to 1: what the shader reads, on the computer's side. */
export function coverAt(x: number, z: number): number {
  const d = CLOUDS.uCloudDrift.value, u = (wrap(x - d.x) / COVER_SPAN) * SIZE - 0.5, v = (wrap(z - d.y) / COVER_SPAN) * SIZE - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (p: number, q: number) => cover[((p + SIZE) % SIZE) + ((q + SIZE) % SIZE) * SIZE] / 255;
  const value = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b, low = threshold();
  return clamp((value - low) / SOFT, 0, 1);
}
/** How much of the sun a passing cloud hides from here. */
export function sunBehind(x: number, z: number, sun: { x: number; y: number; z: number }): number {
  if (sun.y < 0.08) return 0;
  const far = (BASE + THICK * 0.4) / sun.y; return coverAt(x + sun.x * far, z + sun.z * far);
}

export const CLOUD_GLSL = /* glsl */`
  precision highp sampler3D;
  uniform float uCover; uniform vec2 uCloudDrift; uniform int uCloudSteps; uniform sampler2D tCover; uniform sampler3D tShape;
  float cloudDensity( vec3 p, bool fine ) {
    float up = ( p.y - ${BASE}.0 ) / ${THICK}.0, there = texture( tCover, ( p.xz - uCloudDrift ) / ${COVER_SPAN}.0 ).r;
    float body = clamp( ( there - ( 1.0 - uCover * 1.05 ) ) / ${SOFT}, 0.0, 1.0 ); if ( body <= 0.0 ) return 0.0;
    // Flat underneath, heaped on top, and higher where the cloud is thicker.
    body *= smoothstep( 0.0, 0.14, up ) * ( 1.0 - smoothstep( 0.25 + body * 0.45, 0.45 + body * 0.55, up ) );
    vec3 q = vec3( p.x - uCloudDrift.x, p.y * 1.5, p.z - uCloudDrift.y ) * ${(BLOCKS / COVER_SPAN).toFixed(8)};
    float carve = texture( tShape, q ).r * 0.62 + ( fine ? texture( tShape, q * 4.0 ).r : 0.5 ) * 0.38;
    return clamp( ( body - carve * 0.82 ) * 2.6, 0.0, 1.0 );
  }
  /** Colour in rgb, already weighed, and what still shines through in alpha. */
  vec4 cloudMarch( vec3 from, vec3 d, vec3 sun, vec3 bright, vec3 dark, vec3 rim, float grain ) {
    float near = ( ${BASE}.0 - from.y ) / d.y, far = ( ${BASE + THICK}.0 - from.y ) / d.y; far = min( far, near + 3600.0 ); float pace = ( far - near ) / float( uCloudSteps ), through = 1.0; vec3 sum = vec3( 0.0 ), light = normalize( vec3( sun.x, max( sun.y, 0.16 ), sun.z ) );
    float ahead = max( dot( d, sun ), 0.0 ), silver = pow( ahead, 9.0 );
    for ( int i = 0; i < uCloudSteps; i ++ ) {
      vec3 p = from + d * ( near + pace * ( float( i ) + grain ) ); float dense = cloudDensity( p, true ); if ( dense < 0.01 ) continue;
      float shade = cloudDensity( p + light * 90.0, false ) + cloudDensity( p + light * 240.0, false ) * 1.4, lit = exp( - shade * 1.5 ), kept = exp( - dense * pace * 0.0075 );
      vec3 c = mix( dark, bright, lit * ( 0.55 + 0.45 * smoothstep( ${BASE}.0, ${BASE + THICK}.0, p.y ) ) + 0.12 ) + rim * silver * lit * 0.9;
      sum += c * ( 1.0 - kept ) * through; through *= kept; if ( through < 0.03 ) break;
    }
    return vec4( sum, through );
  }`;
