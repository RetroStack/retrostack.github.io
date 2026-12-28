/**
 * Why a Schematic device has no circuit to run, and who is told.
 *
 * A sheet's text can fail twice: it cannot be read (not JSON, no circuit, a
 * device this build does not have), or it reads and the circuit in it cannot
 * be built (two devices under one id). The first drew "ERR" and no reason.
 * The second drew nothing at all: the device stayed blue under its name with
 * every output Invalid, the reason went into its state where nothing read
 * it, the build was tried again on every tick, and a reason once written
 * stayed in the state, and in every snapshot, after the sheet was put right.
 */
import "@testing-library/jest-dom";
import { render } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import { parseSchematicConfig, sheetProblem } from "@/tools/logic/lib/sub-sheet";
import type { DeviceContext, DeviceId } from "@/tools/logic/lib/types";

/** Input A through a buffer to output Y. */
function bufferSheet(): string {
  const sub = new LogicRuntime();
  const a = sub.addDevice("SHEET_INPUT", { label: "A" });
  const buffer = sub.addDevice("BUFFER");
  const y = sub.addDevice("SHEET_OUTPUT", { label: "Y" });
  sub.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: buffer, pinName: "IN" });
  sub.addConnection({ deviceId: buffer, pinName: "OUT" }, { deviceId: y, pinName: "IN" });
  return JSON.stringify(sub.serialize());
}

/** The same sheet with its buffer written twice: it reads, and no circuit can be built from it. */
function twiceSheet(): string {
  const data = JSON.parse(bufferSheet());
  const buffer = data.devices.find((device: { type: string }) => device.type === "BUFFER");
  data.devices.push({ ...buffer });
  return JSON.stringify(data);
}

/** A runtime's text with one device, of a type as it is given. */
const sheetOf = (type: string) => JSON.stringify({ nextDeviceId: 2, devices: [{ id: "D1", type }], connections: [] });

const GOOD = bufferSheet();
const TWICE = twiceSheet();
const TWICE_REASON = /^Duplicate device id: /;

describe("why a sheet has no circuit", () => {
  it("is nothing for a sheet that runs, and for no sheet", () => {
    expect(sheetProblem(GOOD)).toBeNull();
    expect(sheetProblem("")).toBeNull();
    expect(sheetProblem(undefined)).toBeNull();
  });

  it("is what its text could not be read as", () => {
    expect(sheetProblem("not valid json")).toBe(parseSchematicConfig("not valid json").parseError);
    expect(sheetProblem(sheetOf("NO_SUCH_PART"))).toBe("Unknown device type: NO_SUCH_PART");
  });

  it("is why the circuit in it cannot be built, for a text that reads", () => {
    expect(parseSchematicConfig(TWICE).parseError).toBeNull();
    expect(sheetProblem(TWICE)).toMatch(TWICE_REASON);
  });

  it("tries the build once for a text, however often it is asked", () => {
    const text = JSON.stringify({ ...JSON.parse(TWICE), asked: "often" });
    const build = jest.spyOn(LogicRuntime, "fromSerialized");
    try {
      for (let i = 0; i < 50; i++) sheetProblem(text);

      expect(build).toHaveBeenCalledTimes(1);
    } finally {
      build.mockRestore();
    }
  });

  it("is one line of a bounded length, whatever the file wrote into it", () => {
    const type = `NO\nSUCH\u0000PART ${"x".repeat(100_000)}`;
    const problem = sheetProblem(sheetOf(type))!;

    expect(problem.startsWith("Unknown device type: NO SUCH PART ")).toBe(true);
    expect(problem.length).toBeLessThanOrEqual(200);
    expect(problem).not.toMatch(/[\p{Cc}\p{Zl}\p{Zp}]/u);
    expect(parseSchematicConfig(sheetOf(type)).parseError).toBe(problem);
  });
});

