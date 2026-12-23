const MIN_SLIP = 0.2, MIN_SPEED = 7, GRACE = 0.7, RATE = 13;
/** Scores continuous slides; the run banks after a short straight, and a crash loses it. */
export class DriftMeter {
  current = 0;
  private idle = 0;
  update(slip: number, speed: number, dt: number): { gained: number; banked: number } {
    if (slip > MIN_SLIP && speed > MIN_SPEED) { const gained = Math.min(slip, 1) * speed * RATE * dt; this.current += gained; this.idle = 0; return { gained, banked: 0 }; }
    if (!this.current || (this.idle += dt) < GRACE) return { gained: 0, banked: 0 };
    const banked = Math.round(this.current); this.current = 0;
    return { gained: 0, banked };
  }
  crash() { this.current = 0; }
}
