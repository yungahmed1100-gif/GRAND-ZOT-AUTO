/** Words a second somebody reads while he also plays, and the seconds it takes him to notice the text. */
const PACE = 2.4, NOTICE = 1.6, LEAST = 3, MOST = 11;
/** Seconds a text needs to be read once, without hurry. */
export const readingTime = (text: string): number => Math.min(MOST, Math.max(LEAST, NOTICE + text.split(/\s+/).filter(Boolean).length / PACE));

/** Seconds a goal stays on the screen, and seconds until the same goal counts as new again, as when a mission is tried once more. */
const SHOWN = 3, FORGOTTEN = 300;
/** Shows a goal when it first appears and takes it away again. */
export class Glance {
  private goal = '';
  private left = 0;
  private time = 0;
  private readonly seen = new Map<string, number>();
  /** One step in time; `dt` is 0 while the game stands still. True while the goal should be on the screen. */
  update(dt: number, goal: string): boolean {
    this.time += dt; this.left = Math.max(0, this.left - dt);
    const plain = goal.replace(/[\d٠-٩]+/g, '#'); // a changing number is not a new goal
    if (plain !== this.goal) { const last = this.seen.get(plain); this.goal = plain; this.left = last === undefined || this.time - last > FORGOTTEN ? SHOWN : 0; }
    this.seen.set(plain, this.time);
    return this.left > 0;
  }
  /** He asked to see it again. */
  again(): void { this.left = SHOWN; }
}
