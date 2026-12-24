import * as THREE from 'three';
import { arabicNumber } from '../ui/dom';
import { Character } from '../entities/character';
import { OFFICER_LOOK } from '../entities/officer';
import type { Plea } from '../entities/fightPose';
import type { Game } from './game';

export type ActId = 'sorry' | 'cry' | 'mother' | 'salute' | 'faint' | 'quiet';
export type MoodId = 'tired' | 'father' | 'strict';
interface Act { id: ActId; label: string; note: string; says: string; reply: string; plea: Plea['act'] }

/** How low he is willing to go. */
export const ACTS: readonly Act[] = [
  { id: 'sorry', label: '«آسف سيدي» عشر مرات', note: 'الكمية تغطي على النوعية', says: 'آسف سيدي آسف سيدي آسف سيدي آسف سيدي... لحظة، نفَس. آسف سيدي.', reply: 'سمعتك. سمعتك من أول وحدة.', plea: 'beg' },
  { id: 'cry', label: 'ابكي', note: 'بصوت عالي أحسن', says: 'آسف سيدي... هذي مب دموع، عيوني تعرق من الحر.', reply: 'خذ كلينكس. لا، خذ العلبة كلها.', plea: 'cry' },
  { id: 'mother', label: 'جيب طاري الوالدة', note: 'سلاح ثقيل', says: 'آسف سيدي! لو عرفت أمي بتبيع الإيكو وتعطيني سيكل أختي. الوردي سيدي!', reply: 'أمك معها حق في السيكل.', plea: 'mercy' },
  { id: 'salute', label: 'أدّي التحية', note: 'بثقة', says: 'حاضر سيدي! آسف سيدي! تحت أمرك سيدي!', reply: 'نزّل إيدك. وهذي اليسار أصلًا.', plea: 'salute' },
  { id: 'faint', label: 'سوّي نفسك مغمى عليك', note: 'آخر حل', says: 'آسف سيـ...', reply: 'قوم. رموشك تتحرك.', plea: 'beg' },
];
const QUIET: Act = { id: 'quiet', label: 'اسكت وادفع بكرامة', note: 'المخالفة كاملة', says: '... آسف سيدي. طلعت بروحها.', reply: 'واضح إنك ما تقدر.', plea: 'beg' };

/** What sort of officer it is today. The hint is all the player gets; `likes` is worth finding out. */
export const MOODS: Record<MoodId, { hint: string; likes: Record<ActId, number> }> = {
  tired: { hint: 'الشرطي يطالع الساعة. باقي له عشر دقايق ويخلص دوامه.', likes: { sorry: 0.35, cry: 0.1, mother: 0.15, salute: 0.2, faint: 0.05, quiet: 0 } },
  father: { hint: 'في سيارة الشرطي كرسي أطفال وعلبة عصير مكبوبة.', likes: { sorry: 0.15, cry: 0.3, mother: 0.35, salute: 0.05, faint: 0.2, quiet: 0 } },
  strict: { hint: 'الشرطي كاوي بدلته كوي يقطع. والقلم جاهز.', likes: { sorry: 0.1, cry: 0, mother: 0.1, salute: 0.35, faint: -0.1, quiet: 0 } },
};
const MOST_OFF = 0.6, ROUNDS = 2;
/** What is left to pay after the performance, in whole rials. Never free, never more than the fine. */
export const pleaded = (fine: number, mood: MoodId, acts: readonly ActId[]): number => {
  const pity = acts.reduce((sum, id, i) => sum + MOODS[mood].likes[id] * (acts.indexOf(id) === i ? 1 : 0.2), 0);
  return Math.ceil(fine * (1 - Math.max(0, Math.min(MOST_OFF, pity))));
};
const verdict = (fine: number, due: number) => due >= fine ? 'المخالفة كاملة. والتمثيل ما عليه رسوم.' : due > fine * 0.6 ? 'بخفف عنك. مب عشانك، عشان راسي.' : 'خلاص خلاص، روح! بس لا تقولها مرة ثانية.';

/** The side of the road: Haidozo, an officer, and no dignity at all. The rest of the game waits meanwhile. */
export class Pleading {
  active = false;
  private readonly officer = new Character(OFFICER_LOOK);
  private time = 0;
  constructor(private readonly g: Game) { this.officer.root.visible = false; g.addToScene(this.officer.root); }

