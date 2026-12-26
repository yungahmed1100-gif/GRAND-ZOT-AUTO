import type { GameAudio } from '../core/audio';
import { damp, dist } from '../core/math';
import type { CollisionWorld } from '../world/collision';
import { impactOf, sidestep, touch, YIELDS } from './crowd';
import type { Npc, People } from './people';
import type { Player } from './player';

/** Metres within which people keep out of each other, look at him, and may be recalled to their spot. */
const NEAR = 34, NOTICED = 4.5, CLEAR = 1.7, MOVED_ON = 3;
/** Seconds of stepping aside, its pace, the pace back, and the rest before the same person complains again. */
const ASIDE = 0.4, ASIDE_PACE = 1.9, BACK_PACE = 0.8, QUIET = 7, FACE = 1.58;
interface Memory { post?: { x: number; z: number }; aside?: { dx: number; dz: number; left: number }; rest?: number }

/** People have bodies: he cannot walk through them, they step aside, and a run-in leaves both of them staggering. */
export class Jostle {
  /** How many people he has run into. */
  knocks = 0;
  private readonly known = new Map<string, Memory>();
  /** Whoever looked at him in the last step. */
  private readonly watching: Npc[] = [];
  constructor(private readonly people: People, private readonly world: CollisionWorld, private readonly audio: GameAudio, private readonly said: (id: string) => void) {}

  private static solid(n: Npc): boolean { return n.body.root.visible && !n.busy && !n.seat && !n.hosted?.lie; }
  /** `him` is null while he drives, fights or lies on the ground. */
  update(dt: number, at: { x: number; z: number; body?: Player['body'] }, him: Player | null): void {
    const near = [...this.people.npcs.values()].filter((n) => Jostle.solid(n) && dist(n.x, n.z, at.x, at.z) < NEAR);
    this.part(near); this.look(him, at, near);
    for (const n of near) {
      const m = this.known.get(n.id) ?? {}; this.known.set(n.id, m); m.rest = Math.max(0, (m.rest ?? 0) - dt);
      if (him) this.meet(dt, n, m, him); this.goBack(dt, n, m, at);
    }
  }
  private move(n: Npc, dx: number, dz: number): void { const c = this.world.slide(n, n.x + dx, n.z + dz, 0.35); n.x = c.x; n.z = c.z; }
  private part(near: readonly Npc[]): void {
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const a = near[i], b = near[j], c = Math.abs(a.x - b.x) < 1 ? touch(a, b) : null; if (!c) continue;
      this.move(a, -c.nx * c.deep * 0.5, -c.nz * c.deep * 0.5); this.move(b, c.nx * c.deep * 0.5, c.nz * c.deep * 0.5);
    }
  }
  /** Standing or strolling, he looks at whoever is close in front of him, and they look at him. */
  private look(him: Player | null, at: { body?: Player['body'] }, near: readonly Npc[]): void {
    for (const n of this.watching) n.body.gaze = undefined;
    this.watching.length = 0; if (at.body) at.body.gaze = undefined; if (!him) return;
    let best: Npc | undefined, least = NOTICED;
    for (const n of near) { const d = dist(n.x, n.z, him.x, him.z); if (d < NOTICED && n.habit !== 'phone') { n.body.gaze = { x: him.x, y: him.body.root.position.y + FACE, z: him.z }; this.watching.push(n); } if (d < least) { least = d; best = n; } }
    him.body.gaze = best && him.speed < 3 ? { x: best.x, y: best.body.root.position.y + FACE, z: best.z } : undefined;
  }
  private meet(dt: number, n: Npc, m: Memory, him: Player): void {
    const sin = Math.sin(him.heading), cos = Math.cos(him.heading), way = sidestep(n, him, sin * him.speed, cos * him.speed);
    if (way && !m.aside && !n.chase) { m.post ??= { x: n.x, z: n.z }; m.aside = { ...way, left: ASIDE }; }
    if (m.aside) { this.move(n, m.aside.dx * ASIDE_PACE * dt, m.aside.dz * ASIDE_PACE * dt); if ((m.aside.left -= dt) <= 0) m.aside = undefined; }
    const c = him.lift < 1 ? touch(him, n) : null; if (!c) return;
    m.post ??= { x: n.x, z: n.z }; this.move(n, c.nx * c.deep * YIELDS, c.nz * c.deep * YIELDS);
    const rest = touch(him, n); if (rest) him.shove(-rest.nx * rest.deep, -rest.nz * rest.deep);
    const closing = him.lose(c.nx, c.nz), impact = impactOf(closing); if (impact === 'none' || m.rest) return;
    const force = impact === 'knock' ? 1 : 0.35, a = n.heading; m.rest = QUIET;
    n.body.balance.push((Math.sin(a) * c.nx + Math.cos(a) * c.nz) * force, (Math.cos(a) * c.nx - Math.sin(a) * c.nz) * force);
    if (impact !== 'knock') return;
    him.body.balance.push(-0.55, 0.25); this.knocks++; this.audio.bump(); if (!n.chase) this.said(n.id);
  }
  /** Whoever was pushed off his spot walks back once there is room, unless somebody else has moved him since. */
  private goBack(dt: number, n: Npc, m: Memory, at: { x: number; z: number }): void {
    const p = m.post; if (!p || m.aside) return; const d = dist(n.x, n.z, p.x, p.z);
    if (d > MOVED_ON || n.chase || (n.wander && !n.still)) { m.post = undefined; return; }
    if (dist(p.x, p.z, at.x, at.z) < CLEAR) return; if (d < 0.06) { m.post = undefined; return; }
    const step = Math.min(d, BACK_PACE * dt + d * damp(1, dt) * 0.2); this.move(n, ((p.x - n.x) / d) * step, ((p.z - n.z) / d) * step);
  }
}
