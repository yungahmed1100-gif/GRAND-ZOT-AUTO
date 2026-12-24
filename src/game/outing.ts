import { dist } from '../core/math';
import { PLACE_NAMES } from '../world/createWorld';
import { OUTINGS, waiting, type Crush } from './crushes';
import type { Game } from './game';
import { addUnique, applyReward } from './state';

const HERE = 3, UNSEEN = 70, REP = 4;
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Meeting a friend in public: she waits at the place, they talk, and everybody goes home. */
export class Outing {
  private with: Crush | null = null;
  private arrived = false;
  /** Has said goodbye, and goes home once he is out of sight. */
  private leaving: string | null = null;
  constructor(private readonly g: Game) {}
  get active(): Crush | null { return this.with; }

  accept(id: string): void {
    const { g } = this, c = waiting(g.state.visited).find((o) => o.id === id); if (!c) return;
    if (this.with && this.with !== c) this.cancel();
    const [x, z] = g.world.places[c.outing]; this.with = c; this.arrived = false; g.guideTo({ x, z, name: PLACE_NAMES[c.outing] }); g.hud.toast(c.name, `تنتظرك في ${PLACE_NAMES[c.outing]}. لا تتأخر.`);
  }
  /** She is brought to the place while nobody is looking. */
  update(): void {
    const { g } = this, c = this.with, gone = this.leaving && g.people.npcs.get(this.leaving);
    if (this.leaving && gone && dist(gone.x, gone.z, g.player.x, g.player.z) > UNSEEN) { g.people.release(this.leaving); this.leaving = null; }
    if (!c || this.arrived) return;
    const n = g.people.npcs.get(c.id)!, [x, z] = g.world.places[c.outing], far = dist(x, z, g.player.x, g.player.z), seen = n.body.root.visible && dist(n.x, n.z, g.player.x, g.player.z) < UNSEEN; if (far < UNSEEN || seen) return;
    const [a, b] = c.outing === 'karak' ? g.world.landmarks.sites.karak.toWorld(-2.4, 5.6) : [x + 5, z + 4]; g.people.bring(c.id, a, b, Math.random() * 6); this.arrived = true;
  }
  /** Something else came up. */
  cancel(): void { if (!this.with) return; if (this.arrived) this.leaving = this.with.id; this.with = null; }
  get spot(): { x: number; z: number; r: number; label: string } | null { const c = this.with; if (!c || !this.arrived) return null; const n = this.g.people.npcs.get(c.id)!; return { x: n.x, z: n.z, r: HERE, label: `اجلس مع ${c.name}` }; }

  async meet(): Promise<void> {
    const { g } = this, c = this.with; if (!c) return;
    const o = OUTINGS[c.outing]; this.with = null; this.leaving = c.id; await g.dialog.line(c.name, o.open);
    for (const beat of o.beats) { const i = await g.dialog.choose(c.name, beat.she, beat.answers.map(([label]) => ({ label }))); await g.dialog.line(c.name, i < 0 ? pick(['سرحت؟ ما علينا.', 'وين رحت؟ أنا أكلمك.']) : beat.answers[i][1]); }
    await g.dialog.line(c.name, o.end);
    g.update((s) => ({ ...addUnique(applyReward(s, { rep: REP }), 'visited', `outing:${c.id}`), hour: Math.min(23.9, s.hour + 0.5) })); g.audio.fanfare(); g.phone.film('outing', o.caption); g.hud.toast('طلعة حلوة', `${c.name} · السمعة +٤`, 'win');
  }
}
