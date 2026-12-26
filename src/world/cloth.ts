import * as THREE from 'three';
import { canvasTexture } from './textures';
import type { HeightField } from './heightField';
import { VIEW } from './reach';
import { WIND, WIND_GLSL } from './wind';
import { cylinder, standard } from './kit';
import { FORT } from './landmarks/fort';
import { RAMPS, LENGTH, WIDTH } from './ramps';

const RANGE = 330, SMALL_RANGE = 130, SHIRT = 0.9;
/** The flag of Oman: a red band along the pole, then white, red and green. */
const national = () => canvasTexture(256, 128, (g, w, h) => {
  for (const [i, c] of ['#f4f4f2', '#c8102e', '#0b7a3b'].entries()) { g.fillStyle = c; g.fillRect(0, (h / 3) * i, w, h / 3 + 1); }
  g.fillStyle = '#c8102e'; g.fillRect(0, 0, w * 0.27, h);
}, false);

/** A flag streams from its pole: it hangs in still air, and waves run along it faster in a stronger wind. */
const FLAG = /* glsl */`
  vec3 cPlace = ( modelMatrix * instanceMatrix )[ 3 ].xyz; vec2 cAir = windAt( cPlace.xz ); float cForce = max( length( cAir ), 0.01 ), cFull = smoothstep( 0.6, 5.5, cForce ), cSize = length( instanceMatrix[ 0 ].xyz );
  vec3 cAlong = vec3( cAir.x, 0.0, cAir.y ) / cForce, cSide = vec3( - cAlong.z, 0.0, cAlong.x ); float cPace = uWindBeat * 5.0 + cPlace.x;
  float cPhase = position.x * 4.4 - cPace + position.y * 1.1, cWave = sin( cPhase ) * 0.13 * position.x + sin( position.x * 9.0 - cPace * 1.7 + position.y * 3.0 ) * 0.03 * position.x;
  float cSlope = cos( cPhase ) * 0.57 * min( position.x, 1.0 ); vec3 cPoint = cAlong * position.x * mix( 0.3, 0.97, cFull ) + cSide * cWave + vec3( 0.0, position.y - ( 1.0 - cFull ) * position.x * 0.8, 0.0 ); vec3 cNormal = normalize( cSide - cAlong * cSlope );`;
/** Washing on a line: pegged at the top, free at the hem. */
const WASHING = /* glsl */`
  mat4 cFrame = modelMatrix * instanceMatrix; vec3 cPlace = cFrame[ 3 ].xyz; vec2 cAir = windAt( cPlace.xz ); float cForce = length( cAir ), cSize = 1.0, cDown = - position.y;
  vec3 cAcross = normalize( cFrame[ 0 ].xyz ), cFace = normalize( cFrame[ 2 ].xyz ); float cBlow = clamp( dot( vec3( cAir.x, 0.0, cAir.y ), cFace ) * 0.11, - 0.95, 0.95 ), cBeat = sin( uWindTime * 3.1 + position.x * 3.0 + cPlace.x * 2.0 - cDown * 2.4 );
  float cLift = cBlow * ( 0.75 + 0.25 * cBeat ); vec3 cPoint = cAcross * position.x + cFace * ( cDown * sin( cLift ) + cBeat * 0.03 * cDown * min( cForce, 6.0 ) * 0.4 ) - vec3( 0.0, cDown * cos( cLift ), 0.0 );
  vec3 cNormal = normalize( cFace * cos( cLift ) + vec3( 0.0, sin( cLift ), 0.0 ) + cAcross * cos( uWindTime * 3.1 + position.x * 3.0 ) * 0.12 );`;

