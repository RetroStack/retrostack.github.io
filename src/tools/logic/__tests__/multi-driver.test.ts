import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { CompositePin, DeviceId } from "@/tools/logic/lib/types";

/**
 * Several outputs may drive one pin: a tri-state bus, open-collector outputs
 * wired together, a pull-up behind an open-collector driver. The runtime
 * must combine the drivers instead of keeping whichever wire was drawn
 * first, and the answer must not depend on wiring order.
 */

function settle(runtime: LogicRuntime, ticks = 10): void {
  for (let i = 0; i < ticks; i++) runtime.loop();
}

function pin(deviceId: DeviceId, pinName: string): CompositePin {
  return { deviceId, pinName };
}

/** VCC→t1, GND→t2, both tri-state buffers enabled, both outputs into one buffer input. */
function buildBus(runtime: LogicRuntime, wireOrder: "t1-first" | "t2-first") {
  const vcc = runtime.addDevice("VCC");
  const gnd = runtime.addDevice("GND");
  const t1 = runtime.addDevice("TRI_STATE_BUFFER");
  const t2 = runtime.addDevice("TRI_STATE_BUFFER");
  const load = runtime.addDevice("BUFFER");
  runtime.addConnection(pin(vcc, "OUT"), pin(t1, "IN"));
  runtime.addConnection(pin(gnd, "OUT"), pin(t2, "IN"));
  runtime.addConnection(pin(vcc, "OUT"), pin(t1, "EN"));
  runtime.addConnection(pin(vcc, "OUT"), pin(t2, "EN"));
  const wires: Array<[CompositePin, CompositePin]> = [
    [pin(t1, "OUT"), pin(load, "IN")],
    [pin(t2, "OUT"), pin(load, "IN")],
  ];
  if (wireOrder === "t2-first") wires.reverse();
  for (const [from, to] of wires) runtime.addConnection(from, to);
  settle(runtime);
  return { vcc, gnd, t1, t2, load };
}

function inputOf(runtime: LogicRuntime, deviceId: DeviceId, pinName: string) {
  return runtime.getDevice(deviceId)!.context.input.get(pinName);
}

