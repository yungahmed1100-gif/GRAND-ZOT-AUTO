import * as THREE from 'three';
import { canvasTexture } from '../world/textures';
import type { GameWorld } from '../world/createWorld';
import type { Npc } from './people';
import { HAUNTS } from './routines';

const SIZE = 0.115, REACH = 0.85, FRICTION = 0.75, GRAVITY = 9.8, RUN = 3.4, CHASERS = 2;
/** The evening game on the pitch. Anyone can join: walk into the ball and it flies. */
export class Kickabout {
  readonly ball: THREE.Mesh;
  private x: number; private z: number; private y = SIZE;
  private vx = 0; private vz = 0; private vy = 0;
  private wait = 0;
  /** Where the ball is while somebody else decides, such as during penalties. */
  held: { x: number; y: number; z: number } | null = null;
  constructor(private readonly world: GameWorld) {
    [this.x, this.z] = HAUNTS.pitch.at;
    const skin = canvasTexture(128, 64, (g) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#22252b'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i % 4) * 32 + (Math.floor(i / 4) % 2) * 16 + 8, Math.floor(i / 4) * 21 + 11, 6.5, 0, 7); g.fill(); } });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(SIZE, 18, 12), new THREE.MeshStandardMaterial({ map: skin, roughness: 0.6 })); this.ball.castShadow = true;
  }
  private kick(angle: number, power: number) { this.vx = Math.sin(angle) * power; this.vz = Math.cos(angle) * power; this.vy = power * 0.22; this.wait = 0.45; }

  update(dt: number, team: readonly Npc[], player: { x: number; z: number; heading: number; speed: number } | null): void {
    if (this.held) { const { x, y, z } = this.held; Object.assign(this, { x, z, y: SIZE, vx: 0, vz: 0, vy: 0 }); for (const n of team) n.chase = undefined; this.ball.position.set(x, this.world.field.at(x, z) + SIZE + y, z); this.ball.rotation.x += dt * 9; return; }
    const [cx, cz] = HAUNTS.pitch.at, away = Math.hypot(this.x - cx, this.z - cz);
    this.wait -= dt;
    const close = [...team].sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z));
    close.forEach((n, i) => { n.chase = i < CHASERS ? { x: this.x, z: this.z, speed: RUN } : undefined; });
    if (this.wait <= 0 && this.y < 0.6) {
      if (player && Math.hypot(player.x - this.x, player.z - this.z) < REACH && player.speed > 0.4) this.kick(player.heading, 5 + player.speed * 1.5);
      else if (close[0] && Math.hypot(close[0].x - this.x, close[0].z - this.z) < REACH) {
        const mate = team[Math.floor(Math.random() * team.length)], home = away > HAUNTS.pitch.radius || mate === close[0];
        this.kick(Math.atan2((home ? cx : mate.x) - this.x, (home ? cz : mate.z) - this.z) + (Math.random() - 0.5) * 0.5, 6 + Math.random() * 4);
      }
    }
    const slow = Math.exp(-FRICTION * dt), hit = this.world.collision.resolve(this.x + this.vx * dt, this.z + this.vz * dt, SIZE);
    if (hit.hit) { const into = this.vx * hit.nx + this.vz * hit.nz; if (into < 0) { this.vx -= 1.6 * into * hit.nx; this.vz -= 1.6 * into * hit.nz; } }
    this.x = hit.x; this.z = hit.z; this.vx *= slow; this.vz *= slow; this.vy -= GRAVITY * dt; this.y += this.vy * dt;
    if (this.y < SIZE) { this.y = SIZE; this.vy = this.vy < -1 ? -this.vy * 0.5 : 0; }
    // Out of play on an empty pitch, it is waiting in the middle the next time.
    if (!team.length && away > HAUNTS.pitch.radius * 2.5) { this.x = cx; this.z = cz; this.vx = this.vz = 0; }
    this.ball.position.set(this.x, this.world.field.at(this.x, this.z) + this.y, this.z); this.ball.rotation.x += this.vz * dt / SIZE; this.ball.rotation.z -= this.vx * dt / SIZE;
  }
}
