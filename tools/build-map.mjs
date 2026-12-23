// Turns data/raw (OpenStreetMap + open elevation tiles) into public/map.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { tracedBuildings, tracedOrchards, tracedPitch } from '../data/traced.mjs';

const ORIGIN = { lat: 22.9126, lon: 57.6758 };
const M_LAT = 110750, M_LON = 102540, BASE_ELEVATION = 550;
const NEAR = { x0: -2200, z0: -2400, cell: 12.5, nx: 305, nz: 273 };
const FAR = { x0: -8000, z0: -11000, cell: 125, nx: 113, nz: 121 };
const ROAD_WIDTH = { motorway: 11, primary: 9.5, secondary: 8.5, primary_link: 6, motorway_link: 6, unclassified: 7, residential: 6.5, living_street: 5, service: 5, track: 3.5, footway: 2, path: 1.6, steps: 2 };
const DRIVABLE = new Set(Object.keys(ROAD_WIDTH).slice(0, 10));

const project = (lat, lon) => [(lon - ORIGIN.lon) * M_LON, -(lat - ORIGIN.lat) * M_LAT];
const round = (v) => Math.round(v * 10) / 10;
const inNear = ([x, z], m = 30) => x > NEAR.x0 + m && z > NEAR.z0 + m && x < NEAR.x0 + (NEAR.nx - 1) * NEAR.cell - m && z < NEAR.z0 + (NEAR.nz - 1) * NEAR.cell - m;
let seed = 21;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ---- elevation ----
const tiles = new Map();
function elevation(px, py) {
  const key = `${px >> 8}-${py >> 8}`;
  if (!tiles.has(key)) tiles.set(key, PNG.sync.read(readFileSync(new URL(`../data/raw/dem/${key}.png`, import.meta.url))));
  const i = ((py & 255) * 256 + (px & 255)) * 4, d = tiles.get(key).data;
  return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
}
function sampleDem(x, z) {
  const lat = ORIGIN.lat - z / M_LAT, lon = ORIGIN.lon + x / M_LON, n = 2 ** 13 * 256;
  const px = ((lon + 180) / 360) * n - 0.5, py = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n - 0.5;
  const ix = Math.floor(px), iy = Math.floor(py), u = px - ix, v = py - iy;
  return (elevation(ix, iy) * (1 - u) + elevation(ix + 1, iy) * u) * (1 - v) + (elevation(ix, iy + 1) * (1 - u) + elevation(ix + 1, iy + 1) * u) * v - BASE_ELEVATION;
}
const buildGrid = (g) => Float64Array.from({ length: g.nx * g.nz }, (_, i) => sampleDem(g.x0 + (i % g.nx) * g.cell, g.z0 + Math.floor(i / g.nx) * g.cell));
function smooth(h, { nx, nz }, passes) {
  let a = h;
  for (let p = 0; p < passes; p++) {
    const b = Float64Array.from(a);
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      b[k] = a[k] * 0.4 + (a[k - 1] + a[k + 1] + a[k - nx] + a[k + nx]) * 0.15;
    }
    a = b;
  }
  return a;
}
let near = smooth(buildGrid(NEAR), NEAR, 5);
const far = buildGrid(FAR);

