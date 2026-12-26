import * as THREE from 'three';
import { fightKeys } from './nextStep';
import { damp, dist, wrapAngle } from '../core/math';
import type { Look } from '../entities/character';
import { HOMIES, NAMES, type HomieId } from './cast';
import { Fight, type FightEvent, type FoeStyle } from './fight';
import type { Game } from './game';
import type { Npc } from './people';
import { addStat, addUnique, applyReward } from './state';

export interface Rowdy { id: string; name: string; look: Look; near: readonly [number, number]; style: FoeStyle; taunt: string; reply: string; gaveUp: string; won: string; pay: number }
/** Grown men who are looking for trouble. Nobody else can be fought. */
export const ROWDIES: readonly Rowdy[] = [
  { id: 'rowdy-karak', name: 'سعيد زنبرك', near: [-985, -1157], look: { face: 'stern', headgear: 'massar', robe: '#8fa3b0', accent: '#2f4858', skin: '#9c6847', width: 1.25, beard: 'full' }, style: { health: 70, pace: 1.7, power: 9, skill: 0.15 }, pay: 3,
    taunt: 'هيه أبو إيكو! موقفي هذا. من يوم كان رمل وهو موقفي.', reply: 'اسمك مكتوب عليه؟ ما أشوف إلا علكة لاصقة.', gaveUp: 'خلاص خلاص! خذ الموقف، وخذ العلكة بعد.', won: 'قلت لك موقفي. يلا، سلّم على الشباب.' },
  { id: 'rowdy-fuel', name: 'حمود بنشر', near: [-687, -517], look: { face: 'calm', outfit: 'kurta', headgear: 'cap', robe: '#6b4a3a', accent: '#1d2b38', skin: '#8f5f43', width: 1.1, beard: 'short' }, style: { health: 90, pace: 1.4, power: 11, skill: 0.25 }, pay: 5,
    taunt: 'سيارتك تسرّب زيت على ظلي. من بيغسل ظلي الحين؟', reply: 'ظلك يحتاج سمكرة مثلك.', gaveUp: 'وقف! نظارتي طاحت... أنا ما ألبس نظارة، بس وقف!', won: 'روح غيّر زيت، وغيّر أسلوبك معه.' },
  { id: 'rowdy-campus', name: 'خلفان بروتين', near: [-300, 40], look: { face: 'young', outfit: 'kurta', headgear: 'cap', robe: '#a83232', accent: '#1b1c1f', skin: '#b98260', width: 1.45, height: 1.06 }, style: { health: 120, pace: 1.2, power: 13, skill: 0.35 }, pay: 8,
    taunt: 'أنا أرفع ميتين كيلو. أنت موه ترفع، غير الغياب؟', reply: 'أرفع ضغط الدكتور صارم كل يوم.', gaveUp: 'طيب طيب! اليوم ما أكلت بيض، ما ينحسب!', won: 'اشرب حليب وارجع السنة الجاية.' },
];
const SPARRING: FoeStyle = { health: 80, pace: 1.6, power: 6, skill: 0.25 };
const SPAR_LINES: Partial<Record<HomieId, { start: string; gaveUp: string; won: string }>> = {
  tannah: { start: 'يلا! بس الوجه لا، عندي صورة بطاقة بكرة.', gaveUp: 'تعادل! أقول تعادل!', won: 'سجّلوها: طناح واحد، حيدوزو صفر.' },
  abboud: { start: 'بلاكمك، بس بعدها تعشيني. اتفقنا؟', gaveUp: 'خلاص، جعت.', won: 'فزت! والعشا عليك كبسة نفرين. حالي.' },
  arees: { start: 'على مهلك على المصر، ترا ملفوف من الفجر.', gaveUp: 'المصر! المصر مال! وقف!', won: 'وفزت وأنا كشخة. صوروني.' },
  abufarah: { start: 'لو انكسر شي في السكن، الحساب عليك.', gaveUp: 'وقف وقف! حسبتها، الضربة الجاية بخمسة ريال.', won: 'عليك ريالين أتعاب تدريب.' },
};
const LEASH = 13, STAND = 1.35, WALK = 2, COOL_OFF = 45, LOST_MONEY = 1;

interface Bout { npc: Npc; name: string; fight: Fight; gaveUp: string; won: string; rowdy?: Rowdy }

/** Fist fights: only with willing grown men, and they end with a joke instead of an injury. */
export class Brawl {
  bout: Bout | null = null;
  private readonly rested = new Map<string, number>();
  constructor(private readonly g: Game) {
    for (const r of ROWDIES) { const [x, z] = g.world.free(...r.near); g.people.join(r.id, r.look, x, z, Math.random() * 6); }
  }
  /** Everybody has calmed down. */
  forgive(): void { this.rested.clear(); }
  get active() { return this.bout !== null; }
  /** A rowdy close enough to answer back, unless he is still sulking. */
  challenger(): { rowdy: Rowdy; npc: Npc } | null {
    if (this.bout) return null;
    for (const rowdy of ROWDIES) { const npc = this.g.people.npcs.get(rowdy.id)!; if (dist(npc.x, npc.z, this.g.player.x, this.g.player.z) < 3 && this.g.clockTime > (this.rested.get(rowdy.id) ?? 0)) return { rowdy, npc }; }
    return null;
  }
  async provoke(rowdy: Rowdy, npc: Npc): Promise<void> {
    const { g } = this;
    if (await g.dialog.choose(rowdy.name, rowdy.taunt, [{ label: rowdy.reply, note: 'هوشة' }, { label: 'السموحة يا الغالي. (امشي)' }]) !== 0) { g.hud.toast('العاقل', 'اللي يمشي قبل الهوشة'); return; }
    this.begin({ npc, name: rowdy.name, fight: new Fight(rowdy.style), gaveUp: rowdy.gaveUp, won: rowdy.won, rowdy });
  }
  /** Friends spar for fun. Grandpa keeps out of it. */
  static spars(id: HomieId): boolean { return HOMIES.includes(id) && id in SPAR_LINES; }
  async spar(id: HomieId): Promise<void> {
    const lines = SPAR_LINES[id]; if (!lines) return;
    await this.g.dialog.line(NAMES[id], lines.start); this.begin({ npc: this.g.people.npcs.get(id)!, name: NAMES[id], fight: new Fight(SPARRING), gaveUp: lines.gaveUp, won: lines.won });
  }
  private begin(bout: Bout) { this.bout = bout; bout.npc.busy = true; this.g.hud.toast(fightKeys((k) => this.g.input.name(k)), 'وثالث لكمة ورا بعض توجع أكثر'); this.g.audio.blip(); }