describe("multiple drivers on one pin", () => {
  it.each(["t1-first", "t2-first"] as const)(
    "reads Invalid when two enabled tri-state drivers disagree (%s)",
    (order) => {
      const runtime = new LogicRuntime();
      const { load } = buildBus(runtime, order);
      expect(runtime.getDevice(load)!.context.input.has("IN")).toBe(true);
      expect(inputOf(runtime, load, "IN")).toBeUndefined();
    }
  );

  it("reads the remaining driver's value when the other releases the bus", () => {
    const runtime = new LogicRuntime();
    const { gnd, t2, load } = buildBus(runtime, "t1-first");
    runtime.triggerInput(t2, "EN", false);
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBe(true);

    // and null when both release it (BUFFER is not TTL, so null stays null)
    runtime.addDevice("BUFFER");
    runtime.triggerInput(gnd, "OUT", false);
    const t1 = runtime.getAllDevices().find((id) => runtime.getDevice(id)!.type === "TRI_STATE_BUFFER")!;
    runtime.triggerInput(t1, "EN", false);
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBeNull();
  });

  it("re-resolves when one of two drivers is disconnected", () => {
    const runtime = new LogicRuntime();
    const { t2, load } = buildBus(runtime, "t1-first");
    expect(inputOf(runtime, load, "IN")).toBeUndefined();

    runtime.removeConnection(pin(t2, "OUT"), pin(load, "IN"));
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBe(true);
  });

  it("forms a wired-AND from open-collector outputs into a TTL input", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const gnd = runtime.addDevice("GND");
    const oc1 = runtime.addDevice("BUFFER", undefined, { OUT: { openCollector: true } });
    const oc2 = runtime.addDevice("BUFFER", undefined, { OUT: { openCollector: true } });
    const nand = runtime.addDevice("74LS00");
    runtime.addConnection(pin(vcc, "OUT"), pin(oc1, "IN"));
    runtime.addConnection(pin(vcc, "OUT"), pin(oc2, "IN"));
    runtime.addConnection(pin(oc1, "OUT"), pin(nand, "1A"));
    runtime.addConnection(pin(oc2, "OUT"), pin(nand, "1A"));
    settle(runtime);
    // Both released: the TTL input floats HIGH
    expect(inputOf(runtime, nand, "1A")).toBe(true);

    runtime.removeConnection(pin(vcc, "OUT"), pin(oc2, "IN"));
    runtime.addConnection(pin(gnd, "OUT"), pin(oc2, "IN"));
    settle(runtime);
    // One pulls LOW: the line is LOW, not Invalid
    expect(inputOf(runtime, nand, "1A")).toBe(false);
  });

  it("never reads Invalid from a pull-up behind an open-collector driver", () => {
    const runtime = new LogicRuntime();
    const seen = new Set<string>();
    runtime.setComputeLogger((entry) => {
      if (entry.deviceType === "74LS00") seen.add(String(entry.inputs["1A"]));
    });
    const source = runtime.addDevice("SHEET_INPUT", { label: "D" });
    const oc = runtime.addDevice("BUFFER", undefined, { OUT: { openCollector: true } });
    const pullUp = runtime.addDevice("PULL_UP_RESISTOR");
    const nand = runtime.addDevice("74LS00");
    runtime.addConnection(pin(source, "OUT"), pin(oc, "IN"));
    // One net: the open-collector output reaches both the gate input and the pull-up
    runtime.addConnection(pin(oc, "OUT"), pin(nand, "1A"));
    runtime.addConnection(pin(oc, "OUT"), pin(pullUp, "IO"));
    runtime.addConnection(pin(pullUp, "IO"), pin(nand, "1A"));
    settle(runtime);

    for (const value of [false, true, false, true]) {
      runtime.setSheetInputValue(source, value);
      settle(runtime);
      expect(inputOf(runtime, nand, "1A")).toBe(value);
    }
    expect(seen.has("undefined")).toBe(false);
  });

  it("lets a label pair go quiet when its driver is removed", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const refA = runtime.addDevice("REFERENCE_POINT", { name: "A" });
    const refB = runtime.addDevice("REFERENCE_POINT", { name: "B" });
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(vcc, "OUT"), pin(refA, "P"));
    runtime.addConnection(pin(refA, "P"), pin(refB, "P"));
    runtime.addConnection(pin(refB, "P"), pin(load, "IN"));
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBe(true);

    runtime.removeConnection(pin(vcc, "OUT"), pin(refA, "P"));
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBeNull();
  });

  it("keeps the reverse edge of a bidirectional wire even when the pin already has a driver", () => {
    const runtime = new LogicRuntime();
    const gnd = runtime.addDevice("GND");
    const vcc = runtime.addDevice("VCC");
    const gate = runtime.addDevice("TRI_STATE_BUFFER");
    const refA = runtime.addDevice("REFERENCE_POINT", { name: "A" });
    const refB = runtime.addDevice("REFERENCE_POINT", { name: "B" });
    runtime.addConnection(pin(gnd, "OUT"), pin(gate, "EN")); // released
    runtime.addConnection(pin(gate, "OUT"), pin(refA, "P")); // refA.P already has a source
    runtime.addConnection(pin(refA, "P"), pin(refB, "P")); // bidirectional ↔ bidirectional
    runtime.addConnection(pin(vcc, "OUT"), pin(refB, "P"));
    settle(runtime);

    // B drives A through the reverse edge while the gate is released
    expect(inputOf(runtime, refA, "P")).toBe(true);
  });

  it("warns about push-pull drivers sharing a pin but not about open-collector ones", () => {
    const runtime = new LogicRuntime();
    const load = runtime.addDevice("BUFFER");
    const a = runtime.addDevice("BUFFER");
    const b = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(a, "OUT"), pin(load, "IN"));
    runtime.addConnection(pin(b, "OUT"), pin(load, "IN"));
    const warning = runtime.validate().warnings.find((w) => w.code === "MULTIPLE_DRIVERS");
    expect(warning).toMatchObject({ deviceId: load, pinName: "IN" });

    const oc = new LogicRuntime();
    const ocLoad = oc.addDevice("BUFFER");
    const oc1 = oc.addDevice("BUFFER", undefined, { OUT: { openCollector: true } });
    const oc2 = oc.addDevice("BUFFER", undefined, { OUT: { openCollector: true } });
    oc.addConnection(pin(oc1, "OUT"), pin(ocLoad, "IN"));
    oc.addConnection(pin(oc2, "OUT"), pin(ocLoad, "IN"));
    expect(oc.validate().warnings.map((w) => w.code)).not.toContain("MULTIPLE_DRIVERS");
  });

  /*
   * A 74LS05's outputs are open collector by construction: its pin table
   * says so and its compute only ever pulls low or lets go. The warning knew
   * of the option a user sets on a pin and not of the table's flag, so two
   * such outputs on one input, the wired-AND the part exists for, were
   * reported as drivers that read Invalid when they disagree. They cannot.
   */
  it("does not warn about outputs that are open collector by construction", () => {
    const runtime = new LogicRuntime();
    const hex = runtime.addDevice("74LS05");
    const load = runtime.addDevice("BUFFER");
    const pullUp = runtime.addDevice("PULL_UP_RESISTOR");
    const low = runtime.addDevice("GND");
    const high = runtime.addDevice("VCC");
    runtime.addConnection(pin(low, "OUT"), pin(hex, "1A"));
    runtime.addConnection(pin(high, "OUT"), pin(hex, "2A"));
    runtime.addConnection(pin(hex, "1Y"), pin(load, "IN"));
    runtime.addConnection(pin(hex, "2Y"), pin(load, "IN"));
    runtime.addConnection(pin(pullUp, "IO"), pin(load, "IN"));
    settle(runtime);

    // One lets go and one pulls low: the wire is low, not Invalid.
    expect(inputOf(runtime, load, "IN")).toBe(false);
    expect(runtime.validate().warnings.map((w) => w.code)).not.toContain("MULTIPLE_DRIVERS");
  });

  it("still warns when an open-collector output shares a pin with a push-pull one", () => {
    const runtime = new LogicRuntime();
    const hex = runtime.addDevice("74LS05");
    const buffer = runtime.addDevice("BUFFER");
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(hex, "1Y"), pin(load, "IN"));
    runtime.addConnection(pin(buffer, "OUT"), pin(load, "IN"));

    expect(runtime.validate().warnings.find((w) => w.code === "MULTIPLE_DRIVERS")).toMatchObject({ deviceId: load, pinName: "IN" });
  });

  it("reports a bus-width mismatch instead of silently dropping the wire", () => {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    const load = runtime.addDevice("BUFFER");
    const busOut = Array.from(runtime.getDevice(maker)!.context.output.keys())[0];
    expect(busOut).toBeDefined();
    const result = runtime.addConnection(pin(maker, busOut), pin(load, "IN"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("width-mismatch");
  });
});

