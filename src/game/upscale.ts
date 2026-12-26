import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// AMD FidelityFX Super Resolution 1.0 (EASU and RCAS), adapted to WebGL 2.
// Copyright (c) 2021 Advanced Micro Devices, Inc. MIT licence, see ASSETS.md.
const VERTEX = 'precision highp float; in vec3 position; void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

/** Enlarges the picture along edges instead of across them. */
const EASU = /* glsl */`
  precision highp float; uniform sampler2D tPicture; uniform vec2 uFrom, uTo; out vec4 result;
  vec3 at( ivec2 p ) { return texelFetch( tPicture, clamp( p, ivec2( 0 ), ivec2( uFrom ) - 1 ), 0 ).rgb; }
  float luma( vec3 c ) { return c.r * 0.5 + c.b * 0.5 + c.g; }
  void edge( inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e ) {
    float x = d - b, y = e - a; dir += vec2( x, y ) * w;
    float lx = clamp( abs( x ) / max( max( abs( d - c ), abs( c - b ) ), 1e-5 ), 0.0, 1.0 ), ly = clamp( abs( y ) / max( max( abs( e - c ), abs( c - a ) ), 1e-5 ), 0.0, 1.0 );
    len += ( lx * lx + ly * ly ) * w;
  }
  void tap( inout vec3 sum, inout float total, vec2 off, vec2 dir, vec2 len, float lob, float clip, vec3 c ) {
    vec2 v = vec2( dot( off, dir ), dot( off, vec2( - dir.y, dir.x ) ) ) * len; float d = min( dot( v, v ), clip );
    float b = 0.4 * d - 1.0, a = lob * d - 1.0; b *= b; a *= a; float w = ( 1.5625 * b - 0.5625 ) * a; sum += c * w; total += w;
  }
  void main() {
    vec2 pp = gl_FragCoord.xy * uFrom / uTo - 0.5, fp = floor( pp ); pp -= fp; ivec2 o = ivec2( fp );
    vec3 b = at( o + ivec2( 0, -1 ) ), c = at( o + ivec2( 1, -1 ) ), e = at( o + ivec2( -1, 0 ) ), f = at( o ), g = at( o + ivec2( 1, 0 ) ), h = at( o + ivec2( 2, 0 ) );
    vec3 i = at( o + ivec2( -1, 1 ) ), j = at( o + ivec2( 0, 1 ) ), k = at( o + ivec2( 1, 1 ) ), l = at( o + ivec2( 2, 1 ) ), n = at( o + ivec2( 0, 2 ) ), q = at( o + ivec2( 1, 2 ) );
    float bL = luma( b ), cL = luma( c ), eL = luma( e ), fL = luma( f ), gL = luma( g ), hL = luma( h ), iL = luma( i ), jL = luma( j ), kL = luma( k ), lL = luma( l ), nL = luma( n ), qL = luma( q );
    vec2 dir = vec2( 0.0 ); float len = 0.0;
    edge( dir, len, ( 1.0 - pp.x ) * ( 1.0 - pp.y ), bL, eL, fL, gL, jL ); edge( dir, len, pp.x * ( 1.0 - pp.y ), cL, fL, gL, hL, kL );
    edge( dir, len, ( 1.0 - pp.x ) * pp.y, fL, iL, jL, kL, nL ); edge( dir, len, pp.x * pp.y, gL, jL, kL, lL, qL );
    float size = dot( dir, dir ); dir = size < 1.0 / 32768.0 ? vec2( 1.0, 0.0 ) : dir * inversesqrt( size );
    len *= 0.5; len *= len;
    float stretch = 1.0 / max( abs( dir.x ), abs( dir.y ) ); vec2 len2 = vec2( 1.0 + ( stretch - 1.0 ) * len, 1.0 - 0.5 * len );
    float lob = 0.5 - 0.29 * len, clip = 1.0 / lob, total = 0.0; vec3 sum = vec3( 0.0 );
    tap( sum, total, vec2( 0, -1 ) - pp, dir, len2, lob, clip, b ); tap( sum, total, vec2( 1, -1 ) - pp, dir, len2, lob, clip, c );
    tap( sum, total, vec2( -1, 1 ) - pp, dir, len2, lob, clip, i ); tap( sum, total, vec2( 0, 1 ) - pp, dir, len2, lob, clip, j );
    tap( sum, total, - pp, dir, len2, lob, clip, f ); tap( sum, total, vec2( -1, 0 ) - pp, dir, len2, lob, clip, e );
    tap( sum, total, vec2( 1, 1 ) - pp, dir, len2, lob, clip, k ); tap( sum, total, vec2( 2, 1 ) - pp, dir, len2, lob, clip, l );
    tap( sum, total, vec2( 2, 0 ) - pp, dir, len2, lob, clip, h ); tap( sum, total, vec2( 1, 0 ) - pp, dir, len2, lob, clip, g );
    tap( sum, total, vec2( 1, 2 ) - pp, dir, len2, lob, clip, q ); tap( sum, total, vec2( 0, 2 ) - pp, dir, len2, lob, clip, n );
    result = vec4( clamp( sum / total, min( min( f, g ), min( j, k ) ), max( max( f, g ), max( j, k ) ) ), 1.0 );
  }`;

