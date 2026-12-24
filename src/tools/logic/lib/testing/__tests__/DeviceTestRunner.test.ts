/**
 * The runner that checks each device against its own declared cases.
 *
 * Two ways a case could pass without the device having been tested:
 *
 * - An input written as `undefined`, which is how this codebase writes
 *   Invalid, was skipped. An "Undefined input" case then ran on the pin's
 *   resting value and proved nothing about Invalid.
 * - A device whose compute threw is faulted, and a faulted device's outputs
 *   are driven Invalid. A case that expected Invalid outputs therefore
 *   passed on a device that had crashed.
 */
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { runDeviceTests } from "@/tools/logic/lib/testing/DeviceTestRunner";

/** Run a device's tests with some of its definition replaced for the duration. */
function withDefinition<T>(type: string, patch: Record<string, unknown>, run: () => T): T {
  const definition = DEVICE_INDEX[type] as unknown as Record<string, unknown>;
  const original = Object.fromEntries(Object.keys(patch).map((key) => [key, definition[key]]));
  const errors = jest.spyOn(console, "error").mockImplementation(() => {});
  Object.assign(definition, patch);
  try {
    return run();
  } finally {
    Object.assign(definition, original);
    errors.mockRestore();
  }
}

describe("an input a case gives as Invalid", () => {
  it("is applied to the pin: the pull-up's own Undefined case drives IO Invalid", () => {
    const applied = jest.spyOn(LogicRuntime.prototype, "triggerInput");
    try {
      const result = runDeviceTests("PULL_UP_RESISTOR");

      expect(result.passed).toBe(true);
      expect(applied.mock.calls.some(([, pin, value]) => pin === "IO" && value === undefined)).toBe(true);
    } finally {
      applied.mockRestore();
    }
  });

  it("is applied in a sequence step as well", () => {
    const applied = jest.spyOn(LogicRuntime.prototype, "triggerInput");
    try {
      withDefinition("BUFFER", { testCases: { sequences: [{ description: "goes Invalid", steps: [{ tick: 0, inputs: { IN: true } }, { tick: 1, inputs: { IN: undefined } }] }] } }, () =>
        runDeviceTests("BUFFER"),
      );

      expect(applied.mock.calls.some(([, pin, value]) => pin === "IN" && value === undefined)).toBe(true);
    } finally {
      applied.mockRestore();
    }
  });
});

describe("a device that faults under test", () => {
  const boom = () => {
    throw new Error("boom");
  };

  it("fails a truth-table case that expected Invalid outputs, and says why", () => {
    const result = withDefinition(
      "BUFFER",
      { compute: boom, testCases: { truthTable: [{ description: "passes Invalid on", inputs: { IN: true }, expectedOutputs: { OUT: undefined } }] } },
      () => runDeviceTests("BUFFER"),
    );

    expect(result.passed).toBe(false);
    expect(result.truthTableResults[0]).toMatchObject({ passed: false });
    expect(result.truthTableResults[0]!.error).toContain("boom");
  });

  it("fails a sequence, at the step it faulted in", () => {
    const result = withDefinition(
      "BUFFER",
      { compute: boom, testCases: { sequences: [{ description: "passes Invalid on", steps: [{ tick: 0, inputs: { IN: true }, expectedOutputs: { OUT: undefined } }] }] } },
      () => runDeviceTests("BUFFER"),
    );

    expect(result.passed).toBe(false);
    expect(result.sequenceResults[0]!.steps[0]).toMatchObject({ passed: false });
    expect(result.sequenceResults[0]!.steps[0]!.error).toContain("boom");
  });

  it("still passes a device that computes", () => {
    expect(runDeviceTests("BUFFER").passed).toBe(true);
  });
});

/*
 * A sequence step may say what the device's state should be. The runner
 * compared the two with a deep equality of its own, which counted keys and
 * then looked each expected key up in the actual value: a key the state had
 * and the expectation did not went unseen whenever the expectation named
 * another one as undefined. It uses the core comparison now.
 */
describe("a step's expected state", () => {
  /** One step on a device whose state `probe` holds `actual`, expecting `expected` there. */
  const check = (actual: unknown, expected: unknown) =>
    withDefinition(
      "SHEET_OUTPUT",
      {
        compute: () => [{ ticks: 0, output: {}, state: { probe: actual } }],
        testCases: { sequences: [{ description: "probe", steps: [{ tick: 0, inputs: { IN: true }, expectedState: { probe: expected } }] }] },
      },
      () => runDeviceTests("SHEET_OUTPUT"),
    );
  const mismatch = (result: ReturnType<typeof check>) => result.sequenceResults[0]!.steps[0]!.error;

  it.each([
    ["a boolean", true, true],
    ["null", null, null],
    ["a number", 42, 42],
    ["a nested object", { count: 3, bits: [true, false] }, { count: 3, bits: [true, false] }],
  ])("passes when the state holds %s equal to what was expected", (_name, actual, expected) => {
    expect(check(actual, expected).passed).toBe(true);
  });

  it("fails on a different value, and says which key, what was expected and what was there", () => {
    const result = check(false, true);

    expect(result.passed).toBe(false);
    expect(mismatch(result)).toBe('State mismatch for "probe": expected true, got false');
  });

  it("fails on a difference deep inside", () => {
    expect(check({ count: 3, bits: [true, false] }, { count: 3, bits: [true, true] }).passed).toBe(false);
    expect(check({ bits: [true] }, { bits: [true, false] }).passed).toBe(false);
  });

  it("fails when the state has a key the expectation does not name", () => {
    // Two keys each, and every expected key equal or undefined on both sides: this passed.
    const result = check({ count: 1, stale: 2 }, { count: 1, fresh: undefined });

    expect(result.passed).toBe(false);
    expect(mismatch(result)).toContain('State mismatch for "probe"');
  });

  it("still passes the sheet output's own cases, which are the ones that check state", () => {
    expect(runDeviceTests("SHEET_OUTPUT")).toMatchObject({ passed: true, failedTests: 0 });
  });
});
