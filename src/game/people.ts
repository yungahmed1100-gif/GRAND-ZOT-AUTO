import * as THREE from 'three';
import { createRng, damp, dist, wrapAngle } from '../core/math';
import { Character, WOMEN_FACES, type Look } from '../entities/character';
import type { GameWorld } from '../world/createWorld';
import { GUESTS, HOMIES, LOOKS, type HomieId } from './cast';
import { CRUSHES } from './rizz';
import { TOWNSWOMEN } from './townswomen';
import { aside } from './aside';
import { VIEW } from '../world/reach';
import { HABITS, HAUNTS, UNIFORMS, whereabouts, type Habit, type Haunt, type Role } from './routines';
import type { Seat } from '../world/instances';

/** A place somebody takes in a room: standing, on a chair, or lying at this height. */
/** Points around somebody that must not be asphalt either. */
const VERGE = [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const;
export interface Hosted { x: number; z: number; heading: number; seat?: Seat; lie?: number }
export interface Npc { /** Metres that a pavement holds him up. */ raised?: number; /** Decides what she is called and what she says. */ woman?: boolean; /** Inside a room at the moment. */ hosted?: Hosted; /** Taken over by a fight. */ busy?: boolean; walking?: number; role?: Role; habit?: Habit | null; /** The chair he sits on. */ seat?: Seat; /** Who he talks to. */ mate?: Npc; /** Stays where he is: seated, or in the middle of a talk. */ still?: boolean; /** Time saved up while he is too far away to animate smoothly. */ owed?: number; /** Where this person is now; null is at home. */ haunt?: Haunt | null; /** Running after something. */ chase?: { x: number; z: number; speed: number }; /** Seconds left of staring at a noise. */ startled?: number; id: string; body: Character; x: number; z: number; heading: number; rest: number; wander?: { x: number; z: number; radius: number; tx: number; tz: number; wait: number }; dodge?: { dx: number; dz: number; left: number } }
export interface Mover { x: number; z: number; vx: number; vz: number; /** Metres longer and wider on each side than a car. */ long?: number; wide?: number }
const DODGE_SPEED = 5.2, DODGE_TIME = 0.55, LOOK_AHEAD = 1.3, CLEARANCE = 1.75, STRANGERS = 4;
/** Who the crowd is made of; the first 18 study at the university. */
const ROLES: readonly (readonly [Role, number])[] = [['student', 11], ['player', 7], ['regular', 6], ['elder', 2], ['worker', 4], ['courier', 2], ['gardener', 2], ['tourist', 4], ['shopper', 4], ['racer', 5], ['neighbour', 7], ['staff', 5]];
const CROWD = ROLES.flatMap(([role, n]) => Array.from({ length: n }, (_, k) => ({ role, k }))), STARE = 2.6;
/** Roles in which women take part as well. */
const MIXED: readonly Role[] = ['student', 'regular', 'tourist', 'shopper', 'neighbour', 'staff'];
/** How many in a role are women, where it is not the usual share. */
const WOMEN: Partial<Record<Role, number>> = { neighbour: 0.8, staff: 0.62 };
const FACES = ['haidozo', 'young', 'stern', 'slim', 'calm', 'office', 'sporty', 'courier', 'gardener', 'broad', 'sharp', 'uncle', 'soft'] as const, FAR = 38, SHADE = 45, HIPS = 0.5, CLIMB = 12, FAR_STEP = 0.045, APART = 1.05;
const TUNICS = ['#6f7a4a', '#4a5f7a', '#7a4a55', '#8a6a4a', '#3f6a62', '#6a5a7a'];
/** What a woman in the crowd wears: mostly the abaya, on campus and at the shops also a tunic, a cardigan or an office suit. */
function dress(role: Role, luck: number): Pick<Look, 'outfit' | 'robe'> { const robe = TUNICS[Math.floor(luck * 97) % TUNICS.length]; return luck < 0.5 ? { outfit: 'abaya', robe: '#1a181d' } : luck < 0.78 ? { outfit: 'tunic', robe } : (luck < 0.92 || role === 'tourist') && role !== 'staff' ? { outfit: 'cardigan', robe } : { outfit: 'suit', robe }; }
const WALK = 1.25, SEEN = 95, TALKING = 5, EARSHOT = 8;
const ROBES = ['#ffffff', '#f3efe5', '#dfe5ea', '#d9cdb9', '#c9d2c0'], ACCENTS = ['#8c1c2f', '#1f5f8b', '#3a7d44', '#6a2c91', '#a5552a', '#2f4858'], SKINS = ['#b98260', '#a9714f', '#c4936f', '#8f5f43'];

/** Everyone you can meet: the homies, staff, crushes and the campus crowd. */
export class People {
  readonly group = new THREE.Group();
  readonly npcs = new Map<string, Npc>();
  /** How many people have had to jump out of the way. */
  jumped = 0;
  private strangers = 0;
  private readonly homes = new Map<string, readonly [number, number, number]>();

  private readonly stands = (x: number, z: number): number => this.world.footing.at(x, z);
  constructor(private readonly world: GameWorld) {
    const { home, landmarks: { sites }, places, free } = world;
    HOMIES.forEach((id, i) => this.add(id, LOOKS[id], ...home.spots[i], home.facing + (i - 2) * 0.35));
    this.add('karak', LOOKS.karak, ...sites.karak.toWorld(3.3, 1.9), sites.karak.yaw);
    this.add('mechanic', LOOKS.mechanic, ...sites.fuel.toWorld(-3, -5.6), sites.fuel.yaw);
    this.add('racer', LOOKS.racer, ...free(places.fuel[0] + 5, places.fuel[1] + 5), 2);
    this.add('prof', LOOKS.prof, ...free(places.lecture[0] - 6, places.lecture[1] + 3), Math.PI / 2);
    this.add('wadha', LOOKS.wadha, ...free(-225, -345), 1.2); this.add('uncle', LOOKS.uncle, ...free(places.mud[0] + 7, places.mud[1] + 5), Math.PI);
    for (const id of GUESTS) this.add(id, LOOKS[id], ...home.spawn, 0).haunt = null; // not in town until the story brings them
    const onRoad = (x: number, z: number) => VERGE.some(([a, b]) => world.tarmac.has(x + a, z + b));
    for (const c of CRUSHES) this.add(c.id, c.look, ...aside(c.near, onRoad, free), Math.random() * 6).habit = c.habit;
    for (const t of TOWNSWOMEN) this.add(t.id, t.look, ...aside(t.near, onRoad, free), Math.random() * 6).habit = t.habit;
    const rnd = createRng(404), pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
    CROWD.forEach(({ role, k }, i) => {
      const haunt = whereabouts(role, 10), woman = rnd() < (WOMEN[role] ?? 0.42) && MIXED.includes(role), uniforms = UNIFORMS[role], whole = role === 'tourist' ? 'tourist' as const : uniforms?.[k];
      const shared = { skin: pick(SKINS), accent: pick(ACCENTS), height: 0.96 + rnd() * 0.08 }, local = { face: pick(FACES), headgear: rnd() < 0.7 ? 'kumma' as const : 'massar' as const, robe: pick(ROBES), width: 0.86 + rnd() * 0.45, glasses: rnd() < 0.2 };
      const look: Look = woman ? { ...shared, headgear: 'hijab', face: WOMEN_FACES[i % WOMEN_FACES.length], ...dress(role, rnd()), width: 0.86 + rnd() * 0.1, height: 0.92 + rnd() * 0.05 } : whole ? { ...shared, headgear: 'none', whole, robe: '#ffffff', skin: whole === 'tourist' ? '#d9a27e' : shared.skin } : { ...shared, ...local, ...(role === 'elder' ? { face: 'old' as const, beard: 'grey' as const } : {}) };
      const n = this.add(`crowd${i}`, look, 0, 0, rnd() * 6), habit = HABITS[role][k % HABITS[role].length];
      Object.assign(n, { role, woman, habit, haunt, mate: habit === 'talk' && k > 0 && !this.npcs.get(`crowd${i - 1}`)?.mate && HABITS[role][(k - 1) % HABITS[role].length] === 'talk' ? this.npcs.get(`crowd${i - 1}`) : undefined });
      if (n.mate) n.mate.mate = n;
      this.settle(n, haunt ?? 'campus', this.spotIn(haunt ?? 'campus', rnd));
    });
  }
  private spotIn(haunt: Haunt, rnd: () => number = Math.random): [number, number] { const { at: [x, z], radius } = HAUNTS[haunt]; return this.offRoad(() => this.world.free(x + (rnd() - 0.5) * radius * 2, z + (rnd() - 0.5) * radius * 1.4)); }
  /** Nobody stops for a chat in the middle of a road. */
  private offRoad(find: () => [number, number]): [number, number] { let at = find(); for (let i = 0; i < 14 && this.world.tarmac.has(...at); i++) at = find(); return at; }
  /** Puts somebody down at a place: on a chair, beside the one he talks to, or on his feet with room to stroll. */
  private settle(n: Npc, haunt: Haunt, [x, z]: readonly [number, number]): void {
    this.leaveSeat(n); n.wander = { x, z, radius: Math.min(22, HAUNTS[haunt].radius), tx: x, tz: z, wait: Math.random() * 5 }; Object.assign(n, { x, z, haunt, still: false });
    if (n.habit === 'sit') {
      const [cx, cz] = HAUNTS[haunt].at, seat = this.world.seats.filter((s) => !s.taken && !s.moved && dist(s.x, s.z, cx, cz) < HAUNTS[haunt].radius + 12).sort((a, b) => dist(a.x, a.z, cx, cz) - dist(b.x, b.z, cx, cz))[0]; if (!seat) return;
      const e = seat.place.elements, heading = Math.atan2(e[8], e[10]); seat.taken = true; Object.assign(n, { seat, x: seat.x, z: seat.z, heading, rest: heading, still: true });
    } else if (n.mate?.haunt === haunt && n.mate.still !== true && !n.mate.busy) {
      const m = n.mate, [mx, mz] = this.offRoad(() => { const a = Math.random() * 6.3; return this.world.free(m.x + Math.sin(a) * APART, m.z + Math.cos(a) * APART); }), facing = Math.atan2(m.x - mx, m.z - mz); if (dist(mx, mz, m.x, m.z) < 0.7) return;
      Object.assign(n, { x: mx, z: mz, heading: facing, rest: facing, still: true }); Object.assign(m, { heading: facing + Math.PI, rest: facing + Math.PI, still: true });
    }
  }
  private leaveSeat(n: Npc): void { if (n.seat) { n.seat.taken = false; n.seat = undefined; } n.still = false; }
  private add(id: string, look: Look, x: number, z: number, heading: number) {
    const npc: Npc = { id, body: new Character(look), x, z, heading, rest: heading };
    this.npcs.set(id, npc); this.homes.set(id, [x, z, heading]); this.group.add(npc.body.root);
    return npc;
  }
  /** Adds a person with a fixed spot, such as a troublemaker. */
  join(id: string, look: Look, x: number, z: number, heading: number): Npc { return this.add(id, look, x, z, heading); }
  /** Someone who was not here before, such as a driver without a car. The oldest one is reused. */
  stranger(x: number, z: number, heading: number): Npc {
    const id = `stranger${this.strangers++ % STRANGERS}`, known = this.npcs.get(id), [a, b] = this.world.free(x, z);
    const npc = known ?? this.add(id, { face: this.strangers % 2 ? 'calm' : 'slim', headgear: this.strangers % 3 ? 'kumma' : 'massar', robe: ROBES[this.strangers % ROBES.length], accent: ACCENTS[this.strangers % ACCENTS.length], skin: SKINS[this.strangers % SKINS.length] }, a, b, heading);
    Object.assign(npc, { x: a, z: b, heading, rest: heading, haunt: undefined }); npc.wander = { x: a, z: b, radius: 14, tx: a, tz: b, wait: 5 };
    return npc;
  }
  /** Everyone who is at a place right now. */
  at(haunt: Haunt): Npc[] { return [...this.npcs.values()].filter((n) => n.haunt === haunt); }
  /** How many people are close by. */
  within(x: number, z: number, radius: number): number { let n = 0; for (const p of this.npcs.values()) if (p.body.root.visible && dist(p.x, p.z, x, z) < radius) n++; return n; }
  /** People near a loud noise stop and look. Returns how many did. */
  startle(x: number, z: number, radius: number): number {
    const heard = [...this.npcs.values()].filter((n) => n.body.root.visible && !n.busy && !n.chase && dist(n.x, n.z, x, z) < radius);
    for (const n of heard) { n.startled = STARE; if (!n.seat) n.heading = Math.atan2(x - n.x, z - n.z); }
    return heard.length;
  }
  /** Moves the crowd along with its day, but only where nobody can see them come or go. */
  follow(hour: number, player: { x: number; z: number }): void {
    const unseen = (x: number, z: number) => dist(x, z, player.x, player.z) > SEEN;
    for (const n of this.npcs.values()) {
      if (!n.role || !n.wander || n.busy) continue;
      const next = whereabouts(n.role, hour); if (next === n.haunt || (n.haunt && !unseen(n.x, n.z))) continue;
      if (!next) { this.leaveSeat(n); n.haunt = null; n.chase = undefined; continue; }
      const [x, z] = this.spotIn(next); if (!unseen(x, z)) continue;
      n.chase = undefined; this.settle(n, next, [x, z]);
    }
  }
  /** Nobody is ever run over: whoever stands in a car's way jumps aside in time. */
  private evade(n: Npc, cars: readonly Mover[], dt: number): boolean {
    for (const c of cars) {
      const v = Math.hypot(c.vx, c.vz); if (v < 2.5) continue;
      const dx = n.x - c.x, dz = n.z - c.z, ux = c.vx / v, uz = c.vz / v, ahead = dx * ux + dz * uz, across = dx * uz - dz * ux;
      if (ahead < -2.5 - (c.long ?? 0) || ahead > 3 + (c.long ?? 0) + v * LOOK_AHEAD || Math.abs(across) > CLEARANCE + (c.wide ?? 0)) continue;
      if (!n.dodge) this.jumped++;
      this.leaveSeat(n);
      const side = across >= 0 ? 1 : -1; n.dodge = { dx: uz * side, dz: -ux * side, left: DODGE_TIME };
      if (ahead < 3.2 + (c.long ?? 0)) { const push = CLEARANCE + (c.wide ?? 0) - Math.abs(across); n.x += uz * side * push; n.z -= ux * side * push; }
    }
    const d = n.dodge; if (!d) return false;
    const c = this.world.collision.resolve(n.x + d.dx * DODGE_SPEED * dt, n.z + d.dz * DODGE_SPEED * dt, 0.35); n.x = c.x; n.z = c.z; n.heading = Math.atan2(d.dx, d.dz);
    if ((d.left -= dt) <= 0) n.dodge = undefined;
    return true;
  }
  /** Brings somebody to a place, facing a point; `paved` allows a forecourt, which otherwise counts as road. */
  bring(id: string, x: number, z: number, heading: number, paved = false) { const n = this.npcs.get(id)!; n.hosted = undefined; if (this.isGuest(id)) n.haunt = undefined; this.leaveSeat(n); n.body.root.rotation.x = 0; let reach = 0; [n.x, n.z] = paved ? this.world.free(x, z) : this.offRoad(() => { const a = Math.random() * 6.3, r = reach++; return this.world.free(x + Math.cos(a) * r, z + Math.sin(a) * r); }); n.heading = n.rest = heading; }
  /** Back to where this person usually is. */
  release(id: string) { const n = this.npcs.get(id)!, [x, z, h] = this.homes.get(id)!; Object.assign(n, { x, z, heading: h, rest: h }); if (this.isGuest(id)) n.haunt = null; }
  /** Lives elsewhere and is seen only when the story brings them. */
  private isGuest(id: string): boolean { return (GUESTS as readonly string[]).includes(id); }
  send(id: HomieId, x: number, z: number) { const n = this.npcs.get(id)!; [n.x, n.z] = this.world.free(x, z); }
  /** Puts somebody inside a room until `recall`. */
  host(id: string, place: Hosted): void {
    const n = this.npcs.get(id)!; if (n.busy) return; if (this.isGuest(id)) n.haunt = undefined;
    if (n.mate) n.mate.still = false; this.leaveSeat(n); n.chase = undefined; n.dodge = undefined;
    if (place.seat) { place.seat.taken = true; n.seat = place.seat; }
    Object.assign(n, { x: place.x, z: place.z, heading: place.heading, rest: place.heading, still: true, hosted: place });
  }
  /** Everybody who was in a room goes back to where they would be at this hour. */
  recall(hour: number): void {
    for (const n of this.npcs.values()) {
      if (!n.hosted) continue; n.hosted = undefined; this.leaveSeat(n); n.body.root.rotation.x = 0;
      if (!n.role) { const [x, z, h] = this.homes.get(n.id)!; Object.assign(n, { x, z, heading: h, rest: h }); if (this.isGuest(n.id)) n.haunt = null; continue; }
      const next = whereabouts(n.role, hour); if (next) this.settle(n, next, this.spotIn(next)); else { n.haunt = null; n.body.root.visible = false; }
    }
  }
  /** Lets those close by breathe, turn and gesture while a conversation holds the game. */
  talking(dt: number, player: { x: number; z: number; heading: number }, himself: Character | null, other: string | null): void {
    const facing = other && himself && this.npcs.get(other); if (facing && himself.pose !== 'sit') { player.heading += wrapAngle(Math.atan2(facing.x - player.x, facing.z - player.z) - player.heading) * damp(5, dt); himself.root.rotation.y = player.heading; }
    himself?.animate(0, dt);
    for (const n of this.npcs.values()) {
      if (!n.body.root.visible || n.busy || dist(n.x, n.z, player.x, player.z) > EARSHOT) continue;
      if (!n.seat && !n.hosted?.lie) { n.heading += wrapAngle(Math.atan2(player.x - n.x, player.z - n.z) - n.heading) * damp(4, dt); n.body.root.rotation.y = n.heading; n.body.pose = 'talk'; }
      n.body.animate(0, dt);
    }
  }
  sendHome(stays: (id: string) => boolean = () => false) { for (const id of HOMIES) { if (stays(id)) continue; const n = this.npcs.get(id)!, [x, z, h] = this.homes.get(id)!; Object.assign(n, { x, z, heading: h }); n.body.root.visible = true; } }

  update(dt: number, player: { x: number; z: number }, riding: ReadonlySet<string>, cars: readonly Mover[] = []) {
    for (const n of this.npcs.values()) {
      const near = dist(n.x, n.z, player.x, player.z), root = n.body.root;
      root.visible = near < SEEN && !riding.has(n.id) && n.haunt !== null;
      if (!root.visible) continue;
      let speed = 0;
      const w = n.wander;
      if (n.seat?.moved || (n.busy && n.seat)) this.leaveSeat(n);
      if (n.busy) speed = n.walking ?? 0;
      else if (this.evade(n, cars, dt)) speed = DODGE_SPEED;
      else if (n.startled && n.startled > 0) n.startled -= dt;
      else if (n.chase) {
        const c = n.chase, far = dist(n.x, n.z, c.x, c.z); n.heading += wrapAngle(Math.atan2(c.x - n.x, c.z - n.z) - n.heading) * damp(8, dt);
        if (far > 0.55) { speed = c.speed; const p = this.world.collision.resolve(n.x + Math.sin(n.heading) * speed * dt, n.z + Math.cos(n.heading) * speed * dt, 0.35); n.x = p.x; n.z = p.z; }
      } else if (n.still) n.heading += wrapAngle((!n.seat && !n.hosted?.lie && near < 2.4 ? Math.atan2(player.x - n.x, player.z - n.z) : n.rest) - n.heading) * damp(4, dt);
      else if (w && near > 2.5) {
        if (w.wait > 0) w.wait -= dt;
        else if (dist(n.x, n.z, w.tx, w.tz) < 0.8) { const [tx, tz] = this.offRoad(() => { const a = Math.random() * 6.3, r = Math.random() * w.radius; return [w.x + Math.cos(a) * r, w.z + Math.sin(a) * r]; }); Object.assign(w, { tx, tz, wait: n.habit ? 9 + Math.random() * 14 : Math.random() < 0.4 ? 3 + Math.random() * 5 : 0 }); }
        else {
          n.heading += wrapAngle(Math.atan2(w.tx - n.x, w.tz - n.z) - n.heading) * damp(4, dt); speed = WALK;
          const c = this.world.collision.resolve(n.x + Math.sin(n.heading) * WALK * dt, n.z + Math.cos(n.heading) * WALK * dt, 0.4);
          n.x = c.x; n.z = c.z; if (c.hit) { w.tx = n.x; w.tz = n.z; }
        }
      } else n.heading += wrapAngle((near < 6 ? Math.atan2(player.x - n.x, player.z - n.z) : n.rest) - n.heading) * damp(4, dt);
      const perch = n.seat?.seat ? n.seat.seat + n.seat.place.elements[13] - this.world.field.at(n.x, n.z) - HIPS : 0;
      // Close to him, feet stand on pavements and slopes; further off nobody can tell.
      const onFoot = near < VIEW.feet && !n.seat && !n.hosted?.lie; n.body.footing = onFoot ? this.stands : undefined; n.raised = onFoot ? (n.raised ?? 0) + (this.world.footing.above(n.x, n.z) - (n.raised ?? 0)) * damp(CLIMB, dt) : 0;
      root.position.set(n.x, this.world.field.at(n.x, n.z) + 0.02 + perch + n.raised, n.z); root.rotation.y = n.heading; if (n.hosted?.lie) { root.rotation.order = 'YXZ'; root.rotation.x = -Math.PI / 2; root.position.y += n.hosted.lie; }
      const idle = speed === 0 && !n.busy && !((n.startled ?? 0) > 0), greets = near < TALKING && !n.still;
      n.body.pose = n.seat ? 'sit' : speed === 0 && !n.hosted?.lie && (greets || (n.startled ?? 0) > 0 || (n.still && n.habit === 'talk')) ? 'talk' : idle && n.habit === 'phone' ? 'phone' : 'stand';
      n.body.chore = idle && near > 2.6 && (n.habit === 'sweep' || n.habit === 'photo' || n.habit === 'traffic') ? n.habit : undefined;
      n.body.shaded = near < SHADE; n.owed = (n.owed ?? 0) + dt; if (near > FAR && !n.busy && n.owed < FAR_STEP) continue;
      n.body.animate(speed, n.owed); n.owed = 0;
    }
  }
}
