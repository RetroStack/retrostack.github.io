/**
 * What the Properties panel lets a config be set to, a saved file may hold.
 *
 * The reader takes a file whole or not at all, and asks each device whether
 * its saved config is one it accepts. Three devices refused values their own
 * controls offer: the two clocks a duty cycle of 0 % or 100 %, the ends of
 * the slider; and the Truth Table Input any label but one of A to H, where
 * its field took any text (it is a list of the eight now). One such value
 * and the sheet could be saved and never opened again.
 */
import { applyDeviceConfigChange, type ConfigWriter } from "@/tools/logic/lib/apply-device-config-change";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { ConfigFieldMetadata } from "@/tools/logic/lib/devices/device-definition";
import { validateSerializedRuntime } from "@/tools/logic/lib/schematic-parser";

/** The values at the edges of what the panel's control for a field gives. */
function panelExtremes(field: ConfigFieldMetadata): unknown[] {
  switch (field.type) {
    case "percentage":
      return [0, 1]; // the slider's two ends
    case "integer":
    case "number":
      return [field.min, field.max].filter((value) => value !== undefined);
    case "boolean":
      return [true, false];
    case "string":
      return ["z", "Carry in", undefined]; // free text, and the field cleared
    case "select":
      return [...(field.options ?? [])]; // each entry of the list
    default:
      return [];
  }
}

const cases = Object.entries(DEVICE_INDEX).flatMap(([type, definition]) =>
  Object.entries(definition.getConfigMetadata?.() ?? {}).flatMap(([key, field]) => panelExtremes(field).map((value) => [type, key, value] as const)),
);

describe("a config value the Properties panel can set", () => {
  it("is tried for the three devices that refused one, among the rest", () => {
    const tried = cases.map(([type, key]) => `${type}.${key}`);
    expect(tried).toEqual(expect.arrayContaining(["FREE_CLOCK.dutyCycle", "GATED_CLOCK.dutyCycle", "TRUTH_TABLE_INPUT.label"]));
  });

  it.each(cases)("%s %s = %p is one the reader takes back", (type, key, value) => {
    const runtime = new LogicRuntime();
    const api: ConfigWriter = { runtime, setConfig: (id, k, v) => runtime.setConfig(id, k, v) };
    const device = runtime.addDevice(type);

    applyDeviceConfigChange(api, device, key, value);

    expect(validateSerializedRuntime(2, JSON.parse(JSON.stringify(runtime.serialize())))).toMatchObject({ success: true });
  });
});

describe("a Truth Table Input's label", () => {
  const labelAfter = (typed: unknown) => {
    const runtime = new LogicRuntime();
    const api: ConfigWriter = { runtime, setConfig: (id, k, v) => runtime.setConfig(id, k, v) };
    const device = runtime.addDevice("TRUTH_TABLE_INPUT");
    applyDeviceConfigChange(api, device, "label", typed);
    return runtime.getConfig(device, "label");
  };

  it("is one of A to H: a letter typed in lower case is taken as that letter", () => {
    expect(labelAfter("c")).toBe("C");
    expect(labelAfter("H")).toBe("H");
  });

  it("is the first of those letters in whatever else was typed", () => {
    expect(labelAfter(" input b")).toBe("B");
  });

  it("is A where none was typed, or the field was cleared", () => {
    expect(labelAfter("z")).toBe("A");
    expect(labelAfter(undefined)).toBe("A");
  });
});

describe("a saved file from before the label was kept to A to H", () => {
  it("opens with the label it has", () => {
    const runtime = { nextDeviceId: 1, devices: [{ id: "D0", type: "TRUTH_TABLE_INPUT", config: { label: "Carry in", value: false }, pinConfig: {} }], connections: [] };

    const outcome = validateSerializedRuntime(2, runtime);

    expect(outcome).toMatchObject({ success: true });
  });
});
