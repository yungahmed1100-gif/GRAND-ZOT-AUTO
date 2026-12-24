import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../src/world/collision';
import { HeightField } from '../src/world/heightField';
import { onRoad } from '../src/world/landmarks/lamps';
import type { MapData } from '../src/world/mapData';
import { MEET, createThings } from '../src/world/things';
import { Knockables } from '../src/game/knock';
import { GOAT_FOOD } from '../src/game/hands';
import { THINGS } from '../src/world/things/shapes';

const map = JSON.parse(readFileSync('public/map.json', 'utf8')) as MapData, field = new HeightField(map.near), things = createThings(map, field, new CollisionWorld());

describe('things people leave outside', () => {
  it('stand in the same places on every run', () => {
    const again = createThings(map, field, new CollisionWorld());
    expect(again.loose.map((l) => [l.name, l.x, l.z])).toEqual(things.loose.map((l) => [l.name, l.x, l.z]));
  });
  it('never stand on a road', () => { expect(things.loose.filter((l) => onRoad(map, l.x, l.z, 0.3))).toHaveLength(0); });
  it('include every kind, each with a name', () => { expect(new Set(things.loose.map((l) => l.name))).toEqual(new Set(Object.values(THINGS).map((t) => t.name))); });
  it('furnish the meet-up beside the pitch', () => { expect(things.loose.filter((l) => Math.hypot(l.x - MEET[0], l.z - MEET[1]) < 8).length).toBeGreaterThan(20); });
  it('offer goats only things that exist', () => { const names = new Set<string>(Object.values(THINGS).map((t) => t.name)); expect(GOAT_FOOD.filter((n) => !names.has(n))).toEqual([]); });
});

describe('picking things up', () => {
  const chair = things.loose.find((l) => l.name === 'كرسي')!, make = () => new Knockables(things.loose, () => 0);
  it('takes the nearest thing once and gives it back when thrown', () => {
    const props = make(), got = props.pick(chair.x, chair.z, 0.2)!;
    expect(got.thing.name).toBe('كرسي'); expect(props.closest(chair.x, chair.z, 0.05)).toBeNull();
    got.mesh.position.set(5000, 0, 5000); props.release(got.mesh, got.thing, new THREE.Vector3(), new THREE.Vector3());
    expect(props.closest(5000, 5000, 1)?.name).toBe('كرسي');
  });
  it('lets nobody sit on a chair that has been knocked over', () => {
    const props = make(), got = props.pick(chair.x, chair.z, 0.2)!; got.mesh.position.set(5000, 0, 5000); props.release(got.mesh, got.thing, new THREE.Vector3(), new THREE.Vector3());
    expect(props.closest(5000, 5000, 1, true)).toBeNull(); expect(props.closest(5000, 5000, 1)?.seat).toBeUndefined();
  });
});
