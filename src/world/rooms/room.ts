import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import type { Seat } from '../instances';
import { Site } from '../kit';
import { PlanarMirror, mirrorGlass } from '../mirror';
import { freeze } from '../still';
import { surface } from '../surfaces';
import { canvasTexture } from '../textures';
import { b, painted, type Part } from '../things/shapes';

export type RoomId = 'hostel' | 'karak' | 'lecture';
/** A spot on the floor and the way somebody there faces. */
export interface Stand { x: number; z: number; heading: number }
export interface Room {
  id: RoomId; name: string; group: THREE.Group;
  /** Just inside the door, and just outside it in town. */
  inside: Stand; outside: Stand;
  seats: readonly Seat[]; stands: Readonly<Record<string, Stand>>;
  /** Where steam rises, in world metres. */ steam?: readonly (readonly [number, number, number])[];
  /** A looking glass, drawn by `Mirrors`. */ mirror?: { glass: PlanarMirror; mesh: THREE.Mesh; at: THREE.Vector3; normal: THREE.Vector3 };
  /** Called every frame while he is in the room. */
  update?(time: number, hour: number): void;
  /** Shows what has been bought. */
  show?(ids: readonly string[]): void;
}
/** Rooms stand in a row far beyond the eastern edge of the map. */
export const ROOM_AT = 3000, ROOM_GAP = 80;
const THICK = 0.9, SOLID_TOP = 0.75;
const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

