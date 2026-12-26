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
const wadi = [];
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
  if (t.waterway === 'river') {
    let run = [];
    const flush = () => { if (run.length > 1) wadi.push(run); run = []; };
    for (const p of pts) inNear(p, 40) ? run.push(p) : flush();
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
// Buildings around a courtyard come as an outer and an inner outline; two halves that meet leave the yard open.
const winding = (p) => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0);
const ring = (members, role) => { const m = members.find((x) => (x.role || 'outer') === role); const p = m?.geometry?.map((g) => project(g.lat, g.lon)).slice(0, -1); return p && winding(p) < 0 ? p.reverse() : p; };
const nearest = (p, [x, z]) => p.reduce((best, [a, b], i) => (Math.hypot(a - x, b - z) < Math.hypot(p[best][0] - x, p[best][1] - z) ? i : best), 0);
const arc = (p, from, to) => { const part = [p[from]]; for (let i = from; i !== to;) { i = (i + 1) % p.length; part.push(p[i]); } return part; };
for (const e of JSON.parse(readFileSync(new URL('../data/raw/osm-courtyards.json', import.meta.url))).elements) {
  if (e.tags.building === 'fort') continue; // modelled by hand
  const outer = ring(e.members, 'outer'), inner = ring(e.members, 'inner'); if (!outer || !inner || !outer.every((p) => inNear(p, 0))) continue;
  const a = 0, b = Math.floor(inner.length / 2), oa = nearest(outer, inner[a]), ob = nearest(outer, inner[b]); if (oa === ob) continue;
  const h = (Number(e.tags['building:levels']) || 2) * 3.5;
  buildings.push({ k: 'campus', h, p: [...arc(outer, oa, ob), ...arc(inner, a, b).reverse()] }, { k: 'campus', h, p: [...arc(outer, ob, oa), ...arc(inner, b, a).reverse()] });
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
fill([[-988, -1428], [-917, -1434], [-887, -1335], [-972, -1328]], SOLID); // Bait Al Redidah, modelled in src/world/landmarks/fort.ts
mark(-827, -1218, 11, SOLID); mark(-903, -1172, 4, SOLID); // the hill tower and the basket of dates
mark(-702, -560, 21, SOLID); // diggers and tippers near the petrol station
mark(-1015, -1122, 16, SOLID); // karak shop
mark(-717, -512, 26, SOLID); // fuel station and workshop
mark(-560, -960, 16, SOLID); mark(-120, -1490, 16, SOLID); // watchtowers

const rect = (cx, cz, dx, dz, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + dx * a * w * 0.5 - dz * b * d * 0.5, cz + dz * a * w * 0.5 + dx * b * d * 0.5]);
const isFree = (poly, mask) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); for (let x = Math.min(...xs); x <= Math.max(...xs); x += CELL) for (let z = Math.min(...zs); z <= Math.max(...zs); z += CELL) if (inside([x, z], poly) && (!inNear([x, z]) || occ[cellOf(x, z)] & mask)) return false; return true; };
const slope = (x, z) => Math.max(Math.abs(heightAt(near, x + 8, z) - heightAt(near, x - 8, z)), Math.abs(heightAt(near, x, z + 8) - heightAt(near, x, z - 8)));
const handmade = [[-827, -1218, 5], [-941, -1381, 48], [-1015, -1122, 14], [-717, -512, 24], [-399, -53, 22]];
const mapped = buildings.filter((b) => { const [x, z] = centre(b.p); return !handmade.some(([a, c, r]) => Math.hypot(a - x, c - z) < r); });
buildings.length = 0; buildings.push(...mapped);
// ---- walled house plots and shop rows, following what the streets really look like (docs/reference.md) ----
const plots = [], WALL_BACK = 3.4, SHOP_BACK = 9.5, TOWN = [-1050, -1130], SHOP_REACH = 620;
const local = (x, z, a, lx, lz) => [x + lx * Math.cos(a) + lz * Math.sin(a), z - lx * Math.sin(a) + lz * Math.cos(a)];
const cornersOf = (x, z, a, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => local(x, z, a, (i * w) / 2, (j * d) / 2));
/** Room for standing about, driving and meeting people, which no house may take: src/world/ramps.ts (run-up and landing), src/game/{brawl,crushes,townswomen,dallahs,surprises}.ts, src/world/{things,specials}. */
const RAMP_LINES = [[0, -225, 0], [-600, -225, 2.36], [-525, -450, 0.79], [-900, -625, 5.5], [-1300, -75, 5.5]], RUN = 62;
const MEETINGS = [[-1075, -1330, 14], [-655, -545, 12], [-985, -1157, 8], [-687, -517, 10], [-300, 40, 10], [-262, 210, 8], [-303, -190, 12], [-1003, -1362, 8], [-1002, -1112, 6], [-925, -1165, 6], [-222, -1366, 8], [-1062, -1318, 8], [-662, -526, 8], [-948, -1152, 6], [-592, -1150, 7], [-738, -556, 8], [-575, -1160, 7], [-312, -214, 8], [-628, -552, 8],
  [-243, -326, 30], [-215, -345, 14], [-120, -30, 5], [-402, 250, 5], [-555, -965, 5], [-940, -1350, 5], [-890, -1200, 5], [-250, -1360, 5], [40, -1440, 5], [-1351, -1090, 5], [-1060, -480, 5], [-640, -1290, 5], [-755, -530, 9], [-1190, -1040, 7], [-640, -540, 9], [-130, -620, 9], [-1050, -470, 6], [-1340, -1060, 6], [-1000, -1100, 5]];
