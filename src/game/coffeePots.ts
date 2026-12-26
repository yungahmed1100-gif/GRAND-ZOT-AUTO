import * as THREE from 'three';
import { dist } from '../core/math';
import { arabicNumber } from '../ui/dom';
import { bake } from '../world/bake';
import { standard } from '../world/kit';
import { VIEW } from '../world/reach';
import { DALLAHS } from './dallahs';
import type { Game } from './game';
import { applyReward } from './state';

/** Metres from which a pot can be seen, and at which he picks it up. */
const SEEN = 170, REACHED = 2.6, SPIN = 1.6, FLOATS = 0.7;

/** One brass pot in a single mesh. */
function brassPot(): THREE.Group {
  const brass = standard('#e0a93b', { metalness: 0.9, roughness: 0.22, emissive: '#6b4408' }), pot = new THREE.Group();
  const part = (g: THREE.BufferGeometry, x: number, y: number, turn = 0) => { const m = new THREE.Mesh(g, brass); m.position.set(x, y, 0); m.rotation.z = turn; m.castShadow = true; pot.add(m); };
  const belly = [[0.2, 0], [0.27, 0.12], [0.24, 0.26], [0.1, 0.4], [0.14, 0.56], [0.15, 0.6]].map(([r, y]) => new THREE.Vector2(r, y));
  part(new THREE.LatheGeometry(belly, 20), 0, 0);
  part(new THREE.ConeGeometry(0.15, 0.24, 16), 0, 0.72); // lid
  part(new THREE.ConeGeometry(0.05, 0.36, 8), 0.26, 0.42, -0.9); // spout
  part(new THREE.TorusGeometry(0.16, 0.022, 8, 18, Math.PI), -0.13, 0.36, Math.PI / 2); // handle
  bake(pot); return pot;
}

/** The coffee pots hidden around the town. */
export class CoffeePots {
  private readonly pots: readonly { mesh: THREE.Group; x: number; z: number }[];
  constructor(private readonly g: Game) {
    const pot = brassPot(), { free, field } = g.world;
    this.pots = DALLAHS.map(([wx, wz]) => { const [x, z] = free(wx, wz, 0.8), mesh = pot.clone(); mesh.position.set(x, field.at(x, z) + FLOATS, z); g.addToScene(mesh); return { mesh, x, z }; });
  }
  /** Shows what this save has not found yet. */
  show(): void { this.pots.forEach((p, i) => { p.mesh.visible = !this.g.state.dallahs.includes(i); }); }
  update(dt: number): void {
    const { g } = this;
    this.pots.forEach(({ mesh, x, z }, i) => {
      const away = dist(x, z, g.player.x, g.player.z); mesh.visible = !g.state.dallahs.includes(i) && away < SEEN * VIEW.reach;
      if (!mesh.visible) return; mesh.rotation.y += dt * SPIN; if (away < REACHED) this.take(i);
    });
  }
  private take(i: number): void {
    const { g } = this; this.pots[i].mesh.visible = false; g.audio.fanfare();
    g.hud.toast('حصّلت دلّة!', `${arabicNumber(g.state.dallahs.length + 1)} من ${arabicNumber(DALLAHS.length)}`, 'win');
    g.update((s) => applyReward({ ...s, dallahs: [...s.dallahs, i] }, { money: 2, rep: 1 }));
  }
}
