/*
 * The words of the simulator's refusals and warnings. A pin was "D1-Q" in a
 * refusal and "D1.Q" on the page; the same mismatch had one sentence when a
 * wire was drawn and another when the circuit was checked; a device that
 * threw put its JavaScript exception in the Warnings panel; a file of a
 * version this build does not read was told only that its version was
 * unknown; and an agent was told "A ellipse needs width."
 */
import { decorationFromInput, noDevice } from "@/tools/logic/lib/agent/logic/describe";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { parseSchematicJson } from "@/tools/logic/lib/schematic-parser";
import { busWidthMismatch, formatPin } from "@/tools/logic/lib/utils";
import type { CompositePin, DecorationStyle, DeviceId } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string): CompositePin => ({ deviceId, pinName });

describe("a pin's name in a message", () => {
  it("is the device and the pin with a dot, as the page and the agent write it", () => {
    expect(formatPin("D1", "Q")).toBe("D1.Q");
  });

  it("carries the device's reference where it has one", () => {
    expect(formatPin("D1", "Q", "U3")).toBe("D1 (U3).Q");
  });
});

describe("a bus width mismatch", () => {
  /** A Bus Maker as it is placed and a Bus Splitter of two lines: their BUS pins do not fit. */
  function makerAndSplitter() {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    const splitter = runtime.addDevice("BUS_SPLITTER");
    const narrow = () => {
      runtime.setConfig(splitter, "busWidth", 2);
      runtime.setConfig(splitter, "signalNames", ["X", "Y"]);
    };
    const makerWidth = runtime.getConfig(maker, "busWidth") as number;
    expect(makerWidth).toBeGreaterThan(2);
    return { runtime, maker, splitter, narrow, makerWidth };
  }

  it("names both pins with a dot and gives each its width, when the wire is drawn", () => {
    const { runtime, maker, splitter, narrow, makerWidth } = makerAndSplitter();
    narrow();

    const refused = runtime.addConnection(pin(maker, "BUS"), pin(splitter, "BUS"));

    expect(refused).toMatchObject({ ok: false, reason: "width-mismatch" });
    expect(!refused.ok && refused.message).toBe(`Bus width mismatch: ${maker}.BUS (width ${makerWidth}) cannot connect to ${splitter}.BUS (width 2)`);
  });

  it("names a device by its reference too, where it has one", () => {
    const { runtime, maker, splitter, narrow } = makerAndSplitter();
    narrow();
    runtime.setConfig(maker, "ref", "U3");

    const refused = runtime.addConnection(pin(maker, "BUS"), pin(splitter, "BUS"));

    expect(!refused.ok && refused.message).toContain(`${maker} (U3).BUS (width `);
  });

  it("is said in the same sentence when the circuit is checked", () => {
    const { runtime, maker, splitter, narrow, makerWidth } = makerAndSplitter();
    // Wired while they fit, and one of them changed since.
    runtime.addConnection(pin(maker, "BUS"), pin(splitter, "BUS"));
    narrow();

    const errors = runtime.validate().errors.filter((error) => error.code === "BUS_WIDTH_MISMATCH");

    expect(errors.map((error) => error.message)).toEqual([busWidthMismatch(formatPin(maker, "BUS"), makerWidth, formatPin(splitter, "BUS"), 2)]);
  });
});

describe("a schematic of a version this build does not read", () => {
  it("is told the version it says it is and the versions that are read", () => {
    const refused = parseSchematicJson(JSON.stringify({ version: 9, devices: [], connections: [], nextDeviceId: 0 }));

    expect(refused).toEqual({ success: false, error: "This schematic says it is version 9; this build reads versions 1 to 4." });
  });

  it("is told so when it gives no version at all", () => {
    const refused = parseSchematicJson(JSON.stringify({ devices: [], connections: [], nextDeviceId: 0 }));

    expect(refused).toEqual({ success: false, error: "This schematic gives no version; this build reads versions 1 to 4." });
  });
});

describe("what an agent is told", () => {
  const style = {} as DecorationStyle;

  it("has the article its noun takes", () => {
    expect(() => decorationFromInput({ kind: "ellipse", x: 0, y: 0 }, style)).toThrow("An ellipse needs width.");
    expect(() => decorationFromInput({ kind: "image", x: 0, y: 0 }, style)).toThrow(/^An image needs /);
    expect(() => decorationFromInput({ kind: "rectangle", x: 0, y: 0 }, style)).toThrow("A rectangle needs width.");
  });

  it("says a device is not on the sheet in one sentence, whichever tool asked", () => {
    expect(noDevice("D7")).toMatchObject({ code: "not-found", message: "There is no device D7 on the sheet." });
  });
});