// ---- features ----
const osm = JSON.parse(readFileSync(new URL('../data/raw/osm.json', import.meta.url))).elements;
const roads = [], buildings = [], orchards = [...tracedOrchards], blocked = [tracedPitch], falaj = [], pitches = [tracedPitch], ruins = [], places = [];
const centre = (p) => p.reduce(([a, b], [x, z]) => [a + x / p.length, b + z / p.length], [0, 0]);
const inside = ([x, z], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
for (const e of osm) {
  const t = e.tags ?? {}, name = t['name:ar'] ?? t.name;
  if (e.type === 'node') { const p = project(e.lat, e.lon); if (name && inNear(p)) places.push({ n: name, x: round(p[0]), z: round(p[1]), k: t.amenity ?? t.tourism ?? t.place ?? '' }); continue; }
  if (!e.geometry) continue;
  const pts = e.geometry.map((g) => project(g.lat, g.lon));
  if (t.highway) {
    const w = ROAD_WIDTH[t.highway];
    if (!w || t.tunnel === 'yes') continue;
    let run = [];
    const flush = () => { if (run.length > 1) roads.push({ k: t.highway, w, n: name, d: DRIVABLE.has(t.highway) ? 1 : 0, p: run }); run = []; };
    for (const p of pts) inNear(p, 5) ? run.push(p) : flush();
    flush();
    continue;
  }
  if (!pts.every((p) => inNear(p, 0))) { if (t.landuse !== 'orchard') continue; }
  const [cx, cz] = centre(pts);
  if (name) places.push({ n: name, x: round(cx), z: round(cz), k: t.amenity ?? t.building ?? t.historic ?? '' });
  const poly = pts.slice(0, -1);
  if (t.building === 'fort') continue;
  if (t.building || t.amenity === 'place_of_worship') {
    if (poly.length < 3) continue;
    const campus = cx > -650 && cx < -150 && cz > 0 && cz < 430;
    const k = t.building === 'mosque' || t.amenity === 'place_of_worship' ? 'mosque' : t.building === 'roof' ? 'roof' : campus ? 'campus' : t.building === 'yes' || t.building === 'residential' ? 'villa' : 'civic';
    if (k === 'mosque' && !t.building && buildings.some((b) => inside(centre(b.p), poly))) continue;
    buildings.push({ k, h: Number(t.height) || (Number(t['building:levels']) || (campus ? 1.7 : k === 'mosque' ? 1.6 : 2)) * 3.5, p: poly });
  } else if (t.landuse === 'orchard' || t.landuse === 'farmland') orchards.push(poly);
  else if (t.waterway === 'ditch' && t.tunnel !== 'yes') falaj.push(pts);
  else if (t.leisure === 'pitch') { pitches.push(poly); blocked.push(poly); }
  else if (t.landuse === 'cemetery') blocked.push(poly);
  else if (t.historic === 'ruins') { ruins.push(poly); blocked.push(poly); }
}
buildings.push(...tracedBuildings);
// Some walled compounds are mapped as one huge building. If cars drive around inside it, it is not a building.
const COMPOUND_ROAD = 20;
const roadInside = (poly) => roads.filter((r) => r.d).reduce((sum, r) => sum + [...along(r.p, 2)].filter(([x, z]) => inside([x, z], poly)).length * 2, 0);
const solidBuildings = buildings.filter((b) => b.k === 'roof' || roadInside(b.p) < COMPOUND_ROAD);
console.log('compounds opened up:', buildings.length - solidBuildings.length);
buildings.length = 0; buildings.push(...solidBuildings);
buildings.push({ k: 'civic', h: 7, p: [[-343, -262], [-313, -262], [-313, -238], [-343, -238]] }); // the public council hall inside its compound

// ---- level the ground under roads so cars ride smoothly ----
const heightAt = (h, x, z) => {
  const fx = (x - NEAR.x0) / NEAR.cell, fz = (z - NEAR.z0) / NEAR.cell, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * NEAR.nx + i;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + NEAR.nx] * (1 - u) + h[k + NEAR.nx + 1] * u) * v;
};
function* along(pts, step) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / step));
    for (let s = 0; s < n; s++) yield [ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n, (bx - ax) / (len || 1), (bz - az) / (len || 1)];
  }
}
const sum = new Float64Array(near.length), weight = new Float64Array(near.length);
for (const r of roads.filter((r) => r.d)) for (const [x, z] of along(r.p, 6)) {
  const h = heightAt(near, x, z), ci = Math.round((x - NEAR.x0) / NEAR.cell), cj = Math.round((z - NEAR.z0) / NEAR.cell);
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const d = Math.hypot(NEAR.x0 + i * NEAR.cell - x, NEAR.z0 + j * NEAR.cell - z), w = Math.max(0, 1 - d / 18) ** 2, k = j * NEAR.nx + i;
    if (k >= 0 && k < near.length) { sum[k] += h * w; weight[k] += w; }
  }
}
near = near.map((h, k) => (weight[k] > 0 ? h + (sum[k] / weight[k] - h) * Math.min(1, weight[k] * 1.5) : h));
near = smooth(near, NEAR, 1);

// ---- spatial occupancy (roads + buildings) for filling in houses and palms ----
const CELL = 2, W = Math.ceil((NEAR.nx * NEAR.cell) / CELL), H = Math.ceil((NEAR.nz * NEAR.cell) / CELL), occ = new Uint8Array(W * H);
const cellOf = (x, z) => Math.floor((z - NEAR.z0) / CELL) * W + Math.floor((x - NEAR.x0) / CELL);
const mark = (x, z, r, v) => { for (let a = -r; a <= r; a += CELL) for (let b = -r; b <= r; b += CELL) if (a * a + b * b <= r * r + 1) { const c = cellOf(x + a, z + b); if (c >= 0 && c < occ.length) occ[c] |= v; } };
const fill = (poly, v) => {
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += CELL) for (let z = Math.min(...zs); z <= Math.max(...zs); z += CELL) if (inside([x, z], poly)) occ[cellOf(x, z)] |= v;
};
const ROAD = 1, SOLID = 2, GREEN = 4;
for (const r of roads) for (const [x, z] of along(r.p, 2)) mark(x, z, r.w / 2 + (r.d ? 1.2 : 0), ROAD);
for (const b of buildings) { fill(b.p, SOLID); for (const [x, z] of along([...b.p, b.p[0]], 2)) mark(x, z, 2, SOLID); }
for (const p of blocked) fill(p, SOLID);
for (const f of falaj) for (const [x, z] of along(f, 2)) mark(x, z, 1.5, SOLID);
for (const o of orchards) fill(o, GREEN);
mark(-10, 0, 46, SOLID); // the house compound is modelled by hand in src/world/home.ts
mark(-399, -53, 24, SOLID); // campus gate
fill([[-990, -1420], [-902, -1420], [-902, -1332], [-990, -1332]], SOLID); // Bait Al Redidah, modelled in src/world/landmarks.ts
mark(-1015, -1122, 16, SOLID); // karak shop
mark(-717, -512, 26, SOLID); // fuel station and workshop

