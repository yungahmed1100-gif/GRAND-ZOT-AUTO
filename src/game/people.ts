import * as THREE from 'three';
import { createRng, damp, dist, wrapAngle } from '../core/math';
import { Character, type Look } from '../entities/character';
import type { GameWorld } from '../world/createWorld';
import { HOMIES, LOOKS, type HomieId } from './cast';
import { CRUSHES } from './rizz';
import { HAUNTS, whereabouts, type Haunt, type Role } from './routines';

export interface Npc { /** Taken over by a fight. */ busy?: boolean; walking?: number; role?: Role; /** Where this person is now; null is at home. */ haunt?: Haunt | null; /** Running after something. */ chase?: { x: number; z: number; speed: number }; /** Seconds left of staring at a noise. */ startled?: number; id: string; body: Character; x: number; z: number; heading: number; rest: number; wander?: { x: number; z: number; radius: number; tx: number; tz: number; wait: number }; dodge?: { dx: number; dz: number; left: number } }
export interface Mover { x: number; z: number; vx: number; vz: number; /** Metres longer and wider on each side than a car. */ long?: number; wide?: number }
const DODGE_SPEED = 5.2, DODGE_TIME = 0.55, LOOK_AHEAD = 1.3, CLEARANCE = 1.75, STRANGERS = 4;
/** Who the crowd is made of; the first 18 study at the university. */
const ROLES: readonly (readonly [Role, number])[] = [['student', 11], ['player', 7], ['regular', 6], ['elder', 2]];
const CROWD = ROLES.flatMap(([role, n]) => Array.from({ length: n }, () => role)), STARE = 2.6;
const WALK = 1.25, SEEN = 95, TALKING = 5;
const ROBES = ['#ffffff', '#f3efe5', '#dfe5ea', '#d9cdb9', '#c9d2c0'], ACCENTS = ['#8c1c2f', '#1f5f8b', '#3a7d44', '#6a2c91', '#a5552a', '#2f4858'], SKINS = ['#b98260', '#a9714f', '#c4936f', '#8f5f43'];

/** Everyone you can meet: the homies, staff, crushes and the campus crowd. */
export class People {
  readonly group = new THREE.Group();
  readonly npcs = new Map<string, Npc>();
  /** How many people have had to jump out of the way. */
  jumped = 0;
  private strangers = 0;
  private readonly homes = new Map<string, readonly [number, number, number]>();

