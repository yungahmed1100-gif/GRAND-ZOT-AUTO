import * as THREE from 'three';
import type { Solid } from './collision';
import { VIEW, seen } from './reach';

export interface Swarm { group: THREE.Group; update(x: number, z: number): void; /** Takes one copy away for good. */ hide(i: number): void }
/** One small thing that can be knocked over. */
export interface Loose { x: number; z: number; r: number; geometry: THREE.BufferGeometry; material: THREE.Material; place: THREE.Matrix4; hide(): void; /** Puts it back in its place, where that is possible. */ show?(): void;
  /** What it feels like to the physics engine; a box unless said otherwise. */
  shape?: 'box' | 'round' | 'ball' | 'pole';
  /** What people call it, for things that can be picked up. */
  name?: string;
  /** Height of the seat, if one can sit on it. */
  seat?: number;
  /** Somebody sits on it. */
  taken?: boolean;
  /** No longer where it was put. */
  moved?: boolean;
  /** Kilograms, when its size gives the wrong idea. */
  mass?: number;
  /** Its own colour, when copies differ. */
  tint?: THREE.Color;
  /** Stands firm below this speed, in m/s for a car of ordinary weight, and blocks the way with `solid`. */
  firm?: number; solid?: Solid }
/** Something to sit on, fixed or loose. */
export type Seat = Pick<Loose, 'x' | 'z' | 'place' | 'seat' | 'taken' | 'moved'>;
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Many copies of one small thing, split into ground cells so only the cells within `range` metres are drawn. `fine` shadows are left out on weak devices. */
export function swarm(geometry: THREE.BufferGeometry, material: THREE.Material, places: readonly THREE.Matrix4[], range: number, o: { cell?: number; shadow?: boolean | 'fine'; color?: (i: number) => THREE.Color } = {}): Swarm {
  const size = o.cell ?? 120, cells = new Map<string, { x: number; z: number; items: number[] }>(), group = new THREE.Group();
  places.forEach((m, i) => {
    const cx = Math.floor(m.elements[12] / size), cz = Math.floor(m.elements[14] / size), key = `${cx},${cz}`, cell = cells.get(key) ?? { x: (cx + 0.5) * size, z: (cz + 0.5) * size, items: [] };
    cell.items.push(i); cells.set(key, cell);
  });
  const where: { mesh: THREE.InstancedMesh; k: number }[] = [];
  const meshes = [...cells.values()].map(({ x, z, items }) => {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach((i, k) => { mesh.setMatrixAt(k, places[i]); where[i] = { mesh, k }; if (o.color) mesh.setColorAt(k, o.color(i)); });
    mesh.castShadow = Boolean(o.shadow); mesh.receiveShadow = true; mesh.visible = false; mesh.computeBoundingSphere(); group.add(mesh);
    return { mesh, x, z };
  });
  return { group, hide(i) { const { mesh, k } = where[i]; mesh.setMatrixAt(k, NOWHERE); mesh.instanceMatrix.needsUpdate = true; }, update(x, z) { for (const c of meshes) { c.mesh.visible = Math.hypot(c.x - x, c.z - z) < seen(range, size * 0.8); if (o.shadow === 'fine') c.mesh.castShadow = VIEW.fineShadows; } } };
}
