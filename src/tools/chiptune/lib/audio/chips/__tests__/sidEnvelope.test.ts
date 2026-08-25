import { ATTACK_TIMES_MS, DATASHEET_CLOCK_HZ, RATE_PERIODS, SidEnvelope } from "../sidEnvelope";

/** Run the envelope until a predicate holds, returning the cycles taken. */
function cyclesUntil(envelope: SidEnvelope, predicate: () => boolean, limit = 40_000_000): number {
  for (let cycle = 1; cycle <= limit; cycle++) {
    envelope.clock();
    if (predicate()) return cycle;
  }
  return Number.POSITIVE_INFINITY;
}

function gated(attack: number, decay: number, sustain: number, release: number): SidEnvelope {
  const envelope = new SidEnvelope();
  envelope.attack = attack;
  envelope.decay = decay;
  envelope.sustain = sustain;
  envelope.release = release;
  envelope.setGate(true);
  return envelope;
}

describe("RATE_PERIODS", () => {
  it("has one entry per 4-bit rate value", () => {
    expect(RATE_PERIODS).toHaveLength(16);
    expect(ATTACK_TIMES_MS).toHaveLength(16);
  });

  it("rises monotonically, so a larger register value is always slower", () => {
    for (let rate = 1; rate < RATE_PERIODS.length; rate++) {
      expect(RATE_PERIODS[rate]).toBeGreaterThan(RATE_PERIODS[rate - 1]);
    }
  });

  it("is never zero, which would step the envelope every cycle", () => {
    for (const period of RATE_PERIODS) expect(period).toBeGreaterThanOrEqual(1);
  });

  it("reproduces the datasheet's attack times across 256 steps", () => {
    for (let rate = 0; rate < 16; rate++) {
      const milliseconds = (RATE_PERIODS[rate] * 256 * 1000) / DATASHEET_CLOCK_HZ;
      // Rounding to whole cycles moves the fastest rates by a few percent.
      expect(milliseconds).toBeCloseTo(ATTACK_TIMES_MS[rate], rate < 2 ? -1 : 0);
    }
  });
});

describe("SidEnvelope — attack", () => {
  it("starts silent and rises to full scale", () => {
    const envelope = gated(0, 0, 15, 0);

    expect(envelope.output).toBe(0);
    cyclesUntil(envelope, () => envelope.output === 255);
    expect(envelope.output).toBe(255);
  });

  it("rises linearly, one step per rate period", () => {
    const envelope = gated(2, 0, 15, 0);
    const period = RATE_PERIODS[2];

    for (let step = 1; step <= 10; step++) {
      for (let cycle = 0; cycle < period; cycle++) envelope.clock();
      expect(envelope.output).toBe(step);
    }
  });

  it("takes the datasheet's time for its rate value", () => {
    for (const rate of [0, 4, 8]) {
      const envelope = gated(rate, 0, 15, 0);
      const cycles = cyclesUntil(envelope, () => envelope.output === 255);
      const milliseconds = (cycles * 1000) / DATASHEET_CLOCK_HZ;

      expect(milliseconds).toBeCloseTo(ATTACK_TIMES_MS[rate], rate === 0 ? -1 : 0);
    }
  });

  it("moves on to decay once it reaches full scale", () => {
    const envelope = gated(0, 5, 8, 0);
    cyclesUntil(envelope, () => envelope.output === 255);

    expect(envelope.currentStage).toBe("decay");
  });

  it("restarts the attack when re-gated part-way up, without dropping to zero", () => {
    const envelope = gated(6, 0, 15, 0);
    cyclesUntil(envelope, () => envelope.output > 50);
    const level = envelope.output;

    envelope.setGate(false);
    envelope.setGate(true);

    expect(envelope.output).toBe(level);
    expect(envelope.currentStage).toBe("attack");
  });
});

describe("SidEnvelope — decay and sustain", () => {
  it("falls to the sustain level and holds there", () => {
    const envelope = gated(0, 3, 8, 0);
    cyclesUntil(envelope, () => envelope.currentStage === "sustain");

    expect(envelope.output).toBeCloseTo(envelope.sustainLevel, -1);

    for (let i = 0; i < 200000; i++) envelope.clock();
    expect(envelope.output).toBeCloseTo(envelope.sustainLevel, -1);
  });

  it("replicates the 4-bit sustain across 8 bits, so 15 is full scale", () => {
    const envelope = new SidEnvelope();

    envelope.sustain = 15;
    expect(envelope.sustainLevel).toBe(255);
    envelope.sustain = 8;
    expect(envelope.sustainLevel).toBe(136);
    envelope.sustain = 0;
    expect(envelope.sustainLevel).toBe(0);
  });

  it("skips decay entirely at full sustain", () => {
    const envelope = gated(0, 8, 15, 0);
    cyclesUntil(envelope, () => envelope.output === 255);
    envelope.clock();

    expect(envelope.output).toBe(255);
  });

  it("decays all the way to silence at zero sustain", () => {
    const envelope = gated(0, 2, 0, 0);

    expect(cyclesUntil(envelope, () => envelope.output === 0 && envelope.currentStage !== "attack")).toBeLessThan(
      10_000_000,
    );
  });

  it("resumes falling when the sustain register is lowered mid-note", () => {
    const envelope = gated(0, 2, 12, 0);
    cyclesUntil(envelope, () => envelope.currentStage === "sustain");

    envelope.sustain = 4;
    cyclesUntil(envelope, () => envelope.output <= envelope.sustainLevel);

    expect(envelope.output).toBeLessThanOrEqual(4 * 0x11);
  });
});

