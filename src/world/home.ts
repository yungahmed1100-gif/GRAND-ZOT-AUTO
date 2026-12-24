import * as THREE from 'three';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { createRng } from '../core/math';
import { parkedCar } from '../entities/carModel';
import { bake } from './bake';
import { box, cylinder, sign, Site, standard } from './kit';
import { barredWindow, carton, plasticChair, prop, steelGate } from './props';
import type { RoadGraph } from './roadGraph';
import { surface } from './surfaces';
import { ACACIA, leafMaterial, treeGeometry } from './town/trees';

/**
 * Haidozo's place, modelled by hand from street-level views of the real frontage:
 * cinderblock wall, white one-storey room, dark red door, turf mat, old sofa, red chair.
 * Local frame: +z faces the road, +x runs east along it.
 */
export function createHome(field: HeightField, world: CollisionWorld, graph: RoadGraph) {
  const road = graph.snap(-24, -10), site = new Site(road.x, road.z, 0, field, world);
  const along = Math.atan2(50 + 28, 104 + 53), dx = Math.cos(along), dz = Math.sin(along), setback = 11.5;
  const placed = new Site(site.x - dz * setback, site.z + dx * setback, Math.PI - along, field, world), g = placed.group;
  // With yaw = PI - along, local +z points at the road and local +x points west.
  const E = -1;
  const block = surface('block', '#ffffff', 2.4), plaster = (tint: string) => surface('plaster', tint, 2.6);
  const white = plaster('#ffffff'), leather = standard('#4a2c1f', { roughness: 0.45 }), turf = standard('#3f8f3a');

  const at3 = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; return o; };
  /** Scanned pieces keep their own textures and normals, so they are added after baking. */
  const loose: THREE.Object3D[] = [];
  placed.wall(8.4, 3, 5.6, white, 0, -2.8);
  g.add(box(8.9, 0.16, 6.2, plaster('#cfc9bd'), 0, 3, -2.8), at3(steelGate(1.15, 2.1, '#7d1620'), 2.7 * E, 0, 0.06), at3(barredWindow(0.95, 0.75), -2.7 * E, 1.55, 0));
  g.add(sign('سكنات النازحون', 3.4, 0.75, '#7a1f3d', '#ffe9c9', 0.2, 2.45, 0.1));
  const pipe = cylinder(0.04, 0.04, 2.2, standard('#2b2b2b'), 1.6 * E, 0.6, 0.08, 6);
  g.add(pipe, box(2.6, 0.04, 1.2, turf, 2.7 * E, 0, 0.9));

  const scanned = prop('sofa');
  if (scanned) { const m = new THREE.Mesh(scanned.geometry, scanned.material); m.scale.set(1.5, 1.12, 1.15); m.castShadow = m.receiveShadow = true; loose.push(at3(m, -1.4 * E, 0, 0.75)); }
  else g.add(box(2.4, 0.42, 0.9, leather, -1.4 * E, 0, 0.75), box(2.4, 0.9, 0.25, leather, -1.4 * E, 0, 0.4));
  placed.solid(-1.4 * E, 0.75, 2.4, 0.9, g.position.y + 1);
  g.add(at3(plasticChair('#c4212b'), 4.7 * E, 0, 0.9, 0.3), at3(plasticChair('#e9e6dd'), 5.6 * E, 0, 1.3, -0.5), at3(carton(0.7, 0.55, 0.6), -3.4 * E, 0, 0.6, 0.12), at3(carton(0.6, 0.4, 0.5), -3.95 * E, 0, 1.0, -0.3), at3(carton(0.45, 0.32, 0.4), -3.38 * E, 0.55, 0.58, 0.5));

  placed.wall(11, 2.1, 0.22, block, 9.8 * E, -0.1);
  g.add(at3(steelGate(1.7, 2.25, '#8a2f20'), 7.4 * E, 0, 0.14));
  placed.wall(0.5, 2.5, 0.5, plaster('#d9c9a4'), -4.6 * E, 0);
  placed.wall(12, 2.1, 0.22, block, -10.9 * E, -0.1);
  placed.wall(0.45, 2.4, 0.45, plaster('#c9b48c'), 18.8 * E, 0);
  for (let i = 0; i < 9; i++) g.add(box(0.06, 1.9, 0.06, standard('#3a2a24'), (15.9 + i * 0.32) * E, 0, 0));
  placed.wall(9, 3.6, 7, plaster('#eee6d6'), -11 * E, -8); placed.wall(6, 3.2, 6, plaster('#e3d6bf'), 8 * E, -9);
  // The second building beside the map pin, further east by the palm farm.
  placed.wall(9.5, 4, 8, plaster('#f0e8d8'), 31 * E, -4.6);
  g.add(box(10, 0.18, 8.5, plaster('#d6d0c4'), 31 * E, 4, -4.6), at3(steelGate(1.2, 2.15, '#5b4630'), 29 * E, 0, -0.52), at3(barredWindow(1.4, 1.1), 33 * E, 1.2, -0.6));
  // Across the road: a long pink block wall, a stone-clad gatepost and a brown metal gate.
  const across = setback * 2 - 1.5, pink = plaster('#e8b3a2'), stone = surface('block', '#f0cfa6', 1.7);
  placed.wall(27, 2.3, 0.3, pink, -9 * E, across); placed.wall(5.5, 2.6, 0.5, stone, 7.4 * E, across); placed.solid(14.2 * E, across, 8, 0.16, g.position.y + 2.7); g.add(at3(steelGate(7.7, 2.6, '#5e3a28', 4, true), 14.2 * E, -0.1, across, Math.PI)); placed.wall(0.7, 3, 0.7, stone, 18.6 * E, across);
  placed.wall(26, 2.2, 0.3, plaster('#efe9df'), 33 * E, across + 0.5);
  // Street View details: pilasters along the pink wall, a brushwood shade on top of it, and rubble by the barred gate.
  for (let i = 0; i <= 6; i++) g.add(box(0.42, 2.45, 0.46, pink, (-22.3 + i * 4.43) * E, -0.05, across));
  g.add(box(27.2, 0.08, 0.44, plaster('#dfa593'), -9 * E, 2.3, across));
  const twig = [standard('#7b6142'), standard('#5f4a33'), standard('#94795a')], rnd = createRng(31);
  for (let i = 0; i < 90; i++) { const stick = cylinder(0.012, 0.02, 1.5 + rnd() * 0.9, twig[i % 3], (-20 + rnd() * 9) * E, 0, across - 0.2 + rnd() * 0.5, 5); stick.position.y = 2.36 + rnd() * 0.22; stick.rotation.set((rnd() - 0.5) * 0.16 + Math.PI / 2, 0, rnd() * 3); g.add(stick); }
  bake(g); g.add(...loose, ...streetLife(placed, field, E, across));
  const bulb = new THREE.PointLight('#ffc47d', 0, 16, 1.6);
  bulb.position.set(0.6 * E, 2.8, 1.4);
  g.add(bulb, new THREE.Mesh(new THREE.SphereGeometry(0.09), new THREE.MeshBasicMaterial({ color: '#ffe0a8' })).translateX(0.6 * E).translateY(2.75).translateZ(0.3));

  const at = (east: number, front: number) => placed.toWorld(east * E, front);
  return { group: g, setNight: (n: number) => { bulb.intensity = n * 22; },
    /** The lamp over the door follows a talk elsewhere in the dark, so that no light is ever added. Null puts it back. */
    lend: (to: { x: number; y: number; z: number } | null, n = 0) => { if (to) { g.worldToLocal(bulb.position.set(to.x, to.y, to.z)); bulb.intensity = n * 7; } else bulb.position.set(0.6 * E, 2.8, 1.4); bulb.updateMatrixWorld(true); }, spawn: at(1, 3), carSpot: at(6.5, 5), carHeading: Math.PI / 2 - along, facing: placed.yaw, at, spots: [at(-1.4, 2.4), at(-3.4, 2.6), at(4.7, 2.2), at(0.6, 4.4), at(-5.4, 3)] };
}

