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
import { DEVICE_INDEX } from "@/tools/logic/lib/devices";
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
