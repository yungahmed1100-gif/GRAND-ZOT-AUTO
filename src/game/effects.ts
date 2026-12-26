import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import { windAt } from '../world/wind';

/** What a mote is made of: how long it lives, how it grows, falls, slows down and follows the wind. */
interface Stuff { life: number; from: number; to: number; /** Metres per second squared, downwards. */ weight: number; drag: number; /** Share of the wind it takes on. */ carried: number; opacity: number; /** 0 is lit like dust, 1 shines by itself. */ shine: number; /** Metres it is drawn out for every metre per second. */ streak: number; /** 0 soft puff, 1 leaf. */ shape: number }
const STUFF = {
  puff: { life: 1.05, from: 0.7, to: 3.2, weight: -0.7, drag: 1.6, carried: 0.8, opacity: 0.34, shine: 0, streak: 0, shape: 0 },
  scuff: { life: 0.7, from: 0.16, to: 0.7, weight: -0.2, drag: 3, carried: 0.6, opacity: 0.24, shine: 0, streak: 0, shape: 0 },
  spray: { life: 0.55, from: 0.12, to: 0.95, weight: 6, drag: 1.2, carried: 0.3, opacity: 0.42, shine: 0, streak: 0.03, shape: 0 },
  spark: { life: 0.55, from: 0.035, to: 0.012, weight: 9.8, drag: 0.4, carried: 0, opacity: 1, shine: 1, streak: 0.018, shape: 0 },
  steam: { life: 2.2, from: 0.06, to: 0.42, weight: -0.12, drag: 1.4, carried: 0.35, opacity: 0.16, shine: 0, streak: 0, shape: 0 },
  leaf: { life: 6, from: 0.09, to: 0.09, weight: 0.5, drag: 1.8, carried: 0.85, opacity: 1, shine: 0, streak: 0, shape: 1 },
  haze: { life: 3.2, from: 1.2, to: 4.6, weight: 0, drag: 2, carried: 1.1, opacity: 0.1, shine: 0, streak: 0, shape: 0 },
} as const satisfies Record<string, Stuff>;
export type StuffName = keyof typeof STUFF;
interface Mote { stuff: Stuff; age: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; g: number; b: number; ground: number; turn: number }

