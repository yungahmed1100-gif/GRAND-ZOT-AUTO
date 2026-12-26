import { dist } from '../core/math';
import { Brawl } from './brawl';
import { HOSTEL_ITEMS } from '../world/hostel';
import { HOMIES, NAMES, NEIGHBOURS, NEIGHBOUR_TALK, type HomieId } from './cast';
import type { Game } from './game';
import { FIRST_MEETING } from './reactions';
import { HIS_SEAT } from '../world/rooms';
import { advice, questionFor, reply } from './classroom';
import { MISSIONS } from './missions';
import { choicesFor, CRUSHES, ROUNDS, SUCCESS_SCORE, type Crush } from './rizz';
import type { Npc } from './people';
import { SERGEANT } from './junction';
import { DOCTOR, TOWNSWOMEN, TREATMENT, type Townswoman } from './townswomen';
import { calledOf, chatOf } from './smalltalk';
import { addStat, addUnique, applyReward, buyUpgrade, carSpec, lectureStatus, MAX_LEVEL, OWN_PAINT, UPGRADE_COST, type UpgradeId } from './state';
import { arabicNumber } from '../ui/dom';

export interface Spot { x: number; z: number; r: number; label: string; run: () => void | Promise<void> }
/** How often a stranger mentions what he saw instead of his own affairs. */
const NOTICES = 0.65;
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const CAFES: { id: string; name: string; x: number; z: number }[] = [{ id: 'chapter', name: 'Chapter Tea', x: -253, z: -318 }, { id: 'sabah', name: 'بيت الصباح', x: -221, z: -1331 }, { id: 'kawa', name: 'كاوا كاوا', x: -943, z: -1161 }, { id: 'coffee-time', name: 'Coffee Time', x: -1050, z: -461 }];
const RIMS = [['فضي لامع', '#e3e6e9'], ['أسود', '#1b1c1f'], ['ذهبي', '#d8a53a'], ['أحمر', '#c4202f']] as const;
const PAINTS = [['رمادي الإيكو', OWN_PAINT], ['أحمر طماط', '#b5141f'], ['أبيض لؤلؤ', '#eceae4'], ['أسود ليل', '#17181b'], ['أزرق فلج', '#1c5f8a'], ['أخضر نخيل', '#2f5d3a'], ['ذهبي رمل', '#b58a4a']] as const, PAINT_COST = 5, DELIVERY_SPEED = 10.5, DELIVERY_SLACK = 22, KARAK_PRICE = 0.2, REPAIR_COST = 3;

/** Everything Haidozo can do on foot by pressing E. */
export class Activities {
  delivery: { x: number; z: number; name: string; left: number; pay: number } | null = null;
  private readonly refused = new Map<string, number>();
  private readonly greeted = new Map<string, number>();
  constructor(private readonly g: Game) {}

