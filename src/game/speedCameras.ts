import * as THREE from 'three';
import { dist } from '../core/math';
import { arabicNumber, el } from '../ui/dom';
import { LENS_HEIGHT, type Radar } from '../world/landmarks/radars';
import { canvasTexture } from '../world/textures';
import type { Game } from './game';
import { addUnique, applyReward } from './state';

/** What the sign says, and what the camera lets pass. */
export const LIMIT_KMH = 80, TOLERANCE_KMH = 90;
export const RADAR_FINE = 3;
const RANGE = 24, REST = 25, FLASH_TIME = 0.32, ON_MAP = 240, SECOND_SHOT = 0.17;
export type Billing = 'pays' | 'owner' | 'later' | 'broke';

/** Who pays: the owner of a borrowed car, nobody in the middle of a job, and nobody without money. */
export const billing = (o: { borrowed: boolean; busy: boolean; money: number }): Billing => o.borrowed ? 'owner' : o.busy ? 'later' : o.money > 0 ? 'pays' : 'broke';
/** The camera that catches him now, or -1. */
export const caughtBy = (radars: readonly Radar[], rest: readonly number[], x: number, z: number, kmh: number): number => kmh <= TOLERANCE_KMH ? -1 : radars.findIndex((r, i) => r.working && !(rest[i] > 0) && dist(r.x, r.z, x, z) < RANGE);

const LINES: Record<Billing, readonly ((kmh: string, fine: string) => string)[]> = {
  pays: [(v, f) => `سرعتك ${v} والشارع ٨٠. المخالفة ${f} ر.ع، والصورة علينا.`, (v, f) => `سرعتك ${v}. طلعت مغمض عيونك، وبعد تدفع ${f} ر.ع.`, (v, f) => `الإيكو توصل ${v}؟ الرادار ما صدّق وصوّر مرتين. ${f} ر.ع.`],
  owner: [(v) => `سرعتك ${v}. المخالفة راحت لراعي السيارة، الله يعينه.`, (v) => `سرعتك ${v} بسيارة غيرك. بيوصله مسج وهو يتقهوى.`],
  later: [(v) => `سرعتك ${v}. شافك مشغول وقال هالمرة تمشي.`],
  broke: [(v) => `سرعتك ${v}. الرادار شاف رصيدك واستحى.`],
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Roadside cameras: a double flash, a small fine and an unflattering picture. They never call the police. */
export class SpeedCameras {
  private readonly rest: number[] = [];
  private readonly glow: THREE.Sprite;
  private readonly veil = el('div', 'radar-flash');
  private since = Infinity;

  constructor(private readonly g: Game, ui: HTMLElement) {
    const map = canvasTexture(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.16, '#f4f8ff'); r.addColorStop(0.4, 'rgba(190,215,255,.35)'); r.addColorStop(1, 'rgba(170,200,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.glow.scale.setScalar(9);
    g.addToScene(this.glow); ui.append(this.veil);
  }
  private get radars(): readonly Radar[] { return this.g.world.landmarks.radars; }
  /** Working cameras near enough to show on the small map. */
  near(): Radar[] { const { x, z } = this.g.player; return this.radars.filter((r) => r.working && dist(r.x, r.z, x, z) < ON_MAP); }

  update(dt: number): void {
    const { g } = this; for (let i = 0; i < this.radars.length; i++) this.rest[i] = Math.max(0, (this.rest[i] ?? 0) - dt);
    this.since += dt;
    const t = this.since > SECOND_SHOT ? this.since - SECOND_SHOT : this.since; this.glow.material.opacity = this.since > SECOND_SHOT + FLASH_TIME ? 0 : Math.max(0, 1 - t / FLASH_TIME) ** 2;
    if (!g.inCar) return;
    const { x, z } = g.ride.state, i = caughtBy(this.radars, this.rest, x, z, g.ride.kmh); if (i >= 0) this.shoot(i, g.ride.kmh);
  }
  private shoot(i: number, kmh: number): void {
    const { g } = this, r = this.radars[i], bill = billing({ borrowed: g.driving.borrowed && g.ride !== g.driving.prize, busy: Boolean(g.runner.mission) || g.jobs.busy, money: g.state.money }), fine = bill === 'pays' ? Math.min(RADAR_FINE, g.state.money) : 0;
    this.rest[i] = REST; this.since = 0; this.glow.position.set(r.x, r.y + LENS_HEIGHT, r.z); g.audio.shutter();
    this.veil.classList.remove('on'); void this.veil.offsetWidth; this.veil.classList.add('on');
    g.update((s) => addUnique(fine ? applyReward(s, { money: -fine }) : s, 'visited', `radar:${i}`)); if (bill !== 'later') g.phone.film('radar');
    g.hud.toast('ابتسم للرادار!', pick(LINES[bill])(arabicNumber(Math.round(kmh)), arabicNumber(fine, Number.isInteger(fine) ? 0 : 1)), bill === 'pays' ? 'bad' : undefined);
  }
}
