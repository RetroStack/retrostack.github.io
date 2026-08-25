import { binToX, DEFAULT_PHOSPHOR_ID, findTrigger, phosphorById, SCOPE_PHOSPHORS } from "../scopePalette";

describe("phosphor presets", () => {
  it("has a preset for the default id", () => {
    expect(phosphorById(DEFAULT_PHOSPHOR_ID).id).toBe(DEFAULT_PHOSPHOR_ID);
  });

  it("falls back rather than returning undefined for an unknown id", () => {
    expect(phosphorById("does-not-exist")).toBe(SCOPE_PHOSPHORS[0]);
  });

  it("keeps the trace readable against its own screen", () => {
    for (const preset of SCOPE_PHOSPHORS) {
      expect(preset.foreground).not.toBe(preset.background);
      expect(preset.grid).not.toBe(preset.foreground);
    }
  });
});

describe("findTrigger", () => {
  const sine = (length: number, phase: number) =>
    Float32Array.from({ length }, (_, i) => Math.sin((2 * Math.PI * i) / 64 + phase));

  it("locks onto a rising zero crossing", () => {
    const samples = sine(256, 0);
    const index = findTrigger(samples);

    expect(samples[index - 1]).toBeLessThanOrEqual(0);
    expect(samples[index]).toBeGreaterThan(0);
  });

  it("finds the same point in the cycle whatever the phase", () => {
    // The whole purpose: two frames of the same tone must start at the same
    // place in the waveform, or the trace crawls sideways.
    const a = sine(256, 0);
    const b = sine(256, Math.PI / 2);

    const valueAt = (samples: Float32Array) => samples[findTrigger(samples) + 8];
    expect(valueAt(a)).toBeCloseTo(valueAt(b), 5);
  });

  it("returns zero for silence rather than searching forever", () => {
    expect(findTrigger(new Float32Array(256))).toBe(0);
  });

  it("only searches the first half, so there is a screen's worth left to draw", () => {
    const late = new Float32Array(256);
    late[200] = 1;

    expect(findTrigger(late)).toBe(0);
  });
});

describe("binToX", () => {
  it("spans the full width", () => {
    expect(binToX(1, 512, 800)).toBeCloseTo(0, 5);
    expect(binToX(512, 512, 800)).toBeCloseTo(800, 5);
  });

  it("gives each octave the same width", () => {
    // 100 Hz→200 Hz must occupy as much screen as 1 kHz→2 kHz, which is what
    // makes a bass line and a lead equally legible.
    const octave = (low: number) => binToX(low * 2, 512, 800) - binToX(low, 512, 800);

    expect(octave(4)).toBeCloseTo(octave(64), 5);
  });

  it("clamps below the first bin instead of returning -Infinity", () => {
    expect(binToX(0, 512, 800)).toBe(0);
  });
});
