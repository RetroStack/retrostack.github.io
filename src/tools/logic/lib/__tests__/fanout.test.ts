/**
 * Fanout counts input loads, not wires.
 *
 * The old check counted entries in the connection map for a source pin, which
 * misses two things: signals routed through named reference points never enter
 * that map at all, and the reverse edge that addConnection inserts for a
 * bidirectional pair looked like a second load.
 */

import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";

/** 74LS00 declares fanout: 10. */
const NAND = "74LS00";

function fanoutWarnings(runtime: LogicRuntime) {
  return runtime.validate().warnings.filter((w) => w.code === "FANOUT_EXCEEDED");
}

describe("fanout", () => {
  it("stays quiet within the limit", () => {
    const runtime = new LogicRuntime();
    const src = runtime.addDevice(NAND);
    for (let i = 0; i < 8; i++) {
      const sink = runtime.addDevice(NAND);
      runtime.addConnection(
        { deviceId: src, pinName: "1Y" },
        { deviceId: sink, pinName: "1A" }
      );
    }
    expect(fanoutWarnings(runtime)).toEqual([]);
  });

  it("warns once the loads exceed the declared limit", () => {
    const runtime = new LogicRuntime();
    const src = runtime.addDevice(NAND);
    for (let i = 0; i < 12; i++) {
      const sink = runtime.addDevice(NAND);
      runtime.addConnection(
        { deviceId: src, pinName: "1Y" },
        { deviceId: sink, pinName: "1A" }
      );
    }
    const warnings = fanoutWarnings(runtime);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].message).toContain("12 loads");
  });

  it("sees through a reference point to the loads behind it", () => {
    const runtime = new LogicRuntime();
    const src = runtime.addDevice(NAND);

    // One wire from the driver to a label, and the same label elsewhere feeding
    // twelve inputs. The driver really does carry twelve loads; counting wires
    // out of the source pin would report one.
    const label = runtime.addDevice("REFERENCE_POINT", { name: "NET1" });
    runtime.addConnection(
      { deviceId: src, pinName: "1Y" },
      { deviceId: label, pinName: "P" }
    );

    for (let i = 0; i < 12; i++) {
      const peer = runtime.addDevice("REFERENCE_POINT", { name: "NET1" });
      const sink = runtime.addDevice(NAND);
      runtime.addConnection(
        { deviceId: peer, pinName: "P" },
        { deviceId: sink, pinName: "1A" }
      );
    }

    const warnings = fanoutWarnings(runtime);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].message).toContain("12 loads");
  });

  it("says nothing for a device that declares no limit", () => {
    const runtime = new LogicRuntime();
    // Plain NAND has no fanout field, so it is unlimited.
    const src = runtime.addDevice("NAND");
    for (let i = 0; i < 30; i++) {
      const sink = runtime.addDevice("NAND");
      runtime.addConnection(
        { deviceId: src, pinName: "Y" },
        { deviceId: sink, pinName: "A" }
      );
    }
    expect(fanoutWarnings(runtime)).toEqual([]);
  });
});
