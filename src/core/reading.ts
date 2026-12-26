/** Words a second somebody reads while he also plays, and the seconds it takes him to notice the text. */
const PACE = 2.4, NOTICE = 1.6, LEAST = 3, MOST = 11;
/** Seconds a text needs to be read once, without hurry. */
export const readingTime = (text: string): number => Math.min(MOST, Math.max(LEAST, NOTICE + text.split(/\s+/).filter(Boolean).length / PACE));

/** Seconds before an instruction he has already read may open again by itself. */
const FORGOTTEN = 40;
/** Opens an instruction when it is new, and closes it once there was time to read it. */
export class Glance {
  private text = '';
  private left = 0;
  private time = 0;
  private readonly read = new Map<string, number>();
  /** One step in time; `dt` is 0 while the game stands still. True while the text should be open. An `urgent` text opens every time it comes back. */
  update(dt: number, text: string, urgent = false): boolean {
    this.time += dt; this.left = Math.max(0, this.left - dt);
    const plain = text.replace(/[\d٠-٩]+/g, '#'); // a changing number is not a new instruction
    if (plain !== this.text) {
      this.text = plain; const last = this.read.get(plain);
      if (urgent || last === undefined || this.time - last > FORGOTTEN) this.left = readingTime(text);
    }
    if (this.left > 0) this.read.set(plain, this.time);
    return this.left > 0;
  }
  /** He asked for it: opens it again, or closes it early. */
  toggle(text: string): void { this.left = this.left > 0 ? 0 : readingTime(text); }
}
