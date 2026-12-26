/** Late frames lower the drawn resolution a little; a long steady run raises it again. */
const STEPS = [1, 0.925, 0.85] as const, LATE_MS = 18.4, SMOOTH_MS = 17.2, LATE_SECONDS = 2.5, SMOOTH_SECONDS = 12;
/** Weak devices may go lower, and then settle for an even 30 frames a second, which looks calmer than an uneven 40. */
const WEAK_STEPS = [1, 0.9, 0.8, 0.7] as const, HALF_MS = 1000 / 30, EARLY_MS = 4, HALF_LATE_MS = 42, STRUGGLE_SECONDS = 8;
/** Pauses such as loading or a hidden tab say nothing about drawing speed. */
const PAUSE_MS = 120;

export class RenderScale {
  private step = 0;
  private late = 0;
  private smooth = 0;
  private average = 16.7;
  /** Drawing 30 even frames a second. */
  halved = false;
  /** Not even those arrive in time. */
  struggling = false;
  constructor(private readonly weak = false) {}
  private get steps(): readonly number[] { return this.weak ? WEAK_STEPS : STEPS; }
  get value(): number { return this.steps[this.step]; }
  /** Should a frame be drawn this many seconds after the last one? */
  due(gap: number): boolean { return !this.halved || gap * 1000 >= HALF_MS - EARLY_MS; }
  /** Takes one frame's length in seconds and returns true when the resolution should change. */
  sample(dt: number): boolean {
    const ms = dt * 1000;
    if (ms <= 0 || ms > PAUSE_MS) return false;
    this.average += (ms - this.average) * 0.05;
    if (this.halved) { this.late = this.average > HALF_LATE_MS ? this.late + dt : 0; this.struggling = this.late > STRUGGLE_SECONDS; return false; }
    this.late = this.average > LATE_MS ? this.late + dt : 0; this.smooth = this.average < SMOOTH_MS ? this.smooth + dt : 0;
    if (this.late > LATE_SECONDS) {
      if (this.step < this.steps.length - 1) { this.step++; this.late = this.smooth = 0; return true; }
      // Half the frames leave twice the time, so some sharpness can come back.
      if (this.weak) { this.halved = true; this.step = 1; this.late = 0; return true; }
    }
    if (this.smooth > SMOOTH_SECONDS && this.step > 0) { this.step--; this.late = this.smooth = 0; return true; }
    return false;
  }
}
