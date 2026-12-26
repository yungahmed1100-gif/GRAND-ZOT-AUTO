import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { swarm } from '../instances';
import { standard } from '../kit';
import type { MapData } from '../mapData';
import { keptOpen, onRoad, poleSpot } from './lamps';
import { Squares } from '../town/builder';
import { WIND, WIND_GLSL } from '../wind';

const STEP = 38, HEIGHT = 8.2, WIRES = [-0.75, -0.25, 0.25, 0.75], SAG = 0.85, FROM_KERB = 2.15, WIRE_SQUARE = 200, WIRE_RANGE = 260, HOUSE_REACH = 24;

/** Wires swing sideways from their poles, most in the middle where they hang lowest. The fourth number of a point is how far it hangs. */
function wireMaterial(): THREE.LineBasicMaterial {
  const m = new THREE.LineBasicMaterial({ color: '#1b1917' });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, WIND);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute float slack;\n${WIND_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 wAir = windAt( position.xz ); float wForce = length( wAir ), wBeat = sin( uWindTime * 1.7 + position.y * 9.0 + dot( floor( position.xz / 40.0 ), vec2( 1.3, 2.1 ) ) );
        transformed += vec3( wAir.x, 0.0, wAir.y ) * slack * ( 0.055 + 0.02 * wBeat ); transformed.y += slack * min( wForce * wForce * 0.0025, 0.35 );`);
  };
  m.customProgramCacheKey = () => 'wire';
  return m;
}

/** Dark wooden poles with sagging wires down one side of every side street, with a thinner wire to the nearest house. */
export function powerLines(map: MapData, field: HeightField, world: CollisionWorld): { group: THREE.Group; update(x: number, z: number): void } {
  const single: THREE.Matrix4[] = [], double: THREE.Matrix4[] = [], squares = new Squares<number[]>(WIRE_SQUARE, () => []), rnd = createRng(31);
  const string = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => { const out = squares.at(a.x, a.z), at = (t: number) => { const low = Math.sin(t * Math.PI) * sag; out.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - low, a.z + (b.z - a.z) * t, low); }; for (let s = 0; s < 7; s++) { at(s / 7); at((s + 1) / 7); } };
  map.kerbs.forEach((k, n) => {
    if (k.main || n % 2 === 0) return;
    let left = 6, before: THREE.Matrix4 | null = null;
    for (let i = 0; i + 1 < k.p.length; i++) {
      const [ax, az] = k.p[i], [bx, bz] = k.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (; left < len; left += STEP) {
        const spot = poleSpot(map, ax + dx * left - dz * FROM_KERB, az + dz * left + dx * FROM_KERB, dx, dz, (x, z) => !keptOpen(x, z) && !world.resolve(x, z, 0.3).hit && !onRoad(map, x, z, 0.6));
        if (!spot) continue;
        const [x, z] = spot;
        const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.05, Math.atan2(-dz, dx), (rnd() - 0.5) * 0.05)), m: THREE.Matrix4 = new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z), z), lean, new THREE.Vector3(1, 1, 1));
        (rnd() < 0.12 ? double : single).push(m); world.addCircle(x, z, 0.2);
        if (before) for (const o of WIRES) { const a = new THREE.Vector3(0, HEIGHT - 0.42, o).applyMatrix4(before), b = new THREE.Vector3(0, HEIGHT - 0.42, o).applyMatrix4(m); if (a.distanceTo(b) < STEP * 1.7) string(a, b, SAG); }
        before = m;
        let near = HOUSE_REACH, house: MapData['plots'][number] | undefined; for (const p of map.plots) { const d = Math.hypot(p.x - x, p.z - z); if (d < near) { near = d; house = p; } }
        if (house) { const t = 1 - (Math.min(house.b.w, house.b.d) / 2 - 0.3) / near; if (t > 0) { const hx = x + (house.x - x) * t, hz = z + (house.z - z) * t; string(new THREE.Vector3(0, HEIGHT - 0.6, 0).applyMatrix4(m), new THREE.Vector3(hx, field.at(house.x, house.z) + house.b.h - 0.3, hz), 0.5); } }
      }
      left -= len;
    }
  });
  const shaft = (o: number) => new THREE.CylinderGeometry(0.1, 0.16, HEIGHT + 0.4, 7).translate(o, HEIGHT / 2 - 0.2, 0), arm = [new THREE.BoxGeometry(0.1, 0.13, 1.9).translate(0, HEIGHT - 0.6, 0), ...WIRES.map((o) => new THREE.CylinderGeometry(0.035, 0.055, 0.17, 6).translate(0, HEIGHT - 0.45, o))];
  const wood = standard('#3f3025', { roughness: 0.95 }), stay = new THREE.CylinderGeometry(0.012, 0.012, 7.6, 4).rotateX(0.42).translate(0, 3.4, 1.55);
  const one = swarm(mergeGeometries([shaft(0), ...arm]), wood, single, 300, { cell: 100, shadow: true }), two = swarm(mergeGeometries([shaft(-0.9), shaft(0.9), new THREE.BoxGeometry(2.1, 0.14, 0.14).translate(0, HEIGHT - 1.4, 0), new THREE.BoxGeometry(0.9, 0.7, 0.6).translate(0, HEIGHT - 2.4, 0), stay, ...arm]), wood, double, 300, { cell: 160, shadow: true });
  const group = new THREE.Group(), black = wireMaterial(), wires = [...squares.values()].map((s) => { const data = new THREE.InterleavedBuffer(new Float32Array(s.value), 4), lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0)).setAttribute('slack', new THREE.InterleavedBufferAttribute(data, 1, 3)), black); group.add(lines); return { lines, x: s.x, z: s.z }; });
  group.add(one.group, two.group);
  return { group, update(x, z) { one.update(x, z); two.update(x, z); for (const w of wires) w.lines.visible = Math.hypot(w.x - x, w.z - z) < WIRE_RANGE; } };
}
