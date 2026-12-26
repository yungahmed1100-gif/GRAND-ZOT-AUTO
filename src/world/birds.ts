import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { HeightField } from './heightField';
import { WIND } from './wind';

/** Doves over the palms and the fort, and a few kites high above the wadi. */
const FLOCKS: readonly { at: Vec2; count: number; radius: number; height: number; size: number; pace: number; flap: number; color: string }[] = [
  { at: [-905, -1230], count: 26, radius: 34, height: 17, size: 0.6, pace: 0.2, flap: 15, color: '#8d8378' }, { at: [-1000, -1350], count: 18, radius: 28, height: 22, size: 0.6, pace: -0.24, flap: 15, color: '#a39a8c' },
  { at: [-370, 60], count: 16, radius: 36, height: 17, size: 0.6, pace: 0.17, flap: 15, color: '#8d8378' }, { at: [30, -60], count: 18, radius: 30, height: 15, size: 0.6, pace: -0.2, flap: 15, color: '#8d8378' },
  { at: [-880, -700], count: 5, radius: 75, height: 48, size: 1.5, pace: 0.07, flap: 1.4, color: '#4a3b2c' },
];
const SEEN = 330;

/** Two wings and a body, nose towards +z. The `wing` attribute says how far a corner swings. */
function birdGeometry() {
  const p = [[0, 0, 0.55], [0.16, 0, -0.1], [-0.16, 0, -0.1], [0.16, 0, -0.1], [0, 0, -0.75], [-0.16, 0, -0.1]], wing = [0, 0, 0, 0, 0, 0];
  for (const s of [-1, 1]) { p.push([s * 0.08, 0, 0.3], [s * 0.7, 0, 0.12], [s * 0.08, 0, -0.22], [s * 0.7, 0, 0.12], [s * 1.35, 0, -0.32], [s * 0.08, 0, -0.22]); wing.push(0, 0.55, 0, 0.55, 1, 0); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)).setAttribute('wing', new THREE.Float32BufferAttribute(wing, 1));
}

/** Each flock is one draw; the graphics card moves every bird along its own wavering circle. */
export class Birds {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly light = { value: 1 };
  private readonly flocks: { mesh: THREE.InstancedMesh; at: Vec2 }[];
  constructor(field: HeightField) {
    const shape = birdGeometry();
    this.flocks = FLOCKS.map((f) => {
      const seeds = Float32Array.from({ length: f.count * 4 }, () => Math.random()), geometry = shape.clone(); geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
      const material = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, uniforms: { uWindFlow: WIND.uWindFlow, uTime: this.time, uLight: this.light, uColor: { value: new THREE.Color(f.color) } },
        vertexShader: `attribute float wing; attribute vec4 seed; uniform vec2 uWindFlow; uniform float uTime; varying float vWing;
          void main() {
            float a = uTime * ${f.pace.toFixed(3)} * ( 0.9 + seed.w * 0.2 ) + ( seed.x - 0.5 ) * 1.7, r = ${f.radius.toFixed(1)} * ( 0.72 + seed.y * 0.45 + 0.13 * sin( uTime * 0.31 + seed.z * 6.3 ) );
            float dir = ${f.pace < 0 ? '-1.0' : '1.0'}, beat = sin( uTime * ${f.flap.toFixed(1)} * ( 0.85 + seed.z * 0.3 ) + seed.y * 40.0 ) * smoothstep( -0.5, 0.3, sin( uTime * 0.7 + seed.x * 30.0 ) );
            vec3 q = position * ${f.size.toFixed(2)}; q.y += wing * beat * ${(f.size * 0.75).toFixed(2)} + wing * ${(f.size * 0.18).toFixed(2)};
            float bank = 0.35 * dir; q = vec3( q.x * cos( bank ) - q.y * sin( bank ), q.x * sin( bank ) + q.y * cos( bank ), q.z );
            vec3 ahead = vec3( -sin( a ), 0.0, cos( a ) ) * dir, side = vec3( ahead.z, 0.0, -ahead.x );
            vec3 at = vec3( cos( a ) * r, ( seed.w - 0.5 ) * 9.0 + sin( uTime * 0.43 + seed.z * 9.0 ) * 2.0, sin( a ) * r );
            at.xz += uWindFlow * ( 1.4 + 0.9 * sin( uTime * 0.37 + seed.y * 6.3 ) ); // carried off by a gust, and back again
            vWing = wing; gl_Position = projectionMatrix * viewMatrix * vec4( modelMatrix[3].xyz + at + side * q.x + vec3( 0.0, q.y, 0.0 ) + ahead * q.z, 1.0 );
          }`,
        fragmentShader: 'uniform vec3 uColor; uniform float uLight; varying float vWing; void main() { gl_FragColor = vec4( uColor * uLight * ( 0.75 + vWing * 0.35 ), 1.0 ); }',
      });
      const mesh = new THREE.InstancedMesh(geometry, material, f.count); mesh.position.set(f.at[0], field.at(...f.at) + f.height, f.at[1]); mesh.frustumCulled = false; this.group.add(mesh); mesh.updateMatrixWorld(true);
      return { mesh, at: f.at };
    });
  }
  /** Birds sleep at night and stay down in rain and dust. */
  update(time: number, x: number, z: number, night: number, bad: number): void {
    this.time.value = time; this.light.value = 0.9 * (1 - night * 0.8);
    for (const f of this.flocks) f.mesh.visible = night < 0.6 && bad < 0.4 && Math.hypot(f.at[0] - x, f.at[1] - z) < SEEN;
  }
}
