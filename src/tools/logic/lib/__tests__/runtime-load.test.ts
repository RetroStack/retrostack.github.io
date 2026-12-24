/**
 * Loading a saved circuit into a live runtime.
 *
 * The editor holds one LogicRuntime for the lifetime of the canvas, so opening
 * a file has to replace its contents in place. Two properties matter: the old
 * circuit must be gone, and a load that cannot complete must leave the runtime
 * exactly as it was.
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";

function buildHalfAdder(): LogicRuntime {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const b = runtime.addDevice("SHEET_INPUT", { label: "B" });
  const xor = runtime.addDevice("XOR");
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: xor, pinName: "A" });
  runtime.addConnection({ deviceId: b, pinName: "OUT" }, { deviceId: xor, pinName: "B" });
  return runtime;
}

describe("LogicRuntime.loadSerialized", () => {
  it("replaces the existing circuit rather than merging into it", () => {
    const live = buildHalfAdder();
    expect(live.getAllDevices().length).toBe(3);

    const other = new LogicRuntime();
    other.addDevice("AND");
    const snapshot = other.serialize();

    live.loadSerialized(snapshot);

    // The half-adder's devices must be gone, not sitting alongside the AND.
    const types = live.getAllDevices().map((id) => live.getDevice(id)!.type);
    expect(types).toEqual(["AND"]);
    expect(live.getConnections()).toEqual([]);
  });

  it("restores nextDeviceId so the next device does not collide", () => {
    const live = new LogicRuntime();
    const source = buildHalfAdder();

    live.loadSerialized(source.serialize());
    const existing = new Set(live.getAllDevices());
    const added = live.addDevice("AND");

    expect(existing.has(added)).toBe(false);
  });

  it("clears reference point groups belonging to the previous circuit", () => {
    const live = new LogicRuntime();
    live.addDevice("REFERENCE_POINT", { name: "CLK" });
    live.addDevice("REFERENCE_POINT", { name: "CLK" });

    live.loadSerialized(new LogicRuntime().serialize());

    expect(live.getAllDevices()).toEqual([]);
    // A fresh pair under the same name must behave as a new group, which only
    // holds if the old group was torn down rather than accumulated into.
    const p1 = live.addDevice("REFERENCE_POINT", { name: "CLK" });
    const p2 = live.addDevice("REFERENCE_POINT", { name: "CLK" });
    expect(new Set([p1, p2]).size).toBe(2);
  });

  it("leaves the runtime untouched when the file names an unknown device", () => {
    const live = buildHalfAdder();
    const before = JSON.stringify(live.serialize());

    const broken = new LogicRuntime().serialize();
    broken.devices = [
      { id: "D0" as never, type: "NOT_A_REAL_DEVICE", config: {}, pinConfig: {} },
    ];

    expect(() => live.loadSerialized(broken)).toThrow(/NOT_A_REAL_DEVICE/);
    // The important half: the failure must not have half-applied.
    expect(JSON.stringify(live.serialize())).toBe(before);
  });

  it("does not hand out an id the file already uses", () => {
    const snapshot = buildHalfAdder().serialize();
    // A stale counter, as a hand-edited or older file might carry.
    snapshot.nextDeviceId = 0;

    const live = new LogicRuntime();
    live.loadSerialized(snapshot);
    const before = live.getAllDevices();
    const added = live.addDevice("GND");

    expect(before).not.toContain(added);
    expect(live.getAllDevices().length).toBe(before.length + 1);
    expect(live.getDevice(added)!.type).toBe("GND");
    // The file's own devices are still intact
    expect(before.map((id) => live.getDevice(id)!.type).sort()).toEqual(["SHEET_INPUT", "SHEET_INPUT", "XOR"]);
  });

  it("rejects a file with duplicate device ids and leaves the runtime untouched", () => {
    const live = buildHalfAdder();
    const baseline = JSON.stringify(live.serialize());

    const snapshot = buildHalfAdder().serialize();
    snapshot.devices.push({ ...snapshot.devices[0] });

    expect(() => live.loadSerialized(snapshot)).toThrow(/Duplicate device id/);
    expect(JSON.stringify(live.serialize())).toBe(baseline);
  });
});
