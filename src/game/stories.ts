import { dist } from '../core/math';
import type { RoomId, Stand } from '../world/rooms';
import { NAMES, type SpeakerId } from './cast';
import type { Message } from './contacts';
import type { Game } from './game';
import type { Line, Mission, Step } from './missions';
import { applyReward } from './state';
import { calling, closeChapter, endingOf, progressOf, ready, taleOf } from './tales';

/** Metres at which nobody notices that somebody has gone, and how often the phone looks for new stories. */
const UNSEEN = 70, LOOK_EVERY = 3, APART = 0.8, IN_FRONT = 2.1, BESIDE = 3.4;
const LATER = ['على راحتك. القصة ما بتهرب.', 'طيب، بس لا تتأخر.', 'عادي. بكمل السالفة مع الجدار.'];

/** Plays the personal stories: brings people to where a part needs them, and closes it with its ending. */
export class Stories {
  /** People who were moved for a story and go home once nobody looks. */
  private readonly away = new Set<SpeakerId>();
  private readonly told = new Set<string>();
  private clock = LOOK_EVERY;
  constructor(private readonly g: Game) {}

  /** Told by phone or face to face. */
  start(id: string): void {
    const { g } = this, chapter = taleOf(id)?.chapters.find((c) => c.id === id); if (!chapter) return;
    if (g.runner.mission || g.jobs.busy || g.activities.delivery || g.race || g.police.stars) { g.hud.toast('مشغول', 'خلّص اللي في يدك أول'); return; }
    this.releaseAll(); g.outing.cancel(); g.play(chapter, progressOf(g.state, taleOf(id)!.id).choices);
  }
  /** Lets somebody begin his story before anything else he does. True when it began. */
  async offer(who: SpeakerId): Promise<boolean> {
    const { g } = this, call = g.runner.mission || g.jobs.busy ? undefined : ready(g.state).find((c) => c.tale.who === who); if (!call) return false;
    const i = await g.dialog.choose(NAMES[who], call.chapter.from === who ? call.chapter.sms : call.chapter.brief, [{ label: `قصة: ${call.chapter.title}` }, { label: 'شي ثاني' }]);
    if (i === 0) { this.start(call.chapter.id); return true; }
    if (i < 0) { await g.dialog.line(NAMES[who], LATER[Math.floor(Math.random() * LATER.length)]); return true; }
    return false;
  }
  /** What the stories add to the phone. */
  messages(): Message[] {
    const { mission } = this.g.runner; if (mission && taleOf(mission.id)) return [{ from: NAMES[mission.from], text: `${mission.title}: ${mission.brief}`, action: { label: 'خلّيها بعدين', effect: 'drop' } }];
    return mission ? [] : calling(this.g.state).map(({ chapter }) => ({ from: NAMES[chapter.from], text: chapter.sms, action: { label: 'جاي', effect: 'tale', who: chapter.id } }));
  }
  /** Puts a story aside without losing earlier parts. */
  drop(): void { const { g } = this, m = g.runner.mission; if (!m || !taleOf(m.id)) return; g.stopRace(); g.runner.abort(); this.releaseAll(); g.hud.toast(m.title, 'القصة تنتظرك في الرسايل'); }