  /** Plays the scene and returns what he has to pay. */
  async beg(fine: number): Promise<number> {
    const { g } = this, wasDriving = g.inCar, names = Object.keys(MOODS) as MoodId[], mood = names[Math.floor(Math.random() * names.length)], used: ActId[] = [];
    g.police.hideOfficers(); this.stage(wasDriving);
    try {
      await this.say('آسف سيدي.', 'beg'); await this.answer('ما قلت شي بعد.');
      await this.say('آسف سيدي. آسف سيدي. آسف سيدي.', 'beg');
      for (let round = 0; round < ROUNDS; round++) {
        const left = [...ACTS.filter((a) => !used.includes(a.id) && (a.id !== 'faint' || round > 0)), QUIET], i = await g.dialog.choose(round ? 'الشرطي لسا يكتب' : 'الشرطي فتح الدفتر', round ? 'محاولة أخيرة. كرامتك راحت، بس الفلوس لسا.' : MOODS[mood].hint, left, false), act = left[i] ?? QUIET;
        used.push(act.id); await this.say(act.says, act.plea);
        if (act.id === 'faint') await this.faint();
        await this.answer(act.reply); if (act.id === 'quiet') break;
      }
      const due = pleaded(fine, mood, used); await this.answer(`${verdict(fine, due)} ${arabicNumber(due)} ر.ع.`); await this.say('آسف سيدي.', 'beg');
      return due;
    } finally { this.clear(wasDriving); }
  }
  private stage(wasDriving: boolean) {
    const { g } = this, s = g.ride.state, h = wasDriving ? s.heading + Math.PI / 2 : g.player.heading, reach = wasDriving ? g.ride.body.width + 0.9 : 0, from = wasDriving ? s : g.player;
    if (wasDriving) { g.ride.state = { ...s, vx: 0, vz: 0 }; g.inCar = false; g.player.teleport(...g.world.free(from.x + Math.sin(h) * reach, from.z + Math.cos(h) * reach), h); }
    const { x, z } = g.player, [ox, oz] = g.world.free(x + Math.sin(h) * 1.5, z + Math.cos(h) * 1.5); this.active = true; this.time = 0;
    g.player.speed = 0; g.player.heading = Math.atan2(ox - x, oz - z); this.officer.root.visible = true;
    this.officer.root.position.set(ox, g.world.field.at(ox, oz) + 0.02, oz); this.officer.root.rotation.y = g.player.heading + Math.PI;
  }
  private clear(wasDriving: boolean) { const { g } = this; this.active = false; g.player.body.pleading = undefined; this.officer.root.visible = false; g.police.walkBack(this.officer.root.position.x, this.officer.root.position.z); if (wasDriving) g.inCar = true; }
  private async say(text: string, act: Plea['act']) { this.g.player.body.pleading = { act, time: this.time }; this.officer.pose = 'stand'; if (act === 'cry') this.g.audio.sob(); await this.g.dialog.line('حيدوزو', text, true); }
  private async answer(text: string) { this.officer.pose = 'talk'; await this.g.dialog.line('الشرطي', text); this.officer.pose = 'stand'; }
  private async faint() { const { g } = this, h = g.player.heading; g.player.body.pleading = undefined; await g.tumbles.fall(g.player.body, new THREE.Vector3(-Math.sin(h) * 0.7, 0.3, -Math.cos(h) * 0.7), 1); }

  /** Keeps both of them moving and the camera beside them while everything else stands still. */
  frame(dt: number): void {
    if (!this.active) return;
    const { g } = this, { player } = g, { camera } = g.chase, at = this.officer.root.position; this.time += dt;
    if (player.down) g.tumbleOn(dt); if (player.body.pleading) player.body.pleading.time = this.time;
    player.place(dt); this.officer.animate(0, dt);
    const mx = (player.x + at.x) / 2, mz = (player.z + at.z) / 2, a = player.heading - 1.15 + Math.sin(this.time * 0.25) * 0.12, x = mx + Math.sin(a) * 2.9, z = mz + Math.cos(a) * 2.9;
    camera.position.set(x, Math.max(at.y + 1.45, g.world.field.at(x, z) + 0.6), z); camera.lookAt(mx, at.y + 1.05, mz);
  }
}