  spots(): Spot[] {
    if (this.g.indoors.room) return this.g.indoors.spots();
    const { g } = this, w = g.world, near = g.player, out: Spot[] = [], next = MISSIONS[g.state.mission];
    const add = (x: number, z: number, r: number, label: string, run: Spot['run']) => { if (dist(x, z, near.x, near.z) < r) out.push({ x, z, r, label, run }); };
    if (next && !g.runner.mission && !g.jobs.busy) add(...g.missionSpot, 3, `ابدا المهمة: ${next.title}`, () => g.startMission());
    for (const id of HOMIES) { const n = g.people.npcs.get(id)!; if (n.body.root.visible) add(n.x, n.z, 2, `سولف مع ${NAMES[id]}`, () => this.chat(id)); }
    const rowdy = g.brawl.challenger(); if (rowdy) add(rowdy.npc.x, rowdy.npc.z, 3, `${rowdy.rowdy.name} يطالعك بنظرة`, () => g.brawl.provoke(rowdy.rowdy, rowdy.npc));
    for (const c of CRUSHES) { if (g.outing.spot && g.outing.active === c) continue; const n = g.people.npcs.get(c.id)!; add(n.x, n.z, 2.4, `كلّم ${c.name}`, () => this.flirt(c)); }
    const karak = g.people.npcs.get('karak')!, mech = g.people.npcs.get('mechanic')!, prof = g.people.npcs.get('prof')!;
    add(karak.x, karak.z, 3.2, 'كرك ٧٧: اطلب أو اشتغل', () => this.karak()); add(mech.x, mech.z, 4, 'الورشة: طوّر الإيكو', () => this.workshop()); add(prof.x, prof.z, 3.5, 'ادخل المحاضرة', async () => { if (!await g.stories.offer('prof')) g.indoors.enter('lecture'); });
    for (const d of g.indoors.doors()) add(d.x, d.z, d.r, d.label, d.run);
    const racer = g.people.npcs.get('racer')!, { keeper } = g.jobs; if (!g.runner.mission && !g.race) { add(racer.x, racer.z, 3.2, 'مازن تيربو: سباق', async () => { if (!await g.stories.offer('racer')) await g.jobs.challenge(); }); add(keeper.x, keeper.z, 13, 'ضربات جزاء ضد الخباز', () => g.jobs.startShootout()); }
    for (const c of CAFES) { const p = w.graph.snap(c.x, c.z); add(p.x, p.z, 11, `اشرب شي في ${c.name}`, () => this.drink(c.id, c.name)); }
    for (const t of TOWNSWOMEN) { const n = g.people.npcs.get(t.id)!; if (n.body.root.visible) add(n.x, n.z, 2.4, t.id === DOCTOR && g.player.sore ? TREATMENT.offer : t.offer, () => this.visit(t)); }
    for (const id of NEIGHBOURS) { const n = g.people.npcs.get(id)!; if (n.body.root.visible && !g.runner.mission) add(n.x, n.z, 2.4, `سولف مع ${NAMES[id]}`, async () => { if (!await g.stories.offer(id)) await g.dialog.line(NAMES[id], pick(NEIGHBOUR_TALK[id])); }); }
    const { sergeant } = g; if (sergeant.active) add(sergeant.npc.x, sergeant.npc.z, 2.4, `كلّم ${SERGEANT}`, () => sergeant.talk());
    const surprise = g.surprises.spot; if (surprise) out.push(surprise);
    const outing = g.outing.spot; if (outing) add(outing.x, outing.z, outing.r, outing.label, () => g.outing.meet());
    if (!out.length && !g.runner.mission && !g.jobs.busy) for (const n of g.people.npcs.values()) if (n.role && n.haunt && !n.busy && n.body.root.visible) add(n.x, n.z, 1.9, `سولف مع ${calledOf(n)}`, () => this.greet(n));
    return out.sort((a, b) => dist(a.x, a.z, near.x, near.z) - dist(b.x, b.z, near.x, near.z));
  }

  async chat(id: HomieId) {
    if (await this.g.stories.offer(id)) return;
    if (!this.g.state.talkedTo.includes(id)) { for (const [who, text] of FIRST_MEETING[id]) await this.g.dialog.line(NAMES[who], text); this.g.update((s) => addUnique(s, 'talkedTo', id)); return; }
    if (id === 'abufarah' && this.g.state.hostel.length < HOSTEL_ITEMS.length && !this.g.runner.mission && await this.g.dialog.choose(NAMES[id], '(عيونه مغمضة) هذي مشية حيدوزو. تدفع ولا تسولف؟', [{ label: 'سوالف وكذا' }, { label: 'نحسّن السكن؟', note: 'فلوس' }]) === 1) { await this.furnish(); return; }
    if (Brawl.spars(id) && !this.g.runner.mission && await this.g.dialog.choose(NAMES[id], 'هلا حيدوزو!', [{ label: 'سوالف' }, { label: 'تحدي ملاكمة', note: 'مزح' }]) === 1) { await this.g.brawl.spar(id); return; }
    await this.g.dialog.line(NAMES[id], this.g.chatter.friend(id)); this.g.update((s) => addUnique(s, 'talkedTo', id)); }

  private async furnish(): Promise<void> {
    const { g } = this;
    for (;;) {
      const items = HOSTEL_ITEMS.filter((h) => !g.state.hostel.includes(h.id)); if (!items.length) return;
      const i = await g.dialog.choose(NAMES.abufarah, 'عندي قائمة. مرتبة حسب الألم.', items.map((h) => ({ label: h.name, note: `${arabicNumber(h.cost)} ر.ع`, disabled: g.state.money < h.cost }))); if (i < 0) return;
      const item = items[i]; g.update((s) => addUnique(applyReward(s, { money: -item.cost, rep: 3 }), 'hostel', item.id)); g.hostel.show(g.state.hostel); g.audio.fanfare(); g.hud.toast(item.name, item.joke, 'win');
    }
  }
  private drink(id: string, name: string) {
    if (this.g.state.money < KARAK_PRICE) { this.g.hud.toast('جيبك فاضي', 'حتى الكرك يبغى فلوس', 'bad'); return; }
    const first = !this.g.state.cafes.includes(id);
    this.g.update((s) => addUnique(applyReward(s, { money: -KARAK_PRICE, rep: first ? 2 : 0 }), 'cafes', id));
    this.g.hud.toast(name, first ? 'مكان جديد! السمعة +٢' : 'الله، يرد الروح.');
  }

