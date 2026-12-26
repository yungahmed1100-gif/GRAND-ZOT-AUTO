import * as THREE from 'three';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { signTexture } from './textures';

export const standard = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });

export function box(w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
export function cylinder(top: number, bottom: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, sides = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, sides), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
/** A board drawn in two parts, edges then faces. An untouched box with several materials costs one draw per side. */
export function signBoard(w: number, h: number): THREE.BoxGeometry {
  const board = new THREE.BoxGeometry(w, h, 0.12), edges = 4 * 6, faces = 2 * 6;
  board.clearGroups(); board.addGroup(0, edges, 0); board.addGroup(edges, faces, 1);
  return board;
}
export function sign(text: string, w: number, h: number, bg: string, fg = '#fff', x = 0, y = 0, z = 0) {
  const t = signTexture(text, bg, fg, 512, Math.round((512 * h) / w));
  const face = new THREE.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.25, roughness: 0.6 }), side = standard('#3c3a38');
  const mesh = new THREE.Mesh(signBoard(w, h), [side, face]);
  mesh.position.set(x, y, z);
  return mesh;
}

/** A group placed on the ground at (x, z) with local collision helpers. Local +z is the group's front. */
export class Site {
  readonly group = new THREE.Group();
  constructor(readonly x: number, readonly z: number, readonly yaw: number, field: HeightField, private readonly world: CollisionWorld) {
    this.group.position.set(x, field.at(x, z), z);
    this.group.rotation.y = yaw;
  }
  toWorld(lx: number, lz: number): [number, number] {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return [this.x + lx * c + lz * s, this.z - lx * s + lz * c];
  }
  solid(lx: number, lz: number, w: number, d: number, top = 1e3, flat = top < 1e3) { this.world.addBox(...this.toWorld(lx, lz), w, d, this.yaw, top).flat = flat; }
  pillar(lx: number, lz: number, r: number) { this.world.addCircle(...this.toWorld(lx, lz), r); }
  /** Adds a box mesh that also blocks movement. */
  wall(w: number, h: number, d: number, m: THREE.Material, x: number, z: number, y = -0.6) {
    this.group.add(box(w, h - y, d, m, x, y, z));
    this.solid(x, z, w, d, this.group.position.y + h);
  }
}
