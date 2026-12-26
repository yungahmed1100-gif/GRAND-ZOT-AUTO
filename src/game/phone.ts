import { dist } from '../core/math';
import { el } from '../ui/dom';
import { PhoneView } from '../ui/phone';
import { CONTACTS, inbox, LOAN, type CallEffect, type Contact } from './contacts';
import { NAMES } from './cast';
import type { Game } from './game';
import { PLACE_NAMES } from '../world/createWorld';
import type { PlaceId } from './missions';
import { nextPhoto } from './photoContest';
import { publish, type Moment } from './social';
import { addStat, applyReward, type Post } from './state';

const THUMB = [216, 270] as const, QUIET = 25, CALL_RANGE = 80, PARKED_AHEAD = 6;
/** Calls that send him back into town at once. */
const OUTSIDE: readonly CallEffect[] = ['job', 'taxi', 'haulKarak', 'haulWater', 'outing'];
/** Moments worth filming even right after another one. */
const BIG: readonly Moment[] = ['busted', 'escape', 'fightWon', 'fightLost', 'mission', 'photo', 'outing'];

/** Connects the phone to the game: calls that do something, a camera, and a feed filmed from real play. */
export class Phone {
  readonly view: PhoneView;
  /** Looking through the camera app. */
  shooting = false;
  private readonly finderText = el('p');
  private readonly finder = el('div', 'finder', this.finderText);
  private readonly pictures = new Map<number, string>();
  private pending: number | null = null;
  private lastFilmed = -QUIET;

  constructor(private readonly g: Game) {
    this.finder.hidden = true;
    this.view = new PhoneView({
      state: () => g.state, contacts: CONTACTS, messages: () => [...g.stories.messages(), ...inbox(g.state)], picture: (p: Post) => this.pictures.get(p.id),
      destinations: () => (Object.keys(PLACE_NAMES) as PlaceId[]).map((id) => ({ id, name: PLACE_NAMES[id], far: dist(...g.world.places[id], g.player.x, g.player.z) })).sort((a, b) => a.far - b.far),
      guide: (id) => this.guide(id as PlaceId), openMap: () => g.openMap(), call: (c) => { void this.call(c); }, reply: (m) => { if (m.action) this.apply(m.action.effect, m.action.who); }, shoot: () => this.aim(true),
    });
  }
  mount(ui: HTMLElement) { ui.append(this.finder, this.view.root); }
  get open() { return this.view.open; }

  /** Puts a clip of this moment in the feed. The picture is taken from the next frame. */
  film(moment: Moment, caption?: string): void {
    const { g } = this; if (!BIG.includes(moment) && g.clockTime - this.lastFilmed < QUIET) return;
    this.lastFilmed = g.clockTime; g.update((s) => publish(s, moment, Math.random, caption)); this.pending = g.state.posts[0].id;
    const kept = new Set(g.state.posts.map((p) => p.id)); for (const id of this.pictures.keys()) if (!kept.has(id)) this.pictures.delete(id);
  }
  /** Called right after a frame was drawn, the only time the picture can be read. */
  afterRender(canvas: HTMLCanvasElement): void {
    if (this.pending === null) return;
    const [w, h] = THUMB, small = document.createElement('canvas'), cut = Math.min(canvas.width, (canvas.height * w) / h); small.width = w; small.height = h;
    small.getContext('2d')!.drawImage(canvas, (canvas.width - cut) / 2, 0, cut, canvas.height, 0, 0, w, h);
    this.pictures.set(this.pending, small.toDataURL('image/jpeg', 0.8)); this.pending = null;
  }

  aim(on: boolean) { this.shooting = on; this.finderText.textContent = this.g.input.usingTouch ? 'اسحب ووجّه، وقول حق الشباب لا يرمشوا' : 'الماوس يحرّك · E صوّر · P ارجع'; this.finder.hidden = !on; this.g.hud.root.hidden = on; }
  shoot() {
    const { g } = this; this.film('photo'); g.update((s) => addStat(s, 'photos')); g.audio.shutter(); g.happened({ type: 'photo' }); g.jobs.photo();
    this.finder.classList.remove('flash'); void this.finder.offsetWidth; this.finder.classList.add('flash');
  }
  private guide(id: PlaceId) { const [x, z] = this.g.world.places[id]; this.g.guideTo({ x, z, name: PLACE_NAMES[id] }); this.g.hud.toast('الخريطة', `الطريق إلى ${PLACE_NAMES[id]}`); }

