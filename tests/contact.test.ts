import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Jostle } from '../src/game/jostle';
import { stillParts, tooFar } from '../src/game/mirrors';
import { CollisionWorld } from '../src/world/collision';
import { Site } from '../src/world/kit';
import type { HeightField } from '../src/world/heightField';
import { RoomBuilder } from '../src/world/rooms/room';

const field = { at: () => 0, addFloor: () => {} } as unknown as HeightField;
const box = () => [[new THREE.BoxGeometry(1, 0.46, 1).translate(0, 0.23, 0), '#ffffff']] as const;

describe('furniture', () => {
  it('without a known top cannot be stood on, nor walked through from above', () => {
    const world = new CollisionWorld(), room = new RoomBuilder(0, 8, 8, 3, field, world), { x, z } = room.site;
    room.add(box(), 0, 0, 0, { block: [1, 1] });
    expect(world.topAt(x, z, 2)).toBe(-Infinity);
    const out = world.resolve(x + 0.1, z, 0.3, 2); expect(Math.abs(out.x - x)).toBeGreaterThan(0.5);
  });
  it('with a known top can be stood on at exactly that height', () => {
    const world = new CollisionWorld(), room = new RoomBuilder(0, 8, 8, 3, field, world); room.add(box(), 0, 0, 0, { block: [1, 1], top: 0.46 });
    expect(world.topAt(room.site.x, room.site.z, 2)).toBeCloseTo(0.46);
  });
  it('outside keeps its flat walls', () => { const world = new CollisionWorld(); new Site(0, 0, 0, field, world).solid(0, 0, 2, 2, 1); expect(world.topAt(0, 0, 2)).toBe(1); });
});

it('nobody keeps staring at a spot he has left', () => {
  const body = () => ({ root: Object.assign(new THREE.Object3D(), { visible: true }), gaze: undefined as unknown, balance: { push() {} } });
  const npc = { id: 'a', x: 2, z: 0, heading: 0, body: body() }, him = { x: 0, z: 0, heading: 0, speed: 0, lift: 0, body: body() };
  const jostle = new Jostle({ npcs: new Map([['a', npc]]) } as never, new CollisionWorld(), {} as never, () => {});
  jostle.update(0.02, him as never, him as never); expect(npc.body.gaze).toBeDefined(); expect(him.body.gaze).toBeDefined();
  jostle.update(0.02, him as never, null); expect(npc.body.gaze).toBeUndefined(); expect(him.body.gaze).toBeUndefined();
});

it('a mirror leaves out what stands too far away, but never what reaches close', () => {
  const at = (x: number, size: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(size, 1, size)); m.position.x = x; return m; };
  const g = new THREE.Group().add(at(10, 2), at(200, 2), at(200, 400)); g.updateMatrixWorld(true);
  expect(tooFar(stillParts([g]), 0, 0)).toEqual([g.children[1]]);
});