  async karak() {
    const { g } = this, i = await g.dialog.choose('كرك ٧٧', 'هلا حيدوزو! موه تبغى اليوم؟', [{ label: 'كرك ساخن', note: `${arabicNumber(KARAK_PRICE, 3)} ر.ع` }, { label: 'اشتغل: توصيل طلب', note: g.jobs.busy ? 'مشغول' : 'فلوس', disabled: g.jobs.busy || (g.runner.mission !== null && g.runner.step?.type !== 'earn') }]);
    if (i === 0) this.drink('karak77', 'كرك ٧٧');
    if (i === 1) this.startDelivery();
  }
  startDelivery() {
    this.g.indoors.reset(); const { g } = this, options = g.world.map.places.map((p) => ({ p, s: g.world.graph.snap(p.x, p.z) })).filter(({ p, s }) => /[؀-ۿ]/.test(p.n) && s.distance < 60 && dist(s.x, s.z, g.player.x, g.player.z) > 350 && !['place_of_worship', ''].includes(p.k));
    const { p, s } = pick(options), route = g.world.graph.route([g.player.x, g.player.z], [s.x, s.z]), length = route.reduce((sum, q, i) => (i ? sum + dist(...q, ...route[i - 1]) : 0), 0);
    this.delivery = { x: s.x, z: s.z, name: p.n, left: length / DELIVERY_SPEED + DELIVERY_SLACK, pay: Math.round((1.5 + length / 600) * 10) / 10 };
    g.hud.toast('طلب جديد', `وصّل الكرك: ${p.n}`);
  }
  updateDelivery(dt: number) {
    const d = this.delivery, { g } = this;
    if (!d) return;
    d.left -= dt;
    if (dist(d.x, d.z, g.player.x, g.player.z) < 10) { this.delivery = null; g.update((s) => addStat(applyReward(s, { money: d.pay, rep: 1 }), 'deliveries')); g.happened({ type: 'paid', money: d.pay }); g.audio.fanfare(); g.hud.toast('وصل الطلب!', `+${arabicNumber(d.pay, 3)} ر.ع`, 'win'); }
    else if (d.left <= 0) { this.delivery = null; g.audio.fail(); g.hud.toast('برد الكرك', 'الزبون كنسل الطلب', 'bad'); }
  }

  private async workshop() {
    const { g } = this;
    for (;;) {
      const names: Record<UpgradeId, string> = { engine: 'المكينة', tyres: 'التواير', brakes: 'البريكات' }, ids: UpgradeId[] = ['engine', 'tyres', 'brakes'], s = g.state;
      const items = ids.map((id) => { const l = s.upgrades[id]; return { label: `${names[id]} (${arabicNumber(l)}/${arabicNumber(MAX_LEVEL)})`, note: l >= MAX_LEVEL ? 'كامل' : `${arabicNumber(UPGRADE_COST[l])} ر.ع`, disabled: l >= MAX_LEVEL || s.money < UPGRADE_COST[l] }; });
      const i = await g.dialog.choose('ورشة الأسطورة', `الإيكو؟ نخليها تطير. السرعة القصوى الحين تقريبًا ${arabicNumber(Math.round(carSpec(s.upgrades).topSpeed * 3.6))} كم/س.`, [...items, { label: 'رنجات جديدة', note: '٨ ر.ع', disabled: s.money < 8 }, { label: 'سمكرة وغسيل', note: g.ride.damage + g.ride.dirt < 1 ? 'نظيفة' : `${arabicNumber(REPAIR_COST)} ر.ع`, disabled: s.money < REPAIR_COST || g.ride.damage + g.ride.dirt * 100 < 1 }, { label: 'صبغ السيارة', note: g.police.stars ? `${arabicNumber(PAINT_COST)} ر.ع · وبدون أسئلة` : `${arabicNumber(PAINT_COST)} ر.ع`, disabled: s.money < PAINT_COST }]);
      if (i < 0) return;
      if (i < 3) { const next = buyUpgrade(s, ids[i]); if (next) { g.update(() => next); g.audio.fanfare(); g.hud.toast('تم التركيب', names[ids[i]], 'win'); } continue; }
      if (i === 4) { g.ride.repair(); g.update((st) => applyReward(st, { money: -REPAIR_COST })); g.audio.fanfare(); g.hud.toast('رجعت مثل الجديدة', 'لا تفرح، ثاني لفة وتنصدم', 'win'); continue; }
      if (i === 5) { await this.paint(); continue; }
      const r = await g.dialog.choose('الرنجات', 'أي لون؟', RIMS.map(([label]) => ({ label })));
      if (r >= 0) { g.update((st) => ({ ...applyReward(st, { money: -8 }), rims: RIMS[r][1] })); g.car.model.setRims(RIMS[r][1]); }
    }
  }