const rect = (cx, cz, dx, dz, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + dx * a * w * 0.5 - dz * b * d * 0.5, cz + dz * a * w * 0.5 + dx * b * d * 0.5]);
const isFree = (poly, mask) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); for (let x = Math.min(...xs); x <= Math.max(...xs); x += CELL) for (let z = Math.min(...zs); z <= Math.max(...zs); z += CELL) if (inside([x, z], poly) && (!inNear([x, z]) || occ[cellOf(x, z)] & mask)) return false; return true; };
const slope = (x, z) => Math.max(Math.abs(heightAt(near, x + 8, z) - heightAt(near, x - 8, z)), Math.abs(heightAt(near, x, z + 8) - heightAt(near, x, z - 8)));
const handmade = [[-946, -1376, 48], [-1015, -1122, 14], [-717, -512, 24], [-399, -53, 22]];
const mapped = buildings.filter((b) => { const [x, z] = centre(b.p); return !handmade.some(([a, c, r]) => Math.hypot(a - x, c - z) < r); });
buildings.length = 0; buildings.push(...mapped);
let infill = 0;
for (const r of roads.filter((r) => r.k === 'residential' || r.k === 'living_street' || (r.n ?? '').startsWith('Birkat al Mawz Road'))) {
  for (const side of [-1, 1]) for (const [x, z, dx, dz] of along(r.p, 7)) {
    const campus = x > -650 && x < -140 && z > -60 && z < 430;
    if (campus || Math.hypot(x, z) < 340 || rnd() < 0.34) continue; // around the house only traced buildings are used
    const w = 11 + rnd() * 7, d = 10 + rnd() * 6, off = r.w / 2 + 3 + d / 2 + rnd() * 6, cx = x - dz * off * side, cz = z + dx * off * side;
    if (!inNear([cx, cz], 60) || slope(cx, cz) > 3.2) continue;
    const p = rect(cx, cz, dx, dz, w, d);
    if (!isFree(rect(cx, cz, dx, dz, w + 3, d + 2), ROAD | SOLID | GREEN)) continue;
    buildings.push({ k: 'villa', h: rnd() < 0.3 ? 4 : 7.2 + rnd() * 1.2, p }); fill(p, SOLID); infill++;
  }
}
for (const poly of ruins) { // stacked mud-brick houses on the old village slope
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 9.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 9.5) {
    if (!inside([x, z], poly) || rnd() < 0.15) continue;
    const c = Math.cos(0.4), s = Math.sin(0.4), p = rect(x + rnd() * 2, z + rnd() * 2, c, s, 6 + rnd() * 2.5, 5.5 + rnd() * 2.5);
    if (p.some(([a, b]) => occ[cellOf(a, b)] & ROAD)) continue;
    buildings.push({ k: 'mud', h: 4 + rnd() * 6, p });
  }
}
const palms = [];
for (const o of orchards) {
  const xs = o.map((p) => p[0]), zs = o.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 7) for (let z = Math.min(...zs); z < Math.max(...zs); z += 7) {
    const a = x + (rnd() - 0.5) * 3.5, b = z + (rnd() - 0.5) * 3.5;
    if (inNear([a, b]) && inside([a, b], o) && !(occ[cellOf(a, b)] & (ROAD | SOLID))) palms.push([round(a), round(b)]);
  }
}

const roundPoly = (p) => p.map(([x, z]) => [round(x), round(z)]);
const out = {
  near: { ...NEAR, h: [...near].map((v) => Math.round(v * 100)) }, far: { ...FAR, h: [...far].map(Math.round) },
  roads: roads.map((r) => ({ ...r, p: roundPoly(r.p) })), buildings: buildings.map((b) => ({ k: b.k, h: round(b.h), p: roundPoly(b.p) })),
  palms, falaj: falaj.map(roundPoly), pitches: pitches.map(roundPoly), ruins: ruins.map(roundPoly), places,
};
writeFileSync(new URL('../public/map.json', import.meta.url), JSON.stringify(out));
console.log({ roads: roads.length, buildings: buildings.length, infill, palms: palms.length, minH: Math.min(...near).toFixed(0), maxH: Math.max(...near).toFixed(0), farMax: Math.max(...far).toFixed(0), house: heightAt(near, 0, 0).toFixed(1) });
