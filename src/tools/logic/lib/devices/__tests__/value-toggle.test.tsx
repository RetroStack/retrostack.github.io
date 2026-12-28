/**
 * The values a Value Toggle goes through.
 *
 * It was built to cycle through any of HIGH, LOW, High-Z and Invalid: it has
 * a label and a colour for each. But the list it cycles through could not be
 * set: the panel showed it and took nothing, so every toggle was HIGH and
 * LOW. And the list could not have kept an Invalid in a file, where a list's
 * `undefined` becomes null, which is High-Z.
 */
import { render } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { DeviceContext, DeviceId, SerializedRuntime, SignalValue } from "@/tools/logic/lib/types";

const definition = getDeviceDefinition("VALUE_TOGGLE")!;
const out = (runtime: LogicRuntime, toggle: DeviceId) => runtime.getDevice(toggle)!.context.output.get("OUT");

/** Click `times`, a tick to each, and say what the toggle put out after each. */
function clicks(runtime: LogicRuntime, toggle: DeviceId, times: number): SignalValue[] {
  return Array.from({ length: times }, () => {
    runtime.triggerClick(toggle);
    runtime.loop();
    return out(runtime, toggle);
  });
}

/** Set the letters as the panel and the agent do: the value, then what the device says follows from it. */
function setValues(runtime: LogicRuntime, toggle: DeviceId, letters: unknown) {
  runtime.setConfig(toggle, "values", letters);
  const follows = definition.onConfigChange?.("values", letters, runtime.getDevice(toggle)!.context.config) ?? {};
  for (const [key, value] of Object.entries(follows)) runtime.setConfig(toggle, key, value);
  runtime.refreshDevice(toggle);
  runtime.loop();
}

/** One compute with this config and state: what the toggle puts out. */
function computed(config: Record<string, unknown>, state: Record<string, unknown>): SignalValue {
  const context: DeviceContext = { input: new Map(), output: new Map(), state: new Map(Object.entries(state)), config: new Map(Object.entries(config)), pinConfig: new Map() };
  return definition.compute(context)![0].output!.OUT;
}

describe("a Value Toggle's values", () => {
  it("are HIGH and LOW on a toggle placed now, set as letters", () => {
    const runtime = new LogicRuntime();
    const toggle = runtime.addDevice("VALUE_TOGGLE");
    runtime.loop();

    expect(runtime.getDevice(toggle)!.context.config.get("values")).toBe("HL");
    expect([out(runtime, toggle), ...clicks(runtime, toggle, 2)]).toEqual([true, false, true]);
  });

  it("can be set to go through High-Z and Invalid, in the order of the letters", () => {
    const runtime = new LogicRuntime();
    const toggle = runtime.addDevice("VALUE_TOGGLE");

    setValues(runtime, toggle, "HLZX");

    expect([out(runtime, toggle), ...clicks(runtime, toggle, 4)]).toEqual([true, false, null, undefined, true]);
  });

  it("can be any of them in any order: LOW first, or High-Z and LOW alone", () => {
    const runtime = new LogicRuntime();
    const toggle = runtime.addDevice("VALUE_TOGGLE");

    setValues(runtime, toggle, "LH");
    const lowFirst = [out(runtime, toggle), ...clicks(runtime, toggle, 1)];
    setValues(runtime, toggle, "ZL");
    runtime.reset();
    runtime.loop();

    expect(lowFirst).toEqual([false, true]);
    expect([out(runtime, toggle), ...clicks(runtime, toggle, 2)]).toEqual([null, false, null]);
  });

  it.each([
    ["h l-z?x", "HLZX"],
    ["  zx ", "ZX"],
    ["", "HL"],
    ["banana", "HL"],
    ["HLZXHLZXHLZX", "HLZXHLZX"],
    [42, "HL"],
    [null, "HL"],
  ])("are kept as the letters they are: %p is %s", (typed, kept) => {
    expect(definition.onConfigChange!("values", typed, new Map([["values", typed]]))).toMatchObject({ values: kept });
  });

  it("keep an Invalid through a file, which a list could not", () => {
    const runtime = new LogicRuntime();
    const toggle = runtime.addDevice("VALUE_TOGGLE");
    setValues(runtime, toggle, "HX");

    const reopened = LogicRuntime.fromSerialized(JSON.parse(JSON.stringify(runtime.serialize())) as SerializedRuntime);
    reopened.loop();

    expect(reopened.getDevice(toggle)!.context.config.get("values")).toBe("HX");
    expect([out(reopened, toggle), ...clicks(reopened, toggle, 2)]).toEqual([true, undefined, true]);
  });
});

describe("a Value Toggle from a circuit saved with a list of values", () => {
  /** As a file from before has it: the list, and no letters. */
  const saved = (enabledValues: unknown[]): SerializedRuntime => ({ nextDeviceId: 1, devices: [{ id: "D0" as DeviceId, type: "VALUE_TOGGLE", config: { enabledValues }, pinConfig: {} }], connections: [] });

  it("goes by its list, as it did: LOW first where the list says so", () => {
    const runtime = LogicRuntime.fromSerialized(saved([false, true]));
    runtime.loop();

    expect([out(runtime, "D0" as DeviceId), ...clicks(runtime, "D0" as DeviceId, 2)]).toEqual([false, true, false]);
  });

  it("goes by its letters once they are set, and its list is emptied", () => {
    const runtime = LogicRuntime.fromSerialized(saved([false, true]));
    runtime.loop();

    setValues(runtime, "D0" as DeviceId, "HZ");

    expect(runtime.getDevice("D0" as DeviceId)!.context.config.get("enabledValues")).toEqual([]);
    expect([out(runtime, "D0" as DeviceId), ...clicks(runtime, "D0" as DeviceId, 2)]).toEqual([true, null, true]);
  });

  it("goes by its letters where its list is empty or no list at all", () => {
    expect(computed({ values: "ZL", enabledValues: [] }, { currentIndex: 0 })).toBeNull();
    expect(computed({ values: "ZL", enabledValues: "all" }, { currentIndex: 1 })).toBe(false);
    expect(computed({}, { currentIndex: 0 })).toBe(true);
  });
});

describe("a Value Toggle's place in its values", () => {
  it("goes round past the end: what it puts out is what its body shows", () => {
    // Its body showed LOW for a place of 5 in two values, and its output was Invalid.
    expect(computed({ values: "HL" }, { currentIndex: 5 })).toBe(false);
    expect(computed({ enabledValues: [false, true] }, { currentIndex: 3 })).toBe(true);
  });

  it("is the first where it is no place at all", () => {
    for (const currentIndex of [-1, 1.5, Number.NaN, "2", null]) {
      expect(computed({ values: "HL" }, { currentIndex })).toBe(true);
    }
  });

  it("shows on the body the letter of what it puts out", () => {
    const label = (config: Record<string, unknown>, currentIndex: number) => {
      const context: DeviceContext = { input: new Map(), output: new Map(), state: new Map([["currentIndex", currentIndex]]), config: new Map(Object.entries(config)), pinConfig: new Map() };
      const { container } = render(
        <svg>
          <definition.Component deviceId={"D0" as DeviceId} x={0} y={0} mode="run" context={context} onConfigChange={() => {}} />
        </svg>,
      );
      return container.querySelector("text")!.textContent;
    };

    expect([0, 1, 2, 3, 4].map((index) => label({ values: "HLZX" }, index))).toEqual(["H", "L", "Z", "X", "H"]);
    expect(label({ values: "HL" }, 5)).toBe("L");
  });
});
