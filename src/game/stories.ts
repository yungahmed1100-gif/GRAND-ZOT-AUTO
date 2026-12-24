import { dist } from '../core/math';
import type { RoomId } from '../world/rooms';
import { NAMES, type SpeakerId } from './cast';
import type { Message } from './contacts';
import type { Game } from './game';
import type { Line, Mission, Step } from './missions';
import { applyReward } from './state';
import { calling, closeChapter, endingOf, progressOf, taleOf } from './tales';

/** Metres at which nobody notices that somebody has gone, and how often the phone looks for new stories. */
const UNSEEN = 70, LOOK_EVERY = 3, SPREAD = 1.1, IN_FRONT = 2.2, BESIDE = 3.4;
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
    const { g } = this, call = g.runner.mission || g.jobs.busy ? undefined : calling(g.state).find((c) => c.tale.who === who); if (!call) return false;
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

  /** Brings the people a step needs to where it happens. */
  prepare(step: Step): void {
    const { g } = this; if (step.type === 'enter' && g.indoors.room?.id === step.room) this.gather(step.room);
    if (step.type !== 'goto' || !step.meet) return;
    const [x, z] = g.world.places[step.place];
    step.meet.forEach((who, i) => { if (who === 'haidozo' || !g.people.npcs.has(who)) return; this.away.add(who); const a = i * 2.1 + 0.6; g.people.bring(who, x + Math.sin(a) * BESIDE, z + Math.cos(a) * BESIDE, a + Math.PI); });
  }
  /** Seats the guests of the current step inside a room, facing the door. */
  gather(room: RoomId): void {
    const { g } = this, s = g.runner.step; if (s?.type !== 'enter' || s.room !== room || !s.meet) return;
    const { inside } = g.world.rooms[room], ahead = [Math.sin(inside.heading), Math.cos(inside.heading)];
    s.meet.forEach((who, i) => {
      const side = (i - (s.meet!.length - 1) / 2) * SPREAD, [x, z] = g.world.free(inside.x + ahead[0] * IN_FRONT + ahead[1] * side, inside.z + ahead[1] * IN_FRONT - ahead[0] * side, 0.3);
      g.people.host(who, { x, z, heading: Math.atan2(inside.x - x, inside.z - z) }); this.away.add(who);
    });
  }
  /** The gesture that goes with a line. */
  act([who, , gesture]: Line): void {
    const { g } = this; this.calm(); if (!gesture) return;
    const body = who === 'haidozo' ? (g.inCar ? undefined : g.player.body) : g.people.npcs.get(who)?.body; if (body) { body.gesture = gesture; this.acting = body; }
  }
  private acting?: { gesture?: unknown };
  calm(): void { if (this.acting) this.acting.gesture = undefined; this.acting = undefined; }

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
  releaseAll(): void { for (const who of [...this.away]) this.release(who, false); this.calm(); }
}