/** Brings back fine detail without halos, then adds a little film grain at the size of real pixels. */
const RCAS = /* glsl */`
  precision highp float; uniform sampler2D tPicture; uniform vec2 uFrom; uniform float uSharp, uTime; out vec4 result;
  vec3 at( ivec2 p ) { return texelFetch( tPicture, clamp( p, ivec2( 0 ), ivec2( uFrom ) - 1 ), 0 ).rgb; }
  void main() {
    ivec2 p = ivec2( gl_FragCoord.xy ); vec3 b = at( p + ivec2( 0, -1 ) ), d = at( p + ivec2( -1, 0 ) ), e = at( p ), f = at( p + ivec2( 1, 0 ) ), h = at( p + ivec2( 0, 1 ) );
    vec3 low = min( min( b, d ), min( f, h ) ), high = max( max( b, d ), max( f, h ) );
    vec3 lobes = max( - min( low, e ) / max( 4.0 * high, 1e-4 ), ( 1.0 - max( high, e ) ) / min( 4.0 * low - 4.0, -1e-4 ) );
    float lobe = max( -0.1875, min( max( lobes.r, max( lobes.g, lobes.b ) ), 0.0 ) ) * uSharp;
    float grain = fract( sin( dot( gl_FragCoord.xy + fract( uTime ) * 91.7, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5;
    result = vec4( ( lobe * ( b + d + f + h ) + e ) / ( 4.0 * lobe + 1.0 ) + grain * 0.014, 1.0 );
  }`;
const SHARPNESS = 0.7;
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });

/** Draws a smaller, already graded picture onto the whole screen. */
export class Upscaler {
  private readonly easu = pass(EASU, { tPicture: { value: null }, uFrom: { value: new THREE.Vector2() }, uTo: { value: new THREE.Vector2() } });
  private readonly rcas = pass(RCAS, { tPicture: { value: null }, uFrom: { value: new THREE.Vector2() }, uSharp: { value: SHARPNESS }, uTime: { value: 0 } });
  private readonly quad = new FullScreenQuad(this.easu);
  private readonly large = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  /** `sharpen` costs one more pass over every pixel of the screen. */
  resize(from: THREE.Vector2, to: THREE.Vector2, sharpen: boolean): void {
    this.easu.uniforms.uFrom.value.copy(from); this.easu.uniforms.uTo.value.copy(to); this.rcas.uniforms.uFrom.value.copy(to); this.sharpen = sharpen; this.large.setSize(sharpen ? to.x : 1, sharpen ? to.y : 1);
  }
  private sharpen = true;
  render(renderer: THREE.WebGLRenderer, picture: THREE.Texture, time: number): void {
    this.easu.uniforms.tPicture.value = picture; this.quad.material = this.easu; renderer.setRenderTarget(this.sharpen ? this.large : null); this.quad.render(renderer);
    if (!this.sharpen) return;
    this.rcas.uniforms.tPicture.value = this.large.texture; this.rcas.uniforms.uTime.value = time; this.quad.material = this.rcas; renderer.setRenderTarget(null); this.quad.render(renderer);
  }
}