  update(dt: number): void {
    const { bout, g } = this; if (!bout) return;
    const { npc, fight } = bout, p = g.player, d = dist(npc.x, npc.z, p.x, p.z), toFoe = Math.atan2(npc.x - p.x, npc.z - p.z);
    if (g.inCar || d > LEASH) { this.finish(); g.hud.toast('انسحاب تكتيكي', `${bout.name} يضحك من بعيد`); return; }
    if (d > STAND) { const step = Math.min(d - STAND, WALK * dt), c = g.world.collision.resolve(npc.x - Math.sin(toFoe) * step, npc.z - Math.cos(toFoe) * step, 0.35); npc.x = c.x; npc.z = c.z; }
    npc.heading += wrapAngle(toFoe + Math.PI - npc.heading) * damp(9, dt); p.heading += wrapAngle(toFoe - p.heading) * damp(d < 3 ? 10 : 0, dt); p.pushFrom(npc.x, npc.z, 0.85);
    const i = g.input, input = { punch: i.hit('KeyJ') || i.hit('Mouse0'), block: i.down('KeyK', 'Mouse2'), dodge: i.hit('KeyQ') };
    for (const e of fight.update(dt, input, d, Math.abs(wrapAngle(toFoe - p.heading)) < 1)) this.react(e, bout);
    p.body.fighting = fight.pose('player'); npc.body.fighting = fight.pose('foe'); npc.walking = d > STAND + 0.1 ? WALK : 0;
  }
  private react(e: FightEvent, bout: Bout) {
    const { g } = this;
    if (e.type === 'over') { void this.end(e.winner === 'player', bout); return; }
    const target = e.by === 'player' ? bout.npc : g.player;
    if (e.type === 'missed') { g.audio.swish(); return; }
    g.audio.punch(e.type === 'blocked' ? 0.35 : e.heavy ? 1 : 0.7);
    if (e.type === 'hit') { g.effects.smoke(target.x, g.world.field.at(target.x, target.z) + 1.1, target.z, '#d8c3a2'); g.chase.shake(e.heavy ? 0.16 : 0.08); }
    if (bout.rowdy && g.police.watching && !g.police.stars) { g.police.report(1); g.hud.toast('الدورية شافت الهوشة!', '', 'bad'); }
  }
  private async end(won: boolean, bout: Bout) {
    const settle = () => { if (bout.rowdy) this.g.happened({ type: 'fight', rowdy: bout.rowdy.id, won }); };
    const { g } = this; if (bout.rowdy) g.phone.film(won ? 'fightWon' : 'fightLost');
    const loser = won ? bout.npc.body : g.player.body, away = Math.atan2(bout.npc.x - g.player.x, bout.npc.z - g.player.z) + (won ? 0 : Math.PI); loser.fighting = undefined;
    const lay = await g.tumbles.fall(loser, new THREE.Vector3(Math.sin(away) * 1.8, 1.1, Math.cos(away) * 1.8), 1.5); if (lay && won) Object.assign(bout.npc, { x: lay.x, z: lay.z });
    await g.dialog.line(bout.name, won ? bout.gaveUp : bout.won); this.finish();
    if (won) { g.audio.fanfare(); g.update((s) => { const next = addStat(applyReward(s, { money: bout.rowdy?.pay ?? 0, rep: bout.rowdy ? 3 : 1 }), 'fights'); return bout.rowdy ? addUnique(next, 'visited', `beat:${bout.rowdy.id}`) : next; }); g.hud.toast(bout.rowdy ? 'كسبت الهوشة' : 'كسبت التحدي', bout.rowdy ? 'والناس بدت تعرفك. السمعة +٣' : 'والعشا على الخسران', 'win'); settle(); return; }
    g.audio.fail(); if (bout.rowdy) g.update((s) => applyReward(s, { money: -Math.min(LOST_MONEY, s.money), rep: -1 })); g.hud.toast('انهزمت بشرف', bout.rowdy ? 'ودفعت ريال حق اللصقات' : 'الشباب ما بينسوها', 'bad'); settle();
  }
  private finish() {
    const { bout, g } = this; if (!bout) return;
    if (bout.rowdy) this.rested.set(bout.rowdy.id, g.clockTime + COOL_OFF);
    bout.npc.busy = false; bout.npc.walking = 0; bout.npc.body.fighting = undefined; g.player.body.fighting = undefined; this.bout = null;
  }
}
