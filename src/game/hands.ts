import * as THREE from 'three';
import { dist } from '../core/math';
import { arabicNumber } from '../ui/dom';
import type { Loose, Seat } from '../world/instances';
import type { Game } from './game';
import { bestStat } from './state';

const REACH = 1.5, THROW = 9.5, LIFT = 5.2, CARRY_HEIGHT = 1.02, CARRY_AHEAD = 0.42, NOTICED = 9, TIRED = 0.42, BODY = 0.35, FAR_THROW = 7, WATCHED = 6;
/** Hours that pass each second while he sits and does nothing. */
export const LOAFING = 0.12;
/** What goats run after. */
export const GOAT_FOOD: readonly string[] = ['ربطة برسيم', 'صندوق تمر', 'صندوق برتقال', 'صندوق طماط', 'صندوق لومي', 'حوض زرع'];
const LINES: Readonly<Record<string, string>> = {
  'نعال': 'سلاح الأمهات. استخدمه بحذر.', 'كرسي': 'الكرسي هذا شهد أعراس أكثر منك.', 'سلندر': 'شوي شوي، هذا غدا بيت كامل.', 'غرشة ماي': 'عشرين لتر، وظهرك عمره ٢٢ سنة.', 'حوض زرع': 'صاحبته تسقيه كل يوم وتسلم عليه.', 'سماعة': 'والله ما بتشتغل إلا على شيلة.', 'منقل': 'باقي فيه ريحة مشكاك أمس.',
  'صندوق تمر': 'خلاص. الحين صرت مشروع تجاري.', 'منشر': 'دشداشة منو هذي؟', 'سيكل': 'أرخص من البترول، وأسرع من الإيكو.', 'تاير': 'لو كان مقاس الإيكو ما رميته.', 'ربطة برسيم': 'العنز تطالعك باهتمام.', 'زولية': 'راعيتها غسلتها أمس.', 'كورة': 'ارجع يا ميسي بركة الموز.',
};
const WATCHERS = ['رجّعه مكانه يا ولد!', 'خالتي، حيدوزو يرمي أغراضكم!', 'هذا اللي يدرس هندسة؟', 'صوّرته. بكرة في القروب.'], SITTING = ['الوقت يمشي. وأنت لا.', 'قلت بجلس دقيقة.', 'هذي جلسة واحد عليه تسليم بكرة.', 'الكرسي أريح من سرير السكن.'];
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** What Haidozo does with loose things on foot: picks them up, throws them, sits on them. */
export class Hands {
  held: { mesh: THREE.Mesh; thing: Loose } | null = null;
  seat: Seat | null = null;
  private flying: { mesh: THREE.Mesh; name: string; from: readonly [number, number]; time: number } | null = null;
  constructor(private readonly g: Game) {}
  get seated(): boolean { return this.seat !== null; }
  private get free(): boolean { const { g } = this; return !g.inCar && !g.player.down && !g.brawl.active && !g.jobs.shootout; }

  /** The hint for whatever is within reach. */
  prompt(): string | null {
    const { g } = this; if (!this.free) return null;
    if (this.seat) return `${g.input.name('C')} · قوم`; if (g.indoors.room) return g.indoors.chair() ? `${g.input.name('C')} · اجلس` : null;
    if (this.held) return `${g.input.name('G')} · ارمي ${this.held.thing.name}`;
    const near = g.driving.props.closest(g.player.x, g.player.z, REACH); if (!near) return null;
    return `${g.input.name('G')} · شيل ${near.name}${near.seat && !g.runner.mission ? ` · ${g.input.name('C')} · اجلس` : ''}`;
  }
  /** Picks up the nearest thing, or throws what he holds. */
  grab(): void {
    const { g } = this; if (!this.free || this.seat) return;
    if (this.held) { this.toss(); return; }
    const taken = g.driving.props.pick(g.player.x, g.player.z, REACH); if (!taken) return;
    this.held = taken; g.scene.add(taken.mesh); g.audio.clatter(6); g.hud.toast(taken.thing.name ?? '', LINES[taken.thing.name ?? ''] ?? 'مب لك، بس محد شاف.');
  }
  private toss(): void {
    const { g } = this, h = this.held; if (!h) return;
    const a = g.player.heading, power = THROW * Math.max(TIRED, 1 - (h.thing.mass ?? 8) / 30), run = g.player.speed * 0.6; this.held = null; g.player.body.carrying = false;
    g.driving.props.release(h.mesh, h.thing, new THREE.Vector3(Math.sin(a) * (power + run), LIFT, Math.cos(a) * (power + run)), new THREE.Vector3(Math.cos(a) * 5, Math.random() * 3, -Math.sin(a) * 5));
    g.audio.swish(); this.flying = { mesh: h.mesh, name: h.thing.name ?? '', from: [g.player.x, g.player.z], time: 0 };
  }
  /** Puts it down without ceremony, when he gets into a car or into trouble. */
  drop(): void { const h = this.held; this.seat = null; this.g.player.body.pose = 'stand'; this.g.player.perch = 0; if (!h) return; this.held = null; this.g.player.body.carrying = false; this.g.driving.props.release(h.mesh, h.thing, new THREE.Vector3(), new THREE.Vector3()); }