describe("which way a wire runs", () => {
  // A wire is stored from the pin that drives to the pin that reads, however
  // it was drawn. Adding turned a wire drawn from an input to an output
  // round; removing did not, so it took out an edge that was not there and
  // left the real one live. And a wire drawn from an input to a pin that
  // goes both ways was not turned at all: the input "drove" the other pin.
  it("is taken out again when it was drawn from the input", () => {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(load, "IN"), pin(vcc, "OUT"));
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBe(true);

    runtime.removeConnection(pin(load, "IN"), pin(vcc, "OUT"));
    settle(runtime);

    expect(inputOf(runtime, load, "IN")).toBeNull();
    expect(runtime.getConnections()).toEqual([]);
  });

  it("runs from a pin that goes both ways to an input, drawn from either end", () => {
    for (const drawnFromInput of [true, false]) {
      const runtime = new LogicRuntime();
      const pullUp = runtime.addDevice("PULL_UP_RESISTOR");
      const load = runtime.addDevice("BUFFER");
      const ends: [CompositePin, CompositePin] = [pin(load, "IN"), pin(pullUp, "IO")];
      if (!drawnFromInput) ends.reverse();
      runtime.addConnection(...ends);
      settle(runtime);

      expect(inputOf(runtime, load, "IN")).toBe(true);
      expect(runtime.getConnections()).toEqual([{ from: pin(pullUp, "IO"), to: pin(load, "IN") }]);
    }
  });

  it("runs from an output to a pin that goes both ways, drawn from either end", () => {
    for (const drawnFromOutput of [true, false]) {
      const runtime = new LogicRuntime();
      const gnd = runtime.addDevice("GND");
      const ref = runtime.addDevice("REFERENCE_POINT", { name: "A" });
      const ends: [CompositePin, CompositePin] = [pin(gnd, "OUT"), pin(ref, "P")];
      if (!drawnFromOutput) ends.reverse();
      runtime.addConnection(...ends);
      settle(runtime);

      expect(inputOf(runtime, ref, "P")).toBe(false);
      expect(runtime.getConnections()).toEqual([{ from: pin(gnd, "OUT"), to: pin(ref, "P") }]);

      runtime.removeConnection(...ends);
      expect(runtime.getConnections()).toEqual([]);
    }
  });
});

