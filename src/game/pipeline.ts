import * as THREE from 'three';
import { N8AOPass } from 'n8ao';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Features } from '../core/settings';
import { refreshPositions } from '../world/still';
import { ECHO, WETNESS } from '../world/wet';
import { Upscaler } from './upscale';

const BLOOM_SCALE = 0.5;
/** Packed HDR colour: half the memory traffic of 16-bit RGBA, which is what limits 1080p on a laptop. */
const HDR = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat };
/** Tone mapping, sRGB and the film look in a single pass: gentle contrast, warm highlights, cool shadows and vignette. */
const finish = () => new THREE.RawShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDepth: { value: null as THREE.Texture | null }, uHeat: { value: 0 }, uPlanes: { value: new THREE.Vector2(0.1, 1000) }, toneMappingExposure: { value: 1 } },
  vertexShader: 'precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tDiffuse, uDepth; uniform float uTime, uHeat; uniform vec2 uPlanes; varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    float metres( vec2 at ) { float z = texture2D( uDepth, at ).x; return uPlanes.x * uPlanes.y / ( uPlanes.y - z * ( uPlanes.y - uPlanes.x ) ); }
    void main() {
      vec2 at = vUv;
      if ( uHeat > 0.0 ) { // hot air over far ground bends the light; the sky and everything near stay still
        float d = metres( vUv ), hot = uHeat * smoothstep( 70.0, 260.0, d ) * ( 1.0 - smoothstep( 1200.0, 2600.0, d ) );
        if ( hot > 0.0 ) { float w = vUv.y * 420.0; vec2 bent = vUv + vec2( sin( w + uTime * 7.0 ) + sin( w * 1.7 - uTime * 5.0 + vUv.x * 40.0 ), sin( vUv.x * 190.0 + uTime * 6.0 + w * 0.4 ) * 0.9 ) * 0.00075 * hot; if ( metres( bent ) > 50.0 ) at = bent; }
      }
      vec3 c = sRGBTransferOETF( vec4( ACESFilmicToneMapping( texture2D( tDiffuse, at ).rgb ), 1.0 ) ).rgb;
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.22 );
      c *= mix( vec3( 0.965, 0.99, 1.045 ), vec3( 1.03, 1.0, 0.955 ), smoothstep( 0.1, 0.75, l ) );
      c = mix( vec3( l ), c, 1.04 );
      vec2 q = vUv - 0.5; c *= 1.0 - dot( q, q ) * 0.32;
      gl_FragColor = vec4( c, 1.0 );
    }`,
});

/** Keeps the picture with the distance of every point, for wet roads to look into in the next frame. */
const remember = () => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: { tDiffuse: { value: null as THREE.Texture | null }, uDepth: { value: null as THREE.Texture | null }, uPlanes: { value: new THREE.Vector2(0.1, 1000) } }, depthTest: false, depthWrite: false,
  vertexShader: 'precision highp float; in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: `precision highp float; uniform sampler2D tDiffuse, uDepth; uniform vec2 uPlanes; in vec2 vUv; out vec4 kept;
    void main() { float z = texture( uDepth, vUv ).x; kept = vec4( texture( tDiffuse, vUv ).rgb, uPlanes.x * uPlanes.y / ( uPlanes.y - z * ( uPlanes.y - uPlanes.x ) ) ); }`,
});
const ECHO_SCALE = 0.5, DAMP = 0.05;

/** A glow is blurry anyway, so it is computed on a quarter of the pixels. */
class SmallBloom extends UnrealBloomPass {
  setSize(width: number, height: number) { super.setSize(width * BLOOM_SCALE, height * BLOOM_SCALE); }
}

/**
 * Everything between the scene and the screen. The scene is drawn smaller than the screen, shaded and graded, then enlarged.
 * Weak devices leave out contact shading and glow, which also saves two passes over the picture.
 */
export class Pipeline {
  private readonly composer: EffectComposer;
  private readonly ao: N8AOPass;
  /** The scene alone, for devices without contact shading. */
  private readonly plain = new THREE.WebGLRenderTarget(1, 1, { ...HDR, samples: 2, depthTexture: new THREE.DepthTexture(1, 1) });
  private readonly graded = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly grade = finish();
  private readonly quad = new FullScreenQuad(this.grade);
  private readonly echo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private readonly memory = remember();
  private readonly memoryQuad = new FullScreenQuad(this.memory);
  private steps = 0;
  private readonly upscaler = new Upscaler();
  private glow = true;
  private time = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera) {
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, HDR));
    this.composer.renderToScreen = false;
    this.ao = new N8AOPass(scene, camera, 1, 1);
    Object.assign(this.ao.beautyRenderTarget.texture, HDR);
    Object.assign(this.ao.configuration, { halfRes: true, aoSamples: 6, denoiseSamples: 4, denoiseIterations: 1, denoiseRadius: 8, aoRadius: 1.6, distanceFalloff: 0.6, intensity: 2.6, gammaCorrection: false });
    // Its handling of see-through things draws the whole town, shadows included, two more times.
    this.ao.autoDetectTransparency = false;
    scene.matrixWorldAutoUpdate = false;
    this.composer.addPass(this.ao);
    this.composer.addPass(new SmallBloom(new THREE.Vector2(1, 1), 0.09, 0.45, 2.2));
  }
  /** `scale` is the part of the screen's width and height that the scene is drawn at. */
  resize(width: number, height: number, scale: number, f: Features) {
    const ratio = this.renderer.getPixelRatio(), to = this.renderer.getDrawingBufferSize(new THREE.Vector2()), from = new THREE.Vector2(Math.floor(width * ratio * scale), Math.floor(height * ratio * scale)).max(new THREE.Vector2(1, 1));
    this.steps = f.echo; this.echo.setSize(...(f.echo ? [Math.ceil(from.x * ECHO_SCALE), Math.ceil(from.y * ECHO_SCALE)] : [1, 1]) as [number, number]); ECHO.steps.value = 0;
    this.glow = f.glow; const target = this.ao.beautyRenderTarget; if (target.samples !== f.msaa) { target.samples = f.msaa; target.dispose(); }
    // Whichever way is not used keeps no memory.
    this.composer.setPixelRatio(1); this.composer.setSize(f.glow ? from.x : 1, f.glow ? from.y : 1); this.plain.setSize(f.glow ? 1 : from.x, f.glow ? 1 : from.y);
    this.graded.setSize(from.x, from.y); this.upscaler.resize(from, to, f.glow);
  }
  /** Costs nothing on dry days. */
  private remember(picture: THREE.Texture, depth: THREE.Texture | null) {
    if (!this.steps || WETNESS.value < DAMP) { ECHO.steps.value = 0; return; }
    const u = this.memory.uniforms; u.tDiffuse.value = picture; u.uDepth.value = depth; u.uPlanes.value.set(this.camera.near, this.camera.far);
    this.renderer.setRenderTarget(this.echo); this.memoryQuad.render(this.renderer);
    ECHO.picture.value = this.echo.texture; ECHO.view.value.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); ECHO.steps.value = this.steps;
  }
  /** How much the air shimmers over hot ground, 0 to 1. */
  heat = 0;
  render(dt: number) {
    const { renderer } = this, u = this.grade.uniforms; this.time += dt; refreshPositions(this.scene);
    if (this.glow) { this.composer.render(dt); u.tDiffuse.value = this.composer.readBuffer.texture; u.uDepth.value = this.ao.beautyRenderTarget.depthTexture; }
    else { renderer.setRenderTarget(this.plain); renderer.clear(); renderer.render(this.scene, this.camera); u.tDiffuse.value = this.plain.texture; u.uDepth.value = this.plain.depthTexture; }
    this.remember(u.tDiffuse.value, u.uDepth.value);
    u.uHeat.value = this.heat; u.uPlanes.value.set(this.camera.near, this.camera.far); u.uTime.value = this.time; u.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.graded); this.quad.render(renderer);
    this.upscaler.render(renderer, this.graded.texture, this.time);
  }
}
