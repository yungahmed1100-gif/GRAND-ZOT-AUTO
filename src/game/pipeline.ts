import * as THREE from 'three';
import { N8AOPass } from 'n8ao';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { refreshPositions } from '../world/still';

const MSAA = 4, BLOOM_SCALE = 0.5;
/** Packed HDR colour: half the memory traffic of 16-bit RGBA, which is what limits 1080p on a laptop. */
const HDR = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat };
/** Tone mapping, sRGB and the film look in a single pass: gentle contrast, warm highlights, cool shadows, vignette and fine grain. */
const finish = () => new THREE.RawShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, toneMappingExposure: { value: 1 } },
  vertexShader: 'precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    void main() {
      vec3 c = sRGBTransferOETF( vec4( ACESFilmicToneMapping( texture2D( tDiffuse, vUv ).rgb ), 1.0 ) ).rgb;
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.22 );
      c *= mix( vec3( 0.965, 0.99, 1.045 ), vec3( 1.03, 1.0, 0.955 ), smoothstep( 0.1, 0.75, l ) );
      c = mix( vec3( l ), c, 1.04 );
      vec2 q = vUv - 0.5; c *= 1.0 - dot( q, q ) * 0.32;
      float grain = fract( sin( dot( gl_FragCoord.xy + fract( uTime ) * 91.7, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5;
      gl_FragColor = vec4( c + grain * 0.014, 1.0 );
    }`,
});

/** A glow is blurry anyway, so it is computed on a quarter of the pixels. */
class SmallBloom extends UnrealBloomPass {
  setSize(width: number, height: number) { super.setSize(width * BLOOM_SCALE, height * BLOOM_SCALE); }
}

/** Everything between the scene and the screen: ambient occlusion, bloom and the finishing pass. */
export class Pipeline {
  private readonly composer: EffectComposer;
  private readonly ao: N8AOPass;
  private readonly grade = new ShaderPass(finish());

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, HDR));
    this.ao = new N8AOPass(scene, camera, 1, 1);
    this.ao.beautyRenderTarget.samples = MSAA; Object.assign(this.ao.beautyRenderTarget.texture, HDR);
    Object.assign(this.ao.configuration, { halfRes: true, aoSamples: 6, denoiseSamples: 4, denoiseIterations: 1, denoiseRadius: 8, aoRadius: 1.6, distanceFalloff: 0.6, intensity: 2.6, gammaCorrection: false });
    // Its handling of see-through things draws the whole town, shadows included, two more times.
    this.ao.autoDetectTransparency = false;
    scene.matrixWorldAutoUpdate = false;
    this.composer.addPass(this.ao);
    this.composer.addPass(new SmallBloom(new THREE.Vector2(1, 1), 0.09, 0.45, 2.2));
    this.composer.addPass(this.grade);
  }
  resize(width: number, height: number) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(width, height); }
  render(dt: number) { refreshPositions(this.scene); this.grade.uniforms.uTime.value += dt; this.grade.uniforms.toneMappingExposure.value = this.renderer.toneMappingExposure; this.composer.render(dt); }
}
