import * as THREE from 'three';
import type { Character } from '../entities/character';
import type { Physics } from '../physics/engine';

const SHORTEST = 1.3, LONGEST = 4, CALM = 0.35;
interface Fall { body: Character; time: number; up(at: { x: number; z: number }): void }

/** Everybody lying on the ground right now: the loser of a fist fight, or Haidozo after a motorcycle. */
export class Tumbles {
  physics: Physics | null = null;
  private falls: Fall[] = [];
  constructor(private readonly heightAt: (x: number, z: number) => number) {}
  /** Knocks somebody over and resolves once he stands again, where he ended up; at once when he cannot fall. */
  fall(body: Character, v: THREE.Vector3, tumble?: number): Promise<{ x: number; z: number } | null> {
    if (!body.collapse(this.physics, v, tumble)) return Promise.resolve(null);
    return new Promise((up) => { this.falls.push({ body, time: 0, up }); });
  }
  update(dt: number): void {
    for (const f of this.falls) {
      f.time += dt; f.body.brace(dt); const at = f.body.fallen; if (at && f.time < LONGEST && (f.time < SHORTEST || at.speed > CALM)) continue;
      this.falls = this.falls.filter((o) => o !== f); if (at) { f.body.rise({ x: at.x, y: this.heightAt(at.x, at.z) + 0.02, z: at.z }); f.up(at); }
    }
  }
}
