import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** Part of the drawn width that the light in the air is worked out at, metres it reaches, and steps along each line of sight. */
const SCALE = 0.25, REACH = 70, STEPS = 14;
/** What the air does with the sunlight at this moment. */
export interface Beams { /** Strength, 0 for none. */ power: number; colour: THREE.Color; /** Unit vector towards the sun. */ sun: THREE.Vector3 }

/**
 * Sunlight made visible by dust: every line of sight is walked in steps, and each step asks the shadow map whether the sun gets there.
 * The haze already knows how bright lit air is, so only the difference between light and shade is added.
 */
export class Shafts {
  readonly target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, defines: { STEPS },
    uniforms: { uDepth: { value: null as THREE.Texture | null }, uShadow: { value: null as THREE.Texture | null }, uBack: { value: new THREE.Matrix4() }, uLight: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Color() }, uTime: { value: 0 } },
    vertexShader: 'precision highp float; in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: /* glsl */`
      precision highp float; precision highp sampler2DShadow;
      uniform sampler2D uDepth; uniform sampler2DShadow uShadow; uniform mat4 uBack, uLight; uniform vec3 uEye, uSun, uGlow; uniform float uTime; in vec2 vUv; out vec4 light;
      void main() {
        vec4 far = uBack * vec4( vec3( vUv, texture( uDepth, vUv ).x ) * 2.0 - 1.0, 1.0 ); vec3 ray = far.xyz / far.w - uEye; float len = length( ray ); ray /= len;
        float reach = min( len, ${REACH.toFixed(1)} ), grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + fract( uTime * 7.0 ) * 40.0, vec2( 0.06711056, 0.00583715 ) ) ) ), lit = 0.0;
        for ( int i = 0; i < STEPS; i ++ ) {
          vec4 at = uLight * vec4( uEye + ray * reach * ( float( i ) + grain ) / float( STEPS ), 1.0 ); vec3 q = at.xyz / at.w;
          lit += all( greaterThan( q.xy, vec2( 0.0 ) ) ) && all( lessThan( q, vec3( 1.0 ) ) ) ? texture( uShadow, q ) : 1.0;
        }
        lit /= float( STEPS ); float along = dot( ray, uSun ), g = 0.62, phase = ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * along, 1.5 ) * 0.16;
        light = vec4( uGlow * phase * lit * ( 1.0 - exp( - reach * 0.03 ) ), 1.0 );
      }`,
  });
  private readonly quad = new FullScreenQuad(this.material);
  resize(width: number, height: number): void { this.target.setSize(Math.max(1, Math.ceil(width * SCALE)), Math.max(1, Math.ceil(height * SCALE))); }
  /** Returns the light to add to the picture, or null when there is none to see. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, depth: THREE.Texture | null, sun: THREE.DirectionalLight, b: Beams, time: number): THREE.Texture | null {
    const map = sun.shadow.map?.depthTexture, u = this.material.uniforms; if (b.power <= 0.004 || !map || !depth) return null;
    u.uDepth.value = depth; u.uShadow.value = map; u.uBack.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); u.uLight.value.copy(sun.shadow.matrix); u.uEye.value.setFromMatrixPosition(camera.matrixWorld); u.uSun.value.copy(b.sun); u.uGlow.value.copy(b.colour).multiplyScalar(b.power); u.uTime.value = time;
    renderer.setRenderTarget(this.target); this.quad.render(renderer); return this.target.texture;
  }
}
