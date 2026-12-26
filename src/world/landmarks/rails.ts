import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { swarm, type Swarm } from '../instances';
import { standard } from '../kit';
import type { MapData } from '../mapData';
import { onRoad } from './lamps';

/** The mountain road begins here, north of the last houses. */
export const START = -1530;
/** Metres between the tarmac and the rail, between posts, and how near a side road the rail ends. */
const OFF = 1.15, SPACING = 4, MOUTH = 2.5, TOP = 0.78;
/** The profile of the steel beam from bottom to top: distance towards the road, height. */
const PROFILE = [[0, 0.44], [0.07, 0.49], [0.07, 0.54], [0.015, 0.6], [0.07, 0.66], [0.07, 0.71], [0, 0.76]] as const;

export interface RailPiece { ax: number; az: number; bx: number; bz: number; /** Which way the road lies. */ side: 1 | -1 }
/** Pieces of rail along both sides of the mountain road, open wherever another road joins. */
export function railPieces(map: MapData): RailPiece[] {
  const out: RailPiece[] = [];
  for (const r of map.roads) {
    if (r.k !== 'primary') continue;
    for (const side of [1, -1] as const) {
      const line = r.p.map(([x, z], i): [number, number] => { const [ax, az] = r.p[Math.max(0, i - 1)], [bx, bz] = r.p[Math.min(r.p.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1, off = (r.w / 2 + OFF) * side; return [x - ((bz - az) / l) * off, z + ((bx - ax) / l) * off]; });
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / SPACING)), at = (k: number) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as const;
        for (let k = 0; k < n; k++) { const [ax, az] = at(k), [bx, bz] = at(k + 1); if (Math.max(az, bz) < START && ![[ax, az], [bx, bz], [(ax + bx) / 2, (az + bz) / 2]].some(([x, z]) => onRoad(others(map, r), x, z, MOUTH) || onRoad(map, x, z, 0.3))) out.push({ ax, az, bx, bz, side }); }
      }
    }
  }
  return out;
}
const others = (map: MapData, road: MapData['roads'][number]): MapData => ({ ...map, roads: map.roads.filter((r) => r !== road) });

/** Steel guard rails on both sides of the road to the green mountain. */
export function guardRails(map: MapData, field: HeightField, world: CollisionWorld): Swarm {
  const steel = standard('#b4b8bb', { metalness: 0.65, roughness: 0.42, side: THREE.DoubleSide }), pieces = railPieces(map), up = new THREE.Vector3(0, 1, 0), pos: number[] = [], index: number[] = [], posts: THREE.Matrix4[] = [];
  for (const { ax, az, bx, bz, side } of pieces) {
    const l = Math.hypot(bx - ax, bz - az), nx = ((bz - az) / l) * side, nz = (-(bx - ax) / l) * side, first = pos.length / 3, ha = field.at(ax, az), hb = field.at(bx, bz);
    for (const [out, y] of PROFILE) pos.push(ax + nx * out, ha + y, az + nz * out, bx + nx * out, hb + y, bz + nz * out);
    for (let i = 0; i + 1 < PROFILE.length; i++) { const a = first + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    posts.push(new THREE.Matrix4().compose(new THREE.Vector3(ax - nx * 0.06, ha, az - nz * 0.06), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(nx, nz)), new THREE.Vector3(1, 1, 1)));
    world.addBox((ax + bx) / 2, (az + bz) / 2, 0.16, l + 0.1, Math.atan2(bx - ax, bz - az), Math.min(ha, hb) + TOP);
  }
  const beam = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index), steel); beam.geometry.computeVertexNormals(); beam.castShadow = beam.receiveShadow = true;
  const legs = swarm(new THREE.BoxGeometry(0.12, 1.1, 0.09).translate(0, 0.2, 0), steel, posts, 170, { cell: 120, shadow: 'fine' }), reflect = swarm(new THREE.BoxGeometry(0.09, 0.05, 0.02).translate(0, 0.8, 0.02), new THREE.MeshStandardMaterial({ color: '#ff9d2e', emissive: '#ff8a1e', emissiveIntensity: 0.25 }), posts.filter((_, i) => i % 3 === 0), 140, { cell: 120 });
  const group = new THREE.Group(); group.add(beam, legs.group, reflect.group);
  return { group, hide() {}, update(x, z) { beam.visible = z < START + 500; legs.update(x, z); reflect.update(x, z); } };
}
