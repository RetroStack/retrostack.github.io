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
