import { mergeValidationResults } from "@/tools/logic/lib/diagnostics";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { ValidationError, ValidationResult, ValidationWarning } from "@/tools/logic/lib/types";

const wiringError: ValidationError = {
  type: "error",
  code: "BUS_WIDTH_MISMATCH",
  message: "width",
  deviceId: "D1",
  pinName: "A",
};
const faultError: ValidationError = {
  type: "error",
  code: "DEVICE_COMPUTE_ERROR",
  message: "boom",
  deviceId: "D2",
};
const wiringWarning: ValidationWarning = {
  type: "warning",
  code: "UNCONNECTED_INPUT",
  message: "floating",
  deviceId: "D1",
  pinName: "B",
};
const overflowWarning: ValidationWarning = {
  type: "warning",
  code: "QUEUE_OVERFLOW",
  message: "oscillating",
};

const schematic: ValidationResult = { valid: false, errors: [wiringError], warnings: [wiringWarning] };
const runtime: ValidationResult = { valid: false, errors: [faultError], warnings: [overflowWarning] };
const clean: ValidationResult = { valid: true, errors: [], warnings: [] };

describe("mergeValidationResults", () => {
  it("concatenates errors and warnings in argument order", () => {
    const merged = mergeValidationResults(schematic, runtime);

    expect(merged.errors).toEqual([wiringError, faultError]);
    expect(merged.warnings).toEqual([wiringWarning, overflowWarning]);
  });

  it("is valid only when every input is valid", () => {
    expect(mergeValidationResults(clean, clean).valid).toBe(true);
    expect(mergeValidationResults(clean, runtime).valid).toBe(false);
    expect(mergeValidationResults(schematic, clean).valid).toBe(false);
  });

  it("merges nothing into an empty, valid result", () => {
    expect(mergeValidationResults()).toEqual({ valid: true, errors: [], warnings: [] });
  });

  it("leaves the inputs untouched", () => {
    const merged = mergeValidationResults(schematic, runtime);
    merged.errors.push(faultError);
    merged.warnings.push(overflowWarning);

    expect(schematic.errors).toEqual([wiringError]);
    expect(runtime.warnings).toEqual([overflowWarning]);
  });

  it("shows a compute fault next to the wiring warnings of the same runtime", () => {
    const definition = DEVICE_INDEX.AND as { compute: unknown };
    const original = definition.compute;
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    definition.compute = () => {
      throw new Error("boom");
    };
    try {
      const rt = new LogicRuntime();
      const bad = rt.addDevice("AND");
      rt.loop();

      const merged = mergeValidationResults(rt.validate(), rt.getRuntimeDiagnostics());

      expect(merged.valid).toBe(false);
      expect(merged.errors).toEqual([
        expect.objectContaining({ code: "DEVICE_COMPUTE_ERROR", deviceId: bad }),
      ]);
      expect(merged.warnings.map((w) => w.code)).toEqual(
        expect.arrayContaining(["UNCONNECTED_INPUT"])
      );
    } finally {
      definition.compute = original;
      errors.mockRestore();
    }
  });
});