const MOST = 600, FLOOR = 0.02, HOT = 9;
const TINT = new THREE.Color();
/** Drawn in one call. Puffs thin out where they touch the ground, so no edge is seen, and right in front of the camera. Sparks add light, everything else covers. */
const material = () => new THREE.ShaderMaterial({
  uniforms: { uLight: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: /* glsl */`
    attribute vec4 place, look; attribute vec4 move; attribute vec3 tint; varying vec2 vAt; varying vec4 vLook; varying vec3 vTint; varying float vNear, vHigh;
    void main() {
      vec4 middle = viewMatrix * vec4( place.xyz, 1.0 ); vec3 along = ( viewMatrix * vec4( move.xyz, 0.0 ) ).xyz; float pull = length( along.xy ), c = cos( look.w ), s = sin( look.w );
      vec2 side = pull > 0.001 ? along.xy / pull : vec2( 1.0, 0.0 ), q = position.xy; vec2 spun = mat2( c, s, -s, c ) * ( q * vec2( 1.0, look.z > 0.5 ? 0.35 + 0.3 * sin( look.w * 3.0 ) : 1.0 ) );
      vec2 out2 = pull > 0.001 ? side * q.x * ( place.w + pull ) + vec2( -side.y, side.x ) * q.y * place.w : spun * place.w;
      middle.xy += out2; vAt = q; vLook = look; vTint = tint; vNear = smoothstep( 0.3, 1.6, -middle.z ); vHigh = ( place.y + dot( out2, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xy ) ) - move.w;
      gl_Position = projectionMatrix * middle;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uLight; varying vec2 vAt; varying vec4 vLook; varying vec3 vTint; varying float vNear, vHigh;
    void main() {
      float d = length( vAt ), a = vLook.x * vNear;
      if ( vLook.z > 0.5 ) { if ( abs( vAt.y ) > 1.0 - vAt.x * vAt.x ) discard; } else { float soft = max( 0.0, 1.0 - d ); a *= soft * soft * ( 3.0 - 2.0 * soft ) * mix( smoothstep( -0.05, 0.4, vHigh ), 1.0, vLook.y ); }
      if ( a < 0.003 ) discard;
      gl_FragColor = vec4( vTint * mix( uLight, vec3( ${HOT.toFixed(1)} ), vLook.y ) * a, a * ( 1.0 - vLook.y ) );
    }`,
});

/** Everything small that flies: dust, smoke, spray, sparks, steam and leaves. One mesh, however many there are. */
export class Effects {
  readonly group = new THREE.Group();
  private motes: Mote[] = [];
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly place = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly move = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly tint = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  private readonly material = material();
  /** Added to the scene on its own, because it is also needed inside rooms. */
  readonly mesh: THREE.Mesh;
  /** The most that weak devices draw at once. */
  private limit = MOST;
  constructor() {
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, a] of [['place', this.place], ['look', this.look], ['move', this.move], ['tint', this.tint]] as const) { a.setUsage(THREE.DynamicDrawUsage); this.geometry.setAttribute(name, a); }
    this.geometry.instanceCount = 0; this.mesh = new THREE.Mesh(this.geometry, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60; this.mesh.visible = false;
  }
  get count(): number { return this.motes.length; }
  setLimit(most: number): void { this.limit = Math.min(MOST, most); }
  /** Brightness and colour of the light that falls on dust now. */
  light(colour: THREE.Color): void { this.material.uniforms.uLight.value.copy(colour); }
  /** `speed` is where it is thrown, in metres per second; `ground` is the height it fades into. */
  emit(name: StuffName, x: number, y: number, z: number, colour: string, speed: readonly [number, number, number] = [0, 0, 0], ground = y - 0.2): void {
    if (this.motes.length >= this.limit) this.motes.shift();
    TINT.set(colour); this.motes.push({ stuff: STUFF[name], age: 0, x, y, z, vx: speed[0], vy: speed[1], vz: speed[2], r: TINT.r, g: TINT.g, b: TINT.b, ground, turn: Math.random() * 6.28 });
  }
  /** Dust or tyre smoke rolling off one spot on the ground. */
  smoke(x: number, y: number, z: number, colour = '#d9cdbd'): void { this.emit('puff', x, y + 0.2, z, colour, [Math.random() - 0.5, 0.3, Math.random() - 0.5], y); }
  /** Water thrown up by a tyre, against the way it rolls. */
  spray(x: number, y: number, z: number, vx: number, vz: number, strength: number): void {
    for (let i = 0; i < 3; i++) this.emit('spray', x, y + 0.12, z, '#c9d3da', [vx * 0.35 + (Math.random() - 0.5) * 1.6, 1 + Math.random() * 2.2 * strength, vz * 0.35 + (Math.random() - 0.5) * 1.6], y);
  }
  /** Metal on metal. */
  sparks(x: number, y: number, z: number, vx: number, vz: number, strength: number): void {
    const many = Math.round(6 + clamp(strength / 12, 0, 1) * 18);
    for (let i = 0; i < many; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 4; this.emit('spark', x, y, z, i % 3 ? '#ffb045' : '#ffe2a0', [vx * 0.4 + Math.cos(a) * v, 0.5 + Math.random() * 3.5, vz * 0.4 + Math.sin(a) * v], y - 1); }
  }
  update(dt: number): void {
    this.motes = this.motes.filter((m) => { m.age += dt; return m.age < m.stuff.life; });
    this.motes.forEach((m, i) => {
      const { stuff: s } = m, [wx, wz] = s.carried ? windAt(m.x, m.z) : [0, 0], k = damp(s.drag, dt), t = m.age / s.life, landed = s.shape === 1 && m.y <= m.ground + FLOOR;
      m.vx += (wx * s.carried - m.vx) * k; m.vz += (wz * s.carried - m.vz) * k; m.vy = m.vy * (1 - k * (s.weight > 5 ? 0.1 : 1)) - s.weight * dt; if (landed) { m.vy = Math.max(0, m.vy); m.vx *= 0.8; m.vz *= 0.8; }
      m.x += m.vx * dt; m.y = Math.max(m.ground + (s.shape ? FLOOR : -0.4), m.y + m.vy * dt); m.z += m.vz * dt; if (s.shape && !landed) m.turn += dt * 3.4;
      const size = s.from + (s.to - s.from) * Math.sqrt(t), fade = Math.min(1, t * 9) * (s.shape || s.shine ? Math.min(1, (1 - t) * 4) : 1 - t);
      this.place.setXYZW(i, m.x, m.y, m.z, size); this.look.setXYZW(i, s.opacity * fade, s.shine, s.shape, m.turn); this.move.setXYZW(i, m.vx * s.streak, m.vy * s.streak, m.vz * s.streak, m.ground); this.tint.setXYZ(i, m.r, m.g, m.b);
    });
    const n = this.motes.length; this.geometry.instanceCount = n; this.mesh.visible = n > 0; if (!n) return;
    for (const a of [this.place, this.look, this.move, this.tint]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}
