import * as THREE from 'three';
import { dist } from '../core/math';
import { VEHICLE_NAMES } from '../entities/vehicleKinds';
import type { Car } from '../entities/car';
import { arabicNumber } from '../ui/dom';
import { Beacons, type Aim } from './beacons';
import type { Game } from './game';
import { ARRIVE_CAR, ARRIVE_FOOT } from './missionRunner';
import { MISSIONS, type Step } from './missions';
import { TOO_CLOSE } from './tail';
import { countSteps, distanceText, nextStep, Nudge, reach, walkUp, type Now, type Scene } from './nextStep';
import { calling } from './tales';

/** The task as the screen shows it. */
export interface Task { title: string; count: string; goal: string; now: string; warn: boolean; distance: string; nudge: boolean }
/** Where the floating marker is; `side` says that the place is out of view. */
export interface Marker { x: number; y: number; side: 'left' | 'right' | null; name: string; distance: string }

const PERSON = 2.5, CALL_REACH = 80, SAME = 1.5, MEET_REACH = 18, RACE_REACH = 15, PINK = '#ff4f8b';
const EDGE = 74, TOP = 96, FLOOR = 250, PANEL = 460, UNDER_PANEL = 262, SIDE_HEIGHT = 0.46;

/** Works out where he has to go next and what he has to press, detours included. */
/** The left corner of a phone, in pixels: how far it reaches, and the height just below it. */
const UNDER_BUTTON = { width: 130, y: 232 }, UNDER_NUMBERS = { width: 370, y: 186 };

export class Guidance {
  readonly beacons: Beacons;
  private readonly nudge = new Nudge();
  private readonly point = new THREE.Vector3();
  constructor(private readonly g: Game) { this.beacons = new Beacons((x, z) => g.world.field.at(x, z)); }

  private away(p: { x: number; z: number }): number { return dist(p.x, p.z, this.g.player.x, this.g.player.z); }
  private get step(): Step | null { return this.g.runner.step; }
  /** The mission waits for him, or he is at work. */
  private get busy(): boolean { return Boolean(this.g.runner.mission) || this.g.jobs.busy; }

  // ---- the right car ----
  private get needsCar(): boolean {
    const { g, step } = this; if (g.activities.delivery || g.race) return false; if (g.jobs.haul) return Boolean(g.jobs.haul.next); if (g.jobs.ride) return true;
    return step?.type === 'drift' || step?.type === 'tail' || step?.type === 'topple' || (step?.type === 'goto' && Boolean(step.needsCar));
  }
  private get rightCar(): boolean {
    const { g, step } = this; if (!g.inCar) return false;
    if (g.jobs.haul) return g.ride.kind === g.jobs.haul.rules.kind; if (step?.type === 'borrow' || (step?.type === 'goto' && step.kind)) return g.ride.kind === step.kind;
    return !(step?.type === 'goto' && g.driving.borrowed && g.runner.mission?.passengers);
  }
  /** The nearest car of his that would do. */
  private car(): Car {
    const { g, step } = this, kind = g.jobs.haul?.rules.kind ?? (step?.type === 'goto' ? step.kind : undefined), all = g.driving.standing.filter((c) => (kind ? c.kind === kind : c === g.car || !g.runner.mission?.passengers));
    return all.sort((a, b) => this.away(a.state) - this.away(b.state))[0] ?? g.car;
  }

  // ---- where ----
  /** Where to go now, nearest first: the detour, if one is needed, or the goal itself. */
  aims(): Aim[] {
    const { g, step } = this, { room } = g.indoors, goals = g.targets(); if (!goals.length && !this.needsCar) return [];
    if (room) return step?.type === 'enter' && step.room === room.id ? [] : [{ ...room.inside, name: 'الباب', r: PERSON }];
    if (this.needsCar && !this.rightCar) { const c = this.car(); return [{ x: c.state.x, z: c.state.z, name: VEHICLE_NAMES[c.kind], r: PERSON }]; }
    if (step?.type === 'earn' && !g.activities.delivery) { const n = g.people.npcs.get('karak')!; return [{ x: n.x, z: n.z, name: 'راعي الكرك', r: PERSON }]; }
    return goals.map((t) => ({ x: t.x, z: t.z, name: t.name, r: this.radius() })).sort((a, b) => this.away(a) - this.away(b));
  }
  private radius(): number {
    const { g, step } = this; if (g.race) return RACE_REACH; if (step?.type === 'tail') return TOO_CLOSE; if (g.activities.delivery || g.jobs.ride || g.jobs.haul?.next) return ARRIVE_CAR; if (g.jobs.haul) return PERSON;
    if (step?.type === 'topple' || step?.type === 'throw') return MEET_REACH; if (step?.type === 'enter' || step?.type === 'fight' || step?.type === 'borrow') return PERSON;
    if (!this.busy && !g.waypoint) return PERSON; return g.inCar ? ARRIVE_CAR : ARRIVE_FOOT;
  }