  /** Sits on the nearest chair, or gets up. */
  sit(wanted?: Seat): void {
    const { g } = this; if (this.seat) { const s = this.seat; this.drop(); if (g.indoors.room) { g.player.teleport(...this.standUp(s), g.player.heading); return; } const a = g.player.heading; g.player.teleport(...g.world.free(s.x + Math.sin(a) * 0.6, s.z + Math.cos(a) * 0.6), a); return; }
    if (!this.free || this.held || g.runner.mission) return;
    const near = wanted ?? (g.indoors.room ? g.indoors.chair() : g.driving.props.closest(g.player.x, g.player.z, REACH, true)); if (!near?.seat) return;
    const e = near.place.elements; this.seat = near; g.player.teleport(near.x, near.z, Math.atan2(e[8], e[10])); g.player.perch = near.seat + e[13] - g.world.field.at(near.x, near.z); g.player.body.pose = 'sit'; g.hud.toast('جلسة', pick(SITTING));
  }

  /** A free spot next to a chair in a room: in front, beside or behind it. */
  private standUp(s: Seat): [number, number] {
    const { g } = this, e = s.place.elements, h = Math.atan2(e[8], e[10]);
    for (const [ahead, side] of [[0.5, 0], [0.15, 0], [0, 0.6], [0, -0.6], [-0.5, 0]]) { const x = s.x + Math.sin(h) * ahead + Math.cos(h) * side, z = s.z + Math.cos(h) * ahead - Math.sin(h) * side; if (!g.world.collision.resolve(x, z, BODY).hit) return [x, z]; }
    return [g.indoors.room!.inside.x, g.indoors.room!.inside.z];
  }
  update(dt: number): void {
    const { g } = this; if ((this.held || this.seat) && !this.free) this.drop();
    if (this.held) { const { mesh, thing } = this.held, { x, z, heading, lift } = g.player, { half, centre } = g.driving.props.sizeOf(thing), ahead = CARRY_AHEAD + Math.min(0.4, half.z); g.player.body.carrying = true; mesh.rotation.set(0, heading, 0); mesh.position.set(x + Math.sin(heading) * ahead, g.world.field.at(x, z) + lift + CARRY_HEIGHT - centre.y + Math.min(0.25, half.y * 0.4), z + Math.cos(heading) * ahead); }
    const f = this.flying; if (!f || (f.time += dt) < 1.1) return;
    this.flying = null; this.landed(f.name, f.mesh.position.x, f.mesh.position.z, dist(...f.from, f.mesh.position.x, f.mesh.position.z));
  }
  private landed(name: string, x: number, z: number, far: number): void {
    const { g } = this, best = g.state.stats.farthestThrow; g.happened({ type: 'throw', metres: far });
    if (GOAT_FOOD.includes(name) && g.goats.lure(x, z)) { g.audio.bleat(); g.hud.toast('العنز', 'شافت الأكل قبلك.'); return; }
    if (far > best + 0.5 && far > FAR_THROW) { g.update((s) => bestStat(s, 'farthestThrow', Math.round(far * 10) / 10)); g.hud.toast('رقم قياسي!', `رميت ${name} ${arabicNumber(far, 1)} متر`, 'win'); return; }
    if (g.people.startle(x, z, NOTICED) && g.people.within(x, z, WATCHED)) g.hud.toast('واحد في الشارع', pick(WATCHERS));
  }
}
