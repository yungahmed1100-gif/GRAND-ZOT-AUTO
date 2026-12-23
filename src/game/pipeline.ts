import * as THREE from 'three';
import { N8AOPass } from 'n8ao';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const MSAA = 4;
/** Final film look: gentle contrast, warm highlights against cool shadows, vignette and fine grain. */
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    void main() {
      vec3 c = texture2D( tDiffuse, vUv ).rgb;
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.22 );
      c *= mix( vec3( 0.965, 0.99, 1.045 ), vec3( 1.03, 1.0, 0.955 ), smoothstep( 0.1, 0.75, l ) );
      c = mix( vec3( l ), c, 1.04 );
      vec2 q = vUv - 0.5; c *= 1.0 - dot( q, q ) * 0.32;
      float grain = fract( sin( dot( gl_FragCoord.xy + fract( uTime ) * 91.7, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5;
      gl_FragColor = vec4( c + grain * 0.014, 1.0 );
    }`,
};

/** Everything between the scene and the screen: ambient occlusion, bloom, tone mapping and grading. */
export class Pipeline {
  private readonly composer: EffectComposer;
  private readonly ao: N8AOPass;
  private readonly grade = new ShaderPass(GRADE);

  constructor(private readonly renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    this.ao = new N8AOPass(scene, camera, 1, 1);
    this.ao.beautyRenderTarget.samples = MSAA;
    Object.assign(this.ao.configuration, { halfRes: true, aoSamples: 8, denoiseSamples: 4, denoiseRadius: 8, aoRadius: 1.6, distanceFalloff: 0.6, intensity: 2.6, gammaCorrection: false });
    this.composer.addPass(this.ao);
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.5, 1.5));
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.grade);
  }
  resize(width: number, height: number) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(width, height); }
  render(dt: number) { this.grade.uniforms.uTime.value += dt; this.composer.render(dt); }
}