const openGround = (ring) => { const [x, z] = centre(ring), r = Math.hypot(ring[0][0] - x, ring[0][1] - z) * 0.8; return MEETINGS.every(([a, b, m]) => !inside([a, b], ring) && ring.every(([i, j]) => Math.hypot(i - a, j - b) > m)) && RAMP_LINES.every(([a, b, h]) => { const dx = x - a, dz = z - b, on = dx * Math.sin(h) + dz * Math.cos(h); return Math.abs(on) > RUN + r || Math.abs(dx * Math.cos(h) - dz * Math.sin(h)) > 9 + r; }); };
/**
 * How each part of town is built up, from the survey in docs/reference.md: boxes on the map with the share of plots that are taken, their size, and the share of old houses that stand right on the street.
 * `lanes` opens the narrow lanes for houses, `groves` lets houses stand at the edge of the palm gardens.
 */
const DISTRICTS = [
  { x0: -730, x1: -130, z0: -800, z1: -515, fill: 0.97, w: [14.5, 19], d: [17, 21], old: 0.5, lanes: true, groves: true },
  { x0: -1500, x1: -880, z0: -1340, z1: -1165, fill: 0.96, w: [17, 22], d: [18, 22], old: 0.08, lanes: true },
  { x0: -1370, x1: -930, z0: -1165, z1: -870, fill: 0.95, w: [16.5, 21], d: [17, 21], old: 0.22, lanes: true },
  { x0: -880, x1: -60, z0: -1420, z1: -1040, fill: 0.62, w: [15, 20], d: [16, 21], old: 0.5, groves: true },
  { x0: -330, x1: 60, z0: -1040, z1: -720, fill: 0.85, w: [16, 21], d: [17, 22], old: 0.35, lanes: true, groves: true },
  { x0: -2100, x1: -900, z0: -900, z1: 150, fill: 0.72, w: [20, 27], d: [22, 29], old: 0 },
];
const districtAt = (x, z) => DISTRICTS.find((d) => x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1);
const between = ([a, b]) => a + rnd() * (b - a);
/** Slow noise: neighbourhoods are either well built up or still mostly empty plots. */
const density = (x, z) => 0.5 + 0.28 * Math.sin(x * 0.009 + 1.3) * Math.cos(z * 0.011) + 0.22 * Math.sin((x + z) * 0.021);
const addPlot = (t, x, z, a, w, d, b) => {
  const [bx, bz] = local(x, z, a, b.x, b.z);
  buildings.push({ k: t, h: b.h, p: cornersOf(bx, bz, a, b.w, b.d), i: plots.length });
  plots.push({ t, x, z, a, w, d, s: Math.round(rnd() * 1e4) / 1e4, b }); fill(cornersOf(x, z, a, w, d), SOLID);
};
// Houses already on the map get their walls too, when there is room between them and the road.
const roadPoints = roads.filter((r) => r.d).flatMap((r) => [...along(r.p, 4)].map(([x, z]) => [x, z, r.w / 2]));
const tarmacGap = (x, z) => roadPoints.reduce((best, [a, b, half]) => Math.min(best, Math.hypot(a - x, b - z) - half), 1e9);
for (let i = buildings.length - 1; i >= 0; i--) {
  const b = buildings[i];
  if (b.k !== 'villa' || b.p.length !== 4) continue;
  const [x, z] = centre(b.p), side = (k) => { const p = b.p[k], q = b.p[(k + 1) % 4]; return { mx: (p[0] + q[0]) / 2 - x, mz: (p[1] + q[1]) / 2 - z, len: Math.hypot(q[0] - p[0], q[1] - p[1]) }; };
  const sides = [0, 1, 2, 3].map(side), front = sides.reduce((m, s) => (tarmacGap(x + s.mx * 2.2, z + s.mz * 2.2) < tarmacGap(x + m.mx * 2.2, z + m.mz * 2.2) ? s : m));
  const a = Math.atan2(front.mx, front.mz), w = front.len, d = 2 * Math.hypot(front.mx, front.mz);
  if (Math.min(w, d) < 7 || Math.max(w, d) > 26 || Math.hypot(x, z) < 46) continue;
  const fits = [[4, 7, 3], [3, 5, 2.5], [2, 3.5, 2]].find(([s, f, k]) => {
    const [cx, cz] = local(x, z, a, 0, (f - k) / 2), ring = cornersOf(cx, cz, a, w + s * 2, d + f + k);
    return tarmacGap(...local(x, z, a, 0, d / 2 + f)) < 18 && [...along([...ring, ring[0]], 1.5)].every(([px, pz]) => tarmacGap(px, pz) > 3.3 && !buildings.some((o) => o !== b && inside([px, pz], o.p))) && !plots.some((q) => Math.hypot(q.x - cx, q.z - cz) < (Math.max(q.w, q.d) + Math.max(w + s * 2, d + f + k)) / 2);
  });
  if (!fits) continue;
  const [s, f, k] = fits, [cx, cz] = local(x, z, a, 0, (f - k) / 2);
  buildings.splice(i, 1);
  addPlot('villa', cx, cz, a, w + s * 2, d + f + k, { x: 0, z: -(f - k) / 2, w, d, h: b.h < 5.5 ? 4.4 : 7.9 });
}
const kerbs = [], KERB_STEP = 4, boxes = roads.filter((r) => r.d).map((r) => ({ r, x0: Math.min(...r.p.map((p) => p[0])) - 12, x1: Math.max(...r.p.map((p) => p[0])) + 12, z0: Math.min(...r.p.map((p) => p[1])) - 12, z1: Math.max(...r.p.map((p) => p[1])) + 12 }));
const segmentGap = (x, z, p) => p.reduce((best, b, i) => { if (!i) return best; const a = p[i - 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.min(best, Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z)); }, 1e9);
const onTarmac = (x, z, own, margin) => boxes.some(({ r, x0, x1, z0, z1 }) => x > x0 && x < x1 && z > z0 && z < z1 && segmentGap(x, z, r.p) < r.w / 2 + (r === own ? -0.05 : margin));
/** The free-space grid is coarse, so a plot's outline is also measured against the exact edge of every road. Corners stay open enough to turn a car wide. */
const CORNER = 3.3, clearOfRoads = (ring) => [...along([...ring, ring[0]], 1)].every(([x, z]) => !onTarmac(x, z, null, CORNER));
const wrapped = plots.length;
const STREETS = ['residential', 'living_street', 'unclassified'], mainStreet = (r) => (r.n ?? '') === 'طريق بركة الموز';
// The main street first, so its shops get the corners; then the lanes, whose houses fill what is left.
for (const r of [...roads.filter(mainStreet), ...roads.filter((r) => STREETS.includes(r.k) && !mainStreet(r)), ...roads.filter((r) => r.k === 'service')]) {
  for (const side of [-1, 1]) {
    let wait = 0;
    for (const [x, z, dx, dz] of along(r.p, 2)) {
      if ((wait -= 2) > 0) continue;
      const campus = x > -650 && x < -140 && z > -60 && z < 430, shops = r.k === 'primary' && Math.hypot(x - TOWN[0], z - TOWN[1]) < SHOP_REACH;
      if (campus || Math.hypot(x, z) < 200 || (r.k === 'primary' && !shops)) continue;
      const area = districtAt(x, z); if (r.k === 'service' && !area?.lanes) continue;
      const old = !shops && !!area && rnd() < area.old, w = shops ? 5 * (3 + Math.floor(rnd() * 4)) : old ? 10 + rnd() * 6 : area ? between(area.w) : 20 + rnd() * 8, d = shops ? 10 : old ? 10 + rnd() * 5 : area ? between(area.d) : 23 + rnd() * 7, off = r.w / 2 + (shops ? SHOP_BACK : WALL_BACK) + d / 2;
      const nx = -dz * side, nz = dx * side, a = Math.atan2(-nx, -nz), half = w / 2, cx = x + dx * half + nx * off, cz = z + dz * half + nz * off;
      if (!inNear([cx, cz], 60) || slope(cx, cz) > 2.6) continue;
      if (!isFree(cornersOf(cx, cz, a, w - 1.5, d - 1.5), SOLID | (area?.groves ? 0 : GREEN)) || !isFree(cornersOf(cx, cz, a, w + 1.5, d + 1.5), ROAD) || !clearOfRoads(cornersOf(cx, cz, a, w, d)) || !openGround(cornersOf(cx, cz, a, w + 3, d + 3))) continue;
      if (rnd() > (shops ? 0.92 : area ? area.fill : density(cx, cz) + 0.12)) { wait = w * (0.6 + rnd()); continue; }
      if (shops) addPlot('shop', cx, cz, a, w, d, { x: 0, z: 0, w, d, h: rnd() < 0.3 ? 8.2 : 4.8 });
      else if (old) addPlot('old', cx, cz, a, w, d, { x: 0, z: 0, w: w - 0.3, d: d - 0.3, h: 3.9 });
      else {
        // On narrow plots the house nearly touches its side walls and only the front is left open.
        const tight = !!area && w < 22.5, two = rnd() < 0.68, bw = tight ? w - 2.6 - rnd() * 1.4 : Math.min(w - 5.5, 11 + rnd() * 6), bd = tight ? d - 7.4 - rnd() * 1.6 : Math.min(d - 11, 10 + rnd() * 5), room = (w - bw) / 2 - (tight ? 0.8 : 2);
        addPlot('villa', cx, cz, a, w, d, { x: (rnd() - 0.5) * 2 * Math.max(0, room), z: -(d - bd) / 2 + (tight ? 0.9 : 2.6 + rnd() * 1.2), w: bw, d: bd, h: two ? 7.9 : 4.4 });
      }
      wait = w + (shops ? 3 : area ? (rnd() < 0.12 ? 4 : 0.3) : rnd() < 0.25 ? 6 : 0.4);
    }
  }
}
// Kerbs run beside built-up streets and break wherever another road joins.
for (const r of roads.filter((r) => ['residential', 'living_street', 'unclassified'].includes(r.k) || (r.n ?? '') === 'طريق بركة الموز')) for (const side of [-1, 1]) {
  let run = [];
  const flush = () => { if (run.length > 2) kerbs.push({ p: side > 0 ? run : run.reverse(), main: r.k === 'primary' ? 1 : 0, w: 2.2 }); run = []; };
  for (const [x, z, dx, dz] of along(r.p, KERB_STEP)) {
    const nx = -dz * side, nz = dx * side, px = x + nx * (r.w / 2 + 0.1), pz = z + nz * (r.w / 2 + 0.1), built = [5, 11].some((o) => [-14, 0, 14].some((l) => { const c = cellOf(x + nx * (r.w / 2 + o) + dx * l, z + nz * (r.w / 2 + o) + dz * l); return c >= 0 && c < occ.length && occ[c] & SOLID; }));
    if (built && Math.hypot(px, pz) > 170 && !onTarmac(px, pz, r, 1.6) && !onTarmac(px + nx * 2, pz + nz * 2, r, 0.4)) run.push([px, pz]); else flush();
  }
  flush();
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
// A garden palm or two inside some front walls, at the end away from the car gate (the rule in src/world/plots.ts).
for (const p of plots) {
  if (p.t !== 'villa' || (p.s * 71) % 1 < 0.5 || (p.s * 71) % 1 > 0.85) continue;
  const side = (p.s * 31) % 1 < 0.5 ? -1 : 1, n = p.s < 0.4 ? 2 : 1;
  for (let i = 0; i < n; i++) palms.push(local(p.x, p.z, p.a, -side * (p.w / 2 - 2.2), p.d / 2 - 2.2 - i * 4).map(round));
}
for (const o of orchards) {
  const xs = o.map((p) => p[0]), zs = o.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 7) for (let z = Math.min(...zs); z < Math.max(...zs); z += 7) {
    const a = x + (rnd() - 0.5) * 3.5, b = z + (rnd() - 0.5) * 3.5;
    if (inNear([a, b]) && inside([a, b], o) && !(occ[cellOf(a, b)] & (ROAD | SOLID))) palms.push([round(a), round(b)]);
  }
}

