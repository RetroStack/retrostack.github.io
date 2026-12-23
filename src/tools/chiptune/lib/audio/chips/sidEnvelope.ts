/**
 * MOS 6581/8580 envelope generator.
 *
 * An 8-bit envelope counter driven by a 15-bit rate counter. The rate counter
 * ticks once per chip cycle and steps the envelope whenever it reaches the
 * period for the current stage.
 *
 * ## Rate periods
 *
 * Derived here from the datasheet's published attack times rather than
 * transcribed from another emulator. Attack sweeps all 256 envelope levels, so a
 * stage's period in cycles is `time * clock / 256` at the datasheet's 1 MHz
 * reference.
 *
 * ## Exponential decay
 *
 * Decay and release are not linear. The envelope counter's step rate is divided
 * progressively as the level falls — by 2 at 93, 4 at 54, 8 at 26, 16 at 14 and
 * 30 at 6 — which is what makes decay and release take roughly three times the
 * attack time for the same register value, matching the datasheet's separate
 * decay/release column.
 *
 * ## The ADSR delay bug
 *
 * The rate counter is free-running and is not reset when the rate register
 * changes. Write a shorter rate while the counter has already passed the new
 * period and there is no match to be had until the counter wraps all the way
 * around its 15-bit range — up to 32768 cycles of silence, about 33 ms.
 *
 * This is not a defect to be smoothed away. It is why "hard restart" exists:
 * drivers deliberately set a fast release and gate off a few frames early so the
 * envelope is in a known state before the next note. A tool that quietly fixed
 * the bug would make that technique meaningless and would not sound like a C64.
 */

/** The rate counter is 15 bits wide. */
const RATE_COUNTER_MAX = 0x8000;

/** Attack durations in milliseconds for rate values 0-15, from the datasheet. */
export const ATTACK_TIMES_MS = [
  2, 8, 16, 24, 38, 56, 68, 80, 100, 250, 500, 800, 1000, 3000, 5000, 8000,
] as const;

/**
 * Release durations in milliseconds for rate values 0-15: the datasheet's
 * decay/release column, which is three times its attack column throughout.
 */
export const RELEASE_TIMES_MS = ATTACK_TIMES_MS.map((milliseconds) => milliseconds * 3);

/** The clock the datasheet's timings are quoted at. */
export const DATASHEET_CLOCK_HZ = 1000000;

/** Envelope steps in a full attack sweep. */
const ENVELOPE_STEPS = 256;

/**
 * Rate counter periods, in chip cycles per envelope step.
 *
 * Attack covers 256 steps in the datasheet's stated time, so the period is that
 * time divided across the steps.
 */
export const RATE_PERIODS = ATTACK_TIMES_MS.map((milliseconds) =>
  Math.max(1, Math.round((milliseconds * DATASHEET_CLOCK_HZ) / 1000 / ENVELOPE_STEPS)),
);

/** Envelope levels at which the decay/release step rate divides further. */
const EXPONENTIAL_THRESHOLDS: ReadonlyArray<readonly [level: number, divisor: number]> = [
  [0xff, 1],
  [0x5d, 2],
  [0x36, 4],
  [0x1a, 8],
  [0x0e, 16],
  [0x06, 30],
];

export type EnvelopeStage = "attack" | "decay" | "sustain" | "release";

export class SidEnvelope {
  /** 0..15 register values. */
  attack = 0;
  decay = 0;
  sustain = 0;
  release = 0;

  private rateCounter = 0;
  private envelope = 0;
  private stage: EnvelopeStage = "release";
  private gateOn = false;
  private exponentialCounter = 0;
  private exponentialPeriod = 1;
  private holdZero = true;
  /**
   * Set when a rate change left the counter past the new period, so it has to
   * wrap the full 15-bit range before it can match again.
   */
  private awaitingWrap = false;

  reset(): void {
    this.attack = 0;
    this.decay = 0;
    this.sustain = 0;
    this.release = 0;
    this.rateCounter = 0;
    this.envelope = 0;
    this.stage = "release";
    this.gateOn = false;
    this.exponentialCounter = 0;
    this.exponentialPeriod = 1;
    this.holdZero = true;
    this.awaitingWrap = false;
  }

  /** Current output, 0..255. */
  get output(): number {
    return this.envelope;
  }

  get currentStage(): EnvelopeStage {
    return this.stage;
  }

  /** Sustain is a 4-bit value replicated across 8 bits, so 15 means full scale. */
  get sustainLevel(): number {
    return (this.sustain & 0x0f) * 0x11;
  }

  private get currentPeriod(): number {
    switch (this.stage) {
      case "attack":
        return RATE_PERIODS[this.attack & 0x0f];
      case "decay":
      case "sustain":
        return RATE_PERIODS[this.decay & 0x0f];
      case "release":
        return RATE_PERIODS[this.release & 0x0f];
    }
  }

