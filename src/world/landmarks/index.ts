import * as THREE from 'three';
import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { cylinder, sign, standard } from '../kit';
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
import { guardRails } from './rails';

const SIGN_RANGE = 240;

/** The flagpole and the brown heritage board beside the fort's gate. The flag itself is in src/world/cloth.ts. */
function fortSigns(field: HeightField): THREE.Group {
  const g = new THREE.Group(), z = -1329, x = FORT.gate + 9; g.position.set(x, field.at(x, z), z);
  g.add(cylinder(0.06, 0.08, 9, standard('#d8d8d8', { metalness: 0.6 }), 6, 0, 0, 8));
  g.add(sign('حصن بيت الرديدة', 3.8, 1, '#5b3a22', '#ffe6bd', 0, 1.9, 0), cylinder(0.05, 0.05, 1.5, standard('#4b3524'), -1.5, 0, 0, 8), cylinder(0.05, 0.05, 1.5, standard('#4b3524'), 1.5, 0, 0, 8));
  return g;
}

export function createLandmarks(map: MapData, field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const group = new THREE.Group(), sites = { gate: campusGate(field, world, graph), karak: karakShop(field, world, graph), fuel: fuelStation(field, world, graph) };
  group.add(...Object.values(sites).map((s) => s.group), fort(field, world), fortSigns(field), hillTower(-827, -1218, field, world), hillTower(-560, -960, field, world), hillTower(-120, -1490, field, world), dateBasket(-903, -1172, field, world), machineYard(-702, -560, field, world, graph));
  const lamps = streetLamps(map, field, world), power = powerLines(map, field, world), clutter = streetClutter(map, field, world), names = placeSigns(map, field, world, graph), water = falaj(map, field), hedges = campusHedges(map, field, world), rails = guardRails(map, field, world), cameras = speedCameras(map, field, world);
  const readable = ranged(names.children.map((object) => ({ object, x: object.position.x, z: object.position.z, range: SIGN_RANGE })));
  group.add(lamps.group, power.group, clutter.group, names, water.group, hedges.group, cameras.group, rails.group);
  return { group, sites, falaj: water, radars: cameras.radars, loose: [...clutter.loose, ...lamps.loose, ...cameras.loose], parked: clutter.parked,
    update(x: number, z: number) { lamps.update(x, z); power.update(x, z); clutter.update(x, z); cameras.update(x, z); hedges.update(x, z); rails.update(x, z); readable(x, z); water.flow(performance.now() / 1000); },
    setNight(n: number) { lamps.setNight(n); sites.karak.setNight(n); sites.fuel.setNight(n); } };
}
