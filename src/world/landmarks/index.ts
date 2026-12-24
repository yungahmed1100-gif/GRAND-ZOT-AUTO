import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { box, cylinder, sign, standard } from '../kit';
import type { MapData } from '../mapData';
import type { RoadGraph } from '../roadGraph';
import { ranged } from '../town/builder';
import { campusGate } from './campus';
import { streetClutter } from './clutter';
import { falaj } from './falaj';
import { FORT, fort, hillTower } from './fort';
import { fuelStation } from './fuel';
import { karakShop } from './karak';
import { streetLamps } from './lamps';
import { dateBasket, machineYard } from './machines';
import { campusHedges } from './planting';
import { powerLines } from './powerLines';
import { speedCameras } from './radars';
import { placeSigns } from './signs';

const SIGN_RANGE = 240;

/** The flag and the brown heritage board beside the fort's gate. */
function fortSigns(field: HeightField): THREE.Group {
  const g = new THREE.Group(), z = -1329, x = FORT.gate + 9; g.position.set(x, field.at(x, z), z);
  const strip = (c: string, y: number) => box(2, 0.42, 0.04, standard(c), 7.6, y, 0);
  g.add(cylinder(0.06, 0.08, 9, standard('#d8d8d8', { metalness: 0.6 }), 6, 0, 0, 8), strip('#f5f5f5', 8.4), strip('#c8102e', 7.98), strip('#0b7a3b', 7.56), box(0.6, 1.26, 0.05, standard('#c8102e'), 6.32, 7.56, 0));
  g.add(sign('حصن بيت الرديدة', 3.8, 1, '#5b3a22', '#ffe6bd', 0, 1.9, 0), cylinder(0.05, 0.05, 1.5, standard('#4b3524'), -1.5, 0, 0, 8), cylinder(0.05, 0.05, 1.5, standard('#4b3524'), 1.5, 0, 0, 8));
  return g;
}

export function createLandmarks(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const group = new THREE.Group(), sites = { gate: campusGate(field, world, graph), karak: karakShop(field, world, graph), fuel: fuelStation(field, world, graph) };
  group.add(...Object.values(sites).map((s) => s.group), fort(field, world), fortSigns(field), hillTower(-827, -1218, field, world), hillTower(-560, -960, field, world), hillTower(-120, -1490, field, world), dateBasket(-903, -1172, field, world), machineYard(-702, -560, field, world, graph));
  const lamps = streetLamps(map, field, world), power = powerLines(map, field, world), clutter = streetClutter(map, field, world), names = placeSigns(map, field, world, graph), water = falaj(map, field), hedges = campusHedges(map, field, world), cameras = speedCameras(map, field, world);
  const readable = ranged(names.children.map((object) => ({ object, x: object.position.x, z: object.position.z, range: SIGN_RANGE })));
  group.add(lamps.group, power.group, clutter.group, names, water.group, hedges.group, cameras.group);
  return { group, sites, radars: cameras.radars, loose: [...clutter.loose, ...lamps.loose, ...cameras.loose], parked: clutter.parked,
    update(x: number, z: number) { lamps.update(x, z); power.update(x, z); clutter.update(x, z); cameras.update(x, z); hedges.update(x, z); readable(x, z); water.flow(performance.now() / 1000); },
    setNight(n: number) { lamps.setNight(n); sites.karak.setNight(n); sites.fuel.setNight(n); } };
}
