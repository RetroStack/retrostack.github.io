import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { HeadlessLogicRuntime } from "@/tools/logic/lib/HeadlessLogicRuntime";
import { buildSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { parseSchematicConfig } from "@/tools/logic/lib/devices/sheet/schematic-device";
import type { DeviceId, SerializedRuntime } from "@/tools/logic/lib/types";

/**
 * A SCHEMATIC device embeds a sub-circuit. Its sub-runtime must settle at any
 * depth (one parent tick per level), clocks inside it must run, an idle sheet
 * must read as settled, and the live sub-runtime must never reach a file.
 */

function settle(runtime: LogicRuntime, ticks = 12): void {
  for (let i = 0; i < ticks; i++) runtime.loop();
}

/** A sheet with input A, `inverters` inverters in series, output Y. */
function inverterSheet(inverters: number): string {
  const sub = new LogicRuntime();
  const a = sub.addDevice("SHEET_INPUT", { label: "A" });
  const y = sub.addDevice("SHEET_OUTPUT", { label: "Y" });
  let from: { deviceId: DeviceId; pinName: string } = { deviceId: a, pinName: "OUT" };
  for (let i = 0; i < inverters; i++) {
    const inv = sub.addDevice("INVERTER");
    sub.addConnection(from, { deviceId: inv, pinName: "IN" });
    from = { deviceId: inv, pinName: "OUT" };
  }
  sub.addConnection(from, { deviceId: y, pinName: "IN" });
  return JSON.stringify(sub.serialize());
}

/** A sheet with a free-running clock on output CLK. */
function clockSheet(): string {
  const sub = new LogicRuntime();
  const clock = sub.addDevice("FREE_CLOCK", { period: 2 });
  const out = sub.addDevice("SHEET_OUTPUT", { label: "CLK" });
  sub.addConnection({ deviceId: clock, pinName: "OUT" }, { deviceId: out, pinName: "IN" });
  return JSON.stringify(sub.serialize());
}

/** SHEET_INPUT(P) -> SCHEMATIC(schematicJson).A ; SCHEMATIC.Y -> BUFFER.IN */
function buildParent(schematicJson: string) {
  const runtime = new LogicRuntime();
  const input = runtime.addDevice("SHEET_INPUT", { label: "P" });
  const sheet = runtime.addDevice("SCHEMATIC", { schematicJson, name: "SUB" });
  const load = runtime.addDevice("BUFFER");
  runtime.addConnection({ deviceId: input, pinName: "OUT" }, { deviceId: sheet, pinName: "A" });
  runtime.addConnection({ deviceId: sheet, pinName: "Y" }, { deviceId: load, pinName: "IN" });
  settle(runtime);
  return { runtime, input, sheet, load };
}

function loadInput(runtime: LogicRuntime, load: DeviceId) {
  return runtime.getDevice(load)!.context.input.get("IN");
}

describe("nested sheets", () => {
  it("settles a sheet three inverters deep", () => {
    const { runtime, input, load } = buildParent(inverterSheet(3));
    expect(loadInput(runtime, load)).toBe(true); // !!!false

    runtime.setSheetInputValue(input, true);
    settle(runtime);
    expect(loadInput(runtime, load)).toBe(false);
  });

  it("settles a sheet nested inside a sheet", () => {
    const inner = inverterSheet(3);
    const mid = new LogicRuntime();
    const a = mid.addDevice("SHEET_INPUT", { label: "A" });
    const sheet = mid.addDevice("SCHEMATIC", { schematicJson: inner, name: "INNER" });
    const y = mid.addDevice("SHEET_OUTPUT", { label: "Y" });
    mid.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: sheet, pinName: "A" });
    mid.addConnection({ deviceId: sheet, pinName: "Y" }, { deviceId: y, pinName: "IN" });

    const { runtime, input, load } = buildParent(JSON.stringify(mid.serialize()));
    expect(loadInput(runtime, load)).toBe(true);

    runtime.setSheetInputValue(input, true);
    settle(runtime);
    expect(loadInput(runtime, load)).toBe(false);
  });

  it("runs a clock inside a sheet", () => {
    const runtime = new LogicRuntime();
    const sheet = runtime.addDevice("SCHEMATIC", { schematicJson: clockSheet(), name: "CLK" });
    const load = runtime.addDevice("BUFFER");
    runtime.addConnection({ deviceId: sheet, pinName: "CLK" }, { deviceId: load, pinName: "IN" });

    const seen = new Set<unknown>();
    for (let i = 0; i < 40; i++) {
      runtime.loop();
      seen.add(loadInput(runtime, load));
    }
    expect(seen.has(true)).toBe(true);
    expect(seen.has(false)).toBe(true);
  });

  it("reads as settled once an idle sheet has nothing to do", () => {
    const { runtime } = buildParent(inverterSheet(3));
    const headless = HeadlessLogicRuntime.fromSerializedRuntime(runtime.serialize());

    const result = headless.runUntilStable(50);
    expect(result.stable).toBe(true);
    expect(result.ticksRun).toBeLessThan(50);
  });

  it("keeps the live sub-runtime out of a snapshot and rebuilds it on load", () => {
    const { runtime, input, sheet } = buildParent(inverterSheet(3));
    runtime.setSheetInputValue(input, true);
    settle(runtime);

    const snapshot = runtime.serialize({ includeState: true });
    const saved = snapshot.devices.find((d) => d.id === sheet)!;
    expect(Object.keys(saved.state!.state).some((key) => key.startsWith("$"))).toBe(false);
    expect(() => JSON.stringify(snapshot)).not.toThrow();

    const reloaded = new LogicRuntime();
    reloaded.loadSerialized(JSON.parse(JSON.stringify(snapshot)) as SerializedRuntime);
    settle(reloaded);
    const load = reloaded.getAllDevices().find((id) => reloaded.getDevice(id)!.type === "BUFFER")!;
    expect(loadInput(reloaded, load)).toBe(false);
  });

  it("rebuilds the sub-runtime when schematicJson changes", () => {
    const { runtime, input, sheet, load } = buildParent(inverterSheet(3));
    runtime.setSheetInputValue(input, true);
    settle(runtime);
    expect(loadInput(runtime, load)).toBe(false);

    runtime.setConfig(sheet, "schematicJson", inverterSheet(2));
    settle(runtime);
    expect(loadInput(runtime, load)).toBe(true);
  });

  it("accepts a saved schematic file, as written by Save, as the sub-sheet", () => {
    const saved = buildSavedSchematic({
      kind: "circuit",
      runtime: JSON.parse(inverterSheet(3)),
      positions: new Map(),
      wires: new Map(),
      junctions: new Map(),
      decorations: new Map(),
      groups: new Map(),
      nextWireId: 0,
      nextJunctionId: 0,
      nextDecorationId: 0,
      nextGroupId: 0,
    });

    const { runtime, input, load } = buildParent(JSON.stringify(saved));
    expect(loadInput(runtime, load)).toBe(true);

    runtime.setSheetInputValue(input, true);
    settle(runtime);
    expect(loadInput(runtime, load)).toBe(false);
  });

  it("reports text that holds no circuit as a parse error rather than an empty sheet", () => {
    const parsed = parseSchematicConfig(JSON.stringify({ format: "webgal-schematic", version: 2 }));
    expect(parsed.parseError).toMatch(/Not a Logic Simulator schematic/);
    expect(parsed.serializedRuntime).toBeNull();
  });

  it("parses a given schematic text once", () => {
    const json = inverterSheet(1);
    const first = parseSchematicConfig(json);
    expect(parseSchematicConfig(json)).toBe(first);
    expect(parseSchematicConfig(inverterSheet(2))).not.toBe(first);
    expect(first.sheetInputs.map((p) => p.label)).toEqual(["A"]);
    expect(first.sheetOutputs.map((p) => p.label)).toEqual(["Y"]);
  });
});
