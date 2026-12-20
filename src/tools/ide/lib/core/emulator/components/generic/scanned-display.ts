/**
 * A row of seven-segment digits lit one at a time, fast enough to look lit
 * together: the trainers' displays.
 *
 * The chip that drives the display says, whenever its lines change, which
 * digits are selected and which segments are on. A digit keeps what it last
 * showed for a moment after it is let go, as the eye does, and is dark once
 * nothing has refreshed it for longer than that.
 */

/** How long a digit that is no longer driven still shows, in CPU cycles: a tenth of a second at 1 MHz. */
export const DIGIT_PERSISTENCE = 100_000;

export class ScannedDisplay {
  private readonly shown: Uint8Array;
  /** Cycles since each digit was last driven. */
  private readonly idle: Float64Array;
  private selected: (digit: number) => boolean = () => false;
  private segments = 0;

  constructor(readonly digitCount = 6) {
    this.shown = new Uint8Array(digitCount);
    this.idle = new Float64Array(digitCount).fill(Infinity);
  }

  /** The lines as they are now: the digits selected, and the segments on (a in bit 0 to g in bit 6, the point in bit 7). */
  drive(selected: (digit: number) => boolean, segments: number): void {
    this.selected = selected;
    this.segments = segments & 0xff;
    this.refresh();
  }

  /** Time passes: a digit that is being driven stays fresh, the others fade. */
  tick(cycles: number): void {
    for (let digit = 0; digit < this.digitCount; digit++) this.idle[digit] += cycles;
    this.refresh();
  }

  reset(): void {
    this.selected = () => false;
    this.segments = 0;
    this.shown.fill(0);
    this.idle.fill(Infinity);
  }

  /** What each digit shows, leftmost first. */
  digits(): number[] {
    return Array.from(this.shown, (segments, digit) => (this.idle[digit]! <= DIGIT_PERSISTENCE ? segments : 0));
  }

  private refresh(): void {
    if (this.segments === 0) return;
    for (let digit = 0; digit < this.digitCount; digit++) {
      if (!this.selected(digit)) continue;
      this.shown[digit] = this.segments;
      this.idle[digit] = 0;
    }
  }
}
