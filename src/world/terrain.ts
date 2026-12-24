import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dist, type Vec2 } from '../core/math';
import type { HeightField } from './heightField';
import type { HeightGrid, MapData, Road } from './mapData';
import { roadMaterial, surface, terrainMaterial } from './surfaces';

const PITCH = '#8fae5c', PITCH_CELL = 2, PALM_CELL = 12.5, WHITE = new THREE.Color(1, 1, 1);

function gridGeometry(grid: HeightGrid, scale: number, soilAt: (x: number, z: number) => number, drop?: (x: number, z: number) => number) {
  const { nx, nz, cell, x0, z0, h } = grid, pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), blend = new Float32Array(nx * nz * 2), index: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * cell, z = z0 + j * cell, y = h[k] * scale;
    const steep = Math.max(Math.abs(h[Math.min(k + 1, nx * nz - 1)] - h[k]), Math.abs(h[Math.min(k + nx, nx * nz - 1)] - h[k])) * scale / cell;
    pos.set([x, y - (drop?.(x, z) ?? 0), z], k * 3); WHITE.toArray(col, k * 3); blend.set([soilAt(x, z), Math.min(1, steep * 2.4)], k * 2);
    if (i < nx - 1 && j < nz - 1) index.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('blend', new THREE.BufferAttribute(blend, 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

export function createTerrain(map: MapData) {
  const group = new THREE.Group(), { x0, z0, cell, nx, nz } = map.near, key = (x: number, z: number) => `${Math.round((x - x0) / PALM_CELL)},${Math.round((z - z0) / PALM_CELL)}`;
  const greens = new Set(map.palms.map(([x, z]) => key(x, z))), near = gridGeometry(map.near, 0.01, (x, z) => (greens.has(key(x, z)) ? 1 : 0));
  const x1 = x0 + (nx - 1) * cell, z1 = z0 + (nz - 1) * cell;
  const far = gridGeometry(map.far, 1, () => 0, (x, z) => (x > x0 + 60 && x < x1 - 60 && z > z0 + 60 && z < z1 - 60 ? 60 : 4));
  const material = terrainMaterial(), nearMesh = new THREE.Mesh(near, material);
  nearMesh.receiveShadow = true;
  group.add(nearMesh, new THREE.Mesh(far, material));
  return group;
}

export function ribbon(points: readonly Vec2[], width: number, field: HeightField, lift: number) {
  const dense: Vec2[] = [];
  points.forEach((p, i) => {
    const q = points[i + 1];
    if (!q) { dense.push(p); return; }
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3.5));
    for (let s = 0; s < n; s++) dense.push([p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n]);
  });
  const pos: number[] = [], lane: number[] = [], index: number[] = [], across = Math.max(2, Math.ceil(width / 2.2));
  let travelled = 0;
  dense.forEach(([x, z], i) => {
    const a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
    if (i) travelled += Math.hypot(x - dense[i - 1][0], z - dense[i - 1][1]);
    for (let s = 0; s <= across; s++) {
      const o = (s / across - 0.5) * width, px = x + nx * o, pz = z + nz * o;
      pos.push(px, field.at(px, pz) + lift, pz); lane.push(o, width / 2, travelled);
      if (i && s) { const k = i * (across + 1) + s; index.push(k - across - 2, k - across - 1, k - 1, k - across - 1, k, k - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Extra width that the ragged edge wears away again. */
const SHOULDER = 0.5;
/** Roads are drawn in squares of this many metres, so the ones behind the camera are skipped. */
const ROAD_CHUNK = 420;
const styleOf = (r: Road) => (r.k === 'track' ? 'gravel' : r.k === 'footway' || r.k === 'path' || r.k === 'steps' ? 'paved' : r.k === 'service' || r.k === 'living_street' ? 'plain' : 'main');

export function createRoads(map: MapData, field: HeightField) {
  const group = new THREE.Group();
  (['gravel', 'paved', 'plain', 'main'] as const).forEach((style, layer) => {
    const chunks = new Map<string, THREE.BufferGeometry[]>(), material = roadMaterial(style);
    for (const r of map.roads.filter((r) => styleOf(r) === style)) {
      const [x, z] = r.p[Math.floor(r.p.length / 2)], key = `${Math.floor(x / ROAD_CHUNK)},${Math.floor(z / ROAD_CHUNK)}`;
      chunks.set(key, [...(chunks.get(key) ?? []), ribbon(r.p, r.w + SHOULDER, field, 0.05 + layer * 0.02)]);
    }
    Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -2 - layer, polygonOffsetUnits: -4 * (layer + 1) });
    for (const parts of chunks.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.receiveShadow = true; mesh.renderOrder = 1 + layer;
      group.add(mesh);
    }
  });
  return group;
}

export function createGroundPatches(map: MapData, field: HeightField) {
  const group = new THREE.Group();
  for (const poly of map.pitches) {
    // Every pitch in the map has four corners, so a grid between them has straight edges.
    const [a, b, c, d] = poly, mix = (p: Vec2, q: Vec2, t: number): Vec2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], pos: number[] = [], tint: number[] = [];
    const nx = Math.ceil(dist(...a, ...b) / PITCH_CELL), nz = Math.ceil(dist(...a, ...d) / PITCH_CELL), sandy = Math.min(...poly.map((p) => p[0])) > 60;
    const at = (i: number, j: number) => { const [x, z] = mix(mix(a, b, i / nx), mix(d, c, i / nx), j / nz); return [x, field.at(x, z) + 0.06, z]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [k, l] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) pos.push(...at(i + k, j + l));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    // Trodden bare in patches, greener where nobody runs.
    for (let i = 0; i < pos.length; i += 3) { const x = pos[i], z = pos[i + 2], worn = Math.max(0, Math.min(1, 0.5 + 0.45 * Math.sin(x * 0.19 + Math.sin(z * 0.13) * 2) * Math.sin(z * 0.17 + 1.3) + 0.22 * Math.sin(x * 0.71 + z * 0.53) - 0.25)), light = 0.93 + 0.12 * Math.sin(x * 1.3) * Math.sin(z * 1.1); tint.push(light * (1 + worn * 0.75), light * (1 + worn * 0.12), light * (1 - worn * 0.05)); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    const mesh = new THREE.Mesh(g, surface('ground', sandy ? '#d8b98a' : PITCH, 3.1, { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
