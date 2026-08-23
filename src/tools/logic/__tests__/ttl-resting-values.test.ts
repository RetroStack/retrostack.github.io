/**
 * What a TTL input reads when nothing is driving it.
 *
 * A real 74LS input left floating sits at HIGH. Two things follow that the
 * runtime used to get wrong, and both are covered here.
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";

/** 74LS00 is a quad 2-input NAND, ttl: true. Section 1 is 1A, 1B -> 1Y. */
const NAND = "74LS00";

describe("TTL resting values", () => {
  it("rests a floating input HIGH, so an unconnected NAND drives its output LOW", () => {
    const runtime = new LogicRuntime();
    const id = runtime.addDevice(NAND);
    runtime.loop();

    const device = runtime.getDevice(id)!;
    expect(device.context.input.get("1A")).toBe(true);
    expect(device.context.input.get("1B")).toBe(true);
    // NAND of two floating-high inputs.
    expect(device.context.output.get("1Y")).toBe(false);
  });

  it("rests a floating INVERTED input LOW, because the bubble applies after the pin floats high", () => {
    const runtime = new LogicRuntime();
    // The pin floats HIGH at the package; the inversion bubble sits between the
    // pin and the die, so the die sees LOW. Resolving in the other order - which
    // is what the code used to do - would report true here.
    const id = runtime.addDevice(NAND, undefined, { "1A": { inverted: true } });
    runtime.loop();

    const device = runtime.getDevice(id)!;
    expect(device.context.input.get("1A")).toBe(false);
    expect(device.context.input.get("1B")).toBe(true);
    // NAND(false, true) is HIGH.
    expect(device.context.output.get("1Y")).toBe(true);
  });

  it("returns an input to its TTL resting value when its wire is removed", () => {
    const runtime = new LogicRuntime();
    const nand = runtime.addDevice(NAND);
    const gnd = runtime.addDevice("GND");

    const from = { deviceId: gnd, pinName: "OUT" };
    const to = { deviceId: nand, pinName: "1A" };
    runtime.addConnection(from, to);
    for (let i = 0; i < 5; i++) runtime.loop();

    const device = runtime.getDevice(nand)!;
    expect(device.context.input.get("1A")).toBe(false);

    runtime.removeConnection(from, to);
    for (let i = 0; i < 5; i++) runtime.loop();

    // Previously wrote a bare null here, so the pin read floating rather than
    // HIGH and the same circuit answered differently depending on whether the
    // wire had ever existed.
    expect(device.context.input.get("1A")).toBe(true);
    expect(device.context.output.get("1Y")).toBe(false);
  });

  it("leaves a non-TTL device floating when its wire is removed", () => {
    const runtime = new LogicRuntime();
    const nand = runtime.addDevice("NAND");
    const gnd = runtime.addDevice("GND");

    const from = { deviceId: gnd, pinName: "OUT" };
    const to = { deviceId: nand, pinName: "A" };
    runtime.addConnection(from, to);
    for (let i = 0; i < 5; i++) runtime.loop();
    runtime.removeConnection(from, to);
    for (let i = 0; i < 5; i++) runtime.loop();

    expect(runtime.getDevice(nand)!.context.input.get("A")).toBeNull();
  });
});

describe("resting values agree across creation, reset and propagation", () => {
  const NAND_DEVICE = "74LS00";
  const TRANSCEIVER = "74LS242";

  function settle(runtime: LogicRuntime, ticks = 5): void {
    for (let i = 0; i < ticks; i++) runtime.loop();
  }

  it("reset() rests an inverted TTL input LOW, as creation does", () => {
    const runtime = new LogicRuntime();
    const nand = runtime.addDevice(NAND_DEVICE, undefined, { "1A": { inverted: true } });
    settle(runtime);
    const device = runtime.getDevice(nand)!;
    expect(device.context.input.get("1A")).toBe(false);
    expect(device.context.output.get("1Y")).toBe(true);

    runtime.reset();
    settle(runtime);
    expect(device.context.input.get("1A")).toBe(false);
    expect(device.context.output.get("1Y")).toBe(true);
  });

  it("rests a TTL bidirectional pin HIGH at creation, after reset, and after its wire is removed", () => {
    const runtime = new LogicRuntime();
    const xcvr = runtime.addDevice(TRANSCEIVER);
    const gnd = runtime.addDevice("GND");
    const device = runtime.getDevice(xcvr)!;
    // Seeded values, before the first tick lets the device drive anything
    expect(device.context.input.get("A1")).toBe(true);
    expect(device.context.output.get("A1")).toBeNull();
    settle(runtime);
    expect(device.context.input.get("A1")).toBe(true);

    runtime.addConnection({ deviceId: gnd, pinName: "OUT" }, { deviceId: xcvr, pinName: "A1" });
    settle(runtime);
    expect(device.context.input.get("A1")).toBe(false);

    runtime.removeConnection({ deviceId: gnd, pinName: "OUT" }, { deviceId: xcvr, pinName: "A1" });
    settle(runtime);
    expect(device.context.input.get("A1")).toBe(true);

    runtime.reset();
    expect(device.context.input.get("A1")).toBe(true);
    expect(device.context.output.get("A1")).toBeNull();
    settle(runtime);
    expect(device.context.input.get("A1")).toBe(true);
  });
});