  private async paint() {
    const { g } = this, i = await g.dialog.choose('الصبغ', 'اختار لون. ينشف وأنت تشرب كرك.', PAINTS.map(([label]) => ({ label }))); if (i < 0) return;
    const [name, color] = PAINTS[i]; g.ride.model.setPaint(color); g.update((st) => ({ ...applyReward(st, { money: -PAINT_COST }), paint: g.driving.borrowed ? st.paint : color }));
    if (g.police.pursuit.forget()) g.hud.toast('ما عرفوك!', 'الشرطة تدوّر لون ثاني', 'win'); else g.hud.toast(name, g.police.stars ? 'بس الشرطة واقفة تتفرج عليك وأنت تصبغ' : 'لون يفتح النفس', g.police.stars ? 'bad' : 'win');
  }

  async lecture() {
    const { g } = this, status = lectureStatus(g.state);
    if (g.runner.mission) { await g.dialog.line(NAMES.prof, 'خلّص اللي في يدك أول، بعدين تعال.'); return; }
    if (status === 'closed') { await g.dialog.line(NAMES.prof, 'ما في محاضرة الحين. المحاضرات ٨ و١٠ و١٢ و٢.'); return; }
    if (status === 'done') { await g.dialog.line(NAMES.prof, 'حضرت اليوم خلاص. روح ذاكر، أو مثّل إنك تذاكر.'); return; }
    const early = status === 'onTime', { room } = g.indoors, question = questionFor(g.state.day);
    if (room && !g.hands.seated) g.hands.sit(room.seats[HIS_SEAT]);
    await g.dialog.line(NAMES.prof, early ? 'في الوقت! سجّلت لك حضور... بقلم رصاص.' : 'متأخر يا حيدوزو. الباب شفته؟ شوفه من الجهة الثانية المرة الجاية.');
    const right = await g.dialog.choose(`${NAMES.prof} يأشر عليك`, question.q, question.options.map((label) => ({ label })), false) === question.answer; await g.dialog.line(NAMES.prof, reply(right));
    g.update((s) => addStat(addUnique({ ...applyReward(s, { gpa: (early ? 0.09 : 0.02) + (right ? 0.05 : 0), attendance: early ? 4 : -5 }), hour: s.hour + 1.5 }, 'attended', `day${s.day}`), early ? 'onTime' : 'late'));
    g.hud.toast(early ? 'حضور كامل' : 'سجّلك متأخر', early ? `المعدل +${arabicNumber(right ? 0.14 : 0.09, 2)}` : 'الحضور -٥٪', early ? 'win' : 'bad');
  }
  async askProf(): Promise<void> { if (await this.g.stories.offer('prof')) return; await this.g.dialog.line(NAMES.prof, advice()); }

  async sleep() {
    const { g } = this;
    if (g.runner.mission) { g.hud.toast('ما وقت رقاد', 'خلّص المهمة أول'); return; }
    if (await g.dialog.choose('الفراش يناديك', 'ترقد للصبح؟ اللعبة تنحفظ.', [{ label: 'تصبحوا على خير' }]) !== 0) return;
    g.update((s) => ({ ...s, day: s.day + (s.hour > 7 ? 1 : 0), hour: 7 })); g.player.sore = 0; g.indoors.refresh(); g.hud.toast('صباح الخير', g.state.hostel.includes('ac') ? 'المكيف كان على ١٦. ابو فرح ما لاحظ.' : 'محاضرتك الساعة ٨');
  }

  /** A few words with somebody from the crowd. Kindness pays once a day per person. */
  async greet(n: Npc): Promise<void> {
    const { g } = this, who = calledOf(n), noticed = Math.random() < NOTICES ? g.chatter.stranger() : null;
    if (noticed) { if (await g.dialog.choose(who, noticed.text, [{ label: noticed.reply }]) === 0) await g.dialog.line(who, noticed.back); return; }
    const chat = chatOf(n, Number(n.id.replace(/\D/g, '')) + g.state.day), i = await g.dialog.choose(who, chat.says, chat.replies.map(({ text }) => ({ label: text })));
    if (i < 0) return;
    const reply = chat.replies[i], { reward } = reply; if (reward?.money && -reward.money > g.state.money) { await g.dialog.line(who, 'جيبك فاضي؟ خلها علي.'); return; }
    await g.dialog.line(who, reply.back); if (reply.then === 'delivery') this.startDelivery();
    if (!reward || this.greeted.get(n.id) === g.state.day) return;
    this.greeted.set(n.id, g.state.day); g.update((s) => applyReward(s, reward)); if (reward.money) g.hud.toast(who, `${reward.money > 0 ? '+' : '-'}${arabicNumber(Math.abs(reward.money), 3)} ر.ع`, reward.money > 0 ? 'win' : undefined);
  }

