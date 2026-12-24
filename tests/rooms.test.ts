import { describe, expect, it } from 'vitest';
import { CLASS_QUESTIONS, questionFor } from '../src/game/classroom';
import { MissionRunner } from '../src/game/missionRunner';
import type { Mission } from '../src/game/missions';
import { HeightField } from '../src/world/heightField';
import { infront, nearestWall } from '../src/world/rooms/doors';
import { map } from './helpers';

const OUTSIDE = 3000;
describe('rooms', () => {
  it('has a level floor far away from the map and leaves the town as it was', () => {
    const plain = new HeightField(map.near), field = new HeightField(map.near); field.addFloor({ x: OUTSIDE, z: 0, half: 10, y: 5, ceiling: 8 });
    expect(field.at(OUTSIDE + 3, -4)).toBe(5); expect(field.slope(OUTSIDE, 0).map(Math.abs)).toEqual([0, 0]); expect(field.contains(OUTSIDE, 0, 25)).toBe(true); expect(field.roof(OUTSIDE, 0)).toBe(8);
    expect(field.contains(OUTSIDE + 40, 0, 25)).toBe(false); expect(field.roof(0, 0)).toBe(Infinity); for (const [x, z] of [[0, 0], [-1015, -1130], [-336, 88]]) expect(field.at(x, z)).toBe(plain.at(x, z));
  });
  it('puts a door on the side of the wall that faces the visitor', () => {
    const wall = nearestWall([[[0, 0], [10, 0], [10, -8], [0, -8]]], [4, 5]), spot = infront(wall);
    expect(wall.x).toBeCloseTo(4); expect(wall.z).toBeCloseTo(0); expect(spot.z).toBeGreaterThan(1); expect(Math.cos(spot.heading)).toBeCloseTo(1);
  });
  it('finishes an enter step only in the right room', () => {
    let done = false; const runner = new MissionRunner({ onStep: () => undefined, onComplete: () => { done = true; }, onFail: () => undefined, onVisit: () => undefined }), at = { x: 0, z: 0, at: () => [0, 0] as const };
    runner.start({ id: 't', title: '', from: 'tannah', brief: '', reward: {}, steps: [{ type: 'enter', room: 'karak', text: '' }] } satisfies Mission);
    runner.happened({ type: 'enter', room: 'hostel' }, at); expect(done).toBe(false); runner.happened({ type: 'enter', room: 'karak' }, at); expect(done).toBe(true);
  });
  it('asks a proper question every day', () => {
    for (const q of CLASS_QUESTIONS) { expect(q.options.length).toBe(3); expect(q.options[q.answer]).toBeTruthy(); expect(new Set(q.options).size).toBe(3); }
    expect(questionFor(1)).not.toBe(questionFor(2));
  });
});