  /** The step before this one, and whether everybody left the car for a talk. */
  private before: Step | null = null;
  private out = false;
  /** They get out and stand around him: in front first, the rest in a second row. */
  private alight(who: readonly SpeakerId[]): void {
    const { g } = this, car = g.ride.state; g.ride.state = { ...car, vx: 0, vz: 0 }; g.driving.leave(); if (g.inCar) return; // he may still be rolling when he arrives
    g.partner = who[0] ?? null;
    this.out = true; g.player.heading = Math.atan2(g.player.x - car.x, g.player.z - car.z); this.surround(who);
  }
  /** They stand in front of him, apart from each other, and look at him. */
  private surround(who: readonly SpeakerId[]): void {
    const { g } = this, { player } = g, taken: { x: number; z: number }[] = []; g.partner = who[0] ?? null;
    for (const id of who) {
      const spot = this.standing({ x: player.x, z: player.z, heading: player.heading }, taken); taken.push(spot); this.away.add(id);
      g.people.bring(id, spot.x, spot.z, Math.atan2(player.x - spot.x, player.z - spot.z), true);
    }
  }
  /** Whether somebody was moved for a story and must not vanish in front of him. */
  moved(who: string): boolean { return (this.away as ReadonlySet<string>).has(who); }
  /** Brings the people a step needs to where it happens. */
  prepare(step: Step): void {
    const { g } = this, { before } = this; this.before = step;
    if (before?.type === 'goto' && before.outside && step !== before && g.inCar) this.alight(before.outside);
    else if (before?.type === 'film' && before.meet && step.type === 'say') { if (g.inCar) this.alight(before.meet); else this.surround(before.meet); }
    else if (before?.type === 'penalties' && step.type === 'say') this.surround([...this.away]);
    else if (this.out && step.type === 'goto') { this.out = false; if (step.needsCar) g.board(); }
    if (step.type === 'enter' && g.indoors.room?.id === step.room) this.gather(step.room);
    if (step.type === 'penalties') { [...this.away].forEach((who, i) => { const { x, z, heading } = g.jobs.sideline(i); g.people.bring(who, x, z, heading, true); }); return; }
    // Whoever drove the followed car is not there before it is.
    const at = before?.type === 'tail' && step.type === 'say' ? before : step.type === 'goto' ? step : null; if (!at?.meet) return;
    const place = at.type === 'tail' ? at.places[at.places.length - 1] : at.place;
    const { fuel, karak } = g.world.landmarks.sites, [x, z] = place === 'fuel' ? fuel.toWorld(0, 4) : place === 'karak' ? karak.toWorld(-2.4, 7) : g.world.places[place];
    at.meet.forEach((who, i) => { if (who === 'haidozo' || !g.people.npcs.has(who)) return; this.away.add(who); const a = i * 2.1 + 0.6; g.people.bring(who, x + Math.sin(a) * BESIDE, z + Math.cos(a) * BESIDE, a + Math.PI, place === 'fuel' || place === 'karak'); });
  }
  /** Seats the guests of the current step inside a room, facing the door. */
  gather(room: RoomId): void {
    const { g } = this, s = g.runner.step; if (s?.type !== 'enter' || s.room !== room || !s.meet) return;
    const { inside } = g.world.rooms[room], taken: { x: number; z: number }[] = [];
    s.meet.forEach((who) => {
      const { x, z } = this.standing(inside, taken); taken.push({ x, z });
      g.people.host(who, { x, z, heading: Math.atan2(inside.x - x, inside.z - z) }); this.away.add(who);
    });
  }
  /** Free floor in front of the door that he can see from there, apart from the others. */
  private standing(door: Stand, taken: readonly { x: number; z: number }[]): { x: number; z: number } {
    const { collision } = this.g.world;
    for (const far of [IN_FRONT, IN_FRONT + 0.6, IN_FRONT - 0.5, IN_FRONT + 1.3, IN_FRONT + 2]) for (const turn of [0, 0.42, -0.42, 0.8, -0.8]) {
      const a = door.heading + turn, at = (d: number) => ({ x: door.x + Math.sin(a) * d, z: door.z + Math.cos(a) * d }), spot = at(far);
      if (taken.some((t) => dist(t.x, t.z, spot.x, spot.z) < APART) || collision.resolve(spot.x, spot.z, 0.32).hit || [0.4, 0.7, 0.9].some((t) => collision.resolve(at(far * t).x, at(far * t).z, 0.1).hit)) continue;
      return spot;
    }
    return { x: door.x + Math.sin(door.heading), z: door.z + Math.cos(door.heading) };
  }
  /** The gesture that goes with a line. */
  act([who, , gesture]: Line): void {
    const { g } = this; this.calm(); this.speaker = who; if (!gesture) return;
    const body = who === 'haidozo' ? (g.inCar ? undefined : g.player.body) : g.people.npcs.get(who)?.body; if (body) { body.gesture = gesture; this.acting = body; }
  }
  /** Who says the line on screen. */
  speaker: SpeakerId | null = null;
  private acting?: { gesture?: unknown };
  calm(): void { this.speaker = null; if (this.acting) this.acting.gesture = undefined; this.acting = undefined; }

  /** The end of a part: progress, reward, and after the last one the ending. False when it was not a story. */
  async finish(m: Mission): Promise<boolean> {
    const { g } = this, tale = taleOf(m.id); if (!tale) return false;
    const { choices } = g.runner, last = tale.chapters[tale.chapters.length - 1].id === m.id, end = last ? endingOf(tale, choices) : undefined;
    g.update((s) => closeChapter(applyReward(applyReward(s, m.reward), end?.reward ?? {}), tale, choices));
    g.hud.announce(end ? end.title : 'خلصت السالفة', end ? end.text : `${m.title}. الباقي بيوصلك في الجوال.`, 'win');
    return true;
  }
  update(dt: number): void {
    const { g } = this;
    for (const who of this.away) if (!g.runner.mission) this.release(who, true);
    if ((this.clock -= dt) > 0 || g.runner.mission || g.jobs.busy || g.police.stars) return; this.clock = LOOK_EVERY;
    const fresh = calling(g.state).find((c) => !this.told.has(c.chapter.id)); if (!fresh) return;
    this.told.add(fresh.chapter.id); g.audio.ring(); g.hud.toast(`رسالة من ${NAMES[fresh.chapter.from]}`, `${fresh.chapter.title}. افتح الجوال: ${g.input.name('P')}`);
  }
  private release(who: SpeakerId, unseen: boolean): void {
    const { g } = this, n = g.people.npcs.get(who); if (!n || (unseen && (n.hosted || dist(n.x, n.z, g.player.x, g.player.z) < UNSEEN))) return;
    this.away.delete(who); if (!n.hosted) g.people.release(who);
  }
  releaseAll(): void { this.before = null; this.out = false; for (const who of [...this.away]) this.release(who, false); this.calm(); }
}