  private async call(c: Contact) {
    const { g } = this, answers = c.answers; g.audio.ring();
    if (await g.stories.offer(c.id)) return;
    if (c.effect === 'loan' && g.state.debt) { await this.repay(); return; }
    await g.dialog.line(NAMES[c.id], answers[Math.floor(Math.random() * answers.length)]); this.apply(c.effect);
  }
  private async repay() {
    const { g } = this, { debt, money } = g.state;
    if (money < debt) { await g.dialog.line(NAMES.abufarah, 'سلف فوق سلف؟ رجّع الأول، والدفتر يفرح.'); return; }
    if (await g.dialog.choose(NAMES.abufarah, 'هلا! متصل ترجع فلوسي صح؟', [{ label: 'رجّع ريالين' }, { label: 'الخط يقطع... ألو؟' }]) !== 0) return;
    g.update((s) => ({ ...applyReward(s, { money: -debt, rep: 1 }), debt: 0 })); g.hud.toast('خلص الدين', 'ابو فرح شطبه بمسطرة', 'win');
  }
  private apply(effect: CallEffect, who?: string) {
    const { g } = this; if (effect && OUTSIDE.includes(effect) && !g.runner.mission && !g.jobs.busy) g.indoors.reset();
    if (effect === 'outing' && who) { if (g.runner.mission || g.jobs.busy) g.hud.toast('مشغول', 'خلّص اللي في يدك أول'); else g.outing.accept(who); }
    if (effect === 'tale' && who) g.stories.start(who);
    if (effect === 'drop') g.stories.drop();
    if (effect === 'car') this.fetchCar();
    if (effect === 'loan') { g.update((s) => ({ ...applyReward(s, { money: LOAN }), debt: LOAN })); g.audio.fanfare(); }
    if (effect === 'job') { if (g.runner.mission || g.jobs.busy) g.hud.toast('مشغول', 'خلّص اللي في يدك أول'); else g.activities.startDelivery(); }
    if (effect === 'mission') { if (g.runner.mission) g.hud.toast('أنت فيها الحين', 'تابع الخط على الخريطة'); else g.guideTo({ x: g.missionSpot[0], z: g.missionSpot[1], name: 'مهمة' }); }
    if (effect === 'taxi') g.jobs.startTaxi();
    if (effect === 'haulKarak') g.jobs.startHaul('karak');
    if (effect === 'haulWater') g.jobs.startHaul('water');
    if (effect === 'photo') { const place = nextPhoto(g.state)?.place; if (place) this.guide(place); }
    if (effect === 'tow') this.tow();
  }
  private fetchCar() {
    const { g } = this, p = g.world.graph.snap(g.player.x, g.player.z);
    if (g.inCar && !g.driving.borrowed) { g.hud.toast('طناح سكت ثانيتين', 'أنت راكبها يا حيدوزو'); return; }
    if (p.distance > CALL_RANGE) { g.hud.toast('بعيد عن الشارع', 'قرّب من الشارع وطناح بيوصلها'); return; }
    g.car.state = { x: p.x + Math.sin(p.heading) * PARKED_AHEAD, z: p.z + Math.cos(p.heading) * PARKED_AHEAD, heading: p.heading, vx: 0, vz: 0, steer: 0 }; g.hud.toast('وصلت الإيكو', 'والمقعد مرجوع لورا للآخر', 'win');
  }
  private tow() {
    const { g } = this, cost = 4; if (g.car.damage + g.car.dirt < 1) { g.hud.toast('ما فيها شي', 'الأسطى زعل، كان يبغى الشغل'); return; }
    if (g.state.money < cost) { g.hud.toast('رصيدك ما يكفي', 'الأسطى ما يقبل الدفع بالوعود', 'bad'); return; }
    g.car.repair(); g.update((s) => applyReward(s, { money: -cost })); g.hud.toast('تصلحت الإيكو', 'أربعة ريال، ريال منهم مشوار', 'win');
  }
}
