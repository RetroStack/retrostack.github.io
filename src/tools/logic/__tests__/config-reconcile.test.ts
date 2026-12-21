/**
 * A config edit that changes what a device is: how many pins it has, or which
 * net a Reference Point is on.
 *
 * Writing the value was all that happened. A pin that went away kept its
 * wire in the runtime, and a file saved like that names a pin its device
 * does not have, which the reader refuses whole. A pin that appeared was in
 * no map, so the device read it as Invalid until something was wired to it.
 * And a Reference Point stayed on the net of the name it was created with,
 * which for a copy is the default name and not the one it shows.
 */
import { applyDeviceConfigChange, type ConfigWriter } from "@/tools/logic/hooks/apply-device-config-change";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { validateSerializedRuntime } from "@/tools/logic/lib/schematic-parser";
import type { CompositePin, DeviceId, WireId, WireSegment } from "@/tools/logic/lib/types";

const settle = (runtime: LogicRuntime, ticks = 10) => {
  for (let i = 0; i < ticks; i++) runtime.loop();
};
const pin = (deviceId: DeviceId, pinName: string): CompositePin => ({ deviceId, pinName });
const inputOf = (runtime: LogicRuntime, deviceId: DeviceId, pinName: string) => runtime.getDevice(deviceId)!.context.input.get(pinName);
const outputOf = (runtime: LogicRuntime, deviceId: DeviceId, pinName: string) => runtime.getDevice(deviceId)!.context.output.get(pinName);
const reopens = (runtime: LogicRuntime) => validateSerializedRuntime(2, JSON.parse(JSON.stringify(runtime.serialize())));

describe("a config edit that takes pins away", () => {
  it("takes their wires out of the circuit, so the file opens again", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const gate = runtime.addDevice("AND", { inputCount: 3 });
    for (const name of ["IN0", "IN1", "IN2"]) runtime.addConnection(pin(vcc, "OUT"), pin(gate, name));
    settle(runtime);

    runtime.setConfig(gate, "inputCount", 2);
    settle(runtime);

    expect(runtime.getConnections().map(({ to }) => to.pinName)).toEqual(["IN0", "IN1"]);
    expect(reopens(runtime)).toMatchObject({ success: true });
    expect(runtime.getDevice(gate)!.context.input.has("IN2")).toBe(false);
    expect(outputOf(runtime, gate, "Y")).toBe(true);
  });

  it("leaves what a removed output drove to its other drivers", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const gnd = runtime.addDevice("GND");
    const demux = runtime.addDevice("DEMUX_1TON", { outputCount: 8 });
    const pullUp = runtime.addDevice("PULL_UP_RESISTOR");
    const load = runtime.addDevice("BUFFER");
    for (const name of ["EN", "D"]) runtime.addConnection(pin(vcc, "OUT"), pin(demux, name));
    for (const name of ["S0", "S1", "S2"]) runtime.addConnection(pin(gnd, "OUT"), pin(demux, name));
    runtime.addConnection(pin(demux, "Y7"), pin(load, "IN"));
    runtime.addConnection(pin(pullUp, "IO"), pin(load, "IN"));
    settle(runtime);
    // Output 7 is not the one selected, so it holds the line low against the pull-up.
    expect(inputOf(runtime, load, "IN")).toBe(false);

    runtime.setConfig(demux, "outputCount", 4);
    settle(runtime);

    expect(inputOf(runtime, load, "IN")).toBe(true);
    expect(runtime.getConnections().some(({ from }) => from.pinName === "Y7")).toBe(false);
    expect(reopens(runtime)).toMatchObject({ success: true });
  });

  it("says which pins went and which wires with them", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const gate = runtime.addDevice("AND", { inputCount: 3 });
    runtime.addConnection(pin(vcc, "OUT"), pin(gate, "IN2"));

    expect(runtime.updateDeviceConfig(gate, "inputCount", 2)).toEqual({
      removedPins: ["IN2"],
      addedPins: [],
      disconnectedWires: [{ from: pin(vcc, "OUT"), to: pin(gate, "IN2") }],
    });
  });

  it("keeps the options of a pin that went, for when it comes back", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND", { inputCount: 3 }, { IN2: { inverted: true } });

    runtime.setConfig(gate, "inputCount", 2);
    runtime.setConfig(gate, "inputCount", 3);

    expect(runtime.getPinConfig(gate, "IN2")).toEqual({ inverted: true });
  });
});