  /**
   * Raise or lower the gate bit.
   *
   * Gating on always restarts the attack, from wherever the envelope currently
   * sits — it does not reset to zero, which is why a re-gated note can begin
   * partway up.
   */
  setGate(on: boolean): void {
    if (on && !this.gateOn) {
      this.stage = "attack";
      this.holdZero = false;
      this.noteRateChange();
    } else if (!on && this.gateOn) {
      this.stage = "release";
      this.noteRateChange();
    }
    this.gateOn = on;
  }

  /**
   * Called whenever the active rate period may have changed.
   *
   * If the free-running counter is already past the new period, it cannot match
   * until it wraps — the ADSR delay bug.
   */
  noteRateChange(): void {
    if (this.rateCounter >= this.currentPeriod) {
      this.awaitingWrap = true;
    }
  }

  private updateExponentialPeriod(): void {
    for (const [level, divisor] of EXPONENTIAL_THRESHOLDS) {
      if (this.envelope === level) {
        this.exponentialPeriod = divisor;
        return;
      }
    }
    if (this.envelope === 0) {
      this.exponentialPeriod = 1;
      this.holdZero = true;
    }
  }

  /**
   * Put the envelope where a note has brought it: the gate up for `heldCycles`
   * from nothing, and then, unless `releasedCycles` is null, down for that
   * many.
   *
   * For a seek, which has no time to clock a voice through the seconds a note
   * has been sounding. It takes the same steps `clock` takes, a step at a
   * time and not a cycle at a time: one for each rate period on the way up,
   * and on the way down one for each period times the divisor of the level it
   * has reached. The rates are the ones in the registers now.
   *
   * The gate is left as the note has it, so a driver that writes it again
   * starts nothing. The rate counter starts from zero, which is where a hard
   * restart leaves it.
   */
  fastForward(heldCycles: number, releasedCycles: number | null): void {
    const attackPeriod = RATE_PERIODS[this.attack & 0x0f];
    let level = Math.min(0xff, Math.floor(Math.max(0, heldCycles) / attackPeriod));
    let cycles = Math.max(0, heldCycles) - level * attackPeriod;
    // As `clock` leaves it after an attack: undivided until a threshold is met on the way down.
    let divisor = 1;
    let stage: EnvelopeStage = level === 0xff ? "decay" : "attack";

    const fallTo = (floor: number, period: number) => {
      while (level > floor && cycles >= period * divisor) {
        cycles -= period * divisor;
        level--;
        divisor = EXPONENTIAL_THRESHOLDS.find(([threshold]) => threshold === level)?.[1] ?? divisor;
      }
    };

    if (stage === "decay") {
      fallTo(this.sustainLevel, RATE_PERIODS[this.decay & 0x0f]);
      if (level <= this.sustainLevel) stage = "sustain";
    }
    if (releasedCycles !== null) {
      stage = "release";
      cycles = Math.max(0, releasedCycles);
      fallTo(0, RATE_PERIODS[this.release & 0x0f]);
    }

    this.envelope = level;
    this.stage = stage;
    this.gateOn = releasedCycles === null;
    this.exponentialPeriod = level === 0 ? 1 : divisor;
    this.exponentialCounter = 0;
    this.rateCounter = 0;
    this.awaitingWrap = false;
    this.holdZero = level === 0 && stage !== "attack";
  }

  /** Advance one chip cycle. */
  clock(): void {
    this.rateCounter++;

    if (this.awaitingWrap) {
      if (this.rateCounter < RATE_COUNTER_MAX) return;
      this.rateCounter = 0;
      this.awaitingWrap = false;
      return;
    }

    if (this.rateCounter < this.currentPeriod) return;
    this.rateCounter = 0;

    if (this.stage === "attack") {
      // Attack is linear: every rate period is one step, all the way to full.
      this.envelope = Math.min(0xff, this.envelope + 1);
      this.exponentialCounter = 0;
      this.exponentialPeriod = 1;
      if (this.envelope === 0xff) {
        this.stage = "decay";
      }
      return;
    }

    if (this.holdZero) return;

    // Decay, sustain and release all fall, and all divide their step rate as the
    // level drops.
    this.exponentialCounter++;
    if (this.exponentialCounter < this.exponentialPeriod) return;
    this.exponentialCounter = 0;

    if (this.stage === "decay" && this.envelope <= this.sustainLevel) {
      this.stage = "sustain";
      return;
    }
    if (this.stage === "sustain") {
      // Sustain holds until the gate falls. A sustain register lowered mid-note
      // resumes the fall, which is what the hardware does.
      if (this.envelope <= this.sustainLevel) return;
      this.stage = "decay";
    }

    if (this.envelope > 0) {
      this.envelope--;
      this.updateExponentialPeriod();
    }
    if (this.envelope === 0) {
      this.holdZero = true;
    }
  }
}
