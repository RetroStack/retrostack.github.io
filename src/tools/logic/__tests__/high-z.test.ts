/**
 * A pin a device has stopped driving reads null, not undefined.
 *
 * LogicValue reserves null for High-Z / floating and undefined for Invalid /
 * Conflict (core/types.ts). The runtime's TTL rule - a floating input reads
 * HIGH - and bus resolution across several drivers both key off that split,
 * so a tri-state or open-collector part that has released its output must say
 * null. Devices used to say undefined there, which made a released bus look
 * like a short.
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";

function settle(runtime: LogicRuntime, ticks = 5): void {
  for (let i = 0; i < ticks; i++) runtime.loop();
}

describe("high-impedance outputs", () => {
  it("reports the receiving side of a transceiver as null (74LS245, DIR=L is B -> A)", () => {
    const runtime = new LogicRuntime();
    const id = runtime.addDevice("74LS245");
    runtime.triggerInput(id, "DIR", false);
    runtime.triggerInput(id, "OE", false);
    settle(runtime);

    const output = runtime.getDevice(id)!.context.output;
    expect(output.has("B1")).toBe(true);
    expect(output.get("B1")).toBeNull();
  });

  it("reports both sides of a disabled transceiver as null (74LS245, OE=H)", () => {
    const runtime = new LogicRuntime();
    const id = runtime.addDevice("74LS245");
    runtime.triggerInput(id, "DIR", true);
    runtime.triggerInput(id, "OE", true);
    settle(runtime);

    const output = runtime.getDevice(id)!.context.output;
    expect(output.get("A1")).toBeNull();
    expect(output.get("B1")).toBeNull();
  });

  it("reports a released open-collector output as null (74LS17, input HIGH)", () => {
    const runtime = new LogicRuntime();
    const id = runtime.addDevice("74LS17");
    runtime.triggerInput(id, "1A", true);
    settle(runtime);

    const output = runtime.getDevice(id)!.context.output;
    expect(output.has("1Y")).toBe(true);
    expect(output.get("1Y")).toBeNull();
  });

  it("still reports a genuine conflict as undefined (74LS242, both directions enabled)", () => {
    const runtime = new LogicRuntime();
    const id = runtime.addDevice("74LS242");
    runtime.triggerInput(id, "GAB", false);
    runtime.triggerInput(id, "GBA", false);
    settle(runtime);

    const output = runtime.getDevice(id)!.context.output;
    expect(output.has("A1")).toBe(true);
    expect(output.get("A1")).toBeUndefined();
    expect(output.get("B1")).toBeUndefined();
  });
});
