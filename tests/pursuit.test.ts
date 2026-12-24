import { describe, expect, it } from 'vitest';
import { ROWDIES } from '../src/game/brawl';
import { RoadMask } from '../src/world/roadMask';
import { map } from './helpers';
import { hasLineOfSight, MAX_STARS, Pursuit, SIGHT, SIGHT_UNKNOWN, type Suspect } from '../src/entities/pursuit';

const cerato = {}, van = {}, at = (x: number, vehicle: object | null = cerato, speed = 20): Suspect => ({ x, z: 0, speed, vehicle });
const run = (p: Pursuit, seconds: number, seen: boolean, s: Suspect, near = 40) => { for (let t = 0; t < seconds; t += 0.1) { const e = p.update(0.1, seen, near, s); if (e) return { e, t }; } return null; };

describe('pursuit', () => {
  it('never goes above five stars', () => { const p = new Pursuit(); p.report(9, at(0)); expect(p.stars).toBe(MAX_STARS); });
  it('does not end while an officer can see him', () => { const p = new Pursuit(); p.report(2, at(0)); expect(run(p, 60, true, at(0))).toBeNull(); expect(p.searching).toBe(false); });
  it('ends after hiding, and takes longer with more stars', () => {
    const time = (stars: number) => { const p = new Pursuit(); p.report(stars, at(0)); return run(p, 90, false, at(0))!; };
    expect(time(1).e).toBe('escaped'); expect(time(5).t).toBeGreaterThan(time(1).t);
  });
  it('ends sooner outside the search area', () => { const time = (x: number) => { const p = new Pursuit(); p.report(2, at(0)); return run(p, 90, false, at(x))!.t; }; expect(time(500)).toBeLessThan(time(0)); });
  it('does not recognise him in another car or on foot', () => { const p = new Pursuit(); p.report(1, at(0)); expect(p.sightRange(at(0))).toBeGreaterThan(SIGHT); expect(p.sightRange(at(0, van))).toBe(SIGHT_UNKNOWN); expect(p.sightRange(at(0, null))).toBe(SIGHT_UNKNOWN); });
  it('fines him only when he is seen standing still next to a patrol', () => {
    const p = new Pursuit(); p.report(1, at(0)); expect(run(p, 5, true, at(0, cerato, 0), 5)?.e).toBe('busted');
    const q = new Pursuit(); q.report(1, at(0)); expect(run(q, 5, true, at(0, cerato, 15), 5)).toBeNull();
  });
  it('lets new paint end a search but not a chase in sight', () => { const p = new Pursuit(); p.report(3, at(0)); p.update(0.1, true, 30, at(0)); expect(p.forget()).toBe(false); run(p, 3, false, at(0)); expect(p.forget()).toBe(true); expect(p.stars).toBe(0); });
});
describe('troublemakers', () => {
  it('wait beside the road, never on it', () => { const mask = new RoadMask(map.roads); for (const r of ROWDIES) expect(mask.has(...r.near), r.id).toBe(false); });
});
describe('line of sight', () => {
  it('is broken by a wall in between', () => { const wall = (x: number) => x > 20 && x < 26; expect(hasLineOfSight(0, 0, 50, 0, wall)).toBe(false); expect(hasLineOfSight(0, 0, 15, 0, wall)).toBe(true); });
});
