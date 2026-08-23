/**
 * LogicRuntime.getDeviceLayout is the one place the UI reads a live device's
 * layout. It must hand back the same object while the config is unchanged
 * (memos key on it) and a fresh one, with the new pin set, as soon as the
 * config moves - including for the runtime's own pin lookups, which decide
 * whether a wire to a newly added pin is accepted.
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { applyDeviceConfigChange, type ConfigWriter } from "@/tools/logic/hooks/apply-device-config-change";

function pinNames(runtime: LogicRuntime, deviceId: ReturnType<LogicRuntime["addDevice"]>): string[] {
  return Object.keys(runtime.getDeviceLayout(deviceId)!.pins).sort();
}

describe("device layout cache", () => {
  it("returns the same layout object until the config changes", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");

    const first = runtime.getDeviceLayout(gate);
    expect(first).toBeDefined();
    expect(runtime.getDeviceLayout(gate)).toBe(first);

    runtime.setConfig(gate, "inputCount", 4);

    const after = runtime.getDeviceLayout(gate);
    expect(after).not.toBe(first);
    expect(runtime.getDeviceLayout(gate)).toBe(after);
  });

  it("exposes the new pin set after inputCount changes", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");
    expect(pinNames(runtime, gate)).toEqual(["IN0", "IN1", "Y"]);

    runtime.setConfig(gate, "inputCount", 4);

    expect(pinNames(runtime, gate)).toEqual(["IN0", "IN1", "IN2", "IN3", "Y"]);
    expect(runtime.getDevicePinConfigs(gate)!.map((p) => p.pinName).sort()).toEqual([
      "IN0",
      "IN1",
      "IN2",
      "IN3",
      "Y",
    ]);
  });

  it("lets the runtime wire a pin that a config change added", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");
    const vcc = runtime.addDevice("VCC");
    // Warm the cache with the two-input layout before the change.
    runtime.getDeviceLayout(gate);

    runtime.setConfig(gate, "inputCount", 3);

    // A stale two-input layout would reject IN2 as an unknown pin.
    const result = runtime.addConnection({ deviceId: vcc, pinName: "OUT" }, { deviceId: gate, pinName: "IN2" });
    expect(result.ok).toBe(true);

    runtime.loop();
    expect(runtime.getDevice(gate)!.context.input.get("IN2")).toBe(true);
  });

  it("has no layout for a removed device", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");
    runtime.getDeviceLayout(gate);

    runtime.removeDevice(gate);

    expect(runtime.getDeviceLayout(gate)).toBeUndefined();
  });

  it("does not serve a cleared device's layout to the device that reuses its id", () => {
    const runtime = new LogicRuntime();
    const gate = runtime.addDevice("AND");
    runtime.setConfig(gate, "inputCount", 4);
    const fourInputs = runtime.getDeviceLayout(gate);

    runtime.clear();
    const reused = runtime.addDevice("OR");

    expect(reused).toBe(gate);
    expect(runtime.getDeviceLayout(reused)).not.toBe(fourInputs);
    expect(pinNames(runtime, reused)).toEqual(["IN0", "IN1", "Y"]);
  });

  it("applies a definition's dependent config updates and the layout follows them", () => {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    const api: ConfigWriter = {
      runtime,
      setConfig: (id, key, value) => runtime.setConfig(id, key, value),
    };
    const before = runtime.getDeviceLayout(maker);

    applyDeviceConfigChange(api, maker, "busWidth", 6);

    // BUS_MAKER.onConfigChange grows signalNames to match the new width...
    const signalNames = runtime.getConfig(maker, "signalNames") as string[];
    expect(signalNames).toHaveLength(6);
    // ...and the cached layout was dropped for both writes, so the pins
    // reflect the cascaded names, not the two-pin layout from before.
    const layout = runtime.getDeviceLayout(maker)!;
    expect(layout).not.toBe(before);
    for (const name of signalNames) {
      expect(layout.pins).toHaveProperty(name);
    }
  });

  it("ignores a config change for a device that does not exist", () => {
    const runtime = new LogicRuntime();
    const api: ConfigWriter = {
      runtime,
      setConfig: jest.fn(),
    };

    applyDeviceConfigChange(api, "D99" as ReturnType<LogicRuntime["addDevice"]>, "busWidth", 6);

    expect(api.setConfig).not.toHaveBeenCalled();
  });

  it("rebuilds layouts for a loaded circuit from the file's config", () => {
    const source = new LogicRuntime();
    const gate = source.addDevice("AND");
    source.setConfig(gate, "inputCount", 3);
    const serialized = source.serialize();

    const runtime = new LogicRuntime();
    const placeholder = runtime.addDevice("AND");
    runtime.getDeviceLayout(placeholder);
    runtime.loadSerialized(serialized);

    expect(pinNames(runtime, gate)).toEqual(["IN0", "IN1", "IN2", "Y"]);
  });
});
