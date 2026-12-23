/** Late frames lower the drawn resolution a little; a long steady run raises it again. */
const STEPS = [1, 0.925, 0.85] as const, LATE_MS = 18.4, SMOOTH_MS = 17.2, LATE_SECONDS = 2.5, SMOOTH_SECONDS = 12;
/** Pauses such as loading or a hidden tab say nothing about drawing speed. */
const PAUSE_MS = 120;

export class RenderScale {
  private step = 0;
  private late = 0;
  private smooth = 0;
  private average = 16.7;
  get value(): number { return STEPS[this.step]; }
  /** Takes one frame's length in seconds and returns true when the resolution should change. */
  sample(dt: number): boolean {
    const ms = dt * 1000;
    if (ms <= 0 || ms > PAUSE_MS) return false;
    this.average += (ms - this.average) * 0.05;
    this.late = this.average > LATE_MS ? this.late + dt : 0; this.smooth = this.average < SMOOTH_MS ? this.smooth + dt : 0;
    if (this.late > LATE_SECONDS && this.step < STEPS.length - 1) { this.step++; this.late = this.smooth = 0; return true; }
    if (this.smooth > SMOOTH_SECONDS && this.step > 0) { this.step--; this.late = this.smooth = 0; return true; }
    return false;
  }
}
