import * as THREE from 'three';
import type { PlaceId } from '../game/missions';
import { createBuildings } from './buildings';
import { createCloth } from './cloth';
import { CollisionWorld } from './collision';
import { HeightField } from './heightField';
import { createHome } from './home';
import { createLandmarks } from './landmarks';
import type { MapData } from './mapData';
import { createPalms } from './palms';
import { RoadGraph } from './roadGraph';
import { RoadMask } from './roadMask';
import { createScatter } from './scatter';
import { Birds } from './birds';
import { createPitch } from './pitch';
import { createRooms } from './rooms';
import { doorway, infront, nearestWall } from './rooms/doors';
import { createRamps } from './ramps';
import { createSpecials, roadside } from './specials';
import { VIEW } from './reach';
import { Aircraft } from './aircraft';
import { Footing } from './footing';
import { freeze } from './still';
import { createGroundPatches, createRoads, createTerrain } from './terrain';
import { createThings } from './things';
import { createPavements } from './town/streets';
import { Weathering } from './weather';

export const PLACE_NAMES: Record<PlaceId, string> = { home: 'السكن', lecture: 'قاعة المحاضرات', gate: 'بوابة الجامعة', karak: 'كرك ٧٧', fuel: 'المحطة والورشة', castle: 'حصن بيت الرديدة', falaj: 'فلج الخطمين', mud: 'حارة السيباني', bus: 'محطة باصات الجبل', council: 'المجلس العام', mountain: 'طريق الجبل الأخضر', pitch: 'ملعب العروبة' };
const PLACE_HINTS: Record<Exclude<PlaceId, 'home' | 'mountain'>, readonly [number, number]> = { lecture: [-336, 88], gate: [-385, -53], karak: [-1015, -1130], fuel: [-717, -526], castle: [-1000, -1376], falaj: [-912, -1180], mud: [-236, -1318], bus: [-1351, -1068], council: [-303, -201], pitch: [-190, -360] };

const HOSTEL_SEEN = 600;

export function createWorld(map: MapData, scene: THREE.Scene) {
  const field = new HeightField(map.near), collision = new CollisionWorld(), graph = new RoadGraph(map.roads);
  const buildings = createBuildings(map.buildings, map.plots, field, collision), landmarks = createLandmarks(map, field, collision, graph), home = createHome(field, collision, graph), palms = createPalms(map.palms, field, collision), pavements = createPavements(map.kerbs, field);
  const parts = [createTerrain(map), createRoads(map, field), createGroundPatches(map, field), createPitch(field, collision), createRamps(field), buildings.group, landmarks.group, home.group, palms.group, pavements.group];
  const jebelRoad = map.roads.filter((r) => r.n?.includes('Jabal al Akhdar') || r.n?.includes('الجبل الأخضر')).flatMap((r) => r.p).sort((a, b) => a[1] - b[1])[0] ?? [-1100, -1700];
  const snapped = (x: number, z: number) => { const p = graph.snap(x, z); return [p.x, p.z] as const; };
  const hinted = Object.fromEntries(Object.entries(PLACE_HINTS).map(([id, [x, z]]) => [id, snapped(x, z)])) as Record<keyof typeof PLACE_HINTS, readonly [number, number]>;
  const places: Record<PlaceId, readonly [number, number]> = { ...hinted, home: home.carSpot, mountain: snapped(jebelRoad[0], jebelRoad[1] + 60) };
  // Doors to the three rooms: the hostel has its own, the shop's is in its side wall, the hall's in the nearest campus building.
  const shop = landmarks.sites.karak, [sx, sz] = shop.toWorld(5.03, -2), shopDoor = { x: sx, z: sz, facing: shop.yaw + Math.PI / 2 }, hallDoor = nearestWall(map.buildings.map((b) => b.p), PLACE_HINTS.lecture), [hx, hz] = home.at(2.7, 1.3);
  parts.push(doorway(shopDoor, 'الجلسة', '#5b3a22', '#b8371a', field), doorway(hallDoor, 'قاعة المحاضرات', '#5b3f2a', '#23395b', field));
  const rooms = createRooms(field, collision, { hostel: { x: hx, z: hz, heading: home.facing }, karak: infront(shopDoor), lecture: infront(hallDoor) });
  const scatter = createScatter(graph, field, collision, [...Object.values(places), home.spawn], map.plots, map.wadi, map.pitches); parts.push(scatter.group);
  const specials = createSpecials(map, field, collision, graph); parts.push(specials.group);
  const things = createThings(map, field, collision); parts.push(things.group);
  // Flags at the university, the council and the station, and the hostel's washing on its own roof.
  const { gate, fuel } = landmarks.sites, poles = [gate.toWorld(-15.5, 3.4), [-322, -230] as const, fuel.toWorld(-13.6, 4)], [lx, lz] = home.at(0, -2.8);
  for (const [x, z] of poles) collision.addCircle(x, z, 0.12);
  const cloth = createCloth(field, poles, { x: lx, z: lz, y: home.group.position.y + 3.16, turn: home.facing, length: 6.6 }); parts.push(cloth.group);
  for (const part of parts) { scene.add(part); freeze(part); }
  for (const room of Object.values(rooms)) scene.add(room.group);
  // From across town the hostel is a wall among walls. Its lamps stay: a changed number of lights rebuilds every shader.
  const hostel = home.group.children.filter((c) => { let lit = false; c.traverse((o) => { lit ||= (o as THREE.Light).isLight === true; }); return !lit; });
  const prizeSpot = roadside('muscle', [home.carSpot[0] + 7, home.carSpot[1]], graph, collision, map, [[...home.carSpot]]);
  const weathering = new Weathering(map, field); scene.add(weathering.group);
  const birds = new Birds(field); scene.add(birds.group); const aircraft = new Aircraft(); scene.add(aircraft.group);
  /** Nearest free standing room to a wished-for spot. */
  const free = (x: number, z: number, r = 0.6): [number, number] => { let p = { x, z }; for (let i = 0; i < 6; i++) { const c = collision.resolve(p.x, p.z, r); if (!c.hit) break; p = { x: c.x + c.nx * 0.3, z: c.z + c.nz * 0.3 }; } return [p.x, p.z]; };
  const loose = [...buildings.loose, ...landmarks.loose, ...things.loose];
  return { seats: [...loose.filter((l) => l.seat), ...landmarks.sites.karak.seats], map, field, collision, graph, home, landmarks, places, rooms, /** Everything that disappears while he is inside. */ town: [...parts, weathering.group, birds.group, aircraft.group] as THREE.Object3D[], prizeSpot, free, weathering, birds, aircraft, footing: new Footing(field, map.kerbs), tarmac: new RoadMask(map.roads), parked: [...buildings.parked, ...landmarks.parked, ...specials.parked], loose,
    /** Swaps detail levels and hides small things that are too far away to see. */
    focus(x: number, z: number) { const near = Math.hypot(x - home.spawn[0], z - home.spawn[1]) < HOSTEL_SEEN * VIEW.reach; for (const c of hostel) c.visible = near; palms.update(x, z); scatter.update(x, z); buildings.update(x, z); pavements.update(x, z); landmarks.update(x, z); specials.update(x, z); things.update(x, z); cloth.update(x, z); },
    setNight(n: number) { buildings.setNight(n); landmarks.setNight(n); home.setNight(n); } };
}
export type GameWorld = ReturnType<typeof createWorld>;
