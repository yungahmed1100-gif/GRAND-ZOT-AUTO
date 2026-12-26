import * as THREE from 'three';
import { N8AOPass } from 'n8ao';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Features } from '../core/settings';
import { refreshPositions } from '../world/still';
import { ECHO, WETNESS } from '../world/wet';
import { BLUR_GLSL } from './blur';
import { Shafts, type Beams } from './shafts';
import { Upscaler } from './upscale';

const BLOOM_SCALE = 0.5;
/** Packed HDR colour: half the memory traffic of 16-bit RGBA, which is what limits 1080p on a laptop. */
const HDR = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat };
/** Tone mapping, sRGB and the film look in a single pass: gentle contrast, warm highlights, cool shadows and vignette. */
const finish = () => new THREE.RawShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDepth: { value: null as THREE.Texture | null }, uHeat: { value: 0 }, uPlanes: { value: new THREE.Vector2(0.1, 1000) }, toneMappingExposure: { value: 1 },
    uBefore: { value: new THREE.Matrix4() }, uBlur: { value: 0 }, uSharp: { value: 9 }, uBeams: { value: null as THREE.Texture | null }, uBeamy: { value: 0 }, uBit: { value: new THREE.Vector2() }, uShade: { value: new THREE.Vector3() }, uLit: { value: new THREE.Vector3() } },
  vertexShader: 'precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tDiffuse, uDepth; uniform float uTime, uHeat; uniform vec2 uPlanes; varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    float metres( vec2 at ) { float z = texture2D( uDepth, at ).x; return uPlanes.x * uPlanes.y / ( uPlanes.y - z * ( uPlanes.y - uPlanes.x ) ); }
    uniform sampler2D uBeams; uniform float uBeamy; uniform vec2 uBit; uniform vec3 uShade, uLit;
    ${BLUR_GLSL}
    void main() {
      vec2 at = vUv;
      if ( uHeat > 0.0 ) { // hot air over far ground bends the light; the sky and everything near stay still
        float d = metres( vUv ), hot = uHeat * smoothstep( 70.0, 260.0, d ) * ( 1.0 - smoothstep( 1200.0, 2600.0, d ) );
        if ( hot > 0.0 ) { float w = vUv.y * 420.0; vec2 bent = vUv + vec2( sin( w + uTime * 7.0 ) + sin( w * 1.7 - uTime * 5.0 + vUv.x * 40.0 ), sin( vUv.x * 190.0 + uTime * 6.0 + w * 0.4 ) * 0.9 ) * 0.00075 * hot; if ( metres( bent ) > 50.0 ) at = bent; }
      }
      vec3 raw = streaked( at ); if ( uBeamy > 0.0 ) { vec2 t = uBit; raw += ( texture2D( uBeams, at + t * vec2( 1.0, 0.4 ) ).rgb + texture2D( uBeams, at + t * vec2( -0.4, 1.0 ) ).rgb + texture2D( uBeams, at - t * vec2( 1.0, 0.4 ) ).rgb + texture2D( uBeams, at - t * vec2( -0.4, 1.0 ) ).rgb ) * 0.25; }
      vec3 c = sRGBTransferOETF( vec4( ACESFilmicToneMapping( raw ), 1.0 ) ).rgb;
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.22 );
      c *= mix( uShade, uLit, smoothstep( 0.1, 0.75, l ) );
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
const V = new THREE.Matrix4(), B = new THREE.Matrix4();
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
  private readonly shafts = new Shafts();
  /** Light in dusty air; set by the game each frame. */
  readonly beams: Beams = { power: 0, colour: new THREE.Color(), sun: new THREE.Vector3(0, 1, 0) };
  /** The light whose shadows cut the beams. */
  sun?: THREE.DirectionalLight;
  /** Streaks from the camera's own speed, 0 to 1, and the metres within which everything stays sharp. */
  blur = 0; sharp = 9;
  /** Colours of shade and light, which change with the hour. */
  readonly tints = { shade: new THREE.Vector3(0.965, 0.99, 1.045), lit: new THREE.Vector3(1.03, 1, 0.955) };
  private readonly before = new THREE.Matrix4();
  /** Night, 0 to 1: lamps and signs glow more in the dark, and white walls at noon do not. */
  dark = 0;
  /** Draws mirrors once everything has its place. */
  before3d?: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number) => void;
  private readonly bloom = new SmallBloom(new THREE.Vector2(1, 1), 0.09, 0.45, 2.2);
  private beamed = false; private streaks = false;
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
    this.composer.addPass(this.bloom);
  }
  /** `scale` is the part of the screen's width and height that the scene is drawn at. */
  resize(width: number, height: number, scale: number, f: Features) {
    const ratio = this.renderer.getPixelRatio(), to = this.renderer.getDrawingBufferSize(new THREE.Vector2()), from = new THREE.Vector2(Math.floor(width * ratio * scale), Math.floor(height * ratio * scale)).max(new THREE.Vector2(1, 1));
    this.steps = f.echo; this.echo.setSize(...(f.echo ? [Math.ceil(from.x * ECHO_SCALE), Math.ceil(from.y * ECHO_SCALE)] : [1, 1]) as [number, number]); ECHO.steps.value = 0;
    this.glow = f.glow; const target = this.ao.beautyRenderTarget; if (target.samples !== f.msaa) { target.samples = f.msaa; target.dispose(); }
    // Whichever way is not used keeps no memory.
    this.composer.setPixelRatio(1); this.composer.setSize(f.glow ? from.x : 1, f.glow ? from.y : 1); this.plain.setSize(f.glow ? 1 : from.x, f.glow ? 1 : from.y);
    this.graded.setSize(from.x, from.y); this.beamed = f.beams; this.streaks = f.blur; if (f.beams) this.shafts.resize(from.x, from.y); else this.shafts.resize(1, 1); this.upscaler.resize(from, to, f.glow);
  }
  /** Costs nothing on dry days. */
  private remember(picture: THREE.Texture, depth: THREE.Texture | null) {
    if (!this.steps || WETNESS.value < DAMP) { ECHO.steps.value = 0; return; }
    const u = this.memory.uniforms; u.tDiffuse.value = picture; u.uDepth.value = depth; u.uPlanes.value.set(this.camera.near, this.camera.far);
    this.renderer.setRenderTarget(this.echo); this.memoryQuad.render(this.renderer);
    ECHO.picture.value = this.echo.texture; ECHO.view.value.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); ECHO.steps.value = this.steps;
  }
  /** Beams, streaks and the colours of the hour. */
  private air(u: Record<string, THREE.IUniform>, depth: THREE.Texture | null): void {
    const beams = this.beamed && this.sun ? this.shafts.render(this.renderer, this.camera, depth, this.sun, this.beams, this.time) : null; u.uBeams.value = beams; u.uBeamy.value = beams ? 1 : 0; u.uBit.value.set(1.2 / this.shafts.target.width, 1.2 / this.shafts.target.height);
    const now = V.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); u.uBlur.value = this.streaks ? this.blur : 0; u.uSharp.value = this.sharp;
    u.uBefore.value.copy(this.before).multiply(B.copy(now).invert()); this.before.copy(now); u.uShade.value.copy(this.tints.shade); u.uLit.value.copy(this.tints.lit);
  }
  /** How much the air shimmers over hot ground, 0 to 1. */
  heat = 0;
  render(dt: number) {
    const { renderer } = this, u = this.grade.uniforms; this.time += dt; refreshPositions(this.scene); this.before3d?.(renderer, this.scene, this.camera, dt); this.bloom.strength = 0.09 + this.dark * 0.07; this.bloom.threshold = 2.2 - this.dark * 0.7;
    if (this.glow) { this.composer.render(dt); u.tDiffuse.value = this.composer.readBuffer.texture; u.uDepth.value = this.ao.beautyRenderTarget.depthTexture; }
    else { renderer.setRenderTarget(this.plain); renderer.clear(); renderer.render(this.scene, this.camera); u.tDiffuse.value = this.plain.texture; u.uDepth.value = this.plain.depthTexture; }
    this.remember(u.tDiffuse.value, u.uDepth.value);
    this.air(u, u.uDepth.value);
    u.uHeat.value = this.heat; u.uPlanes.value.set(this.camera.near, this.camera.far); u.uTime.value = this.time; u.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.graded); this.quad.render(renderer);
    this.upscaler.render(renderer, this.graded.texture, this.time);
  }
}