  constructor(private readonly world: GameWorld) {
    const { home, landmarks: { sites }, places, free } = world;
    HOMIES.forEach((id, i) => this.add(id, LOOKS[id], ...home.spots[i], home.facing + (i - 2) * 0.35));
    this.add('karak', LOOKS.karak, ...sites.karak.toWorld(3.3, 1.9), sites.karak.yaw);
    this.add('mechanic', LOOKS.mechanic, ...sites.fuel.toWorld(-3, -5.6), sites.fuel.yaw);
    this.add('racer', LOOKS.racer, ...free(places.fuel[0] + 5, places.fuel[1] + 5), 2);
    this.add('prof', LOOKS.prof, ...free(places.lecture[0] - 6, places.lecture[1] + 3), Math.PI / 2);
    for (const c of CRUSHES) this.add(c.id, c.look, ...free(...c.near), Math.random() * 6);
    const rnd = createRng(404), pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
    for (let i = 0; i < CROWD.length; i++) {
      const role = CROWD[i], { at: [cx, cz], radius } = HAUNTS[whereabouts(role, 10) ?? 'campus'], woman = rnd() < 0.4 && role !== 'player' && role !== 'elder';
      const look: Look = woman ? { headgear: 'hijab', outfit: rnd() < 0.6 ? 'abaya' : 'tunic', robe: '#1a181d', accent: pick(ACCENTS), skin: pick(SKINS), width: 0.88, height: 0.94 } : { face: pick(['haidozo', 'young', 'stern', 'slim', 'calm'] as const), headgear: rnd() < 0.7 ? 'kumma' : 'massar', robe: pick(ROBES), accent: pick(ACCENTS), skin: pick(SKINS), width: 0.9 + rnd() * 0.35, height: 0.95 + rnd() * 0.1, beard: pick(['none', 'short', 'full'] as const) };
      const [x, z] = free(cx + (rnd() - 0.5) * radius * 2, cz + (rnd() - 0.5) * radius * 1.4);
      Object.assign(this.add(`crowd${i}`, look, x, z, rnd() * 6), { role, haunt: whereabouts(role, 10), wander: { x, z, radius: 22, tx: x, tz: z, wait: rnd() * 5 } });
    }
  }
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
    for (const n of heard) { n.startled = STARE; n.heading = Math.atan2(x - n.x, z - n.z); }
    return heard.length;
  }
  /** Moves the crowd along with its day, but only where nobody can see them come or go. */
  follow(hour: number, player: { x: number; z: number }): void {
    const unseen = (x: number, z: number) => dist(x, z, player.x, player.z) > SEEN;
    for (const n of this.npcs.values()) {
      if (!n.role || !n.wander || n.busy) continue;
      const next = whereabouts(n.role, hour); if (next === n.haunt || (n.haunt && !unseen(n.x, n.z))) continue;
      if (!next) { n.haunt = null; n.chase = undefined; continue; }
      const { at: [cx, cz], radius } = HAUNTS[next], [x, z] = this.world.free(cx + (Math.random() - 0.5) * radius * 2, cz + (Math.random() - 0.5) * radius * 1.4);
      if (!unseen(x, z)) continue;
      n.haunt = next; n.chase = undefined; Object.assign(n, { x, z, wander: { x, z, radius: 22, tx: x, tz: z, wait: Math.random() * 5 } });
    }
  }
  /** Nobody is ever run over: whoever stands in a car's way jumps aside in time. */
  private evade(n: Npc, cars: readonly Mover[], dt: number): boolean {
    for (const c of cars) {
      const v = Math.hypot(c.vx, c.vz); if (v < 2.5) continue;
      const dx = n.x - c.x, dz = n.z - c.z, ux = c.vx / v, uz = c.vz / v, ahead = dx * ux + dz * uz, across = dx * uz - dz * ux;
      if (ahead < -2.5 - (c.long ?? 0) || ahead > 3 + (c.long ?? 0) + v * LOOK_AHEAD || Math.abs(across) > CLEARANCE + (c.wide ?? 0)) continue;
      if (!n.dodge) this.jumped++;
      const side = across >= 0 ? 1 : -1; n.dodge = { dx: uz * side, dz: -ux * side, left: DODGE_TIME };
      if (ahead < 3.2 + (c.long ?? 0)) { const push = CLEARANCE + (c.wide ?? 0) - Math.abs(across); n.x += uz * side * push; n.z -= ux * side * push; }
    }
    const d = n.dodge; if (!d) return false;
    const c = this.world.collision.resolve(n.x + d.dx * DODGE_SPEED * dt, n.z + d.dz * DODGE_SPEED * dt, 0.35); n.x = c.x; n.z = c.z; n.heading = Math.atan2(d.dx, d.dz);
    if ((d.left -= dt) <= 0) n.dodge = undefined;
    return true;
  }
  send(id: HomieId, x: number, z: number) { const n = this.npcs.get(id)!; [n.x, n.z] = this.world.free(x, z); }
  sendHome() { for (const id of HOMIES) { const n = this.npcs.get(id)!, [x, z, h] = this.homes.get(id)!; Object.assign(n, { x, z, heading: h }); n.body.root.visible = true; } }

  update(dt: number, player: { x: number; z: number }, riding: ReadonlySet<string>, cars: readonly Mover[] = []) {
    for (const n of this.npcs.values()) {
      const near = dist(n.x, n.z, player.x, player.z), root = n.body.root;
      root.visible = near < SEEN && !riding.has(n.id) && n.haunt !== null;
      if (!root.visible) continue;
      let speed = 0;
      const w = n.wander;
      if (n.busy) speed = n.walking ?? 0;
      else if (this.evade(n, cars, dt)) speed = DODGE_SPEED;
      else if (n.startled && n.startled > 0) n.startled -= dt;
      else if (n.chase) {
        const c = n.chase, far = dist(n.x, n.z, c.x, c.z); n.heading += wrapAngle(Math.atan2(c.x - n.x, c.z - n.z) - n.heading) * damp(8, dt);
        if (far > 0.55) { speed = c.speed; const p = this.world.collision.resolve(n.x + Math.sin(n.heading) * speed * dt, n.z + Math.cos(n.heading) * speed * dt, 0.35); n.x = p.x; n.z = p.z; }
      } else if (w && near > 2.5) {
        if (w.wait > 0) w.wait -= dt;
        else if (dist(n.x, n.z, w.tx, w.tz) < 0.8) { const a = Math.random() * 6.3, r = Math.random() * w.radius; Object.assign(w, { tx: w.x + Math.cos(a) * r, tz: w.z + Math.sin(a) * r, wait: Math.random() < 0.4 ? 3 + Math.random() * 5 : 0 }); }
        else {
          n.heading += wrapAngle(Math.atan2(w.tx - n.x, w.tz - n.z) - n.heading) * damp(4, dt); speed = WALK;
          const c = this.world.collision.resolve(n.x + Math.sin(n.heading) * WALK * dt, n.z + Math.cos(n.heading) * WALK * dt, 0.4);
          n.x = c.x; n.z = c.z; if (c.hit) { w.tx = n.x; w.tz = n.z; }
        }
      } else n.heading += wrapAngle((near < 6 ? Math.atan2(player.x - n.x, player.z - n.z) : n.rest) - n.heading) * damp(4, dt);
      root.position.set(n.x, this.world.field.at(n.x, n.z) + 0.02, n.z); root.rotation.y = n.heading;
      n.body.pose = speed === 0 && (near < TALKING || (n.startled ?? 0) > 0) ? 'talk' : 'stand';
      n.body.animate(speed, dt);
    }
  }
}
