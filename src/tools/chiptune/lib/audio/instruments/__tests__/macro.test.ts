import { constantMacro, EMPTY_MACRO, isMacroActive, macro, macroValueAt, rampMacro } from "../macro";

describe("macro builders", () => {
  it("builds an empty macro that contributes nothing", () => {
    expect(EMPTY_MACRO.steps).toEqual([]);
    expect(macroValueAt(EMPTY_MACRO, 0, null)).toBe(0);
    expect(isMacroActive(EMPTY_MACRO)).toBe(false);
  });

  it("builds a constant macro that holds one value forever", () => {
    const held = constantMacro(12);

    for (const tick of [0, 1, 50, 5000]) {
      expect(macroValueAt(held, tick, null)).toBe(12);
    }
  });

  it("builds a ramp between two values", () => {
    const ramp = rampMacro(15, 0, 6);

    expect(ramp.steps).toHaveLength(6);
    expect(ramp.steps[0]).toBe(15);
    expect(ramp.steps[5]).toBe(0);
    for (let i = 1; i < ramp.steps.length; i++) {
      expect(ramp.steps[i]).toBeLessThan(ramp.steps[i - 1]);
    }
  });

  it("builds a single-step ramp without dividing by zero", () => {
    expect(rampMacro(10, 0, 1).steps).toEqual([0]);
    expect(rampMacro(10, 0, 0).steps).toHaveLength(1);
  });

  it("reports whether a macro is active", () => {
    expect(isMacroActive(null)).toBe(false);
    expect(isMacroActive(undefined)).toBe(false);
    expect(isMacroActive(constantMacro(1))).toBe(true);
  });
});

describe("macroValueAt — attack and sustain", () => {
  it("steps through the table one tick at a time", () => {
    const table = macro([1, 2, 3, 4]);

    expect([0, 1, 2, 3].map((tick) => macroValueAt(table, tick, null))).toEqual([1, 2, 3, 4]);
  });

  it("holds the last value when there is no loop", () => {
    const table = macro([5, 3, 1]);

    expect(macroValueAt(table, 3, null)).toBe(1);
    expect(macroValueAt(table, 500, null)).toBe(1);
  });

  it("repeats from the loop point once the table runs out", () => {
    const table = macro([9, 7, 5, 4], 2, null);

    expect(macroValueAt(table, 3, null)).toBe(4);
    expect(macroValueAt(table, 4, null)).toBe(5);
    expect(macroValueAt(table, 5, null)).toBe(4);
    expect(macroValueAt(table, 6, null)).toBe(5);
  });

  it("loops a single-step region without stalling", () => {
    const table = macro([8, 6], 1, null);

    for (const tick of [1, 2, 3, 100]) {
      expect(macroValueAt(table, tick, null)).toBe(6);
    }
  });

  it("ignores a loop point beyond the sustain region", () => {
    const table = macro([4, 3], 9, null);

    expect(macroValueAt(table, 50, null)).toBe(3);
  });
});

describe("macroValueAt — release", () => {
  it("jumps to the release section once the note is gated off", () => {
    const table = macro([15, 15, 15, 8, 4, 0], 2, 3);

    expect(macroValueAt(table, 5, null)).toBe(15); // still sustaining
    expect(macroValueAt(table, 5, 0)).toBe(8);
    expect(macroValueAt(table, 5, 1)).toBe(4);
    expect(macroValueAt(table, 5, 2)).toBe(0);
  });

  it("holds the final value at the end of the release", () => {
    const table = macro([15, 8, 0], null, 1);

    expect(macroValueAt(table, 0, 50)).toBe(0);
  });

  it("stops the sustain region at the release point", () => {
    const table = macro([10, 9, 3, 0], null, 2);

    // Held notes never reach index 2 or 3, holding index 1 instead.
    expect(macroValueAt(table, 2, null)).toBe(9);
    expect(macroValueAt(table, 99, null)).toBe(9);
  });

  it("loops within the sustain region only", () => {
    const table = macro([12, 10, 11, 4, 0], 1, 3);

    expect(macroValueAt(table, 3, null)).toBe(10);
    expect(macroValueAt(table, 4, null)).toBe(11);
    expect(macroValueAt(table, 5, null)).toBe(10);
  });

  it("keeps sustaining when a macro has no release section", () => {
    const table = macro([6, 7], 0, null);

    expect(macroValueAt(table, 4, 10)).toBe(macroValueAt(table, 4, null));
  });

  it("ignores a release point past the end of the table", () => {
    const table = macro([6, 7], null, 9);

    expect(macroValueAt(table, 1, 3)).toBe(7);
  });
});
