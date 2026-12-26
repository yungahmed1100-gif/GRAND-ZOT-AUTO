import * as THREE from 'three';
import type { PlanarMirror } from './mirror';

/** Lets water show what a `PlanarMirror` drew, stirred by the same ripples: more at a flat angle, as real water does. */
function reflecting(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMirrorAt; varying vec4 vMirrorAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvMirrorAt = uMirrorAt * ( modelMatrix * vec4( transformed, 1.0 ) );');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMirrored; uniform float uMirrorOn; varying vec4 vMirrorAt;').replace('#include <opaque_fragment>', `
    if ( uMirrorOn > 0.0 ) { float facing = saturate( dot( normalize( vViewPosition ), normal ) ), much = mix( 0.12, 0.9, pow( 1.0 - facing, 2.5 ) ); vec2 at = vMirrorAt.xy / vMirrorAt.w + r * 0.35; outgoingLight = mix( outgoingLight, texture2D( uMirrored, clamp( at, 0.002, 0.998 ) ).rgb, much ); diffuseColor.a = mix( diffuseColor.a, 1.0, much ); }
    #include <opaque_fragment>`);
}

/** Running water for a `ribbon`. With `banks` it narrows to the middle as `level` falls to 0. */
export function runningWater(color: string, opacity: number, key: string, banks = false, mirror?: PlanarMirror['uniforms']) {
  const time = { value: 0 }, level = { value: 1 };
  const material = new THREE.MeshStandardMaterial({ color, roughness: banks ? 0.5 : 0.06, metalness: banks ? 0 : 0.1, envMapIntensity: banks ? 0.25 : 1, transparent: true, opacity, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -18 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { time, level }, mirror);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lane; varying vec3 vLane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLane = lane;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float time, level; varying vec3 vLane;').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      float s = vLane.z * 3.0 - time * 2.6; vec2 r = vec2(sin(s + sin(vLane.x * 7.0 + s * 0.4) * 1.3), sin(s * 1.7 + vLane.x * 11.0)) * 0.035;
      normal = normalize(normal + vec3(r.x, 0.0, r.y));
      diffuseColor.rgb *= 0.95 + 0.07 * smoothstep(0.5, 1.0, sin(s * 0.8 + vLane.x * 5.0) * 0.5 + 0.5);
      ${banks ? /* glsl */`
      float shore = vLane.y * level + sin(vLane.z * 0.35) * 0.7 + sin(vLane.z * 0.13 + 2.0) * 0.8 - 1.5 - abs(vLane.x);
      diffuseColor.a *= smoothstep(0.0, 0.9, shore);
      float foam = smoothstep(0.86, 1.0, sin(vLane.z * 1.1 - time * 3.4 + sin(vLane.x * 2.3) * 2.0) * 0.5 + 0.5) * smoothstep(0.35, 1.0, sin(vLane.x * 3.1 + vLane.z * 0.7) * 0.5 + 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.18, 0.12), foam * 0.5);` : ''}`);
  };
  if (mirror) { const flow = material.onBeforeCompile; material.onBeforeCompile = (shader, renderer) => { flow(shader, renderer); reflecting(shader); }; }
  material.customProgramCacheKey = () => key;
  return { material, time, level };
}