  // ---- what ----
  private scene(aim: Aim | undefined): Scene {
    const { g } = this, c = this.car(), spot = g.inCar ? undefined : g.activities.spots()[0], own = c === g.car;
    return {
      key: (k) => g.input.name(k), inCar: g.inCar, rightCar: this.rightCar, speed: g.inCar ? Math.abs(g.ride.speed) : 0, away: aim ? this.away(aim) : 0, radius: aim?.r ?? 0,
      car: g.inCar ? null : { name: VEHICLE_NAMES[c.kind], away: this.away(c.state), callable: own && g.world.graph.snap(g.player.x, g.player.z).distance < CALL_REACH },
      mustLeave: Boolean(g.indoors.room) && !(this.step?.type === 'enter' && this.step.room === g.indoors.room?.id), ready: Boolean(spot && aim && dist(spot.x, spot.z, aim.x, aim.z) < SAME),
      holding: g.hands.held?.thing.name ?? null, searching: g.police.pursuit.searching, fighting: g.brawl.active,
    };
  }
  private words(aim: Aim | undefined): Omit<Task, 'distance' | 'nudge' | 'now' | 'warn'> & { now: Now | null } | null {
    const { g, step } = this, { jobs, runner, activities } = g, s = this.scene(aim), leave = s.mustLeave ? nextStep({ type: 'tour', places: [], text: '' }, s) : null;
    if (activities.delivery) return { title: 'شغل: توصيل كرك', count: '', goal: `وصّل الكرك: ${activities.delivery.name}`, now: leave ?? (s.inCar || s.away < 60 ? { text: s.away > 60 ? 'تبع الخط الوردي لين الدائرة' : 'ادخل الدائرة الوردية' } : reach(s)) };
    if (jobs.objective) {
      const now = jobs.shootout ? nextStep({ type: 'penalties', text: '' }, s) : g.race ? nextStep({ type: 'race', places: [], pace: 0, text: '' }, s) : jobs.haul && !jobs.haul.next ? nextStep({ type: 'borrow', kind: jobs.haul.rules.kind, text: '' }, s) : reach({ ...s, speed: s.speed > 3 ? Math.max(s.speed, 7) : 0 }, true);
      return { title: jobs.shootout && runner.mission ? runner.mission.title : 'شغل', count: '', goal: jobs.objective, now: leave ?? now };
    }
    if (g.surprises.objective) return { title: 'موقف في الشارع', count: '', goal: g.surprises.objective, now: null };
    if (runner.mission) {
      if (!step || !('text' in step) || step.type === 'choose') return null;
      const { at, of } = countSteps(runner.mission.steps, runner.at, runner.choices), more = step.type === 'tour' ? ` (باقي ${arabicNumber(runner.remaining.length)})` : step.type === 'earn' ? `${step.work ? ` · جمعت ${arabicNumber(runner.earned, 1)}` : ` · معك ${arabicNumber(Math.floor(g.state.money))}`} من ${arabicNumber(step.money)}` : step.type === 'race' && g.race ? ` (باقي ${arabicNumber(g.race.left)})` : '';
      return { title: runner.mission.title, count: of > 1 ? `${arabicNumber(at)} من ${arabicNumber(of)}` : '', goal: step.text + more, now: nextStep(step, s) };
    }
    if (g.waypoint) return { title: 'مشوار', count: '', goal: `روح ${g.waypoint.name}`, now: leave ?? reach(s) };
    const next = MISSIONS[g.state.mission]; if (next) return { title: 'المهمة الجاية', count: '', goal: next.title, now: leave ?? walkUp(s, 'العلامة قدّام السكن', 'وابدأ المهمة') };
    const call = calling(g.state)[0]; return call ? { title: 'عندك قصة', count: '', goal: call.tale.title, now: { text: `اضغط ${s.key('P')} وافتح الرسايل` } } : null;
  }
  /** Updates the marks in the world and returns the panel and the floating marker. */
  update(dt: number, time: number, quiet: boolean): { task: Task | null; marker: Marker | null } {
    const aims = this.aims(), aim = aims[0]; this.beacons.update(time, aims, this.g.player, PINK); if (quiet) return { task: null, marker: null };
    const words = this.words(aim); if (!words) return { task: null, marker: null };
    const metres = aim ? this.away(aim) : null, distance = metres === null || metres < aim.r ? '' : distanceText(metres), now = words.now?.text ?? '';
    return { task: { title: words.title, count: words.count, goal: words.goal, now, warn: words.now?.warn ?? false, distance, nudge: this.nudge.update(dt, words.goal + now, this.busy ? metres : null) }, marker: aim ? this.mark(aim, distance) : null };
  }
  /** The highest a marker may stand at this place: on a phone the map, the numbers and the full-screen button fill the left corner. */
  private ceiling(x: number): number {
    const top = x > innerWidth - PANEL ? UNDER_PANEL : TOP; if (!this.g.input.usingTouch) return top;
    return Math.max(top, x < UNDER_BUTTON.width ? UNDER_BUTTON.y : x < UNDER_NUMBERS.width ? UNDER_NUMBERS.y : 0);
  }
  /** Where the place is on the screen; out of view it waits at the side he should turn to. */
  private mark(aim: Aim, distance: string): Marker {
    const { camera } = this.g.chase, p = this.point.set(aim.x, this.g.world.field.at(aim.x, aim.z) + (aim.r > PERSON ? 4.5 : 2.5), aim.z); camera.updateMatrixWorld(); p.applyMatrix4(camera.matrixWorldInverse);
    const right = p.x > 0, behind = p.z > -0.5; p.applyMatrix4(camera.projectionMatrix); const x = ((p.x + 1) / 2) * innerWidth, y = ((1 - p.y) / 2) * innerHeight, common = { name: aim.name, distance };
    if (behind || x < EDGE || x > innerWidth - EDGE) return { ...common, side: (behind ? right : x > innerWidth / 2) ? 'right' : 'left', x: (behind ? right : x > innerWidth / 2) ? innerWidth - EDGE : EDGE, y: Math.max(innerHeight * SIDE_HEIGHT, this.ceiling((behind ? right : x > innerWidth / 2) ? innerWidth - EDGE : EDGE)) };
    return { ...common, side: null, x, y: Math.max(this.ceiling(x), Math.min(innerHeight - FLOOR, y)) };
  }
}