/** Cloth is placed in world directions, whatever way its line or pole stands, so it is lit and moved by hand here. */
function clothMaterial(kind: 'flag' | 'washing', o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, WIND);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${WIND_GLSL}`)
      .replace('#include <beginnormal_vertex>', `${kind === 'flag' ? FLAG : WASHING}\nvec3 objectNormal = cNormal;`)
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = mat3( viewMatrix ) * objectNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = cPoint * cSize;')
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4( cPlace + transformed, 1.0 ); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n vec4 worldPosition = vec4( cPlace + transformed, 1.0 );\n#endif');
  };
  m.customProgramCacheKey = () => `cloth-${kind}`;
  return m;
}
const at = (x: number, y: number, z: number, size = 1, turn = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(size, size, size));

export interface Line { x: number; z: number; y: number; turn: number; length: number }
/** Flags on their poles and washing on the hostel's line. `line` is a roof with room for it, `poles` are more places for a flag. */
export function createCloth(field: HeightField, poles: readonly (readonly [number, number])[], line: Line) {
  const group = new THREE.Group(), near: { object: THREE.Object3D; x: number; z: number; range: number }[] = [], fort: readonly [number, number, number] = [FORT.gate + 15, -1329, 9];
  const add = (mesh: THREE.InstancedMesh, places: readonly THREE.Matrix4[]) => { places.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh); };
  const show = (object: THREE.Object3D, x: number, z: number, range: number) => { near.push({ object, x, z, range }); };
  // One draw for each neighbourhood, so that a flag across town costs nothing.
  const sheet = (w: number, h: number, down: number) => new THREE.PlaneGeometry(w, h, 18, 8).translate(w / 2, down, 0), big = sheet(2, 1.2, -0.6), flag = clothMaterial('flag', { map: national() }), steel = standard('#d8d8d8', { metalness: 0.6, roughness: 0.4 });
  for (const [x, z, high] of [fort, ...poles.map(([a, b]) => [a, b, 7] as const)]) {
    const ground = field.at(x, z), one = new THREE.InstancedMesh(big, flag, 1); add(one, [at(x, ground + high - 0.05, z, high > 8 ? 1.25 : 1)]); show(one, x, z, RANGE);
    if (high < 8) { const pole = cylinder(0.045, 0.07, high, steel, x, ground, z, 8); group.add(pole); show(pole, x, z, RANGE); }
  }
  const small = sheet(0.62, 0.38, -0.19), red = clothMaterial('flag', { color: '#c4202f' });
  for (const r of RAMPS) {
    const c = Math.cos(r.heading), s = Math.sin(r.heading), ends = [-1, 1].map((side) => { const lx = side * (WIDTH / 2 + 0.36), lz = -LENGTH / 2, x = r.x + lx * c + lz * s, z = r.z - lx * s + lz * c; return at(x, field.at(x, z) + 2.58, z); }), pair = new THREE.InstancedMesh(small, red, 2);
    add(pair, ends); show(pair, r.x, r.z, SMALL_RANGE);
  }
  group.add(...washing(line, add, show));
  return { group, update(x: number, z: number) { for (const n of near) n.object.visible = Math.hypot(n.x - x, n.z - z) < n.range * VIEW.reach; } };
}

const WASHED = ['#ffffff', '#8c1c2f', '#f3efe5', '#2f5f8b', '#ffffff', '#c98a1c', '#dfe5ea', '#3a7d44'];
/** Five students share one line, and it shows. */
function washing(line: Line, add: (mesh: THREE.InstancedMesh, places: readonly THREE.Matrix4[]) => void, show: (o: THREE.Object3D, x: number, z: number, range: number) => void): THREE.Object3D[] {
  const { x, y, z, turn, length } = line, c = Math.cos(turn), s = Math.sin(turn), count = Math.floor((length - 0.4) / SHIRT), high = y + 1.95, out: THREE.Object3D[] = [], wood = standard('#6b5136', { roughness: 0.9 });
  const cloth = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.72, 1.15, 6, 8).translate(0, -0.575, 0), clothMaterial('washing', {}), count);
  add(cloth, Array.from({ length: count }, (_, i) => { const o = (i - (count - 1) / 2) * SHIRT; return at(x + c * o, high - 0.02, z - s * o, 1, turn); })); for (let i = 0; i < count; i++) cloth.setColorAt(i, new THREE.Color(WASHED[i % WASHED.length])); cloth.castShadow = false; show(cloth, x, z, SMALL_RANGE);
  for (const side of [-1, 1]) { const o = (side * length) / 2, pole = cylinder(0.03, 0.035, 2.05, wood, x + c * o, y, z - s * o, 6); out.push(pole); show(pole, x, z, SMALL_RANGE); }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, length, 4).rotateZ(Math.PI / 2), wood); rope.position.set(x, high, z); rope.rotation.y = turn; out.push(rope); show(rope, x, z, SMALL_RANGE); return out;
}
