import * as THREE from 'three';
import { createRng, damp, dist, wrapAngle } from '../core/math';
import { Character, type Look } from '../entities/character';
import type { GameWorld } from '../world/createWorld';
import { HOMIES, LOOKS, type HomieId } from './cast';
import { CRUSHES } from './rizz';

export interface Npc { /** Taken over by a fight. */ busy?: boolean; walking?: number; id: string; body: Character; x: number; z: number; heading: number; rest: number; wander?: { x: number; z: number; radius: number; tx: number; tz: number; wait: number }; dodge?: { dx: number; dz: number; left: number } }
export interface Mover { x: number; z: number; vx: number; vz: number }
const DODGE_SPEED = 5.2, DODGE_TIME = 0.55, LOOK_AHEAD = 1.3, CLEARANCE = 1.75, STRANGERS = 4;
const CROWD = 26, WALK = 1.25, SEEN = 95, TALKING = 5;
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
    this.add('prof', LOOKS.prof, ...free(places.lecture[0] - 6, places.lecture[1] + 3), Math.PI / 2);
    for (const c of CRUSHES) this.add(c.id, c.look, ...free(...c.near), Math.random() * 6);
    const rnd = createRng(404), pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
    for (let i = 0; i < CROWD; i++) {
      const [cx, cz, radius] = i < 18 ? ([-370, 120, 95] as const) : ([-960, -1132, 45] as const), woman = rnd() < 0.4;
      const look: Look = woman ? { headgear: 'hijab', outfit: rnd() < 0.6 ? 'abaya' : 'tunic', robe: '#1a181d', accent: pick(ACCENTS), skin: pick(SKINS), width: 0.88, height: 0.94 } : { face: pick(['haidozo', 'young', 'stern', 'slim', 'calm'] as const), headgear: rnd() < 0.7 ? 'kumma' : 'massar', robe: pick(ROBES), accent: pick(ACCENTS), skin: pick(SKINS), width: 0.9 + rnd() * 0.35, height: 0.95 + rnd() * 0.1, beard: pick(['none', 'short', 'full'] as const) };
      const [x, z] = free(cx + (rnd() - 0.5) * radius * 2, cz + (rnd() - 0.5) * radius * 1.4);
      this.add(`crowd${i}`, look, x, z, rnd() * 6).wander = { x, z, radius: 22, tx: x, tz: z, wait: rnd() * 5 };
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
    Object.assign(npc, { x: a, z: b, heading, rest: heading }); npc.wander = { x: a, z: b, radius: 14, tx: a, tz: b, wait: 5 };
    return npc;
  }
  /** Nobody is ever run over: whoever stands in a car's way jumps aside in time. */
  private evade(n: Npc, cars: readonly Mover[], dt: number): boolean {
    for (const c of cars) {
      const v = Math.hypot(c.vx, c.vz); if (v < 2.5) continue;
      const dx = n.x - c.x, dz = n.z - c.z, ux = c.vx / v, uz = c.vz / v, ahead = dx * ux + dz * uz, across = dx * uz - dz * ux;
      if (ahead < -2.5 || ahead > 3 + v * LOOK_AHEAD || Math.abs(across) > CLEARANCE) continue;
      if (!n.dodge) this.jumped++;
      const side = across >= 0 ? 1 : -1; n.dodge = { dx: uz * side, dz: -ux * side, left: DODGE_TIME };
      if (ahead < 3.2) { const push = CLEARANCE - Math.abs(across); n.x += uz * side * push; n.z -= ux * side * push; }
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
      root.visible = near < SEEN && !riding.has(n.id);
      if (!root.visible) continue;
      let speed = 0;
      const w = n.wander;
      if (n.busy) speed = n.walking ?? 0;
      else if (this.evade(n, cars, dt)) speed = DODGE_SPEED;
      else if (w && near > 2.5) {
        if (w.wait > 0) w.wait -= dt;
        else if (dist(n.x, n.z, w.tx, w.tz) < 0.8) { const a = Math.random() * 6.3, r = Math.random() * w.radius; Object.assign(w, { tx: w.x + Math.cos(a) * r, tz: w.z + Math.sin(a) * r, wait: Math.random() < 0.4 ? 3 + Math.random() * 5 : 0 }); }
        else {
          n.heading += wrapAngle(Math.atan2(w.tx - n.x, w.tz - n.z) - n.heading) * damp(4, dt); speed = WALK;
          const c = this.world.collision.resolve(n.x + Math.sin(n.heading) * WALK * dt, n.z + Math.cos(n.heading) * WALK * dt, 0.4);
          n.x = c.x; n.z = c.z; if (c.hit) { w.tx = n.x; w.tz = n.z; }
        }
      } else n.heading += wrapAngle((near < 6 ? Math.atan2(player.x - n.x, player.z - n.z) : n.rest) - n.heading) * damp(4, dt);
      root.position.set(n.x, this.world.field.at(n.x, n.z) + 0.02, n.z); root.rotation.y = n.heading;
      n.body.pose = speed === 0 && near < TALKING ? 'talk' : 'stand';
      n.body.animate(speed, dt);
    }
  }
}
