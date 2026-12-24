import { describe, expect, it } from 'vitest';
import { OFFICER_RUN, stepsOut, turnsBack } from '../src/entities/officer';
import { billing, caughtBy, LIMIT_KMH, TOLERANCE_KMH } from '../src/game/speedCameras';
import { CollisionWorld } from '../src/world/collision';
import { HeightField } from '../src/world/heightField';
import { RADAR_GAP, radarSpots } from '../src/world/landmarks/radars';
import { onRoad } from '../src/world/landmarks/lamps';
import { map } from './helpers';

const car = {}, driver = (speed: number) => ({ x: 0, z: 0, speed, vehicle: car }), walker = (speed: number) => ({ x: 0, z: 0, speed, vehicle: null });

describe('officers on foot', () => {
  it('get out only from a standing car beside somebody who stopped', () => { expect(stepsOut(0, 8, driver(0))).toBe(true); expect(stepsOut(5, 8, driver(0))).toBe(false); expect(stepsOut(0, 8, driver(12))).toBe(false); expect(stepsOut(0, 40, driver(0))).toBe(false); });
  it('run after a man on foot but let him get away', () => { expect(stepsOut(0, 12, walker(6))).toBe(true); expect(OFFICER_RUN).toBeLessThan(6.2); expect(turnsBack(50, walker(6))).toBe(true); });
  it('go back to the car when he drives off', () => { expect(turnsBack(5, driver(9))).toBe(true); expect(turnsBack(5, driver(0))).toBe(false); });
});

describe('speed cameras', () => {
  const radars = radarSpots(map, new HeightField(map.near), new CollisionWorld()), [r] = radars;
  it('stand beside the main road, off the tarmac and well apart', () => {
    expect(radars.length).toBeGreaterThan(5);
    for (const a of radars) { expect(onRoad(map, a.x, a.z, 0.5)).toBe(false); expect(onRoad(map, a.x, a.z, 6)).toBe(true); for (const o of radars) if (o !== a) expect(Math.hypot(a.x - o.x, a.z - o.z)).toBeGreaterThanOrEqual(RADAR_GAP); }
  });
  it('flash only above the limit, and not twice in a row', () => { expect(LIMIT_KMH).toBeLessThan(TOLERANCE_KMH); expect(caughtBy(radars, [], r.x + 5, r.z, 85)).toBe(-1); expect(caughtBy(radars, [], r.x + 5, r.z, 100)).toBe(0); expect(caughtBy(radars, [9], r.x + 5, r.z, 100)).toBe(-1); expect(caughtBy(radars, [], r.x + 200, r.z, 100)).toBe(-1); });
  it('stop working once knocked over', () => { expect(caughtBy([{ ...r, working: false }], [], r.x + 5, r.z, 100)).toBe(-1); });
  it('never fine him for a borrowed car, during a mission or without money', () => { expect(billing({ borrowed: false, busy: false, money: 9 })).toBe('pays'); expect(billing({ borrowed: true, busy: false, money: 9 })).toBe('owner'); expect(billing({ borrowed: false, busy: true, money: 9 })).toBe('later'); expect(billing({ borrowed: false, busy: false, money: 0 })).toBe('broke'); });
});