/** Loose things along the house street: a thorny tree, a second one across the road, rubble, and cars on the gravel. */
function streetLife(site: Site, field: HeightField, E: number, across: number) {
  const out: THREE.Object3D[] = [], base = site.group.position.y, put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, z: number, turn: number, size = 1) => {
    const [a, b] = site.toWorld(x, z), m = new THREE.Mesh(geometry, material); m.position.set(x, field.at(a, b) - base, z); m.rotation.y = turn; m.scale.setScalar(size); m.castShadow = m.receiveShadow = true; out.push(m);
  };
  const tree = treeGeometry(ACACIA), leaf = leafMaterial(), bark = standard('#6b5a48');
  for (const [x, z, size, turn] of [[21.5, 1.6, 1, 0.4], [24.5, across + 3.5, 1.15, 2], [-23, -4, 0.9, 1]] as const) { put(tree.crown, leaf, x * E, z, turn, size); put(tree.trunk, bark, x * E, z, turn, size); site.pillar(x * E, z, 0.3); }
  const heap = prop('boulder'); if (heap) for (let i = 0; i < 7; i++) put(heap.geometry, heap.material, (13.6 + (i % 4) * 0.8) * E, 1 + Math.floor(i / 4) * 0.8, i * 1.9, 0.55 - (i % 3) * 0.13);
  const paint = (tint: string) => new THREE.MeshPhysicalMaterial({ color: tint, metalness: 0.25, roughness: 0.4, clearcoat: 1 }), fittings = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 });
  for (const [kind, tint, x, z, turn] of [['pickup', '#eceae3', -13.5, 2.6, Math.PI / 2 + 0.06], ['suv', '#5b5f61', -20.5, across - 2.6, -Math.PI / 2]] as const) {
    const car = parkedCar(kind); if (!car) continue;
    put(car.paint, paint(tint), x * E, z, turn); put(car.rest, fittings, x * E, z, turn); site.solid(x * E, z, 4.9, 1.95, base + 1.6);
  }
  return out;
}
export type Home = ReturnType<typeof createHome>;
