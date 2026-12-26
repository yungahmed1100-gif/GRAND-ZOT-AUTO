import * as THREE from 'three';

/**
 * Light seen in the air below a lamp or in front of a car: an open cone that fades towards its rim and its end. It lights nothing, so no lamp is added to the scene.
 * `power` follows the night, the dust and the rain.
 */
export const CONES = { uCone: { value: 0 } };
const made = new Map<string, THREE.ShaderMaterial>();
export function coneMaterial(colour: string, strength: number): THREE.ShaderMaterial {
  const key = `${colour}${strength}`, known = made.get(key); if (known) return known;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...CONES, uTint: { value: new THREE.Color(colour).multiplyScalar(strength) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `varying vec3 vN, vV; varying float vAlong; void main() {
      vec4 p = vec4( position, 1.0 ); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3( instanceMatrix ) * n;
      #endif
      vec4 e = modelViewMatrix * p; vN = normalize( normalMatrix * n ); vV = e.xyz; vAlong = uv.y; gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform float uCone; uniform vec3 uTint; varying vec3 vN, vV; varying float vAlong; void main() {
      float face = abs( dot( normalize( vN ), normalize( vV ) ) ), far = length( vV );
      gl_FragColor = vec4( uTint * uCone * face * face * vAlong * vAlong * smoothstep( 0.6, 5.0, far ) * ( 1.0 - smoothstep( 60.0, 130.0, far ) ), 1.0 ); }`,
  });
  made.set(key, m); return m;
}
/** `uv.y` runs from 1 at the lamp to 0 at the wide end. The narrow end is at the origin and the cone points down. */
export const coneShape = (narrow: number, wide: number, length: number): THREE.BufferGeometry => new THREE.CylinderGeometry(narrow, wide, length, 20, 1, true).translate(0, -length / 2, 0);
