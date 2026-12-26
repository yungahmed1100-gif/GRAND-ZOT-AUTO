import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { swarm, type Loose, type Swarm } from '../instances';
import { standard } from '../kit';
import type { Plot } from '../mapData';
import { DOOR_GATE, footprint } from '../plots';
import { pavementMaterial, surface } from '../surfaces';
import type { VehicleKind } from '../../entities/carModel';
import type { Spot } from '../plants/forest';
import { BoxBuilder, Squares, ranged } from './builder';
import { GATE_COLORS, buildCompound, wallKind, type Gates, type Relief } from './compounds';
import { FacadeBuilder } from './facade';
import { INTERIORS, balusterGeometry, binGeometry, carGate, columnGeometry, coolerGeometry, dishGeometry, doorGeometry, gateGeometry, shopGlass, shopInterior, tankGeometry } from './parts';
import { buildShops, signAtlas, type ShopFronts } from './shops';
import { OLD_DOORS, buildOldHouse, emptyOldParts, oldDoor, blankArch, oldDoorway, oldWindow, spout } from './oldHouses';
import { parkedCars } from './parkedCars';
import { PARKED_PAINT, emptyYard, furnishForecourt, furnishYard, type Strip } from './yards';
import { DOOR_COLORS, buildVilla, type Parts } from './villas';

/** Ground squares, and how far away each layer of detail stays visible. */
/** Light parts share wide cells: each cell is a draw call, and their ranges allow for its size. */
const WIDE = 240;
const SQUARE = 280, SEEN = { facade: 1500, trim: 520, walls: 800, paving: 375, cars: 195 };

export interface Town extends Omit<Swarm, 'hide'> { parked: ParkedCar[]; loose: Loose[]; /** Trees in front yards, for the forest. */ trees: Spot[]; setNight(amount: number): void }

/** A parked car that can be driven away. `take` removes it from its bay and opens the yard gate. */
export interface ParkedCar { kind: VehicleKind; x: number; z: number; yaw: number; color: string; /** Belongs to a friend and carries strips of light. */ friend?: 'arees'; take(): void }