describe("Reference Points of one name", () => {
  // They are one net: what any of them is wired to drives all of them, and
  // the drivers are weighed once, strong before weak, as on any pin. Each
  // point used to pass on its own value by writing it over the others', so
  // two that disagreed wrote over each other without end, and a pull-up on
  // one never gave way to a driver on another.
  function labelled(runtime: LogicRuntime, name: string, driverType: string, driverPin = "OUT") {
    const driver = runtime.addDevice(driverType);
    const label = runtime.addDevice("REFERENCE_POINT", { name });
    runtime.addConnection(pin(driver, driverPin), pin(label, "P"));
    return { driver, label };
  }
  function reader(runtime: LogicRuntime, name: string) {
    const label = runtime.addDevice("REFERENCE_POINT", { name });
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(label, "P"), pin(load, "IN"));
    return { label, load };
  }
  const overflowed = (runtime: LogicRuntime) => runtime.getRuntimeDiagnostics().warnings.some((w) => w.code === "QUEUE_OVERFLOW");

  it("read Invalid, and settle, when two of them are driven against each other", () => {
    const runtime = new LogicRuntime();
    const high = labelled(runtime, "N", "VCC");
    const low = labelled(runtime, "N", "GND");
    const { load } = reader(runtime, "N");
    settle(runtime, 30);

    expect(overflowed(runtime)).toBe(false);
    expect(runtime.getDevice(load)!.context.input.has("IN")).toBe(true);
    expect(inputOf(runtime, load, "IN")).toBeUndefined();
    expect(inputOf(runtime, high.label, "P")).toBeUndefined();
    expect(inputOf(runtime, low.label, "P")).toBeUndefined();
  });

  it("are reported as one pin with several drivers", () => {
    const runtime = new LogicRuntime();
    const high = labelled(runtime, "N", "VCC");
    labelled(runtime, "N", "GND");
    labelled(runtime, "ALONE", "VCC");

    const warnings = runtime.validate().warnings.filter((w) => w.code === "MULTIPLE_DRIVERS");

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({ deviceId: high.label, pinName: "P" });
    expect(warnings[0]!.message).toContain('"N"');
  });

  it("let a pull-up on one give way to a driver on another", () => {
    const runtime = new LogicRuntime();
    labelled(runtime, "BUS", "PULL_UP_RESISTOR", "IO");
    const { load } = reader(runtime, "BUS");
    settle(runtime);
    // Nothing else on the net: the pull-up has it.
    expect(inputOf(runtime, load, "IN")).toBe(true);

    const low = labelled(runtime, "BUS", "GND");
    settle(runtime, 30);

    expect(inputOf(runtime, load, "IN")).toBe(false);
    expect(inputOf(runtime, low.label, "P")).toBe(false);
    expect(overflowed(runtime)).toBe(false);
    // One driver that drives and one that only pulls: nothing to warn of.
    expect(runtime.validate().warnings.filter((w) => w.code === "MULTIPLE_DRIVERS")).toEqual([]);
  });

  it("do so whichever of the two was put on the net first", () => {
    const runtime = new LogicRuntime();
    labelled(runtime, "BUS", "GND");
    const { load } = reader(runtime, "BUS");
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBe(false);

    // The pull-up arrives last, and its value was the last one written over the others'.
    labelled(runtime, "BUS", "PULL_UP_RESISTOR", "IO");
    settle(runtime, 30);

    expect(inputOf(runtime, load, "IN")).toBe(false);
    expect(overflowed(runtime)).toBe(false);
  });

  it("go on reading the driver that is left when the one with another is removed", () => {
    const runtime = new LogicRuntime();
    const high = labelled(runtime, "N", "VCC");
    const low = labelled(runtime, "N", "GND");
    const { load } = reader(runtime, "N");
    settle(runtime, 30);

    runtime.removeDevice(low.label);
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBe(true);

    runtime.removeDevice(high.label);
    settle(runtime);
    expect(inputOf(runtime, load, "IN")).toBeNull();
  });

  it("give a point that joins them the value the net already has", () => {
    const runtime = new LogicRuntime();
    labelled(runtime, "N", "VCC");
    settle(runtime);

    const { load } = reader(runtime, "N");
    settle(runtime);

    expect(inputOf(runtime, load, "IN")).toBe(true);
  });
});