// An avenue of palms along the university's streets; src/world/landmarks/planting.ts puts hedges beside the same ones.
for (const r of roads) if (r.k === 'service') for (const [x, z, dx, dz] of along(r.p, 9)) {
  if (x < -412 || x > -300 || z < -36 || z > 96) continue;
  for (const side of [-1, 1]) { const off = r.w / 2 + 3.4, a = x - dz * off * side, b = z + dx * off * side; if (![[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([i, j]) => occ[cellOf(a + i, b + j)] & (ROAD | SOLID)) && palms.every(([i, j]) => Math.hypot(i - a, j - b) > 5)) palms.push([round(a), round(b)]); }
}

const fine = (v) => Math.round(v * 100) / 100;
const roundPoly = (p) => p.map(([x, z]) => [round(x), round(z)]);
const out = {
  near: { ...NEAR, h: [...near].map((v) => Math.round(v * 100)) }, far: { ...FAR, h: [...far].map(Math.round) },
  roads: roads.map((r) => ({ ...r, p: roundPoly(r.p) })), buildings: buildings.map((b) => ({ k: b.k, h: round(b.h), p: roundPoly(b.p), i: b.i })),
  plots: plots.map((p) => ({ ...p, x: fine(p.x), z: fine(p.z), a: Math.round(p.a * 1e4) / 1e4, w: fine(p.w), d: fine(p.d), s: Math.round(p.s * 1e4) / 1e4, b: Object.fromEntries(Object.entries(p.b).map(([k, v]) => [k, fine(v)])) })),
  kerbs: kerbs.map((k) => ({ ...k, p: roundPoly(k.p) })),
  palms, falaj: falaj.map(roundPoly), wadi: wadi.map(roundPoly), pitches: pitches.map(roundPoly), ruins: ruins.map(roundPoly), places,
};
writeFileSync(new URL('../public/map.json', import.meta.url), JSON.stringify(out));
console.log({ roads: roads.length, buildings: buildings.length, plots: plots.length, wrapped, shops: plots.filter((p) => p.t === 'shop').length, old: plots.filter((p) => p.t === 'old').length, kerbs: kerbs.length, palms: palms.length, minH: Math.min(...near).toFixed(0), maxH: Math.max(...near).toFixed(0), farMax: Math.max(...far).toFixed(0), house: heightAt(near, 0, 0).toFixed(1) });