/** Every walled house and shop row in Birkat Al Mouz. */
export function createTown(plots: readonly Plot[], field: HeightField, world: CollisionWorld, facadeMaterial: THREE.Material): Town {
  const group = new THREE.Group(), squares = new Squares(SQUARE, () => ({ facade: new FacadeBuilder(), trim: new BoxBuilder(), plaster: new BoxBuilder(), block: new BoxBuilder(), paving: { pos: [], normal: [], lane: [] } as Strip })), yard = emptyYard(), old = emptyOldParts(), relief: Relief = { arches: [], tints: [] };
  const parts: Parts = { balusters: [], columns: [], doors: [], tanks: [], dishes: [], coolers: [] }, gates: Gates = { car: [], door: [] }, fronts: ShopFronts = { signs: { pos: [], uv: [] }, glass: Array.from({ length: INTERIORS }, () => []) };
  for (const p of plots) {
    const s = squares.at(p.x, p.z);
    world.addPolygon(footprint(p), field.at(p.x, p.z) + p.b.h);
    yard.gate = undefined;
    if (p.t === 'shop') { buildShops(p, field, s.facade, s.trim, fronts); furnishForecourt(p, field, world, yard, s.paving); continue; }
    if (p.t === 'old') { buildOldHouse(p, field, world, s.facade, s.trim, parts, old, yard); continue; }
    buildVilla(p, field, s.facade, s.trim, parts); buildCompound(p, field, world, s[wallKind(p)], gates, relief); yard.gate = gates.car.length - 1; furnishYard(p, field, world, yard, s.paving);
  }

  const paint = surface('plaster', '#ffffff', 2.4, { vertexColors: true }), block = surface('block', '#ffffff', 2, { vertexColors: true }), slabs = pavementMaterial(), items: Parameters<typeof ranged>[0][number][] = [];
  for (const { value: s, x, z } of squares.values()) {
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, range: number, fine = false) => { const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); items.push({ object: mesh, x, z, range, fine }); };
    add(s.facade.geometry(), facadeMaterial, SEEN.facade);
    if (!s.trim.empty) add(s.trim.geometry(), paint, SEEN.trim, true);
    if (!s.plaster.empty) add(s.plaster.geometry(), paint, SEEN.walls);
    if (!s.block.empty) add(s.block.geometry(), block, SEEN.walls);
    if (s.paving.pos.length) { const g = new THREE.BufferGeometry(); for (const [name, data] of [['position', s.paving.pos], ['normal', s.paving.normal], ['lane', s.paving.lane]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3)); add(g, slabs, SEEN.paving); }
  }

  const swarms: Swarm[] = [], near = (...args: Parameters<typeof swarm>) => { const s = swarm(...args); swarms.push(s); group.add(s.group); return s; }, pick = (list: readonly string[]) => { const colors = list.map((c) => new THREE.Color(c)); return (i: number) => colors[i % colors.length]; };
  const concrete = standard('#efe9db'), enamel = standard('#ffffff', { metalness: 0.35, roughness: 0.5 }), gateColors = GATE_COLORS.map((c) => new THREE.Color(c));
  near(balusterGeometry(), concrete, parts.balusters, 150, { cell: 80 });
  near(columnGeometry(), concrete, parts.columns, 385, { cell: WIDE, shadow: 'fine' });
  near(doorGeometry(), standard('#ffffff', { roughness: 0.55 }), parts.doors, 345, { cell: WIDE, color: pick(DOOR_COLORS) });
  near(tankGeometry(), standard('#e4e2da', { roughness: 0.6 }), parts.tanks, 477, { cell: WIDE, shadow: 'fine' });
  near(dishGeometry(), standard('#d5d3cc', { metalness: 0.3, roughness: 0.6, side: THREE.DoubleSide }), parts.dishes, 345, { cell: WIDE });
  near(coolerGeometry(), standard('#d9d6cd', { roughness: 0.55 }), parts.coolers, 170);
  const carGates = near(carGate(), enamel, gates.car.map((g) => g.m), 425, { cell: WIDE, shadow: true, color: (i) => gateColors[gates.car[i].color] });
  near(gateGeometry(DOOR_GATE, 1), enamel, gates.door.map((g) => g.m), 345, { cell: WIDE, shadow: true, color: (i) => gateColors[gates.door[i].color] });

  const flat = standard('#ffffff', { roughness: 0.75, vertexColors: true, side: THREE.DoubleSide });
  near(oldWindow(), flat, old.windows, 260, { cell: 120 }); near(oldDoorway(), flat, old.doors, 300, { cell: WIDE }); near(oldDoor(), flat, old.doors, 300, { cell: WIDE, color: pick(OLD_DOORS) }); near(spout(), standard('#b08a63', { side: THREE.DoubleSide }), old.spouts, 130, { cell: 120 });

  near(blankArch(), standard('#ffffff', { roughness: 0.9, side: THREE.DoubleSide }), relief.arches, 170, { cell: 160, color: (i) => relief.tints[i] });

  const atlas = signAtlas(), inside = shopInterior(), board = new THREE.MeshStandardMaterial({ map: atlas, emissive: '#ffffff', emissiveMap: atlas, emissiveIntensity: 0, roughness: 0.5 }), glass = new THREE.MeshPhysicalMaterial({ map: inside, emissive: '#ffe2b0', emissiveMap: inside, emissiveIntensity: 0.12, roughness: 0.08, clearcoat: 1 });
  const signs = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(fronts.signs.pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(fronts.signs.uv, 2)); signs.computeVertexNormals();
  group.add(new THREE.Mesh(signs, board));
  fronts.glass.forEach((list, kind) => near(shopGlass(kind), glass, list, 420));

  const bin = binGeometry(), plastic = standard('#26282a', { roughness: 0.6 }), bins = near(bin, plastic, yard.bins, 140), loose: Loose[] = yard.bins.map((place, i) => ({ x: place.elements[12], z: place.elements[14], r: 0.4, geometry: bin, material: plastic, place, hide: () => bins.hide(i) })), parked: ParkedCar[] = [];
  const colors = PARKED_PAINT.map((c) => new THREE.Color(c)), cars = parkedCars(yard.cars.map((c) => ({ kind: c.kind, m: c.m, color: colors[c.paint] })), SEEN.cars); group.add(cars.group);
  yard.cars.forEach((c, i) => parked.push({ kind: c.kind, x: c.m.elements[12], z: c.m.elements[14], yaw: c.yaw, color: PARKED_PAINT[c.paint], take: () => { cars.hide(i); world.remove(c.solid); if (c.gate !== undefined) { carGates.hide(c.gate); world.remove(gates.car[c.gate].solid); } } }));

  const show = ranged(items);
  return { group, parked, loose, trees: yard.trees, update(x, z) { show(x, z); cars.update(x, z); for (const s of swarms) s.update(x, z); }, setNight(n) { board.emissiveIntensity = n * 0.9; glass.emissiveIntensity = 0.12 + n * 1.6; } };
}
