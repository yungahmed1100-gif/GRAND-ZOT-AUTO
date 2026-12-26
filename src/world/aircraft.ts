import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp } from '../core/math';

/** Airliners on their way to Muscat, high over the town. */
const EVERY = 190, SPEED = 215, HEIGHT = 3100, HALF_WAY = 8200, TRAIL = 4200, AWAY = 1700;
const CROSSING = (HALF_WAY * 2) / SPEED;
/** Where the present aircraft is against the middle of the sky, or null between two flights. Each one comes from another side. */
export function flightAt(time: number): { x: number; z: number; heading: number; along: number } | null {
  const n = Math.floor(time / EVERY), t = time - n * EVERY; if (t > CROSSING) return null;
  const heading = (n * 2.39996 + 0.6) % (Math.PI * 2), along = t * SPEED - HALF_WAY, aside = Math.sin(n * 12.9898) * AWAY;
  return { x: Math.sin(heading) * along + Math.cos(heading) * aside, z: Math.cos(heading) * along - Math.sin(heading) * aside, heading, along };
}
const part = (w: number, h: number, d: number, x: number, y: number, z: number, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z);
/** A small white cross is all anybody sees of it. */
const shape = () => mergeGeometries([new THREE.CylinderGeometry(2.6, 2.6, 52, 8).rotateX(Math.PI / 2), new THREE.ConeGeometry(2.6, 8, 8).rotateX(Math.PI / 2).translate(0, 0, 30), part(30, 0.9, 6.5, 13, -1, -2, 0.42), part(30, 0.9, 6.5, -13, -1, -2, -0.42), part(10, 0.7, 4, 5, 1, -24, 0.4), part(10, 0.7, 4, -5, 1, -24, -0.4), part(0.8, 9, 5, 0, 6, -24)].map((g) => { const p = g.index ? g.toNonIndexed() : g; p.deleteAttribute('uv'); return p; }));

export class Aircraft {
  readonly group = new THREE.Group();
  private readonly paint = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  private readonly trail: THREE.ShaderMaterial;
  private readonly lamps = new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false });
  constructor() {
    const body = new THREE.Mesh(shape(), this.paint);
    this.trail = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uStrength: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec3 p = position; p.x *= mix( 1.0, 3.4, uv.y ); gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }',
      fragmentShader: 'uniform float uStrength; varying vec2 vUv; void main() { float across = abs( vUv.x - 0.5 ) * 2.0, two = exp( - pow( ( across - 0.45 * ( 1.0 - vUv.y ) ) * 4.0, 2.0 ) ); gl_FragColor = vec4( vec3( 1.0 ), two * smoothstep( 0.0, 0.03, vUv.y ) * pow( 1.0 - vUv.y, 1.6 ) * smoothstep( 1.0, 0.7, across ) * uStrength ); }' });
    const smoke = new THREE.Mesh(new THREE.PlaneGeometry(34, TRAIL).rotateX(-Math.PI / 2).translate(0, 0, -TRAIL / 2 - 26), this.trail);
    // The far end of the trail has v = 1, so that it widens and fades away from the engines.
    const uv = smoke.geometry.getAttribute('uv'), at = smoke.geometry.getAttribute('position'); for (let i = 0; i < uv.count; i++) uv.setY(i, clamp((-at.getZ(i) - 26) / TRAIL, 0, 1));
    const lights = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([27, 0, -9, -27, 0, -9, 0, 3, -26], 3)).setAttribute('color', new THREE.Float32BufferAttribute([0.2, 1, 0.3, 1, 0.15, 0.1, 1, 1, 1], 3)), this.lamps);
    for (const o of [body, smoke, lights]) o.frustumCulled = false; this.group.add(body, smoke, lights); this.group.visible = false;
  }
  update(time: number, x: number, z: number, night: number, hidden: number): void {
    const f = flightAt(time); this.group.visible = Boolean(f) && hidden < 0.6; if (!f || !this.group.visible) return;
    this.group.position.set(x + f.x, HEIGHT, z + f.z); this.group.rotation.y = f.heading;
    // It comes out of the haze and goes back into it.
    const seen = clamp((HALF_WAY - Math.abs(f.along)) / 2400, 0, 1) * (1 - hidden); this.paint.color.setScalar(0.95 - night * 0.93); this.trail.uniforms.uStrength.value = seen * 0.75 * (1 - night);
    this.lamps.opacity = night * seen * (0.35 + 0.65 * Math.exp(-((time * 0.9) % 1) * 9));
  }
}