export const soft = (w: number, h: number, d: number, x = 0, y = 0, z = 0, r = 0.05): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).translate(x, y + h / 2, z);
/** Square floor tiles with thin grout, `size` metres each. */
function tiles(colour: string, grout: string): THREE.Texture {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { g.fillStyle = colour; g.fillRect((i % 2) * 128 + 2, Math.floor(i / 2) * 128 + 2, 124, 124); g.fillStyle = `rgba(0,0,0,${0.02 + ((i * 7) % 4) * 0.018})`; g.fillRect((i % 2) * 128 + 2, Math.floor(i / 2) * 128 + 2, 124, 124); }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '40,30,20'},0.05)`; g.fillRect((i * 97) % w, (i * 61) % h, 3, 2); }
  });
}

/** Collects everything in a room and merges it, so a full room costs only a few draw calls. */
export class RoomBuilder {
  readonly site: Site;
  readonly seats: Seat[] = [];
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly glowing: THREE.BufferGeometry[] = [];
  private readonly y: number;
  constructor(index: number, readonly width: number, readonly depth: number, readonly height: number, field: HeightField, world: CollisionWorld) {
    const x = ROOM_AT + index * ROOM_GAP, half = Math.max(width, depth) / 2 + 6; this.y = field.at(0, 0);
    field.addFloor({ x, z: 0, half, y: this.y, ceiling: this.y + height });
    this.site = new Site(x, 0, 0, field, world);
  }
  /** Floor, four walls and a ceiling. Walls are thick on the outside, so the camera cannot slip through. */
  shell(o: { wall: string; floor: string; grout: string; dado?: string; ceiling?: string }): this {
    const { width: w, depth: d, height: h, site } = this, plaster = surface('plaster', o.wall, 3), texture = tiles(o.floor, o.grout); texture.repeat.set(w / 1.2, d / 1.2);
    const plain = (g: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; site.group.add(mesh); };
    plain(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.42 }));
    plain(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2).translate(0, h, 0), new THREE.MeshStandardMaterial({ color: o.ceiling ?? '#f3efe6', roughness: 1, emissive: '#fff4e0', emissiveIntensity: 0.28 }));
    const side = (length: number) => new THREE.PlaneGeometry(length, h).translate(0, h / 2, 0);
    plain(mergeGeometries([side(w).translate(0, 0, -d / 2), side(w).rotateY(Math.PI).translate(0, 0, d / 2), side(d).rotateY(Math.PI / 2).translate(-w / 2, 0, 0), side(d).rotateY(-Math.PI / 2).translate(w / 2, 0, 0)]), plaster);
    for (const [x, z, a, c] of [[0, -d / 2 - THICK / 2, w + 2 * THICK, THICK], [0, d / 2 + THICK / 2, w + 2 * THICK, THICK], [-w / 2 - THICK / 2, 0, THICK, d], [w / 2 + THICK / 2, 0, THICK, d]] as const) site.solid(x, z, a, c, this.y + h + 5);
    const skirt = o.dado ?? '#8d7f6c', tall = o.dado ? 1.05 : 0.1;
    this.add([[b(w, tall, 0.03, 0, 0, -d / 2 + 0.015), skirt], [b(w, tall, 0.03, 0, 0, d / 2 - 0.015), skirt], [b(0.03, tall, d, -w / 2 + 0.015), skirt], [b(0.03, tall, d, w / 2 - 0.015), skirt]]);
    return this;
  }
  /** Adds coloured parts; with `block`, a box of that size keeps people out. Only with its real `top` can he stand on it. */
  add(parts: readonly Part[], x = 0, z = 0, turn = 0, o: { y?: number; block?: readonly [width: number, depth: number]; top?: number; glow?: boolean } = {}): this {
    const g = painted(parts.map(([geometry, colour]) => [geometry.clone(), colour] as const)); g.rotateY(turn).translate(x, o.y ?? 0, z); (o.glow ? this.glowing : this.parts).push(g);
    if (o.block) { const [px, pz] = this.site.toWorld(x, z); this.block(px, pz, ...o.block, turn, o.top); }
    return this;
  }
  private block(x: number, z: number, w: number, d: number, turn: number, top?: number): void { const c = Math.abs(Math.cos(turn)) > 0.7; const [lx, lz] = [x - this.site.x, z - this.site.z]; this.site.solid(lx, lz, c ? w : d, c ? d : w, this.y + (top ?? SOLID_TOP), top !== undefined); }
  mesh(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn = 0): THREE.Mesh { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.rotation.y = turn; mesh.castShadow = mesh.receiveShadow = true; this.site.group.add(mesh); return mesh; }
  /** A flat picture on a wall, facing `turn`. */
  picture(texture: THREE.Texture, w: number, h: number, x: number, y: number, z: number, turn = 0, glow = false): THREE.Mesh {
    const mesh = this.mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: texture }) : new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 }), x, y, z, turn); mesh.castShadow = false; return mesh;
  }
  /** A mirror on a wall, facing `turn`. */
  mirror(w: number, h: number, x: number, y: number, z: number, turn: number): NonNullable<Room['mirror']> {
    const glass = new PlanarMirror(384, 768), mesh = this.mesh(new THREE.PlaneGeometry(w, h), mirrorGlass(glass), x, y, z, turn); mesh.castShadow = mesh.receiveShadow = false;
    return { glass, mesh, at: new THREE.Vector3(...this.high(x, y, z)), normal: new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)) };
  }
  /** World metres of a point in the room, `y` above its floor. */
  high(x: number, y: number, z: number): [number, number, number] { const [wx, wz] = this.site.toWorld(x, z); return [wx, this.y + y, wz]; }
  /** A window in a wall whose panes follow the light outside. */
  window(w: number, h: number, x: number, y: number, z: number, turn: number): THREE.MeshBasicMaterial {
    const pane = new THREE.MeshBasicMaterial({ color: '#cfe3f2' }); this.mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.02), pane, x, y, z, turn).castShadow = false;
    this.add([[b(w + 0.14, 0.07, 0.1, 0, -0.07), '#6b4a33'], [b(w + 0.14, 0.07, 0.1, 0, h), '#6b4a33'], [b(0.07, h, 0.1, -w / 2 - 0.035), '#6b4a33'], [b(0.07, h, 0.1, w / 2 + 0.035), '#6b4a33'], [b(0.05, h, 0.07), '#6b4a33'], ...[0.25, 0.5, 0.75].map((t): Part => [b(w, 0.018, 0.05, 0, h * t), '#2a2523'])], x, z, turn, { y });
    return pane;
  }
  /** The way out: a door in the wall behind (x, z). */
  door(x: number, z: number, colour: string, turn = Math.PI): this { return this.add([[b(1.1, 2.15, 0.05), colour], [b(1.26, 0.09, 0.09, 0, 2.15), '#3b2a20'], [b(0.09, 2.2, 0.09, -0.59), '#3b2a20'], [b(0.09, 2.2, 0.09, 0.59), '#3b2a20'], [b(0.86, 0.75, 0.02, 0, 1.2, 0.03), '#2b1712'], [b(0.05, 0.14, 0.06, 0.42, 1, 0.05), '#d8b25a']], x, z, turn); }
  lamp(x: number, z: number, w: number, d: number, drop = 0.05): this { this.add([[b(w + 0.08, 0.05, d + 0.08, 0, 0.03), '#d9d6cf']], x, z, 0, { y: this.height - drop }); return this.add([[b(w, 0.03, d), '#fff3d6']], x, z, 0, { y: this.height - drop, glow: true }); }
  seat(x: number, z: number, heading: number, height: number, y = 0): Seat { const [px, pz] = this.site.toWorld(x, z), s: Seat = { x: px, z: pz, seat: height, place: new THREE.Matrix4().makeRotationY(heading).setPosition(px, this.y + y, pz) }; this.seats.push(s); return s; }
  stand(x: number, z: number, heading: number): Stand { const [px, pz] = this.site.toWorld(x, z); return { x: px, z: pz, heading }; }
  finish(): THREE.Group {
    const { group } = this.site; for (const [list, m] of [[this.parts, PAINT], [this.glowing, GLOW]] as const) if (list.length) { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = m === PAINT; mesh.receiveShadow = true; group.add(mesh); }
    group.visible = false; freeze(group); return group;
  }
}
/** What the window shows at each hour. */
export function daylight(pane: THREE.MeshBasicMaterial, hour: number): void { const day = THREE.MathUtils.smoothstep(hour, 5.4, 7.2) * (1 - THREE.MathUtils.smoothstep(hour, 17, 18.6)); pane.color.set('#0e1830').lerp(new THREE.Color('#d9ecfa'), day); if (hour > 16.4 && hour < 18.6) pane.color.lerp(new THREE.Color('#f0a26a'), 0.6 * Math.sin(((hour - 16.4) / 2.2) * Math.PI)); }
