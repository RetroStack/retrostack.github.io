/**
 * A sheet saved with the 74LS636 as it was still opens, and is the circuit
 * it was.
 *
 * The device was a stand-in: check bits by a code of its own, flags that
 * never rose, and an OE, a G/P and an S pin the part does not have. It is
 * the datasheet's part now, with the datasheet's pins. A file from before
 * names the old pins, and a reader that knew only the new ones refused it.
 *
 * A file from before has no `pinout` in the device's config, since the device
 * had no config. That reads as the stand-in; a device placed now is the part.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getDeviceDefinition, getLayoutForSavedConfig, savedConfig } from "@/tools/logic/lib/devices/index";
import { buildSavedSchematic, parseSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import type { DeviceId, SerializedRuntime } from "@/tools/logic/lib/types";

/** The showcase the device shipped with, as a file saved from it: a source on DB0, OE grounded, an LED on CB0. */
const BEFORE: SerializedRuntime = {
  nextDeviceId: 4,
  devices: [
    { id: "D0", type: "VCC", config: {}, pinConfig: {} },
    { id: "D1", type: "GND", config: {}, pinConfig: {} },
    { id: "D2", type: "74LS636", config: {}, pinConfig: {} },
    { id: "D3", type: "LED", config: {}, pinConfig: {} },
  ],
  connections: [
    { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "DB0" } },
    { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "OE" } },
    { from: { deviceId: "D2", pinName: "CB0" }, to: { deviceId: "D3", pinName: "IN" } },
  ],
} as SerializedRuntime;

const fileOf = (runtime: SerializedRuntime) =>
  JSON.stringify(
    buildSavedSchematic({
      kind: "circuit",
      runtime,
      positions: new Map(runtime.devices.map((device, index) => [device.id as DeviceId, { x: 60 + 120 * index, y: 80 }])),
      wires: new Map(),
      junctions: new Map(),
      decorations: new Map(),
      groups: new Map(),
      nextWireId: 0,
      nextJunctionId: 0,
      nextDecorationId: 0,
      nextGroupId: 0,
    }),
  );

function open(text: string): LogicRuntime {
  const parsed = parseSavedSchematic(text);
  if (!parsed.success) throw new Error(parsed.error);
  const runtime = LogicRuntime.fromSerialized(parsed.data.document.runtime);
  for (let i = 0; i < 10; i++) runtime.loop();
  return runtime;
}

const pinsOf = (runtime: LogicRuntime, id: string) => Object.keys(runtime.getDeviceLayout(id as DeviceId)!.pins);

describe("a sheet saved with the 74LS636 before it was the datasheet's part", () => {
  it("opens, with the pins the file is wired to", () => {
    const runtime = open(fileOf(BEFORE));

    expect(runtime.getConfig("D2" as DeviceId, "pinout")).toBe("simplified");
    expect(pinsOf(runtime, "D2")).toEqual(expect.arrayContaining(["DB0", "S", "OE", "GP", "CB0", "SEF", "DEF"]));
    expect(pinsOf(runtime, "D2")).not.toContain("S0");
  });

  it("is the circuit it was: OE low puts the stand-in's check bits out, and the LED lights", () => {
    const runtime = open(fileOf(BEFORE));
    const part = runtime.getDevice("D2" as DeviceId)!;

    // DB0 high from the source, the other seven floating high as TTL inputs do: the stand-in's CB0 is the parity of five of them.
    expect(part.context.output.get("CB0")).toBe(true);
    expect(part.context.output.get("SEF")).toBe(false);
    expect(runtime.getDevice("D3" as DeviceId)!.context.input.get("IN")).toBe(true);
  });

  it("says which it is when it is saved again, and opens the same", () => {
    const first = open(fileOf(BEFORE));
    const again = first.serialize();

    expect(again.devices.find((device) => device.id === "D2")!.config).toEqual({ pinout: "simplified" });
    const second = open(fileOf(again));
    expect(pinsOf(second, "D2")).toEqual(pinsOf(first, "D2"));
  });
});