describe("SidEnvelope — exponential shaping", () => {
  it("slows as the level falls, so decay takes about three times a linear sweep", () => {
    const envelope = gated(0, 4, 0, 0);
    cyclesUntil(envelope, () => envelope.output === 255);
    const decayCycles = cyclesUntil(envelope, () => envelope.output === 0);

    // The datasheet quotes decay and release at three times the attack time for
    // the same register value; the exponential segments are what produce that.
    const linearCycles = RATE_PERIODS[4] * 256;
    expect(decayCycles).toBeGreaterThan(linearCycles * 2);
    expect(decayCycles).toBeLessThan(linearCycles * 4);
  });

  it("spends progressively longer on each step as it approaches silence", () => {
    const envelope = gated(0, 6, 0, 0);
    cyclesUntil(envelope, () => envelope.output === 255);

    const timeToFall = (from: number, to: number) => {
      cyclesUntil(envelope, () => envelope.output <= from);
      return cyclesUntil(envelope, () => envelope.output <= to);
    };

    const highRange = timeToFall(200, 180);
    const lowRange = timeToFall(30, 10);

    // Twenty steps near silence take far longer than twenty steps near the top.
    expect(lowRange).toBeGreaterThan(highRange * 4);
  });
});

describe("SidEnvelope — release", () => {
  it("falls to silence when the gate drops", () => {
    const envelope = gated(0, 0, 15, 2);
    cyclesUntil(envelope, () => envelope.output === 255);

    envelope.setGate(false);
    cyclesUntil(envelope, () => envelope.output === 0);

    expect(envelope.output).toBe(0);
    expect(envelope.currentStage).toBe("release");
  });

  it("stays silent once it reaches zero", () => {
    const envelope = gated(0, 0, 15, 0);
    cyclesUntil(envelope, () => envelope.output === 255);
    envelope.setGate(false);
    cyclesUntil(envelope, () => envelope.output === 0);

    for (let i = 0; i < 100000; i++) envelope.clock();

    expect(envelope.output).toBe(0);
  });

  it("takes longer with a higher release value", () => {
    const measure = (release: number) => {
      const envelope = gated(0, 0, 15, release);
      cyclesUntil(envelope, () => envelope.output === 255);
      envelope.setGate(false);
      return cyclesUntil(envelope, () => envelope.output === 0);
    };

    expect(measure(6)).toBeGreaterThan(measure(2) * 2);
  });
});

describe("SidEnvelope — the ADSR delay bug", () => {
  it("stalls when a rate change leaves the counter past the new period", () => {
    const envelope = new SidEnvelope();
    envelope.attack = 15; // very slow: a long rate period
    envelope.decay = 0;
    envelope.sustain = 15;
    envelope.release = 0;
    envelope.setGate(true);

    // Let the free-running counter climb well past the fast period.
    for (let i = 0; i < 5000; i++) envelope.clock();
    expect(envelope.output).toBe(0);

    // Switching to the fastest attack should be instant, but the counter has
    // already passed period 8 and must wrap the full 15-bit range first.
    envelope.attack = 0;
    envelope.noteRateChange();

    let stalled = 0;
    while (envelope.output === 0 && stalled < 40000) {
      envelope.clock();
      stalled++;
    }

    expect(stalled).toBeGreaterThan(20000);
    expect(stalled).toBeLessThan(33000);
  });

  it("does not stall when the counter has not yet passed the new period", () => {
    const envelope = new SidEnvelope();
    envelope.attack = 0;
    envelope.sustain = 15;
    envelope.setGate(true);

    // Only a couple of cycles in, so period 8 is still ahead.
    envelope.clock();
    envelope.attack = 2;
    envelope.noteRateChange();

    const cycles = cyclesUntil(envelope, () => envelope.output > 0);
    expect(cycles).toBeLessThan(RATE_PERIODS[2] + 2);
  });

  it("supports the hard-restart technique of gating off early with a fast release", () => {
    const envelope = gated(8, 8, 12, 15);
    cyclesUntil(envelope, () => envelope.currentStage === "sustain");

    // A driver sets the fastest release, gates off, waits a few frames, and the
    // envelope is reliably at zero before the next note.
    envelope.release = 0;
    envelope.setGate(false);
    const cycles = cyclesUntil(envelope, () => envelope.output === 0);

    expect(cycles).toBeLessThan(DATASHEET_CLOCK_HZ / 10);
  });
});

describe("SidEnvelope — reset and determinism", () => {
  it("returns to power-on state", () => {
    const envelope = gated(4, 4, 8, 4);
    cyclesUntil(envelope, () => envelope.output > 100);

    envelope.reset();

    expect(envelope.output).toBe(0);
    expect(envelope.currentStage).toBe("release");
    expect(envelope.attack).toBe(0);
  });

  it("produces an identical envelope from identical input", () => {
    const trace = () => {
      const envelope = gated(3, 5, 9, 4);
      const levels: number[] = [];
      for (let i = 0; i < 200000; i++) {
        envelope.clock();
        if (i % 1000 === 0) levels.push(envelope.output);
      }
      return levels;
    };

    expect(trace()).toEqual(trace());
  });
});
