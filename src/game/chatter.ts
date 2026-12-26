import { CarTalk, type Jolt, type Ride, type Saying } from './carTalk';
import { NAMES, type HomieId, type SpeakerId } from './cast';
import type { Game } from './game';
import { MISSIONS } from './missions';
import { BUMPED, crashShouts, FRIENDS_BUMPED, Memory, recentOf, REMARKS, STREET, type Facts, type StreetRemark } from './reactions';
import { finished } from './tales';

/** Seconds at the end of a time limit in which nobody jokes; metres at which a stranger can be heard. */
const LAST_SECONDS = 20, IN_EARSHOT = 22, SHOUT_TIME = 3.4, SHOUT_REST = 14, FAST = 118, FAST_REST = 45, CRASH = 5, RAINY = 0.15, DIRTY = 0.5;

/** Everything people say without being asked: friends, strangers and passengers. */
export class Chatter {
  private readonly memory = new Memory();
  private readonly car = new CarTalk();
  private shout: { who?: string; text: string; left: number } | null = null;
  private shoutRest = 0;
  private fastRest = 0;
  constructor(private readonly g: Game) {}

  private facts(): Facts {
    const { g } = this, s = g.state;
    return { last: MISSIONS[s.mission - 1]?.id ?? null, plot: s.plot, tales: finished(s), recent: recentOf(s), raining: g.air.rain > RAINY, hour: s.hour, stars: g.police.stars, dents: g.ride.damage, dirty: g.ride.dirt > DIRTY, debt: s.debt, money: s.money, gpa: s.gpa };
  }
  /** What a friend says when he stops for a chat. */
  friend(id: HomieId): string { return this.memory.choose(id, REMARKS[id], this.facts())!.text; }
  /** What a stranger noticed about him, if anything. */
  stranger(): StreetRemark | null { return this.memory.choose('street', STREET, this.facts()); }

  private ride(): Ride {
    const { g } = this, { mission, step, timeLeft } = g.runner, aboard = g.inCar && !g.driving.borrowed && !g.awaitingPickup ? mission?.passengers ?? [] : [];
    return { aboard, mission: mission?.id ?? null, hush: !g.inCar || g.quiet || g.police.stars > 0 || step?.type === 'chase' || step?.type === 'tail' || step?.type === 'race' || step?.type === 'drift' || (timeLeft !== null && timeLeft < LAST_SECONDS) || step?.type === 'goto' && step.careful === 'نومة طناح' };
  }
  jolt(what: Jolt): void { this.car.jolt(what, this.ride()); }
  /** A crash: a passenger has an opinion, or else somebody on the pavement. */
  crashed(force: number, x: number, z: number): void {
    if (force < CRASH) return; this.jolt('crash'); if (this.car.now || this.shoutRest > 0 || !this.g.people.within(x, z, IN_EARSHOT)) return;
    const line = this.memory.choose('crash', crashShouts, this.facts()); if (line) { this.shout = { text: line.text, left: SHOUT_TIME }; this.shoutRest = SHOUT_REST; }
  }
  /** Somebody he ran into on foot. */
  bumped(id: string): void {
    const own = (FRIENDS_BUMPED as Record<string, string | undefined>)[id]; if (this.shoutRest > 0 || this.g.quiet) return;
    const text = own ?? this.memory.choose('bump', BUMPED, this.facts())?.text; if (text) { this.shout = { who: own ? NAMES[id as SpeakerId] : undefined, text, left: SHOUT_TIME }; this.shoutRest = own ? SHOUT_REST : SHOUT_TIME; }
  }
  update(dt: number): void {
    this.shoutRest = Math.max(0, this.shoutRest - dt); this.fastRest = Math.max(0, this.fastRest - dt); if (this.shout && (this.shout.left -= dt) <= 0) this.shout = null;
    if (this.g.inCar && this.g.ride.kmh > FAST && this.fastRest === 0) { this.fastRest = FAST_REST; this.jolt('fast'); }
    this.car.update(dt, this.ride());
  }
  /** The words on screen. */
  get caption(): { who: string; text: string } | null {
    const said: Saying | null = this.car.now; if (said) return { who: NAMES[said[0] as SpeakerId], text: said[1] };
    return this.shout ? { who: this.shout.who ?? 'واحد في الشارع', text: this.shout.text } : null;
  }
}
