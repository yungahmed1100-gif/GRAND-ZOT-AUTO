import * as THREE from 'three';
import { VIEW } from '../reach';
import { FOCUS, PlantAlbum, SIDES, pictureGeometry, type Part } from './impostor';
import { plantBook, type Plant, type PlantKind } from './species';

export interface Spot { kind: PlantKind; place: THREE.Matrix4 }
/** Ground squares for models, and the larger ones for pictures. */
const SQUARE = 60, WIDE = 360, FAR_STEP = SQUARE * 0.75;

/**
 * Every plant in the town. Near ones are models with moving leaves, and beyond that each is one flat picture of itself, which costs two triangles.
 * A square changes over as a whole: the same distance decides here and in the pictures' shader.
 */
export function createForest(renderer: THREE.WebGLRenderer | null, spots: readonly Spot[]) {
  const group = new THREE.Group(), book = plantBook(), kinds = (Object.keys(book) as PlantKind[]).filter((k) => book[k].pictured), album = new PlantAlbum(kinds.length), squares = new Map<string, { kind: PlantKind; x: number; z: number; list: THREE.Matrix4[] }>();
  for (const s of spots) { const i = Math.floor(s.place.elements[12] / SQUARE), j = Math.floor(s.place.elements[14] / SQUARE), key = `${s.kind},${i},${j}`, q = squares.get(key); if (q) q.list.push(s.place); else squares.set(key, { kind: s.kind, x: (i + 0.5) * SQUARE, z: (j + 0.5) * SQUARE, list: [s.place] }); }
  const copies = (part: Part, list: readonly THREE.Matrix4[], plant: Plant, shadow: boolean) => { const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.castShadow = shadow; mesh.receiveShadow = true; const shade = plant.shades.get(part.material); if (shade) mesh.customDepthMaterial = shade; mesh.computeBoundingSphere(); mesh.visible = false; group.add(mesh); return mesh; };
  const cells = [...squares.values()].map(({ kind, x, z, list }) => { const p = book[kind]; return { p, x, z, near: p.near.map((part) => copies(part, list, p, p.shadow)), mid: (p.mid ?? []).map((part, i) => copies(part, list, p, p.shadow && !i)) }; });

  if (renderer) album.shoot(renderer, kinds.map((k) => ({ parts: book[k].near, box: book[k].box })));
  const wide = new Map<string, { x: number; z: number; items: { m: THREE.Matrix4; home: number[]; frame: number[] }[] }>();
  for (const { kind, x, z, list } of squares.values()) {
    const p = book[kind], column = kinds.indexOf(kind); if (column < 0) continue;
    const i = Math.floor(x / WIDE), j = Math.floor(z / WIDE), key = `${i},${j}`, cell = wide.get(key) ?? { x: (i + 0.5) * WIDE, z: (j + 0.5) * WIDE, items: [] }; wide.set(key, cell);
    for (const m of list) cell.items.push({ m, home: [x, z, p.midUntil ?? p.until, 0], frame: [column, p.box.half, p.box.tall, Math.abs(Math.round(m.elements[12] * 7)) % SIDES] });
  }
  const material = album.material(), shape = pictureGeometry(), pictures = [...wide.values()].map(({ x, z, items }) => {
    const g = shape.clone(); g.setAttribute('aHome', new THREE.InstancedBufferAttribute(Float32Array.from(items.flatMap((i) => i.home)), 4)); g.setAttribute('aFrame', new THREE.InstancedBufferAttribute(Float32Array.from(items.flatMap((i) => i.frame)), 4));
    const mesh = new THREE.InstancedMesh(g, material, items.length); items.forEach((i, k) => mesh.setMatrixAt(k, i.m)); mesh.computeBoundingSphere(); if (mesh.boundingSphere) mesh.boundingSphere.radius += 12; group.add(mesh); return { mesh, x, z };
  });
  return {
    group,
    update(x: number, z: number) {
      const reach = Math.max(VIEW.reach, 0.55); FOCUS.uFocus.value.set(x, z); FOCUS.uReach.value = reach;
      for (const c of cells) { const d = Math.hypot(c.x - x, c.z - z), edge = c.p.until * reach * (c.p.mid && !VIEW.fineShadows ? 0.7 : 1), end = (c.p.midUntil ?? c.p.until) * reach, near = d < edge; for (const m of c.near) m.visible = near; for (const m of c.mid) m.visible = !near && d < end; }
      for (const p of pictures) p.mesh.visible = Math.hypot(p.x - x, p.z - z) < 1500 * VIEW.reach + FAR_STEP;
    },
  };
}
