import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BORROWED, PATCHED, roadSpec } from '../src/game/driving';
import { Knockables } from '../src/game/knock';
import { CollisionWorld } from '../src/world/collision';
import { swarm, type Loose } from '../src/world/instances';
import { RoadMask } from '../src/world/roadMask';
import { map } from './helpers';

describe('road grip', () => {
  it('leaves a healthy car on tarmac unchanged', () => expect(roadSpec(BORROWED.saloon, 'saloon', true, 0)).toEqual(BORROWED.saloon));
  it('slows a saloon on sand more than an SUV', () => {
    const lost = (kind: 'saloon' | 'suv') => roadSpec(BORROWED[kind], kind, false, 0).topSpeed / BORROWED[kind].topSpeed;
    expect(lost('saloon')).toBeLessThan(lost('suv'));
  });
  it('does not slow a car with a few dents', () => expect(roadSpec(BORROWED.saloon, 'saloon', true, PATCHED)).toEqual(BORROWED.saloon));
  it('weakens a wreck but leaves it fit to finish a mission', () => {
    const power = roadSpec(BORROWED.van, 'van', true, 100).power / BORROWED.van.power;
    expect(power).toBeLessThan(1); expect(power).toBeGreaterThan(0.8);
  });
});

describe('road mask', () => {
  const mask = new RoadMask(map.roads), road = map.roads.find((r) => r.k === 'primary' && r.d)!;
  it('knows the middle of a main road is tarmac', () => { for (const [x, z] of road.p) expect(mask.has(x, z)).toBe(true); });
  it('knows a far mountain side is not', () => expect(mask.has(1e5, 1e5)).toBe(false));
});

describe('things that move away', () => {
  it('stops a removed solid from blocking', () => {
    const world = new CollisionWorld(), box = world.addBox(0, 0, 2, 4, 0);
    expect(world.resolve(0, 0, 0.5).hit).toBe(true); world.remove(box); expect(world.resolve(0, 0, 0.5).hit).toBe(false);
  });
  it('sends a bin flying once and lets it come to rest', () => {
    const geometry = new THREE.BoxGeometry(), material = new THREE.MeshBasicMaterial(), place = new THREE.Matrix4().makeTranslation(5, 0, 5), copies = swarm(geometry, material, [place], 100);
    const bin: Loose = { x: 5, z: 5, r: 0.4, geometry, material, place, hide: () => copies.hide(0) }, props = new Knockables([bin], () => 0);
    expect(props.hit(5, 4.4, 1, 0, 12)).toHaveLength(1); expect(props.hit(5, 4.4, 1, 0, 12)).toHaveLength(0);
    for (let i = 0; i < 600; i++) props.update(1 / 60);
    const mesh = props.group.children[0]; expect(mesh.position.z).toBeGreaterThan(6); expect(mesh.position.y).toBeCloseTo(0.25, 1);
  });
});