describe("a config edit that adds pins", () => {
  it("gives each the value it rests at, so the device does not read it as Invalid", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const gate = runtime.addDevice("AND");
    runtime.addConnection(pin(vcc, "OUT"), pin(gate, "IN0"));
    runtime.addConnection(pin(vcc, "OUT"), pin(gate, "IN1"));
    settle(runtime);
    expect(outputOf(runtime, gate, "Y")).toBe(true);

    runtime.setConfig(gate, "inputCount", 3);
    settle(runtime);

    expect(runtime.getDevice(gate)!.context.input.has("IN2")).toBe(true);
    expect(inputOf(runtime, gate, "IN2")).toBeNull();
    // Two inputs high and one floating: High-Z, and not Invalid.
    expect(outputOf(runtime, gate, "Y")).toBeNull();
  });

  it("does so for a copy, which is a new device given the first one's config", () => {
    const runtime = new LogicRuntime();
    const copy = runtime.addDevice("AND");

    runtime.setConfig(copy, "inputCount", 4);

    expect([...runtime.getDevice(copy)!.context.input.keys()].sort()).toEqual(["IN0", "IN1", "IN2", "IN3"]);
  });
});

describe("a Reference Point's name", () => {
  function pair(runtime: LogicRuntime, nameA: string, nameB: string) {
    const vcc = runtime.addDevice("VCC");
    const a = runtime.addDevice("REFERENCE_POINT", { name: nameA });
    const b = runtime.addDevice("REFERENCE_POINT", { name: nameB });
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(vcc, "OUT"), pin(a, "P"));
    runtime.addConnection(pin(b, "P"), pin(load, "IN"));
    settle(runtime);
    return { a, b, load };
  }

  it("joins the net of its new name when it is renamed", () => {
    const runtime = new LogicRuntime();
    const { b, load } = pair(runtime, "CLK", "OTHER");
    expect(inputOf(runtime, load, "IN")).toBeNull();

    runtime.setConfig(b, "name", "CLK");
    settle(runtime);

    expect(inputOf(runtime, load, "IN")).toBe(true);
  });

  it("leaves the net of its old name", () => {
    const runtime = new LogicRuntime();
    const { b, load } = pair(runtime, "CLK", "CLK");
    expect(inputOf(runtime, load, "IN")).toBe(true);

    runtime.setConfig(b, "name", "OTHER");
    settle(runtime);

    expect(inputOf(runtime, load, "IN")).toBeNull();
  });

  it("is the net a copy is on: the name it was given, not the one a new point starts with", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const original = runtime.addDevice("REFERENCE_POINT", { name: "CLK" });
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(vcc, "OUT"), pin(original, "P"));
    // As Duplicate and Paste do it: a new device, then each key of the config.
    const copy = runtime.addDevice("REFERENCE_POINT");
    runtime.setConfig(copy, "name", "CLK");
    runtime.addConnection(pin(copy, "P"), pin(load, "IN"));
    settle(runtime);

    expect(inputOf(runtime, load, "IN")).toBe(true);
  });
});

describe("the editor's config edit", () => {
  const api = (runtime: LogicRuntime): ConfigWriter => ({ runtime, setConfig: (id, key, value) => runtime.setConfig(id, key, value) });

  it("lets go of the drawn wires on a pin that went, and says which", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const gate = runtime.addDevice("AND", { inputCount: 3 });
    runtime.addConnection(pin(vcc, "OUT"), pin(gate, "IN1"));
    runtime.addConnection(pin(vcc, "OUT"), pin(gate, "IN2"));
    const wire = (id: string, to: string): WireSegment => ({ id: id as WireId, points: [{ x: 0, y: 0 }, { x: 40, y: 0 }], fromPin: pin(vcc, "OUT"), toPin: pin(gate, to) });
    const wires = new Map<WireId, WireSegment>([["W0" as WireId, wire("W0", "IN1")], ["W1" as WireId, wire("W1", "IN2")]]);
    const updates: Array<[WireId, Partial<WireSegment>]> = [];

    const result = applyDeviceConfigChange(api(runtime), gate, "inputCount", 2, {
      positions: new Map([[gate, { x: 100, y: 100 }]]),
      wires,
      updateWirePoints: () => {},
      updateWire: (wireId, update) => updates.push([wireId, update]),
    });

    // The wire stays where it is drawn, with that end on nothing: the reader takes a floating end, and not a pin the device lacks.
    expect(updates).toEqual([["W1", { toPin: undefined }]]);
    expect(result).toEqual({ removedPins: ["IN2"], detachedWires: ["W1"] });
  });

  it("reports nothing gone for an edit that changes no pin", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");

    expect(applyDeviceConfigChange(api(runtime), gate, "inputCount", 3)).toEqual({ removedPins: [], detachedWires: [] });
  });
});