describe("a 74LS636 placed now", () => {
  it("is the datasheet's part, and a file saved with it says so", () => {
    const runtime = new LogicRuntime();
    const part = runtime.addDevice("74LS636");

    expect(runtime.getConfig(part, "pinout")).toBe("datasheet");
    expect(pinsOf(runtime, part)).toEqual(["DEF", "DB0", "DB1", "DB2", "DB3", "DB4", "DB5", "DB6", "DB7", "SEF", "S1", "S0", "CB0", "CB1", "CB2", "CB3", "CB4"]);
    const reopened = open(fileOf(runtime.serialize()));
    expect(reopened.getConfig(part, "pinout")).toBe("datasheet");
    expect(pinsOf(reopened, part)).toContain("S0");
  });

  it("can be told to be the stand-in, and back, from its Properties", () => {
    expect(getDeviceDefinition("74LS636")!.getConfigMetadata!().pinout).toMatchObject({ type: "select", options: ["datasheet", "simplified"] });
  });
});

/*
 * The 74LS630 was a sixteen-input parity checker in twenty pins, with D0 to
 * D15 and two outputs the part does not have. The part has twenty-eight.
 */
describe("a sheet saved with the 74LS630 before it was the datasheet's part", () => {
  /** The showcase it shipped with: a source on D0, ground on D1, an LED on S. */
  const before = {
    nextDeviceId: 4,
    devices: [
      { id: "D0", type: "VCC", config: {}, pinConfig: {} },
      { id: "D1", type: "GND", config: {}, pinConfig: {} },
      { id: "D2", type: "74LS630", config: {}, pinConfig: {} },
      { id: "D3", type: "LED", config: {}, pinConfig: {} },
    ],
    connections: [
      { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D0" } },
      { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D1" } },
      { from: { deviceId: "D2", pinName: "S" }, to: { deviceId: "D3", pinName: "IN" } },
    ],
  } as SerializedRuntime;

  it("opens with the pins the file is wired to, and is the circuit it was", () => {
    const runtime = open(fileOf(before));
    const part = runtime.getDevice("D2" as DeviceId)!;

    expect(runtime.getConfig("D2" as DeviceId, "pinout")).toBe("simplified");
    expect(pinsOf(runtime, "D2")).toEqual(expect.arrayContaining(["D0", "D15", "S", "SER"]));
    // D0 high, D1 low, the other fourteen floating high: fifteen ones, an odd number.
    expect(part.context.output.get("S")).toBe(true);
    expect(part.context.output.get("SER")).toBe(true);
    expect(runtime.getDevice("D3" as DeviceId)!.context.input.get("IN")).toBe(true);
  });

  it("is the datasheet's part, in its twenty-eight pins, when placed now", () => {
    const runtime = new LogicRuntime();
    const part = runtime.addDevice("74LS630");

    expect(runtime.getConfig(part, "pinout")).toBe("datasheet");
    const pins = pinsOf(runtime, part);
    expect(pins).toHaveLength(26);
    expect(pins).toEqual(expect.arrayContaining(["DEF", "DB0", "DB15", "CB0", "CB5", "S0", "S1", "SEF"]));
    expect(pins).not.toContain("D0");
  });
});

describe("a config key a file does not have", () => {
  const definition = getDeviceDefinition("74LS636")!;

  it("reads as its saved default, where the device declares one, and as given where the file has it", () => {
    expect(savedConfig(definition, {})).toEqual({ pinout: "simplified" });
    expect(savedConfig(definition, undefined)).toEqual({ pinout: "simplified" });
    expect(savedConfig(definition, { pinout: "datasheet" })).toEqual({ pinout: "datasheet" });
    expect(Object.keys(getLayoutForSavedConfig(definition, {}).pins)).toContain("OE");
    expect(Object.keys(getLayoutForSavedConfig(definition, { pinout: "datasheet" }).pins)).toContain("S1");
  });

  it("is left alone for a device that declares none", () => {
    const gate = getDeviceDefinition("AND")!;
    const config = { inputCount: 3 };

    expect(savedConfig(gate, config)).toBe(config);
    expect(savedConfig(gate, undefined)).toBeUndefined();
  });
});
