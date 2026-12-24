import { clamp } from '../core/math';

export type Side = 'player' | 'foe';
export type Move = 'guard' | 'punchLeft' | 'punchRight' | 'block' | 'parry' | 'dodge' | 'stagger' | 'yield';
export interface FighterPose { move: Move; /** 0 at the start of a move, 1 at its end. */ t: number }
export interface FightInput { punch: boolean; block: boolean; dodge: boolean }
export type FightEvent = { type: 'hit' | 'blocked' | 'missed'; by: Side; heavy: boolean } | { type: 'over'; winner: Side };
export interface FoeStyle { health: number; /** Seconds between attacks. */ pace: number; power: number; /** Chance to block a punch. */ skill: number }

const PUNCH = 0.42, IMPACT = 0.38, DODGE = 0.45, STAGGER = 0.38, PARRY = 0.3, WINDUP = 0.62, REACH = 1.75, COMBO_GAP = 0.85, DAMAGE = 9, HEAVY = 18, BLOCKED = 0.15;
interface Fighter { hp: number; move: Move; time: number; length: number; landed: boolean }
const fresh = (hp: number): Fighter => ({ hp, move: 'guard', time: 0, length: 1, landed: false });

/** A fair fist fight: every swing can be seen coming, and it ends when somebody has had enough. */
export class Fight {
  readonly player = fresh(100);
  readonly foe: Fighter;
  over = false;
  private combo = 0;
  private sincePunch = 9;
  private nextAttack: number;
  private left = false;
  constructor(private readonly style: FoeStyle, private readonly random: () => number = Math.random) { this.foe = fresh(style.health); this.nextAttack = style.pace; }

  get playerHealth() { return this.player.hp / 100; }
  get foeHealth() { return this.foe.hp / this.style.health; }
  pose(side: Side): FighterPose { const f = this[side]; return { move: f.move, t: clamp(f.time / f.length, 0, 1) }; }

  private start(f: Fighter, move: Move, length: number) { Object.assign(f, { move, length, time: 0, landed: false }); }
  private settle(f: Fighter, dt: number) { f.time += dt; if (f.move !== 'guard' && f.move !== 'block' && f.move !== 'yield' && f.time >= f.length) this.start(f, 'guard', 1); }

  update(dt: number, input: FightInput, distance: number, facing: boolean): FightEvent[] {
    if (this.over) return [];
    const events: FightEvent[] = [], { player, foe } = this;
    this.settle(player, dt); this.settle(foe, dt); this.sincePunch += dt;
    const free = player.move === 'guard' || player.move === 'block';
    if (free && input.dodge) this.start(player, 'dodge', DODGE);
    else if (free && input.punch) { this.combo = this.sincePunch < COMBO_GAP ? this.combo + 1 : 1; this.sincePunch = 0; this.left = !this.left; this.start(player, this.left ? 'punchLeft' : 'punchRight', PUNCH); }
    else if (free && input.block !== (player.move === 'block')) this.start(player, input.block ? 'block' : 'guard', 1);

    if (this.lands(player, IMPACT)) this.playerHits(events, distance <= REACH && facing);
    if (foe.move === 'guard' && distance <= REACH && (this.nextAttack -= dt) <= 0) { this.nextAttack = this.style.pace * (0.7 + this.random() * 0.7); this.start(foe, this.random() < 0.5 ? 'punchLeft' : 'punchRight', WINDUP); }
    if (this.lands(foe, 0.7)) this.foeHits(events, distance <= REACH);
    if (foe.hp <= 0 || player.hp <= 0) { const winner: Side = foe.hp <= 0 ? 'player' : 'foe'; this.over = true; this.start(winner === 'player' ? foe : player, 'yield', 1); events.push({ type: 'over', winner }); }
    return events;
  }
  private lands(f: Fighter, at: number): boolean { if ((f.move !== 'punchLeft' && f.move !== 'punchRight') || f.landed || f.time / f.length < at) return false; f.landed = true; return true; }
  private playerHits(events: FightEvent[], reaches: boolean) {
    const { foe } = this, heavy = this.combo % 3 === 0;
    if (!reaches) { events.push({ type: 'missed', by: 'player', heavy }); return; }
    if (foe.move === 'guard' && !heavy && this.random() < this.style.skill) { foe.hp -= DAMAGE * BLOCKED; this.start(foe, 'parry', PARRY); events.push({ type: 'blocked', by: 'player', heavy }); return; }
    foe.hp -= heavy ? HEAVY : DAMAGE; this.start(foe, 'stagger', heavy ? STAGGER * 1.6 : STAGGER); this.nextAttack = Math.max(this.nextAttack, 0.5); events.push({ type: 'hit', by: 'player', heavy });
  }
  private foeHits(events: FightEvent[], reaches: boolean) {
    const { player } = this;
    if (!reaches || player.move === 'dodge') { events.push({ type: 'missed', by: 'foe', heavy: false }); return; }
    if (player.move === 'block') { player.hp -= this.style.power * BLOCKED; events.push({ type: 'blocked', by: 'foe', heavy: false }); return; }
    player.hp -= this.style.power; this.start(player, 'stagger', STAGGER); this.combo = 0; events.push({ type: 'hit', by: 'foe', heavy: false });
  }
}
