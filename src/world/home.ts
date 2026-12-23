import * as THREE from 'three';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { bake } from './bake';
import { box, cylinder, sign, Site, standard } from './kit';
import type { RoadGraph } from './roadGraph';
import { blockWallTexture } from './textures';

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
  const block = blockWallTexture(), wallMat = (len: number) => { const t = block.clone(); t.repeat.set(len / 2, 1); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); };
  const white = standard('#f1efe9'), red = standard('#7d1620', { roughness: 0.55 }), wood = standard('#6b4a30'), leather = standard('#4a2c1f', { roughness: 0.45 }), turf = standard('#3f8f3a'), plastic = standard('#c4212b', { roughness: 0.4 });

  placed.wall(8.4, 3, 5.6, white, 0, -2.8);
  g.add(box(8.9, 0.16, 6.2, standard('#cfc9bd'), 0, 3, -2.8), box(1.25, 2.15, 0.12, red, 2.7 * E, 0, 0.05), box(0.7, 0.5, 0.1, standard('#5c554c'), -2.6 * E, 2.1, 0.05));
  g.add(sign('سكنات النازحون', 3.4, 0.75, '#7a1f3d', '#ffe9c9', 0.2, 2.45, 0.1));
  const pipe = cylinder(0.04, 0.04, 2.2, standard('#2b2b2b'), 1.6 * E, 0.6, 0.08, 6);
  g.add(pipe, box(2.6, 0.04, 1.2, turf, 2.7 * E, 0, 0.9));

  const sofa = new THREE.Group();
  sofa.add(box(2.7, 0.42, 0.9, leather, 0, 0.12, 0), box(2.7, 0.55, 0.25, leather, 0, 0.45, -0.38), box(0.28, 0.42, 0.9, leather, -1.3, 0.42, 0), box(0.28, 0.42, 0.9, leather, 1.3, 0.42, 0), box(2.7, 0.08, 0.94, standard('#c79a4b'), 0, 0.08, 0));
  sofa.position.set(-1.4 * E, 0, 0.95);
  g.add(sofa); placed.solid(-1.4 * E, 0.95, 2.8, 0.9, g.position.y + 1);
  const chair = new THREE.Group();
  chair.add(box(0.5, 0.06, 0.5, plastic, 0, 0.42, 0), box(0.5, 0.55, 0.06, plastic, 0, 0.45, -0.24));
  for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) chair.add(box(0.05, 0.42, 0.05, plastic, a, 0, b));
  chair.position.set(4.7 * E, 0, 0.8); chair.rotation.y = 0.3;
  g.add(chair, box(0.7, 0.55, 0.6, standard('#a07a4c'), -3.4 * E, 0, 0.7), box(0.6, 0.4, 0.5, standard('#8f6c42'), -3.9 * E, 0, 1.1));

  placed.wall(11, 2.1, 0.22, wallMat(11), 9.8 * E, -0.1);
  g.add(box(1.7, 2.3, 0.14, standard('#9b3a24', { metalness: 0.3 }), 7.4 * E, 0, 0.04));
  placed.wall(0.5, 2.5, 0.5, standard('#d9c9a4'), -4.6 * E, 0);
  placed.wall(12, 2.1, 0.22, wallMat(12), -10.9 * E, -0.1);
  placed.wall(0.45, 2.4, 0.45, standard('#c9b48c'), 18.8 * E, 0);
  for (let i = 0; i < 9; i++) g.add(box(0.06, 1.9, 0.06, standard('#3a2a24'), (15.9 + i * 0.32) * E, 0, 0));
  placed.wall(9, 3.6, 7, standard('#eee6d6'), -11 * E, -8); placed.wall(6, 3.2, 6, standard('#e3d6bf'), 8 * E, -9);
  // The second building beside the map pin, further east by the palm farm.
  placed.wall(9.5, 4, 8, standard('#f0e8d8'), 31 * E, -4.6);
  g.add(box(10, 0.18, 8.5, standard('#d6d0c4'), 31 * E, 4, -4.6), box(1.2, 2.2, 0.12, wood, 29 * E, 0, -0.55), box(1.4, 1.1, 0.1, standard('#34424b', { roughness: 0.2 }), 33 * E, 1.3, -0.58));
  // Across the road: a long pink block wall, a stone-clad gatepost and a brown metal gate.
  const across = setback * 2 - 1.5, pink = standard('#c9998a'), stone = standard('#a98463');
  placed.wall(27, 2.3, 0.3, pink, -9 * E, across); placed.wall(5.5, 2.6, 0.5, stone, 7.4 * E, across); placed.wall(8, 2.7, 0.16, standard('#5e3a28', { metalness: 0.2 }), 14.2 * E, across); placed.wall(0.7, 3, 0.7, stone, 18.6 * E, across);
  placed.wall(26, 2.2, 0.3, standard('#efe9df'), 33 * E, across + 0.5);
  bake(g);
  const bulb = new THREE.PointLight('#ffc47d', 0, 16, 1.6);
  bulb.position.set(0.6 * E, 2.8, 1.4);
  g.add(bulb, new THREE.Mesh(new THREE.SphereGeometry(0.09), new THREE.MeshBasicMaterial({ color: '#ffe0a8' })).translateX(0.6 * E).translateY(2.75).translateZ(0.3));

  const at = (east: number, front: number) => placed.toWorld(east * E, front);
  return { group: g, setNight: (n: number) => { bulb.intensity = n * 22; }, spawn: at(1, 3), carSpot: at(6.5, 5), carHeading: Math.PI / 2 - along, facing: placed.yaw, spots: [at(-1.4, 2.4), at(-3.4, 2.6), at(4.7, 2.2), at(0.6, 4.4), at(-5.4, 3)] };
}
export type Home = ReturnType<typeof createHome>;