describe("a Schematic device whose sheet cannot be built", () => {
  const stateOf = (runtime: LogicRuntime, id: DeviceId) => runtime.getDevice(id)!.context.state;

  it("drives its outputs Invalid and keeps the reason", () => {
    const runtime = new LogicRuntime();
    const sheet = runtime.addDevice("SCHEMATIC", { schematicJson: TWICE });
    runtime.loop();

    expect(runtime.getDevice(sheet)!.context.output.get("Y")).toBeUndefined();
    expect(stateOf(runtime, sheet).get("parseError")).toMatch(TWICE_REASON);
  });

  it("does not try the build again on every tick", () => {
    const text = JSON.stringify({ ...JSON.parse(TWICE), asked: "every tick" });
    const runtime = new LogicRuntime();
    runtime.addDevice("SCHEMATIC", { schematicJson: text });
    const build = jest.spyOn(LogicRuntime, "fromSerialized");
    try {
      for (let i = 0; i < 20; i++) runtime.loop();

      expect(build.mock.calls.length).toBeLessThanOrEqual(1);
    } finally {
      build.mockRestore();
    }
  });

  it("forgets the reason once its sheet is put right, so that no snapshot carries it on", () => {
    const runtime = new LogicRuntime();
    const sheet = runtime.addDevice("SCHEMATIC", { schematicJson: TWICE });
    runtime.loop();
    expect(stateOf(runtime, sheet).get("parseError")).toMatch(TWICE_REASON);

    runtime.setConfig(sheet, "schematicJson", GOOD);
    runtime.refreshDevice(sheet);
    runtime.loop();
    runtime.loop();

    expect(stateOf(runtime, sheet).get("parseError")).toBeNull();
    const saved = runtime.serialize({ includeState: true }).devices.find((device) => device.id === sheet)!;
    expect(saved.state!.state.parseError).toBeNull();
  });

  it("forgets a reason for a text that could not be read, too", () => {
    const runtime = new LogicRuntime();
    const sheet = runtime.addDevice("SCHEMATIC", { schematicJson: "not valid json" });
    runtime.loop();
    expect(stateOf(runtime, sheet).get("parseError")).toEqual(expect.any(String));

    runtime.setConfig(sheet, "schematicJson", GOOD);
    runtime.refreshDevice(sheet);
    runtime.loop();
    runtime.loop();

    expect(stateOf(runtime, sheet).get("parseError")).toBeNull();
  });
});

describe("what a Schematic device draws", () => {
  const Component = DEVICE_INDEX.SCHEMATIC.Component;
  const context = (schematicJson: string, state: Record<string, unknown> = {}): DeviceContext => ({
    input: new Map(),
    output: new Map(),
    state: new Map(Object.entries(state)),
    config: new Map<string, unknown>([["schematicJson", schematicJson], ["name", "ADDER"]]),
    pinConfig: new Map(),
  });
  const draw = (schematicJson: string, state?: Record<string, unknown>) => {
    const view = render(
      <svg>
        <Component x={0} y={0} mode="edit" deviceId={"D1" as DeviceId} context={context(schematicJson, state)} onConfigChange={() => {}} />
      </svg>,
    );
    const texts = [...view.container.querySelectorAll("text")].map((text) => text.textContent);
    return { texts, title: view.container.querySelector("title")?.textContent ?? null };
  };

  it("is its name, and no reason, for a sheet that runs", () => {
    const { texts, title } = draw(GOOD);

    expect(texts).toContain("ADDER");
    expect(texts).not.toContain("ERR");
    expect(title).toBeNull();
  });

  it("is ERR with the reason for a text that cannot be read", () => {
    const { texts, title } = draw("not valid json");

    expect(texts).toEqual(expect.arrayContaining(["ERR", "Parse Error"]));
    expect(title).toBe(parseSchematicConfig("not valid json").parseError);
  });

  it("is ERR with the reason for a sheet that cannot be built, which drew as a sheet that runs", () => {
    const { texts, title } = draw(TWICE);

    expect(texts).toEqual(expect.arrayContaining(["ERR", "Build Error"]));
    expect(texts).not.toContain("ADDER");
    expect(title).toMatch(TWICE_REASON);
  });

  it("is ERR with the reason its own build left in its state", () => {
    // A snapshot's kept state can fail the build of a sheet that builds without it.
    const { texts, title } = draw(GOOD, { parseError: "The kept state does not fit." });

    expect(texts).toEqual(expect.arrayContaining(["ERR", "Build Error"]));
    expect(title).toBe("The kept state does not fit.");
  });
});
