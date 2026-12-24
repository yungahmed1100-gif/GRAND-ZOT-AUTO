import * as THREE from 'three';
import { beforeEach, describe, expect, test } from 'vitest';
import { Knockables } from '../src/game/knock';
import { Physics } from '../src/physics/engine';
import { CollisionWorld } from '../src/world/collision';
import { HeightField } from '../src/world/heightField';
import type { Loose } from '../src/world/instances';

const flat = () => new HeightField({ x0: -200, z0: -200, cell: 5, nx: 81, nz: 81, h: new Array(81 * 81).fill(0) } as never), box = new THREE.BoxGeometry(0.6, 0.8, 0.6).translate(0, 0.4, 0), material = new THREE.MeshBasicMaterial();
const thing = (x: number, z: number, more: Partial<Loose> = {}): Loose => ({ x, z, r: 0.4, geometry: box, material, place: new THREE.Matrix4().setPosition(x, 0, z), hide: () => {}, ...more });
let solids: CollisionWorld, physics: Physics;
beforeEach(async () => { solids = new CollisionWorld(); physics = (await Physics.load(flat(), solids))!; });
const run = (props: Knockables, seconds: number) => { for (let i = 0; i < seconds * 60; i++) { physics.step(1 / 60, 0, 0, []); props.update(1 / 60); } };
const make = (things: Loose[]) => { const props = new Knockables(things, () => 0); props.physics = physics; return props; };

describe('real physics', () => {
  test('a bin flies, lands on the road and falls asleep, freeing its body', () => {
    const props = make([thing(0, 3)]); props.hit(0, 2.4, 1, 0, 10); expect(physics.awake).toBe(1); run(props, 15);
    const { position } = props.group.children[0]; expect(position.z).toBeGreaterThan(4); expect(position.y).toBeGreaterThan(-0.3); expect(position.y).toBeLessThan(1); expect(physics.awake).toBe(0);
  });
  test('a wall stops it', () => { solids.addBox(0, 8, 20, 0.4, 0); const props = make([thing(0, 3)]); props.hit(0, 2.4, 1, 0, 14); run(props, 6); expect(props.group.children[0].position.z).toBeLessThan(8); });
  test('a lamp post stands firm against a slow car and lies down after a fast one', () => {
    const pole = new THREE.CylinderGeometry(0.1, 0.1, 9).translate(0, 4.5, 0), solid = solids.addCircle(0, 3, 0.2), props = make([thing(0, 3, { geometry: pole, shape: 'pole', firm: 11, mass: 110, solid })]);
    expect(props.hit(0, 2.4, 1, 0, 8)).toHaveLength(0); expect(solid.gone).toBeFalsy();
    expect(props.hit(0, 2.4, 1, 0, 15)).toHaveLength(1); expect(solid.gone).toBe(true); run(props, 8);
    expect(Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(props.group.children[0].quaternion).y)).toBeLessThan(0.2);
  });
  test('a place can be tidied: what was knocked over stands again and can be hit again', () => {
    let shown = 0; const props = make([thing(0, 3, { show: () => { shown++; } }), thing(40, 3, { show: () => { shown++; } })]); props.hit(0, 2.4, 1, 0, 10); props.hit(40, 2.4, 1, 0, 10); run(props, 3); props.restore(0, 3, 10);
    expect(shown).toBe(1); expect(props.group.children).toHaveLength(1); expect(props.hit(0, 2.4, 1, 0, 10)).toHaveLength(1); expect(props.hit(40, 2.4, 1, 0, 10)).toHaveLength(0);
  });
  test('never simulates more than its limit', () => { const props = make(Array.from({ length: 90 }, (_, i) => thing((i % 10) * 0.7, Math.floor(i / 10) * 0.7))); for (let i = 0; i < 90; i++) props.hit((i % 10) * 0.7, Math.floor(i / 10) * 0.7, 0.5, 0, 9); expect(physics.awake).toBeLessThanOrEqual(36); expect(props.group.children.length).toBeLessThanOrEqual(70); });
  test('somebody on foot moves a light thing but not a lamp post', () => { const props = make([thing(0, 3, { mass: 8 }), thing(5, 3, { firm: 11 })]); expect(props.nudge(0, 2.5, 0, 2)).toBe(1); expect(props.nudge(5, 2.5, 0, 2)).toBe(0); });
});