  /** A woman at work: treats him, sells him something, or asks a question once a day. */
  private async visit(t: Townswoman): Promise<void> {
    const { g } = this, day = g.state.day; g.update((s) => addUnique(s, 'visited', `visit:${t.id}`));
    if (t.id === DOCTOR && g.player.sore) {
      const i = await g.dialog.choose(t.name, TREATMENT.opens, TREATMENT.answers.map(({ label }) => ({ label }))); if (i < 0) return;
      await g.dialog.line(t.name, TREATMENT.answers[i].back); g.player.sore = 0; g.audio.fanfare(); g.hud.toast(t.name, TREATMENT.done, 'win'); return;
    }
    if (t.sells && !g.state.visited.includes(`notes:${day}`)) {
      const { label, cost, gpa, thanks, broke } = t.sells, i = await g.dialog.choose(t.name, 'هلا ولدي. تتفرج ولا تشتري؟', [{ label, note: `${arabicNumber(cost, 1)} ر.ع` }, { label: 'أتفرج وأسولف' }]); if (i < 0) return;
      if (i === 0) { if (g.state.money < cost) { await g.dialog.line(t.name, broke); return; } g.update((s) => addUnique(applyReward(s, { money: -cost, gpa }), 'visited', `notes:${day}`)); await g.dialog.line(t.name, thanks); g.hud.toast(label, `المعدل +${arabicNumber(gpa, 2)}`, 'win'); return; }
    }
    const v = t.visits[day % t.visits.length], i = await g.dialog.choose(`${t.name}، ${t.about}`, v.says, v.answers.map(({ label }) => ({ label }))); if (i < 0) return;
    const { back, reward } = v.answers[i]; await g.dialog.line(t.name, back); if (!reward || this.greeted.get(t.id) === day) return;
    this.greeted.set(t.id, day); g.update((s) => applyReward(s, reward));
  }

  private async flirt(c: Crush) {
    if (c.id === 'layan' && await this.g.stories.offer('layan')) return;
    const { g } = this, got = g.state.visited.includes(`number:${c.id}`);
    if (got) { await g.dialog.line(c.name, g.state.visited.includes(`outing:${c.id}`) ? pick(['هلا حيدوزو! كيف الإيكو؟ بعدها عايشة؟', 'هلا والله. طلعتنا الأخيرة أضحكتني أسبوع.']) : 'هلا حيدوزو! شوف جوالك، أرسلت لك.'); return; }
    if (this.refused.get(c.id) === g.state.day) { await g.dialog.line(c.name, 'قلت لك لا اليوم. احترم نفسك شوي.'); g.update((s) => applyReward(s, { rep: -3 })); g.hud.toast('لا يعني لا', 'السمعة -٣', 'bad'); return; }
    let score = 0, mood = c.about; const used: string[] = [];
    for (let round = 0; round < ROUNDS; round++) {
      const { she, choices } = choicesFor(c, round, Math.random, used), i = await g.dialog.choose(`${c.name} (${arabicNumber(round + 1)}/${arabicNumber(ROUNDS)})`, [mood, she].filter(Boolean).join(' '), [...choices.map(({ label }) => ({ label })), { label: 'السموحة، ما أبغى أعطلك. (امشي)' }]);
      if (i < 0 || i === choices.length) { g.hud.toast('محترم', 'انسحاب بكرامة'); return; }
      const said = choices[i]; score += said.score; used.push(said.label); mood = said.mood;
      if (said.score < 0) g.audio.fail(); else g.audio.blip();
    }
    if (c.talk) await g.dialog.line(c.name, mood);
    const won = score >= SUCCESS_SCORE;
    await g.dialog.line(c.name, won ? c.yes : c.no);
    if (won) { g.audio.fanfare(); g.update((s) => addUnique(addStat(applyReward(s, { rep: 5 }), 'numbers'), 'visited', `number:${c.id}`)); g.hud.toast('خذت الرقم!', `${c.name} · السمعة +٥`, 'win'); }
    else { this.refused.set(c.id, g.state.day); g.update((s) => addStat(applyReward(s, { rep: -1 }), 'roasts')); g.hud.toast('انجلدت', 'جرّب بكرة بأسلوب ثاني', 'bad'); }
  }
}
