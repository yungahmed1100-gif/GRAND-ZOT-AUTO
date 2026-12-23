import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, pointInPolygon, type Vec2 } from '../core/math';
import type { HeightField } from './heightField';
import type { HeightGrid, MapData, Road } from './mapData';
import { groundTexture, roadTexture } from './textures';

const GRAVEL = new THREE.Color('#b59d80'), ROCK = new THREE.Color('#8a6544'), DARK_ROCK = new THREE.Color('#5f4c3e'), SOIL = new THREE.Color('#6d6240'), PITCH = new THREE.Color('#5f8a45');

function gridGeometry(grid: HeightGrid, scale: number, colorAt: (x: number, z: number, y: number, steep: number) => THREE.Color, drop?: (x: number, z: number) => number) {
  const { nx, nz, cell, x0, z0, h } = grid, pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), index: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * cell, z = z0 + j * cell, y = h[k] * scale;
    const steep = Math.max(Math.abs(h[Math.min(k + 1, nx * nz - 1)] - h[k]), Math.abs(h[Math.min(k + nx, nx * nz - 1)] - h[k])) * scale / cell;
    pos.set([x, y - (drop?.(x, z) ?? 0), z], k * 3); uv.set([x / 7, z / 7], k * 2);
    colorAt(x, z, y, steep).toArray(col, k * 3);
    if (i < nx - 1 && j < nz - 1) index.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

export function createTerrain(map: MapData) {
  const rnd = createRng(77), group = new THREE.Group(), c = new THREE.Color();
  const greens = new Set(map.palms.map(([x, z]) => `${Math.round((x - map.near.x0) / 12.5)},${Math.round((z - map.near.z0) / 12.5)}`));
  const rocky = (steep: number, y: number) => c.copy(GRAVEL).lerp(ROCK, Math.min(1, steep * 3.2)).lerp(DARK_ROCK, Math.min(0.75, Math.max(0, steep - 0.35) * 1.3 + Math.max(0, y) / 1500)).multiplyScalar(0.9 + rnd() * 0.2);
  const near = gridGeometry(map.near, 0.01, (x, z, y, steep) => {
    if (greens.has(`${Math.round((x - map.near.x0) / 12.5)},${Math.round((z - map.near.z0) / 12.5)}`)) return c.copy(SOIL).multiplyScalar(0.85 + rnd() * 0.3);
    return rocky(steep, y);
  });
  const { x0, z0, cell, nx, nz } = map.near, x1 = x0 + (nx - 1) * cell, z1 = z0 + (nz - 1) * cell;
  const far = gridGeometry(map.far, 1, (_x, _z, y, steep) => rocky(steep * 1.3, y), (x, z) => (x > x0 + 60 && x < x1 - 60 && z > z0 + 60 && z < z1 - 60 ? 60 : 4));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTexture(), roughness: 1 });
  const nearMesh = new THREE.Mesh(near, material);
  nearMesh.receiveShadow = true;
  group.add(nearMesh, new THREE.Mesh(far, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  return group;
}

export function ribbon(points: readonly Vec2[], width: number, field: HeightField, lift: number, vScale = 1 / 9) {
  const dense: Vec2[] = [];
  points.forEach((p, i) => {
    const q = points[i + 1];
    if (!q) { dense.push(p); return; }
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3.5));
    for (let s = 0; s < n; s++) dense.push([p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n]);
  });
  const pos: number[] = [], uv: number[] = [], index: number[] = [], across = Math.max(2, Math.ceil(width / 2.2));
  let travelled = 0;
  dense.forEach(([x, z], i) => {
    const a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
    if (i) travelled += Math.hypot(x - dense[i - 1][0], z - dense[i - 1][1]);
    for (let s = 0; s <= across; s++) {
      const o = (s / across - 0.5) * width, px = x + nx * o, pz = z + nz * o;
      pos.push(px, field.at(px, pz) + lift, pz); uv.push(s / across, travelled * vScale);
      if (i && s) { const k = i * (across + 1) + s; index.push(k - across - 2, k - across - 1, k - 1, k - across - 1, k, k - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

const styleOf = (r: Road) => (r.k === 'track' ? 'gravel' : r.k === 'footway' || r.k === 'path' || r.k === 'steps' ? 'paved' : r.k === 'service' || r.k === 'living_street' ? 'plain' : 'main');

export function createRoads(map: MapData, field: HeightField) {
  const group = new THREE.Group();
  (['gravel', 'paved', 'plain', 'main'] as const).forEach((style, layer) => {
    const parts = map.roads.filter((r) => styleOf(r) === style).map((r) => ribbon(r.p, r.w, field, 0.05 + layer * 0.02));
    if (!parts.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ map: roadTexture(style), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2 - layer, polygonOffsetUnits: -4 * (layer + 1) }));
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  return group;
}

export function createGroundPatches(map: MapData, field: HeightField) {
  const group = new THREE.Group();
  for (const poly of map.pitches) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), pos: number[] = [], step = 4;
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
      if (!pointInPolygon(x + step / 2, z + step / 2, poly)) continue;
      const v = (a: number, b: number) => [a, field.at(a, b) + 0.06, b];
      pos.push(...v(x, z), ...v(x, z + step), ...v(x + step, z), ...v(x + step, z), ...v(x, z + step), ...v(x + step, z + step));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: x0 > 60 ? '#b7986b' : PITCH, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
