import * as THREE from 'three';
import { extras } from '../core/assets';
import { CLOUD_GLSL, CLOUDS } from './clouds';

/**
 * Replaces three's linear fog with haze that is thicker near the ground, for every built-in material.
 * `Fog.near` carries the density per metre and `Fog.far` the height in metres over which it thins out.
 */
export function installHaze() {
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRay;\n#endif';
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogRay = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogRay;\n#endif';
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    float hazeRise = vFogRay.y / fogFar;
    float hazeMean = abs( hazeRise ) < 0.001 ? 1.0 : ( 1.0 - exp( - hazeRise ) ) / hazeRise;
    float haze = 1.0 - exp( - length( vFogRay ) * fogNear * exp( - max( cameraPosition.y, 0.0 ) / fogFar ) * hazeMean );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, clamp( haze, 0.0, 1.0 ) );
  #endif`;
}

const SKY_FRAGMENT = /* glsl */`
  uniform vec3 uSun, uZenith, uHorizon, uGlow, uCloud; uniform float uDisc, uWisps, uDense; uniform vec2 uHighDrift; varying vec3 vDir;
  #ifdef BODIED
  ${CLOUD_GLSL}
  #endif
  float hash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + 1.0 ), f.x ), f.y ); }
  float fbm( vec2 p ) { float v = 0.0, a = 0.5; for ( int i = 0; i < 5; i ++ ) { v += a * noise( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p; a *= 0.5; } return v; }
  void main() {
    vec3 d = normalize( vDir ); float up = max( d.y, 0.0 ), toSun = max( dot( d, uSun ), 0.0 );
    vec3 c = mix( uHorizon, uZenith, 1.0 - exp( - up * 4.2 ) );
    float low = exp( - up * 5.0 );
    c += uGlow * ( pow( toSun, 5.0 ) * 0.22 * low + pow( toSun, 40.0 ) * 0.3 + pow( toSun, 400.0 ) * 0.8 );
    vec2 p = d.xz / ( up + 0.12 ) - uHighDrift;
    float wisps = fbm( p * vec2( 0.55, 1.5 ) + fbm( p * 1.4 ) * 0.7 );
    float cloud = smoothstep( 1.0 - uWisps, 1.25 - uWisps, wisps ) * smoothstep( 0.03, 0.22, up );
    c = mix( c, uCloud + uGlow * pow( toSun, 6.0 ) * 0.35, cloud * uDense );
    c += uGlow * smoothstep( 0.99985, 0.99996, toSun ) * uDisc;
    #ifdef BODIED
    if ( uCloudSteps > 0 && d.y > 0.03 ) {
      float grain = 0.25 + 0.5 * hash( gl_FragCoord.xy * 0.37 );
      vec4 heap = cloudMarch( cameraPosition, d, uSun, uCloud * 1.12 + uGlow * 0.1, mix( uZenith, uCloud, 0.5 ) * 0.74, uGlow, grain );
      c = mix( c, c * heap.a + heap.rgb, smoothstep( 0.03, 0.2, d.y ) );
    }
    #endif
    gl_FragColor = vec4( c, 1.0 );
  }`;

/** A few thin clouds: the sky on a clear day. */
export const CLEAR_COVER = 0.48, CLEAR_DENSITY = 0.6;
/** An art-directed sky whose horizon colour equals the haze colour, so distant hills melt into it. */
const PALE = 0.68;
export class SkyDome {
  readonly uniforms = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uDisc: { value: 6 }, uWisps: { value: CLEAR_COVER }, uDense: { value: CLEAR_DENSITY } };
  readonly mesh: THREE.Mesh;
  /** Light that falls into shade. Eyes and cameras get used to its blue, so it is paler than the sky they see. */
  private readonly fillZenith = { value: new THREE.Color() };
  /** The same sky without the sun disc, plus sunlit ground, for reflections. The sun itself is a light. */
  readonly probe = new THREE.Scene();
  /** Desert and hills all around, from a photograph, in the light of the hour. Its sky and sun are left out. */
  private readonly earth = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, uniforms: { uGround: { value: new THREE.Color() }, uFar: { value: new THREE.Color() }, uAround: { value: extras.horizon } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform vec3 uGround, uFar; uniform sampler2D uAround; varying vec3 vDir;
      void main() {
        vec3 d = normalize( vDir ), s = texture2D( uAround, vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, asin( clamp( d.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 ) ).rgb, v = s * s * 4.0;
        float hill = d.y < 0.0 ? 1.0 : step( s.b, s.r * 1.12 ) * step( d.y, 0.24 );
        gl_FragColor = vec4( mix( uGround * v, uFar, 0.35 * smoothstep( -0.12, 0.05, d.y ) ), hill );
      }` });

  constructor() {
    const vertexShader = 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }';
    const material = (own: Record<string, THREE.IUniform>, defines = {}) => new THREE.ShaderMaterial({ defines, uniforms: { ...own, ...CLOUDS }, vertexShader, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide, depthWrite: false });
    const ball = new THREE.SphereGeometry(1, 32, 24);
    this.mesh = new THREE.Mesh(ball, material(this.uniforms, { BODIED: '' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; // after everything solid, so that no cloud is worked out behind a wall
    const dome = new THREE.Mesh(ball, material({ ...this.uniforms, uDisc: { value: 0 }, uZenith: this.fillZenith }));
    dome.frustumCulled = false;
    this.probe.add(dome, new THREE.Mesh(new THREE.SphereGeometry(5, 32, 20, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), this.earth));
  }
  /** Call before the probe is drawn. */
  setLight(ground: THREE.Color) {
    const z = this.uniforms.uZenith.value, l = (z.r * 0.3 + z.g * 0.6 + z.b * 0.1) * 1.12;
    this.earth.uniforms.uGround.value.copy(ground); this.earth.uniforms.uFar.value.copy(this.uniforms.uHorizon.value); this.fillZenith.value.copy(z).lerp(new THREE.Color(l * 1.04, l, l * 0.95), PALE);
  }
}
