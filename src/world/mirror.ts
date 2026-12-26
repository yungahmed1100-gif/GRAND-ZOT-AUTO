import * as THREE from 'three';

const CLIP = 0.003, NORMAL = new THREE.Vector3(), EYE = new THREE.Vector3(), SPOT = new THREE.Vector3(), TARGET = new THREE.Vector3(), PLANE = new THREE.Plane(), SLICE = new THREE.Vector4(), Q = new THREE.Vector4(), TURN = new THREE.Matrix4();
const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** A true mirror: the scene drawn once more from behind a plane. Only worth its price when one is close and in view, which its owner decides. */
export class PlanarMirror {
  readonly target: THREE.WebGLRenderTarget;
  readonly uniforms = { uMirrored: { value: null as THREE.Texture | null }, uMirrorAt: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 } };
  private readonly camera = new THREE.PerspectiveCamera();
  constructor(width: number, height: number, samples = 2) { this.target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples }); this.uniforms.uMirrored.value = this.target.texture; }
  /** `at` lies on the plane and `normal` points out of it. Returns false when the camera is behind it. `hidden` must not appear in the picture, the mirror itself among them. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, from: THREE.PerspectiveCamera, at: THREE.Vector3, normal: THREE.Vector3, reach: number, hidden: readonly THREE.Object3D[]): boolean {
    NORMAL.copy(normal).normalize(); EYE.setFromMatrixPosition(from.matrixWorld); const height = SPOT.copy(EYE).sub(at).dot(NORMAL); if (height <= 0) return false;
    const c = this.camera; c.position.copy(EYE).addScaledVector(NORMAL, -2 * height); TURN.extractRotation(from.matrixWorld);
    TARGET.set(0, 0, -1).applyMatrix4(TURN).reflect(NORMAL).add(c.position); c.up.set(0, 1, 0).applyMatrix4(TURN).reflect(NORMAL); c.lookAt(TARGET);
    c.near = from.near; c.far = reach; c.fov = from.fov; c.aspect = from.aspect; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.uniforms.uMirrorAt.value.copy(HALF).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // The near plane is laid into the mirror, so nothing behind it gets into the picture.
    PLANE.setFromNormalAndCoplanarPoint(NORMAL, at).applyMatrix4(c.matrixWorldInverse); SLICE.set(PLANE.normal.x, PLANE.normal.y, PLANE.normal.z, PLANE.constant); const e = c.projectionMatrix.elements;
    Q.set((Math.sign(SLICE.x) + e[8]) / e[0], (Math.sign(SLICE.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); SLICE.multiplyScalar(2 / SLICE.dot(Q)); e[2] = SLICE.x; e[6] = SLICE.y; e[10] = SLICE.z + 1 - CLIP; e[14] = SLICE.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const shown = hidden.filter((o) => o.visible), shadows = renderer.shadowMap.autoUpdate, before = renderer.getRenderTarget(); for (const o of shown) o.visible = false;
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, c);
    renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = shadows; for (const o of shown) o.visible = true;
    return true;
  }
}
/** Glass on a wall that shows what the mirror drew. */
export const mirrorGlass = (mirror: PlanarMirror): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: mirror.uniforms, vertexShader: 'uniform mat4 uMirrorAt; varying vec4 vAt; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = uMirrorAt * w; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform sampler2D uMirrored; uniform float uMirrorOn; varying vec4 vAt; void main() { vec3 c = mix( vec3( 0.36, 0.42, 0.44 ), texture2D( uMirrored, vAt.xy / vAt.w ).rgb * vec3( 0.9, 0.94, 0.92 ), uMirrorOn ); gl_FragColor = vec4( c, 1.0 ); }',
});
