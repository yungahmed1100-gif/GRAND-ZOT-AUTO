import { clamp, dist, type Vec2 } from '../core/math';
import type { CarStyle } from '../entities/carModel';
import type { Car } from '../entities/car';
import { Chauffeur } from './chauffeur';
import type { Game } from './game';

/** Metres: nearer than this the driver looks in his mirror, further than this he is out of sight. */
export const TOO_CLOSE = 14, OUT_OF_SIGHT = 145;
const NOTICES = 7, FORGETS = 7, LOSES = 14, FINDS = 5, GRACE = 5, AHEAD = 42, THERE = 9, CAUGHT_UP = 70, WAITS_FROM = 85, WAITING_PACE = 0.65, CRUMB = 7;

/** What the driver in front suspects and how nearly he has got away, both from 0 to 1. */
export interface Cover { suspicion: number; lost: number }
export const HIDDEN: Cover = { suspicion: 0, lost: 0 };
/** One moment of following at this distance. */
export function follow(c: Cover, gap: number, dt: number): Cover {
  return { suspicion: clamp(c.suspicion + (gap < TOO_CLOSE ? dt / NOTICES : -dt / FORGETS), 0, 1), lost: clamp(c.lost + (gap > OUT_OF_SIGHT ? dt / LOSES : -dt / FINDS), 0, 1) };
}

/** A car to be followed without being noticed. */
export class Tail {
  private readonly driver: Chauffeur;
  private readonly goal: Vec2;
  /** Where he has driven, so the line on the map follows him and not the shortest way. */
  private readonly crumbs: Vec2[] = [];
  private clock = 0;
  private parked = false;
  /** Followed to the end: the car stays where it was parked until nobody looks. */
  done = false;
  cover = HIDDEN;
  constructor(private readonly g: Game, places: readonly Vec2[], private readonly pace: number, style: CarStyle) {
    const { graph } = g.world, line = graph.snap(g.player.x, g.player.z), start: Vec2 = [line.x, line.z], path = graph.through([start, ...places]); this.goal = path[path.length - 1];
    // He has just left: some way down the road already, and Haidozo pulls out behind him.
    let left = AHEAD, i = 1; while (i < path.length - 1 && dist(...path[i - 1], ...path[i]) < left) { left -= dist(...path[i - 1], ...path[i]); i++; }
    const [a, b] = [path[i - 1], path[i]], l = dist(...a, ...b) || 1, t = Math.min(1, left / l), heading = Math.atan2(b[0] - a[0], b[1] - a[1]), own = Math.atan2(path[1][0] - start[0], path[1][1] - start[1]);
    g.ride.state = { x: start[0], z: start[1], heading: own, vx: 0, vz: 0, steer: 0 }; g.chase.snap(...start, own);
    this.crumbs.push(start, ...path.slice(1, i)); this.driver = new Chauffeur(g, path.slice(i - 1), style, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, heading);
  }
  get car(): Car { return this.driver.car; }
  /** The way he took, from the point nearest to Haidozo on. */
  get trail(): Vec2[] {
    const { x, z } = this.g.player, { crumbs, car: { state } } = this, near = crumbs.reduce((best, c, i) => (dist(...c, x, z) < dist(...crumbs[best], x, z) ? i : best), 0);
    return [[x, z], ...crumbs.slice(near + 1), [state.x, state.z]];
  }
  get gap(): number { const { x, z } = this.car.state; return dist(x, z, this.g.player.x, this.g.player.z); }

  update(dt: number, night: number): 'arrived' | 'noticed' | 'lost' | null {
    const { gap, driver, car: { state: s } } = this; this.clock += dt;
    if (!this.parked && dist(s.x, s.z, ...this.goal) < THERE) { this.parked = true; driver.stop(); }
    // Nobody is lost for one red light: he dawdles a little when Haidozo falls behind.
    if (!this.parked) driver.drive(dt, this.pace, gap > WAITS_FROM * 1.35 ? WAITING_PACE / 2 : gap > WAITS_FROM ? WAITING_PACE : 1);
    if (dist(s.x, s.z, ...this.crumbs[this.crumbs.length - 1]) > CRUMB) this.crumbs.push([s.x, s.z]);
    this.car.place(dt, night, { lightsOn: true, braking: this.parked });
    if (this.done) return null;
    if (this.parked && gap < CAUGHT_UP) { this.done = true; return 'arrived'; }
    if (this.clock > GRACE) this.cover = follow(this.cover, gap, dt);
    return this.cover.suspicion >= 1 ? 'noticed' : this.cover.lost >= 1 ? 'lost' : null;
  }
  /** For the bar on the screen: whichever danger is nearer. */
  get meter(): { label: string; value: number } { const { suspicion, lost } = this.cover; return suspicion === 0 && lost === 0 ? { label: 'ما حس بشي', value: 0.03 } : suspicion >= lost ? { label: 'يطالع المراية!', value: suspicion } : { label: 'يضيع منك!', value: lost }; }
  end(): void { this.driver.end(); }
}
