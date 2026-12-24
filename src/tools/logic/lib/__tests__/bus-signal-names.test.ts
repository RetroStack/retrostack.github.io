/**
 * A bus carries its lines by name.
 *
 * A Bus Maker puts each input on the bus under its signal name and a Bus
 * Splitter takes each output off it by its own. Nothing held the two lists
 * to each other but their length: rename a maker's lines to A to D and every
 * output of a splitter that still reads D0 to D3 was High-Z, with no word of
 * why. Two ends that name the same lines are matched by name, in any order;
 * two that do not are matched by position, the first line to the first, and
 * warned about. And widening a bus could give a new line a name an old one
 * had, which makes one pin of the two.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { BusValue, DeviceId } from "@/tools/logic/lib/types";

const BUS_TYPES = ["BUS_MAKER", "BUS_SPLITTER", "REFERENCE_POINT"];

/** Four switches into a maker, its bus into a splitter. */
function makerToSplitter(makerNames: string[], splitterNames: string[]) {
  const runtime = new LogicRuntime();
  const maker = runtime.addDevice("BUS_MAKER");
  const splitter = runtime.addDevice("BUS_SPLITTER");
  runtime.setConfig(maker, "signalNames", makerNames);
  runtime.setConfig(splitter, "signalNames", splitterNames);
  const sources: DeviceId[] = makerNames.map((name, i) => {
    const source = runtime.addDevice(i % 2 === 0 ? "VCC" : "GND");
    runtime.addConnection({ deviceId: source, pinName: "OUT" }, { deviceId: maker, pinName: name });
    return source;
  });
  runtime.addConnection({ deviceId: maker, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" });
  runtime.loop();
  const outputs = () => Object.fromEntries(splitterNames.map((name) => [name, runtime.getDevice(splitter)!.context.output.get(name)]));
  const mismatches = () => runtime.validate().warnings.filter((warning) => warning.code === "BUS_SIGNAL_MISMATCH");
  return { runtime, maker, splitter, sources, outputs, mismatches };
}

describe("a maker's bus into a splitter", () => {
  it("comes out line for line when both name their lines alike", () => {
    const { outputs, mismatches } = makerToSplitter(["A", "B", "C", "D"], ["A", "B", "C", "D"]);

    expect(outputs()).toEqual({ A: true, B: false, C: true, D: false });
    expect(mismatches()).toEqual([]);
  });

  it("is taken off by name, whatever order the splitter lists its lines in", () => {
    const { outputs, mismatches } = makerToSplitter(["A", "B", "C", "D"], ["D", "C", "B", "A"]);

    expect(outputs()).toEqual({ D: false, C: true, B: false, A: true });
    expect(mismatches()).toEqual([]);
  });

  it("comes out line for line by position when the maker's lines are renamed and the splitter's are not, with a warning", () => {
    const { splitter, outputs, mismatches } = makerToSplitter(["A", "B", "C", "D"], ["D0", "D1", "D2", "D3"]);

    // Every output was High-Z: the splitter looked for D0 on a bus of A to D.
    expect(outputs()).toEqual({ D0: true, D1: false, D2: true, D3: false });
    expect(mismatches()).toEqual([
      expect.objectContaining({ type: "warning", deviceId: splitter, pinName: "BUS", message: expect.stringMatching(/A, B, C, D.*D0, D1, D2, D3.*position/) }),
    ]);
  });

  it("goes by position as soon as one line differs", () => {
    const { outputs, mismatches } = makerToSplitter(["D0", "D1", "D2", "CLK"], ["D0", "D1", "D2", "D3"]);

    expect(outputs()).toEqual({ D0: true, D1: false, D2: true, D3: false });
    expect(mismatches()).toHaveLength(1);
    expect(mismatches()[0].message).toMatch(/CLK/);
    expect(mismatches()[0].message).toMatch(/D3/);
  });

  it("goes by position, not by the names two ends happen to share, when the lists differ", () => {
    // B and A are on both sides, in other places; X and Y are on one only.
    const { outputs } = makerToSplitter(["A", "B", "C", "D"], ["B", "A", "X", "Y"]);

    expect(outputs()).toEqual({ B: true, A: false, X: true, Y: false });
  });

  it("follows a line that changes, by position", () => {
    const { runtime, maker, outputs } = makerToSplitter(["A", "B", "C", "D"], ["D0", "D1", "D2", "D3"]);
    const low = runtime.addDevice("GND");
    // The first line's source is taken away and a low one put in its place.
    const [first] = runtime.getConnections().filter((connection) => connection.to.deviceId === maker && connection.to.pinName === "A");
    runtime.removeConnection(first.from, first.to);
    runtime.addConnection({ deviceId: low, pinName: "OUT" }, { deviceId: maker, pinName: "A" });
    runtime.loop();

    expect(outputs()).toEqual({ D0: false, D1: false, D2: true, D3: false });
  });

  it("is an error of width, not of names, when the two differ in how many lines they have", () => {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    const splitter = runtime.addDevice("BUS_SPLITTER");
    runtime.addConnection({ deviceId: maker, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" });
    // Narrowed after it was wired: a connection between two widths is refused when it is made.
    runtime.setConfig(splitter, "busWidth", 2);
    runtime.setConfig(splitter, "signalNames", ["X", "Y"]);

    const { errors, warnings } = runtime.validate();

    expect(errors.map((error) => error.code)).toContain("BUS_WIDTH_MISMATCH");
    expect(warnings.map((warning) => warning.code)).not.toContain("BUS_SIGNAL_MISMATCH");
  });

  it("crosses a pair of Reference Points of one name that list their lines differently", () => {
    // Maker to a label named DATA; another label DATA, with other line names, to a splitter.
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    const splitter = runtime.addDevice("BUS_SPLITTER");
    const near = runtime.addDevice("REFERENCE_POINT", { name: "DATA", busWidth: 4, signalNames: ["D0", "D1", "D2", "D3"] });
    const far = runtime.addDevice("REFERENCE_POINT", { name: "DATA", busWidth: 4, signalNames: ["W", "X", "Y", "Z"] });
    runtime.setConfig(splitter, "signalNames", ["W", "X", "Y", "Z"]);
    const [label] = Object.keys(runtime.getDeviceLayout(near)!.pins);
    ["VCC", "GND", "GND", "VCC"].forEach((type, i) => {
      const source = runtime.addDevice(type);
      runtime.addConnection({ deviceId: source, pinName: "OUT" }, { deviceId: maker, pinName: `D${i}` });
    });
    runtime.addConnection({ deviceId: maker, pinName: "BUS" }, { deviceId: near, pinName: label });
    runtime.addConnection({ deviceId: far, pinName: label }, { deviceId: splitter, pinName: "BUS" });
    runtime.loop();

    const output = (name: string) => runtime.getDevice(splitter)!.context.output.get(name);
    expect(["W", "X", "Y", "Z"].map(output)).toEqual([true, false, false, true]);
  });

  it("is warned about on a Reference Point that carries the bus on, too", () => {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    const point = runtime.addDevice("REFERENCE_POINT");
    runtime.setConfig(point, "busWidth", 4);
    runtime.setConfig(point, "signalNames", ["A", "B", "C", "D"]);
    const [pin] = Object.keys(runtime.getDeviceLayout(point)!.pins);
    runtime.addConnection({ deviceId: maker, pinName: "BUS" }, { deviceId: point, pinName: pin });

    expect(runtime.validate().warnings.filter((warning) => warning.code === "BUS_SIGNAL_MISMATCH")).toEqual([expect.objectContaining({ deviceId: point, pinName: pin })]);
  });
});

describe("widening a bus", () => {
  it.each(BUS_TYPES)("gives each new line of a %s a name no line has", (type) => {
    const definition = getDeviceDefinition(type)!;
    // Two lines, named as a third and a fourth would be by default.
    const config = new Map<string, unknown>([...Object.entries(definition.getInitialConfig!()), ["busWidth", 4], ["signalNames", ["D2", "D3"]]]);

    const { signalNames } = definition.onConfigChange!("busWidth", 4, config) as { signalNames: string[] };

    expect(signalNames.slice(0, 2)).toEqual(["D2", "D3"]);
    expect(signalNames).toHaveLength(4);
    expect(new Set(signalNames).size).toBe(4);
  });

  it.each(BUS_TYPES)("names the new lines of a %s D2 and D3 when those are free, as before", (type) => {
    const definition = getDeviceDefinition(type)!;
    const config = new Map<string, unknown>([...Object.entries(definition.getInitialConfig!()), ["busWidth", 4], ["signalNames", ["A", "B"]]]);

    expect(definition.onConfigChange!("busWidth", 4, config)).toEqual({ signalNames: ["A", "B", "D2", "D3"] });
  });

  it("keeps a maker's pins apart: as many inputs as lines, and the bus", () => {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    runtime.setConfig(maker, "busWidth", 2);
    runtime.setConfig(maker, "signalNames", ["D2", "D3"]);
    const config = runtime.getDevice(maker)!.context.config;

    for (const [key, value] of Object.entries(getDeviceDefinition("BUS_MAKER")!.onConfigChange!("busWidth", 4, new Map([...config, ["busWidth", 4]])) ?? {})) runtime.setConfig(maker, key, value);
    runtime.setConfig(maker, "busWidth", 4);

    expect(Object.keys(runtime.getDeviceLayout(maker)!.pins)).toHaveLength(5);
    const bus = runtime.getDevice(maker)!.definition.compute(runtime.getDevice(maker)!.context)![0].output!.BUS as BusValue;
    expect(Object.keys(bus)).toHaveLength(4);
  });
});
