import * as fs from "fs";
import * as path from "path";
import { act, screen, waitFor } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import type { AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { callOk, resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { triggerDownload } from "@/core/lib/download";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import { parseSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { LOGIC_SPECS } from "@/tools/logic/lib/agent/logic/specs";
import { buildSavedSchematic, NOT_A_SCHEMATIC_MESSAGE } from "@/tools/logic/lib/saved-schematic";
import { LOGIC_STORAGE_KEY_AUTOSAVE } from "@/tools/logic/lib/storage/keys";
import { Page } from "@/tools/logic/views/Page";

/**
 * The Logic Simulator's agent tools, run against the real page over a real
 * runtime. Each case builds what it needs through the tools themselves, so
 * what a case reads back is what placing and wiring actually made.
 */

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

/** Files, held in memory: what the sheet's strip and the tools' file arguments both read and write. */
let files: FileSystem;

beforeEach(async () => {
  window.localStorage.clear();
  jest.mocked(triggerDownload).mockClear();
  files = await createMemoryFileSystem();
  await files.ensureFolder("/Schematics");
  setFileSystem(files);
});

afterEach(() => setFileSystem(null));

type Ctx = AgentContractContext;

const place = async (ctx: Ctx, type: string, x: number, y: number, config?: { key: string; value: string }[]) =>
  (await callOk<{ id: string }>(ctx, "logic_place_device", { type, x, y, ...(config ? { config } : {}) })).id;

const connect = (ctx: Ctx, from: string, to: string) => {
  const end = (pin: string) => ({ device: pin.split(".")[0], pin: pin.split(".")[1] });
  return callOk<{ id: string }>(ctx, "logic_connect", { from: end(from), to: end(to) });
};

/** Two toggles into an AND gate into an LED, wired as a user wires them. */
async function andGate(ctx: Ctx) {
  const a = await place(ctx, "VALUE_TOGGLE", 40, 40);
  const b = await place(ctx, "VALUE_TOGGLE", 40, 140);
  const gate = await place(ctx, "AND", 200, 80);
  const led = await place(ctx, "LED", 360, 80);
  await connect(ctx, `${a}.OUT`, `${gate}.IN0`);
  await connect(ctx, `${b}.OUT`, `${gate}.IN1`);
  const out = await connect(ctx, `${gate}.Y`, `${led}.IN`);
  return { a, b, gate, led, out: out.id };
}

/** Truth Table Inputs A and B into an AND gate, sniffed at its output, in debug mode. */
async function truthTableCircuit(ctx: Ctx) {
  const a = await place(ctx, "TRUTH_TABLE_INPUT", 40, 40, [{ key: "label", value: "A" }]);
  const b = await place(ctx, "TRUTH_TABLE_INPUT", 40, 140, [{ key: "label", value: "B" }]);
  const gate = await place(ctx, "AND", 200, 80);
  await connect(ctx, `${a}.OUT`, `${gate}.IN0`);
  await connect(ctx, `${b}.OUT`, `${gate}.IN1`);
  await callOk(ctx, "logic_set_mode", { mode: "debug" });
  await callOk(ctx, "logic_edit_sniffers", { op: "add", device: gate, pin: "Y", name: "Y" });
  return { a, b, gate };
}

const schematic = async (ctx: Ctx) => JSON.parse((await callOk<{ text: string }>(ctx, "logic_get_schematic")).text);
const signals = async (ctx: Ctx, device: string) => (await callOk<{ devices: { pins: Record<string, string> }[] }>(ctx, "logic_read_signals", { devices: [device] })).devices[0]!.pins;
const devicesDrawn = () => document.querySelectorAll("g.devices-layer > g").length;
const textOf = (result: AgentResult) => resultOf<{ text: string }>(result).text;

/** A file as the first format wrote it: no marker, no kind. The fixture is a circuit alone, so its six devices are put on the sheet here. */
const HALF_ADDER_V1 = (() => {
  const circuit = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "lib", "__tests__", "fixtures", "half-adder.json"), "utf-8"));
  const positions = Object.fromEntries(circuit.runtime.devices.map((device: { id: string }, index: number) => [device.id, { x: 40 + 120 * (index % 3), y: 40 + 120 * Math.floor(index / 3) }]));
  return JSON.stringify({ ...circuit, positions });
})();

/** A one-pixel PNG. */
const PNG_DOT = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** The buffer as a schematic in Files, as the strip's Save writes one. */
const bufferInFiles = async () => {
  await files.writeFile("/Schematics/buffer.wgl.json", { encoding: "json", data: JSON.parse(BUFFER) }, { typeId: "schematic", toolId: "logic" });
};
/** How many devices the schematic a file holds has. */
const devicesInFile = async (path: string) => ((await files.readFile(path)).payload.data as { runtime: { devices: unknown[] } }).runtime.devices.length;

/** What an arrangement read, for its assertion. */
const start = { x: 0, y: 0, tick: 0, queue: 0 };
/** The sheet an arrangement read before a move. */
const moving: Record<string, unknown> = {};

/** A saved file: Sheet Input A driving Sheet Output Y. */
const BUFFER = (() => {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const y = runtime.addDevice("SHEET_OUTPUT", { label: "Y" });
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: y, pinName: "IN" });
  return JSON.stringify(
    buildSavedSchematic({
      kind: "circuit",
      runtime: runtime.serialize(),
      positions: new Map([
        [a, { x: 40, y: 40 }],
        [y, { x: 240, y: 40 }],
      ]),
      wires: new Map(),
      junctions: new Map(),
      decorations: new Map(),
      groups: new Map(),
      nextWireId: 0,
      nextJunctionId: 0,
      nextDecorationId: 0,
      nextGroupId: 0,
    }),
  );
})();

/** The same sheet with a second device under its input's id: it reads, and no circuit can be built from it. */
const TWICE_BUFFER = (() => {
  const saved = JSON.parse(BUFFER);
  saved.runtime.devices.push({ ...saved.runtime.devices[0], config: { label: "B" } });
  return JSON.stringify(saved);
})();

/**
 * Ids are the editor's own, from a fresh sheet on every mount: devices D0,
 * D1, ... in placing order, decorations R0, R1, ..., sniffers S0, S1, ....
 * `andGate` makes toggles D0 and D1, the gate D2 and the LED D3.
 */
runAgentContracts({
  surface: "/tools/logic",
  specs: LOGIC_SPECS,
  render: () => {
    // A previous visit left the buffer sheet unsaved, for the recovery cases.
    if (expect.getState().currentTestName?.includes("logic_recover")) {
      window.localStorage.setItem(LOGIC_STORAGE_KEY_AUTOSAVE, JSON.stringify({ entityId: "sheet", timestamp: 1, isDirty: true, document: JSON.parse(BUFFER) }));
    }
    return <Page />;
  },
  snapshot: () => ({
    devices: devicesDrawn(),
    decorations: document.querySelectorAll("[data-decoration-id]").length,
    recoveryCopy: window.localStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE),
  }),
  callTimeoutMs: 20_000,
  cases: {
    logic_get_state: [
      {
        name: "reports edit mode, the counts, and the device placed last as selected",
        input: {},
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: (result) =>
          expect(result).toMatchObject({ ok: true, result: { mode: "edit", counts: { devices: 4, wires: 3 }, selection: ["D3"], canPaste: false } }),
      },
    ],
    logic_get_schematic: [
      {
        name: "lists each device with its type and each wire with its pins",
        input: {},
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: (result) => {
          const sheet = JSON.parse(textOf(result));
          expect(sheet.devices.map((device: { id: string; type: string }) => [device.id, device.type])).toEqual([
            ["D0", "VALUE_TOGGLE"],
            ["D1", "VALUE_TOGGLE"],
            ["D2", "AND"],
            ["D3", "LED"],
          ]);
          expect(sheet.wires.map((wire: { from: string; to: string }) => [wire.from, wire.to])).toEqual([
            ["D0.OUT", "D2.IN0"],
            ["D1.OUT", "D2.IN1"],
            ["D2.Y", "D3.IN"],
          ]);
        },
      },
    ],
    logic_list_devices: [
      {
        name: "finds the AND gate in the basic catalogue",
        input: { search: "and" },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { devices: expect.arrayContaining([expect.objectContaining({ type: "AND", basic: true })]) } }),
      },
      {
        name: "gives one type's pins and config",
        input: { type: "AND" },
        assert: (result) =>
          expect(result).toMatchObject({
            ok: true,
            result: { type: "AND", pins: expect.arrayContaining([{ name: "IN0", direction: "input" }, { name: "Y", direction: "output" }]) },
          }),
      },
      {
        name: "refuses a type that does not exist",
        input: { type: "FLUX_CAPACITOR" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    logic_place_device: [
      {
        name: "places a device on the grid, configured, and draws it",
        input: { type: "SHEET_INPUT", x: 101, y: 59, config: [{ key: "label", value: "CLK" }] },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { id: "D0" } });
          const placed = resultOf<{ x: number; y: number }>(result);
          expect([placed.x % 10, placed.y % 10]).toEqual([0, 0]);
          expect(devicesDrawn()).toBe(1);
          expect((await schematic(ctx)).devices[0]).toMatchObject({ id: "D0", type: "SHEET_INPUT", x: placed.x, y: placed.y, config: { label: "CLK" } });
        },
      },
      {
        // Every one placed was A, and two A's are one column of the truth table: both took the same value in every row.
        name: "gives each Truth Table Input placed a letter of its own, and each sheet port a label of its own",
        input: { type: "TRUTH_TABLE_INPUT", x: 40, y: 240 },
        arrange: async (ctx) => {
          await place(ctx, "TRUTH_TABLE_INPUT", 40, 40);
          await place(ctx, "TRUTH_TABLE_INPUT", 40, 140);
          await place(ctx, "SHEET_INPUT", 200, 40);
          await place(ctx, "SHEET_INPUT", 200, 140);
          await place(ctx, "SHEET_OUTPUT", 360, 40);
          await place(ctx, "SHEET_OUTPUT", 360, 140);
        },
        assert: async (_result, ctx) => {
          const labels = ((await schematic(ctx)).devices as { type: string; config: { label: string } }[]).map((device) => `${device.type} ${device.config.label}`);
          expect(labels).toEqual(["TRUTH_TABLE_INPUT A", "TRUTH_TABLE_INPUT B", "SHEET_INPUT IN", "SHEET_INPUT IN2", "SHEET_OUTPUT OUT", "SHEET_OUTPUT OUT2", "TRUTH_TABLE_INPUT C"]);
        },
      },
      {
        name: "keeps the label a device is placed with, where it is free",
        input: { type: "TRUTH_TABLE_INPUT", x: 40, y: 140, config: [{ key: "label", value: "D" }] },
        arrange: async (ctx) => {
          await place(ctx, "TRUTH_TABLE_INPUT", 40, 40);
        },
        assert: async (_result, ctx) => expect((await schematic(ctx)).devices.map((device: { config: { label: string } }) => device.config.label)).toEqual(["A", "D"]),
      },
      {
        name: "refuses a config value of the wrong type, placing nothing configured wrongly",
        input: { type: "AND", x: 0, y: 0, config: [{ key: "inputCount", value: "many" }] },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "refuses in run mode",
        input: { type: "AND", x: 0, y: 0 },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_set_mode", { mode: "run" });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(devicesDrawn()).toBe(0);
        },
      },
    ],
    logic_connect: [
      {
        // It stored a wire of one point and connected the pin to itself; the saved file was refused on Open.
        name: "refuses a wire from a pin to that same pin, and draws nothing",
        input: { from: { device: "D0", pin: "Y" }, to: { device: "D0", pin: "Y" } },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          const sheet = await schematic(ctx);
          expect(sheet.wires).toEqual([]);
          // And the next wire is drawn as if nothing had been started.
          await place(ctx, "LED", 360, 80);
          await connect(ctx, "D0.Y", "D1.IN");
          expect((await schematic(ctx)).wires).toHaveLength(1);
        },
      },
      {
        name: "wires one pin to another, routed on the sheet",
        input: { from: { device: "D0", pin: "Y" }, to: { device: "D1", pin: "IN" } },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await place(ctx, "LED", 360, 80);
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { id: expect.any(String), from: "D0.Y", to: "D1.IN" } });
          const wire = (await schematic(ctx)).wires[0];
          expect(wire).toMatchObject({ from: "D0.Y", to: "D1.IN" });
          expect(wire.points.length).toBeGreaterThanOrEqual(2);
        },
      },
      {
        name: "branches off a wire through a junction made where the call says",
        input: { from: { device: "D0", pin: "OUT" }, to: { device: "D1", pin: "IN" } },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await place(ctx, "LED", 300, 40);
          await place(ctx, "LED", 300, 200);
        },
        assert: async (result, ctx) => {
          const wire = resultOf<{ id: string }>(result).id;
          // Halfway along the wire's first segment, where a click on it would land.
          const route = (await schematic(ctx)).wires[0].points as { x: number; y: number }[];
          const at = { x: (route[0]!.x + route[1]!.x) / 2, y: (route[0]!.y + route[1]!.y) / 2 };
          await callOk(ctx, "logic_connect", { from: { wire, ...at }, to: { device: "D2", pin: "IN" } });
          const sheet = await schematic(ctx);
          expect(sheet.junctions).toHaveLength(1);
          expect(sheet.wires).toHaveLength(3);
          // A point off the wire is refused, not guessed at.
          expect(await ctx.call("logic_connect", { from: { wire: sheet.wires[0].id, x: -5000, y: -5000 }, to: { device: "D2", pin: "IN" } })).toMatchObject({
            ok: false,
            error: { code: "invalid-input" },
          });
          expect(sheet.wires[2]).toMatchObject({ from: sheet.junctions[0].id, to: "D2.IN" });
        },
      },
      {
        name: "refuses a pin the device does not have",
        input: { from: { device: "D0", pin: "NOPE" }, to: { device: "D0", pin: "OUT" } },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
      {
        // Every object has a toString: the name passed for a pin, and the wire was drawn to nowhere
        name: "refuses a name that is no pin, though every object has one of it",
        input: { from: { device: "D0", pin: "OUT" }, to: { device: "D1", pin: "toString" } },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await place(ctx, "LED", 200, 40);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect((await schematic(ctx)).wires).toEqual([]);
        },
      },
    ],
    logic_delete_items: [
      {
        name: "deletes a device and the wires on it",
        input: { ids: ["D2"] },
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { deleted: ["D2"] } });
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ counts: { devices: 3, wires: 0 } });
          expect(devicesDrawn()).toBe(3);
        },
      },
      {
        name: "deletes a junction, and the two wires it joined are one again",
        input: { ids: ["J0"] },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await place(ctx, "LED", 300, 40);
          await place(ctx, "LED", 300, 200);
          const trunk = await connect(ctx, "D0.OUT", "D1.IN");
          // A branch off the trunk, which makes the junction; then the branch is taken away again.
          const branch = await callOk<{ id: string }>(ctx, "logic_connect", { from: { wire: trunk.id, x: 180, y: 60 }, to: { device: "D2", pin: "IN" } });
          await callOk(ctx, "logic_delete_items", { ids: [branch.id] });
          expect((await schematic(ctx)).junctions.map((junction: { id: string }) => junction.id)).toEqual(["J0"]);
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { deleted: ["J0"] } });
          const sheet = await schematic(ctx);
          expect(sheet.junctions).toEqual([]);
          // The two halves are one wire again, from the toggle to the LED, and it still carries the signal.
          expect(sheet.wires).toHaveLength(1);
          expect(sheet.wires[0]).toMatchObject({ from: "D0.OUT", to: "D1.IN" });
        },
      },
      {
        name: "deletes two devices that met at a junction, and the junction left on one wire with them",
        input: { ids: ["D1", "D2"] },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await place(ctx, "LED", 300, 40);
          await place(ctx, "LED", 300, 200);
          const trunk = await connect(ctx, "D0.OUT", "D1.IN");
          await callOk(ctx, "logic_connect", { from: { wire: trunk.id, x: 180, y: 60 }, to: { device: "D2", pin: "IN" } });
          expect((await schematic(ctx)).junctions).toHaveLength(1);
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { deleted: ["D1", "D2"] } });
          const sheet = await schematic(ctx);
          expect(sheet.junctions).toEqual([]);
          // The toggle's half of the trunk is what is left, with its other end on nothing.
          expect(sheet.wires).toHaveLength(1);
          expect(sheet.wires[0]).toMatchObject({ from: "D0.OUT", to: null });
          // And the sheet is one the reader takes back.
          const file = await callOk<{ text: string }>(ctx, "logic_save_file", { kind: "circuit" });
          expect((await ctx.call("logic_open_file", { file: { text: file.text, name: "again.json" } })).ok).toBe(true);
        },
      },
      {
        name: "refuses an id the sheet does not hold",
        input: { ids: ["D99"] },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    logic_move_items: [
      {
        name: "moves a device by the offset",
        input: { ids: ["D0"], dx: 40, dy: -20 },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          Object.assign(start, (await schematic(ctx)).devices[0]);
        },
        assert: (result) => expect(result).toEqual({ ok: true, result: { moved: [{ id: "D0", x: start.x + 40, y: start.y - 20 }] } }),
      },
      {
        /*
         * As a drag on one of several selected items: they move as one. Each
         * device was dragged by itself, so a wire between two of them was
         * bent end by end and its middle stayed where it had been.
         */
        name: "moves several items as one: a wire between two of them moves whole, and a box with them",
        input: { ids: ["D2", "D3", "R0"], dx: 200, dy: 60 },
        arrange: async (ctx) => {
          await andGate(ctx);
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 180, y: 60, width: 240, height: 80 });
          Object.assign(moving, await schematic(ctx));
        },
        assert: async (result, ctx) => {
          type Sheet = { devices: { id: string; x: number; y: number }[]; wires: { id: string; from: string; to: string; points: { x: number; y: number }[] }[]; decorations: { id: string; position: { x: number; y: number } }[] };
          const before = moving as unknown as Sheet;
          const after: Sheet = await schematic(ctx);
          const by = (point: { x: number; y: number }) => ({ x: point.x + 200, y: point.y + 60 });
          const device = (sheet: Sheet, id: string) => sheet.devices.find((entry) => entry.id === id)!;
          const wire = (sheet: Sheet, from: string, to: string) => sheet.wires.find((entry) => entry.from === from && entry.to === to)!.points;

          expect(result).toMatchObject({ ok: true, result: { moved: [{ id: "D2", ...by(device(before, "D2")) }, { id: "D3", ...by(device(before, "D3")) }, { id: "R0" }] } });
          // The gate and the LED, and the wire between them, point for point.
          expect(wire(after, "D2.Y", "D3.IN")).toEqual(wire(before, "D2.Y", "D3.IN").map(by));
          // A toggle that stayed keeps its end of the wire to the gate; the gate's end went with the gate.
          const fromToggle = wire(after, "D0.OUT", "D2.IN0");
          expect(fromToggle[0]).toEqual(wire(before, "D0.OUT", "D2.IN0")[0]);
          expect(fromToggle[fromToggle.length - 1]).toEqual(by(wire(before, "D0.OUT", "D2.IN0").at(-1)!));
          expect(device(after, "D0")).toEqual(device(before, "D0"));
          // The box came by as much.
          expect(after.decorations[0].position).toEqual(by(before.decorations[0].position));
        },
      },
      {
        // Nothing moves when one of them cannot: the devices used to move first, and then the call failed.
        name: "moves nothing when a decoration among them is locked",
        input: { ids: ["D0", "R0"], dx: 40, dy: 0 },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
          await callOk(ctx, "logic_arrange", { op: "lock", ids: ["R0"] });
          Object.assign(start, (await schematic(ctx)).devices[0]);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect((await schematic(ctx)).devices[0]).toMatchObject({ x: start.x, y: start.y });
        },
      },
      {
        name: "refuses to move a locked decoration",
        input: { ids: ["R0"], dx: 10, dy: 0 },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
          await callOk(ctx, "logic_arrange", { op: "lock", ids: ["R0"] });
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    logic_arrange: [
      {
        name: "rotates a device",
        input: { op: "rotate_cw", ids: ["D0"] },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: async (_result, ctx) => expect((await schematic(ctx)).devices[0].transform).toMatchObject({ rotation: 90 }),
      },
      {
        name: "duplicates a device and names the copy",
        input: { op: "duplicate", ids: ["D0"] },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { duplicated: ["D0"], created: ["D1"] } });
          expect(devicesDrawn()).toBe(2);
        },
      },
      {
        name: "gives the copy of a Truth Table Input the next letter: its original's is taken, by the original",
        input: { op: "duplicate", ids: ["D0"] },
        arrange: async (ctx) => {
          await place(ctx, "TRUTH_TABLE_INPUT", 40, 40);
        },
        assert: async (_result, ctx) => expect((await schematic(ctx)).devices.map((device: { config: { label: string } }) => device.config.label)).toEqual(["A", "B"]),
      },
      {
        name: "groups two devices",
        input: { op: "group", ids: ["D0", "D1"] },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await place(ctx, "OR", 200, 200);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { group: expect.any(String) } });
          expect((await schematic(ctx)).groups).toEqual([expect.objectContaining({ deviceIds: ["D0", "D1"] })]);
        },
      },
    ],
    logic_select: [
      {
        name: "selects devices, as the state then reports",
        input: { ids: ["D0", "D2"] },
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { selected: ["D0", "D2"] } });
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ selection: ["D0", "D2"] });
          await callOk(ctx, "logic_select", { ids: [] });
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ selection: [] });
        },
      },
      {
        // "As clicking does": a click on a member of a group selects the group.
        name: "selects the whole group for one of its members",
        input: { ids: ["D0"] },
        arrange: async (ctx) => {
          const a = await place(ctx, "AND", 100, 80);
          const b = await place(ctx, "OR", 300, 80);
          await place(ctx, "LED", 500, 80);
          await callOk(ctx, "logic_arrange", { op: "group", ids: [a, b] });
          await callOk(ctx, "logic_select", { ids: [] });
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { selected: ["D0", "D1"] } });
          // The third device is in no group, and is selected alone.
          expect(await callOk(ctx, "logic_select", { ids: ["D2"] })).toEqual({ selected: ["D2"] });
        },
      },
    ],
    logic_configure_device: [
      {
        name: "sets config read as its type, and a pin option",
        input: { device: "D0", config: [{ key: "label", value: "RESET" }], pinOptions: [{ pin: "OUT", option: "inverted", value: true }] },
        arrange: async (ctx) => {
          await place(ctx, "SHEET_INPUT", 40, 40);
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { device: "D0", config: { label: "RESET" } } });
          const pins = resultOf<{ pinConfig: { pinName: string; options: { inverted?: boolean } }[] }>(result).pinConfig;
          expect(pins.find((pin) => pin.pinName === "OUT")?.options).toMatchObject({ inverted: true });
        },
      },
      {
        // A Value Toggle was HIGH and LOW and nothing else: its list of values took no edit.
        name: "sets the values a Value Toggle goes through, kept as their letters, and its clicks reach High-Z and Invalid",
        input: { device: "D0", config: [{ key: "values", value: "h l z x" }] },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { device: "D0", config: { values: "HLZX" } } });
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          const seen: string[] = [];
          for (let click = 0; click < 4; click++) {
            await callOk(ctx, "logic_click_device", { device: "D0" });
            await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
            seen.push((await signals(ctx, "D0")).OUT);
          }
          expect(seen).toEqual(["0", "Z", "X", "1"]);
        },
      },
      {
        // The panel's list offers the two modes; a call is told them.
        name: "refuses a value a setting does not take, and names the ones it does",
        input: { device: "D0", config: [{ key: "edgeMode", value: "sometimes" }] },
        arrange: async (ctx) => {
          await place(ctx, "BREAKPOINT", 200, 40);
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: 'edgeMode is level or edge, not "sometimes".' } });
          expect(await callOk(ctx, "logic_configure_device", { device: "D0", config: [{ key: "edgeMode", value: "edge" }] })).toMatchObject({ config: { edgeMode: "edge" } });
        },
      },
      {
        // The panel loads a sub-sheet from a file; a call gives the file's text.
        name: "gives a Schematic device its sub-sheet as a saved sheet's text, and the device gets the sheet's ports as pins",
        input: { device: "D0", config: [{ key: "schematicJson", value: BUFFER }] },
        arrange: async (ctx) => {
          await place(ctx, "SCHEMATIC", 200, 200);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { device: "D0", config: { schematicJson: BUFFER } } });
          // A sheet that runs has no problem to tell of.
          expect(resultOf(result)).not.toHaveProperty("problem");
          const pins = resultOf<{ pinConfig: { pinName: string; direction: string }[] }>(result).pinConfig;
          expect(pins.map((pin) => [pin.pinName, pin.direction])).toEqual([
            ["A", "input"],
            ["Y", "output"],
          ]);
          // And it comes out again as it went in: what the panel's Download Sheet writes.
          const sheet = JSON.parse((await callOk<{ text: string }>(ctx, "logic_get_schematic")).text);
          expect(sheet.devices[0].config.schematicJson).toBe(BUFFER);
        },
      },
      {
        // The config was returned as it was set and nothing more: a call could not tell a sheet that runs from one with every output Invalid.
        name: "says why a Schematic device's sub-sheet gives it no circuit, when its text reads and cannot be built",
        input: { device: "D0", config: [{ key: "schematicJson", value: TWICE_BUFFER }] },
        arrange: async (ctx) => {
          await place(ctx, "SCHEMATIC", 200, 200);
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { device: "D0", problem: expect.stringMatching(/^Duplicate device id: /) } });
        },
      },
      {
        name: "says why a sub-sheet's text cannot be read",
        input: { device: "D0", config: [{ key: "schematicJson", value: '{"notes": "nothing here"}' }] },
        arrange: async (ctx) => {
          await place(ctx, "SCHEMATIC", 200, 200);
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { problem: NOT_A_SCHEMATIC_MESSAGE } });
        },
      },
      {
        name: "leaves a wire on the sheet, loose at that end, when its pin is configured away",
        input: { device: "D1", config: [{ key: "inputCount", value: "2" }] },
        arrange: async (ctx) => {
          await place(ctx, "VCC", 40, 40);
          await place(ctx, "AND", 200, 80, [{ key: "inputCount", value: "3" }]);
          await place(ctx, "LED", 360, 80);
          await connect(ctx, "D0.OUT", "D1.IN0");
          await connect(ctx, "D0.OUT", "D1.IN2");
          await connect(ctx, "D1.Y", "D2.IN");
        },
        assert: async (result, ctx) => {
          const saved = await schematic(ctx);
          const loose = saved.wires.filter((wire: { to: string | null }) => wire.to === null);
          expect(loose).toHaveLength(1);
          expect(result).toMatchObject({ ok: true, result: { device: "D1", config: { inputCount: 2 }, detachedWires: [loose[0].id] } });
          // The circuit has let go of it too: what is left is what the two pins still there are wired to.
          expect(saved.wires.map((wire: { to: string | null }) => wire.to).filter(Boolean).sort()).toEqual(["D1.IN0", "D2.IN"]);
          // And what was saved is a file the reader takes.
          const file = await callOk<{ text: string }>(ctx, "logic_save_file", { kind: "circuit" });
          expect((await ctx.call("logic_open_file", { file: { text: file.text, name: "again.json" } })).ok).toBe(true);
        },
      },
      {
        name: "stores a percentage as the fraction the slider stores, in a file the reader takes back",
        input: { device: "D0", config: [{ key: "dutyCycle", value: "0.25" }] },
        arrange: async (ctx) => {
          await place(ctx, "FREE_CLOCK", 40, 40);
        },
        assert: async (result, ctx) => {
          expect(resultOf<{ config: { dutyCycle: unknown } }>(result).config.dutyCycle).toBe(0.25);
          const file = await callOk<{ text: string }>(ctx, "logic_save_file", { kind: "circuit" });
          expect((await ctx.call("logic_open_file", { file: { text: file.text, name: "again.json" } })).ok).toBe(true);
        },
      },
      {
        name: "refuses a number outside its field's range, and changes nothing",
        input: { device: "D0", config: [{ key: "inputCount", value: "50" }] },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect((await schematic(ctx)).devices[0].config.inputCount).toBe(2);
        },
      },
      {
        name: "sets a bus's width and its signal names in one call, the names as a list",
        input: { device: "D0", config: [{ key: "busWidth", value: "3" }, { key: "signalNames", value: "CLK, RST, EN" }] },
        arrange: async (ctx) => {
          await place(ctx, "BUS_MAKER", 200, 80);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { config: { busWidth: 3, signalNames: ["CLK", "RST", "EN"] } } });
          // One input pin to a name, not one to a character of a string.
          expect(Object.keys(await signals(ctx, "D0"))).toEqual(expect.arrayContaining(["CLK", "RST", "EN"]));
          expect(Object.keys(await signals(ctx, "D0"))).not.toContain("C");
        },
      },
      {
        name: "refuses a list that is not as long as the one it replaces, and changes nothing before it",
        input: { device: "D0", config: [{ key: "busWidth", value: "3" }, { key: "signalNames", value: "CLK,RST" }] },
        arrange: async (ctx) => {
          await place(ctx, "BUS_MAKER", 200, 80);
          Object.assign(start, { x: (await schematic(ctx)).devices[0].config.busWidth });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect((await schematic(ctx)).devices[0].config.busWidth).toBe(start.x);
        },
      },
      {
        name: "refuses signal names that would be one pin: a name twice, and the bus pin's own",
        input: { device: "D0", config: [{ key: "signalNames", value: "D0,D0,D2,D3" }] },
        arrange: async (ctx) => {
          await place(ctx, "BUS_MAKER", 200, 80);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("twice") } });
          const reserved = await ctx.call("logic_configure_device", { device: "D0", config: [{ key: "signalNames", value: "BUS,D1,D2,D3" }] });
          expect(reserved).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect((await schematic(ctx)).devices[0].config.signalNames).toEqual(["D0", "D1", "D2", "D3"]);
        },
      },
      {
        name: "refuses a key the device sets itself",
        input: { device: "D0", config: [{ key: "isTickDriven", value: "false" }] },
        arrange: async (ctx) => {
          await place(ctx, "FREE_CLOCK", 40, 40);
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "refuses a pin the device does not have",
        input: { device: "D0", pinOptions: [{ pin: "Q", option: "inverted", value: true }] },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    logic_add_decoration: [
      {
        name: "draws a text label with its words",
        input: { kind: "text", x: 20, y: 20, text: "Half adder", fontSize: 18 },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { id: "R0" } });
          expect((await schematic(ctx)).decorations[0]).toMatchObject({ type: "text", text: "Half adder", fontSize: 18 });
          expect(screen.getByText("Half adder")).toBeInTheDocument();
        },
      },
      {
        name: "draws an ellipse centred on x,y with its radii",
        input: { kind: "ellipse", x: 100, y: 100, width: 40, height: 20 },
        assert: async (_result, ctx) => {
          expect((await schematic(ctx)).decorations[0]).toMatchObject({ type: "ellipse", center: { x: 100, y: 100 }, radiusX: 40, radiusY: 20 });
        },
      },
      {
        name: "refuses a line without its end",
        input: { kind: "line", x: 0, y: 0 },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    logic_edit_decoration: [
      {
        name: "restyles a rectangle",
        input: { id: "R0", style: { strokeColor: "#ff0000", strokeStyle: "dashed" } },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
        },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { type: "rectangle", style: { strokeColor: "#ff0000", strokeStyle: "dashed" } } }),
      },
      {
        name: "rewrites a text",
        input: { id: "R0", text: "new" },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "text", x: 0, y: 80, text: "old" });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { text: "new" } });
          expect(screen.getByText("new")).toBeInTheDocument();
        },
      },
      {
        /*
         * To resize a rectangle an agent drew another: a new id, on top of
         * the rest, unlocked and in no group. The panel changes it in place.
         */
        name: "resizes a rectangle in place: the same id, locked and in its group as before, with the new width stored",
        input: { id: "R0", properties: { width: 240, height: 90, cornerRadius: 6, rotation: 450 } },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 300, y: 0, width: 100, height: 50 });
          await callOk(ctx, "logic_arrange", { op: "group", ids: ["R0", "R1"] });
          await callOk(ctx, "logic_arrange", { op: "lock", ids: ["R0"] });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { id: "R0", type: "rectangle", width: 240, height: 90, cornerRadius: 6, rotation: 90, locked: true, position: { x: 0, y: 0 } } });
          const sheet = await schematic(ctx);
          expect(sheet.decorations.map((decoration: { id: string }) => decoration.id)).toEqual(["R0", "R1"]);
          expect(sheet.decorations[0]).toMatchObject({ width: 240, height: 90 });
          expect(sheet.groups).toEqual([expect.objectContaining({ decorationIds: ["R0", "R1"] })]);
        },
      },
      {
        name: "makes a circle an arc, and whole again",
        input: { id: "R0", properties: { startAngle: 0, endAngle: 270, radius: 60 } },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "circle", x: 100, y: 100, radius: 40 });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { type: "circle", radius: 60, startAngle: 0, endAngle: 270 } });
          const whole = await callOk<Record<string, unknown>>(ctx, "logic_edit_decoration", { id: "R0", properties: { arc: false } });
          expect(whole).toMatchObject({ radius: 60 });
          expect(whole.startAngle).toBeUndefined();
          expect(whole.endAngle).toBeUndefined();
        },
      },
      {
        name: "formats a text: bold, centred, in a bordered box",
        input: { id: "R0", properties: { fontWeight: "bold", textAnchor: "middle", fontFamily: "Georgia, serif", borderColor: "#ff0000", borderWidth: 2, padding: 8 }, text: "Reset" },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "text", x: 0, y: 80, text: "old" });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { text: "Reset", fontWeight: "bold", textAnchor: "middle", fontFamily: "Georgia, serif", borderColor: "#ff0000", borderWidth: 2, padding: 8 } });
          expect(screen.getByText("Reset")).toHaveAttribute("font-weight", "bold");
          // The border goes with its width, as the panel's Clear takes it.
          const plain = await callOk<Record<string, unknown>>(ctx, "logic_edit_decoration", { id: "R0", properties: { borderColor: "none" } });
          expect(plain.borderColor).toBeUndefined();
          expect(plain.borderWidth).toBeUndefined();
        },
      },
      {
        // One field out of place, and nothing is changed: not the style either.
        name: "refuses a field the kind does not have, and changes nothing",
        input: { id: "R0", style: { strokeColor: "#00ff00" }, properties: { width: 240, radius: 40 } },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50, style: { strokeColor: "#ffffff" } });
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "A rectangle takes rotation, width, height and cornerRadius, not radius." } });
          expect((await schematic(ctx)).decorations[0]).toMatchObject({ width: 100, style: { strokeColor: "#ffffff" } });
        },
      },
      {
        name: "puts another picture in an image frame, and refuses one for a rectangle",
        input: { id: "R0", image: { name: "dot.png", base64: PNG_DOT } },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "image", x: 0, y: 0, width: 80, height: 60, image: { name: "first.svg", text: "<svg xmlns='http://www.w3.org/2000/svg'/>" } });
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 200, y: 0, width: 100, height: 50 });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { id: "R0", type: "image", width: 80, filename: "dot.png" } });
          expect(resultOf<{ imageData: string }>(result).imageData).toBe(`data:image/png;base64,${PNG_DOT}`);
          expect(await ctx.call("logic_edit_decoration", { id: "R1", image: { name: "dot.png", base64: PNG_DOT } })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
        },
      },
      {
        name: "refuses text on a rectangle",
        input: { id: "R0", text: "no" },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    logic_use_clipboard: [
      {
        name: "pastes a copied device as a second",
        input: { op: "paste" },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await callOk(ctx, "logic_use_clipboard", { op: "copy", ids: ["D0"] });
        },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { pasted: ["D1"] } });
          expect(devicesDrawn()).toBe(2);
        },
      },
      {
        name: "gives a pasted sheet port a label of its own, counting on from its original's",
        input: { op: "paste" },
        arrange: async (ctx) => {
          await place(ctx, "SHEET_INPUT", 40, 40, [{ key: "label", value: "D7" }]);
          await callOk(ctx, "logic_use_clipboard", { op: "copy", ids: ["D0"] });
        },
        assert: async (_result, ctx) => expect((await schematic(ctx)).devices.map((device: { config: { label: string } }) => device.config.label)).toEqual(["D7", "D8"]),
      },
      {
        name: "cuts a device off the sheet",
        input: { op: "cut", ids: ["D0"] },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { cut: ["D0"] } });
          expect(devicesDrawn()).toBe(0);
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ canPaste: true });
        },
      },
      {
        name: "refuses to paste when nothing was copied",
        input: { op: "paste" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    logic_edit_history: [
      {
        name: "undoes a placement",
        input: { op: "undo" },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          // History records an edit once it has settled.
          await new Promise((resolve) => setTimeout(resolve, 400));
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { undone: true, canRedo: true } });
          expect(devicesDrawn()).toBe(0);
          await callOk(ctx, "logic_edit_history", { op: "redo" });
          expect(devicesDrawn()).toBe(1);
        },
      },
      {
        // The tools' own notes said undo could not do this, and the page's
        // said it could. The page's are right: history watches the document,
        // so a sheet that New cleared is one step back.
        name: "brings back a sheet that New cleared",
        input: { op: "undo" },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await new Promise((resolve) => setTimeout(resolve, 400));
          expect(await ctx.call("logic_new_schematic", {})).toMatchObject({ ok: true });
          expect(devicesDrawn()).toBe(0);
          await new Promise((resolve) => setTimeout(resolve, 400));
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { undone: true } });
          expect(devicesDrawn()).toBe(1);
        },
      },
      {
        name: "refuses an undo with nothing to undo",
        input: { op: "undo" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    logic_new_schematic: [
      {
        name: "clears a sheet with devices on it, once confirmed",
        input: {},
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { cleared: true } });
          expect(devicesDrawn()).toBe(0);
        },
      },
      {
        name: "clears an empty sheet without asking",
        input: {},
        confirm: false,
        assert: (result) => expect(result).toEqual({ ok: true, result: { cleared: true } }),
      },
      {
        name: "clears a sheet the user has just been handed as a file without asking",
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await andGate(ctx);
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ unsavedChanges: true });
          await callOk(ctx, "logic_save_file", { kind: "circuit", download: true });
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ unsavedChanges: false });
        },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { cleared: true } });
          expect(devicesDrawn()).toBe(0);
        },
      },
      {
        name: "asks over a label changed since the save, though nothing on the drawing moved",
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await place(ctx, "SHEET_INPUT", 40, 40);
          await callOk(ctx, "logic_save_file", { kind: "circuit", download: true });
          await callOk(ctx, "logic_configure_device", { device: "D0", config: [{ key: "label", value: "RESET" }] });
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ unsavedChanges: true });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(devicesDrawn()).toBe(1);
        },
      },
      {
        name: "asks over a pin option changed since the save",
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await place(ctx, "SHEET_INPUT", 40, 40);
          await callOk(ctx, "logic_save_file", { kind: "circuit", download: true });
          await callOk(ctx, "logic_configure_device", { device: "D0", pinOptions: [{ pin: "OUT", option: "inverted", value: true }] });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(devicesDrawn()).toBe(1);
        },
      },
      {
        name: "still asks after a save that only returned the text: the user has no file",
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await andGate(ctx);
          await callOk(ctx, "logic_save_file", { kind: "circuit" });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(devicesDrawn()).toBe(4);
        },
      },
    ],
    /*
     * The editor kept a sheet nowhere but on the page. A copy of unsaved work
     * now waits in the browser, and the next visit opens on the question.
     */
    logic_recover: [
      {
        name: "takes the sheet a previous visit left, once the user confirms, as unsaved work",
        input: { action: "recover" },
        arrange: async (ctx) => {
          expect(await screen.findByText("Recover Unsaved Changes?")).toBeInTheDocument();
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ recoverable: true, counts: { devices: 0 } });
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { action: "recover" } });
          expect(devicesDrawn()).toBe(2);
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ recoverable: false, unsavedChanges: true, counts: { devices: 2 } });
          await waitFor(() => expect(screen.queryByText("Recover Unsaved Changes?")).toBeNull());
          // Taken once, nothing is waiting: the page is not in a state for it.
          expect(await ctx.call("logic_recover", { action: "recover" })).toMatchObject({ ok: false, error: { code: "conflict" } });
        },
      },
      {
        // A file opened before the answer is not the recovered sheet's: a save would have written that sheet into it.
        name: "leaves the recovered sheet with no file, whatever was opened from Files before the answer",
        input: { action: "recover" },
        arrange: async (ctx) => {
          await files.writeFile("/Schematics/half-adder.wgl.json", { encoding: "json", data: JSON.parse(HALF_ADDER_V1) }, { typeId: "schematic" });
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/half-adder.wgl.json" } });
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: { path: "/Schematics/half-adder.wgl.json" }, recoverable: true });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true });
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: null, counts: { devices: 2 } });
          expect(await ctx.call("logic_save_schematic", {})).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(((await files.readFile("/Schematics/half-adder.wgl.json")).payload.data as { runtime: { devices: unknown[] } }).runtime.devices).toHaveLength(6);
        },
      },
      {
        name: "throws it away instead",
        input: { action: "discard" },
        assert: async (_result, ctx) => {
          expect(devicesDrawn()).toBe(0);
          expect(window.localStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).toBeNull();
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ recoverable: false, unsavedChanges: false });
        },
      },
    ],
    logic_open_file: [
      {
        name: "opens a saved schematic over the sheet, once confirmed",
        input: { file: { name: "buffer.json", text: BUFFER } },
        arrange: async (ctx) => {
          await place(ctx, "LED", 0, 0);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { opened: "buffer.json", devices: 2 } });
          expect(devicesDrawn()).toBe(2);
          expect((await schematic(ctx)).devices).toEqual([
            expect.objectContaining({ id: "D0", type: "SHEET_INPUT", config: { label: "A" } }),
            expect.objectContaining({ id: "D1", type: "SHEET_OUTPUT", config: { label: "Y" } }),
          ]);
        },
      },
      {
        // Open knew both, and told nobody.
        name: "says what kind of file it opened and that an older one was brought up to date",
        input: { file: { name: "half-adder.json", text: HALF_ADDER_V1 } },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { opened: "half-adder.json", kind: "circuit", migratedFrom: 1, devices: 6 } });
          expect(screen.getByRole("status")).toHaveTextContent("Opened half-adder.json from an older format");
          // A file in the current format says its kind and nothing of a migration.
          const current = await callOk<Record<string, unknown>>(ctx, "logic_open_file", { file: { name: "buffer.json", text: BUFFER } });
          expect(current).toMatchObject({ kind: "circuit" });
          expect("migratedFrom" in current).toBe(false);
        },
      },
      {
        // As the strip's Open makes it: the file is the sheet's, and a save writes it back.
        name: "opens a schematic from Files as the file the sheet belongs to",
        input: { file: { path: "/Schematics/buffer.wgl.json" } },
        arrange: bufferInFiles,
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { opened: "buffer.wgl.json", file: "/Schematics/buffer.wgl.json", kind: "circuit", devices: 2 } });
          expect(devicesDrawn()).toBe(2);
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: { path: "/Schematics/buffer.wgl.json", unsaved: false } });
          expect(screen.getByText("buffer.wgl.json")).toBeInTheDocument();
          // Work on the sheet is not in the file until it is saved there.
          await place(ctx, "LED", 400, 40);
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: { path: "/Schematics/buffer.wgl.json", unsaved: true } });
          expect(await devicesInFile("/Schematics/buffer.wgl.json")).toBe(2);
        },
      },
      {
        // A snapshot holds every device's state, and a save writes a circuit: taken as the sheet's file, a save would have dropped that state.
        name: "opens a snapshot in Files as a sheet with no file, so no save writes a circuit over its saved state",
        input: { file: { path: "/Schematics/running.wgl.json" } },
        arrange: async (ctx) => {
          await andGate(ctx);
          const snapshot = textOf(await ctx.call("logic_save_file", { kind: "snapshot" }));
          expect(JSON.parse(snapshot)).toMatchObject({ kind: "snapshot" });
          await files.writeFile("/Schematics/running.wgl.json", { encoding: "json", data: JSON.parse(snapshot) }, { typeId: "schematic" });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { opened: "running.wgl.json", kind: "snapshot", file: null, devices: 4 } });
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: null });
          expect(await ctx.call("logic_save_schematic", {})).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect((await files.readFile("/Schematics/running.wgl.json")).payload.data).toMatchObject({ kind: "snapshot" });
        },
      },
      {
        // Taken as the sheet's file, a save would have written a schematic into somebody's notes.
        name: "opens a file in Files that is no schematic file as a sheet with no file: a save has nothing to write over",
        input: { file: { path: "/Notes/buffer.txt" } },
        arrange: async () => {
          await files.writeFile("/Notes/buffer.txt", { encoding: "text", data: BUFFER }, { createParents: true });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { opened: "buffer.txt", file: null, devices: 2 } });
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: null });
          expect(await ctx.call("logic_save_schematic", {})).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect((await files.readFile("/Notes/buffer.txt")).payload.data).toBe(BUFFER);
        },
      },
      {
        name: "says of a schematic file in Files that does not hold one what the reader says, and takes no file",
        input: { file: { path: "/Schematics/junk.wgl.json" } },
        arrange: async () => {
          await files.writeFile("/Schematics/junk.wgl.json", { encoding: "json", data: { not: "a schematic" } }, { typeId: "schematic" });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: null });
          expect(await ctx.call("logic_open_file", { file: { path: "/Schematics/gone.wgl.json" } })).toMatchObject({ ok: false, error: { code: "not-found" } });
        },
      },
      {
        name: "refuses a file that is not a schematic and keeps the sheet",
        input: { file: { name: "junk.json", text: "{\"not\":\"a schematic\"}" } },
        arrange: async (ctx) => {
          await place(ctx, "LED", 0, 0);
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(devicesDrawn()).toBe(1);
        },
      },
    ],
    logic_save_schematic: [
      {
        /*
         * A file in Files has no undo and no earlier version. An agent that opens the user's
         * schematic, changes the sheet and saves would have replaced it in three calls, none asked about.
         */
        name: "writes the sheet over the schematic the user had in Files only once they confirm",
        input: {},
        arrange: async (ctx) => {
          await bufferInFiles();
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/buffer.wgl.json" } });
          await place(ctx, "LED", 400, 40);
        },
        assert: async (result, ctx) => {
          expect(ctx.asked.map(({ confirmation }) => confirmation)).toEqual([
            {
              title: "Save Over the File?",
              message: '"/Schematics/buffer.wgl.json" in Files is replaced by the sheet. Files keeps no earlier version of it.',
              confirmLabel: "Save",
            },
          ]);
          expect(result).toEqual({ ok: true, result: { path: "/Schematics/buffer.wgl.json", name: "buffer.wgl.json" } });
          expect(await devicesInFile("/Schematics/buffer.wgl.json")).toBe(3);
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: { path: "/Schematics/buffer.wgl.json", unsaved: false } });
        },
      },
      {
        name: "leaves the user's schematic as it was where they say no",
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await bufferInFiles();
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/buffer.wgl.json" } });
          await place(ctx, "LED", 400, 40);
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(await devicesInFile("/Schematics/buffer.wgl.json")).toBe(2);
        },
      },
      {
        // No file is the agent's own to write over: one it made itself is asked about as any other.
        name: "asks before it writes over a file it made itself",
        input: {},
        arrange: async (ctx) => {
          await place(ctx, "LED", 40, 40);
          await callOk(ctx, "logic_save_schematic", { path: "/Schematics/mine" });
          await place(ctx, "LED", 140, 40);
        },
        assert: async (result, ctx) => {
          expect(ctx.asked.map(({ confirmation }) => confirmation.title)).toEqual(["Save Over the File?"]);
          expect(result).toMatchObject({ ok: true });
          expect(await devicesInFile("/Schematics/mine.wgl.json")).toBe(2);
        },
      },
      {
        /*
         * A sheet with no unsaved work is not a file that already holds what a save writes. A file
         * of an older format is written in the current one, so it is asked about all the same.
         */
        name: "asks before it writes over the file even where the sheet has no unsaved work",
        input: {},
        arrange: async (ctx) => {
          await files.writeFile("/Schematics/half-adder.wgl.json", { encoding: "json", data: JSON.parse(HALF_ADDER_V1) }, { typeId: "schematic" });
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/half-adder.wgl.json" } });
          expect(await callOk<{ unsavedChanges: boolean }>(ctx, "logic_get_state")).toMatchObject({ unsavedChanges: false });
        },
        assert: async (result, ctx) => {
          expect(ctx.asked.map(({ confirmation }) => confirmation.title)).toEqual(["Save Over the File?"]);
          expect(result).toMatchObject({ ok: true });
          // Written in the current format, which says what it is.
          expect((await files.readFile("/Schematics/half-adder.wgl.json")).payload.data).toMatchObject({ format: expect.any(String), kind: "circuit" });
        },
      },
      {
        name: "leaves a file of an older format as it was where they say no",
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await files.writeFile("/Schematics/half-adder.wgl.json", { encoding: "json", data: JSON.parse(HALF_ADDER_V1) }, { typeId: "schematic" });
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/half-adder.wgl.json" } });
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect((await files.readFile("/Schematics/half-adder.wgl.json")).payload.data).toEqual(JSON.parse(HALF_ADDER_V1));
        },
      },
      {
        name: "saves the sheet as a new schematic in Files, which is then the sheet's file",
        input: { path: "/Schematics/and" },
        confirm: false,
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: async (result, ctx) => {
          // .wgl.json is added to a name that has no extension, as the dialog adds it.
          expect(result).toEqual({ ok: true, result: { path: "/Schematics/and.wgl.json", name: "and.wgl.json" } });
          expect(ctx.asked).toEqual([]);
          expect(files.stat("/Schematics/and.wgl.json")).toMatchObject({ typeId: "schematic", toolId: "logic" });
          // A circuit the editor opens: what Download writes, without runtime state.
          const stored = parseSavedSchematic(JSON.stringify((await files.readFile("/Schematics/and.wgl.json")).payload.data));
          expect(stored).toMatchObject({ success: true, data: { document: { kind: "circuit" } } });
          expect(await devicesInFile("/Schematics/and.wgl.json")).toBe(4);
          const state = await callOk<{ file: unknown; unsaved?: boolean }>(ctx, "logic_get_state");
          expect(state.file).toEqual({ path: "/Schematics/and.wgl.json", unsaved: false });
          expect(screen.getByText("and.wgl.json")).toBeInTheDocument();
        },
      },
      {
        name: "has nowhere to save a sheet that has no file, until it is given a path",
        input: {},
        arrange: async (ctx) => {
          await place(ctx, "LED", 40, 40);
        },
        assert: (result) =>
          expect(result).toEqual({ ok: false, error: { code: "conflict", message: "The sheet has no file in Files yet; give a path to save it under, as Save As does." } }),
      },
      {
        name: "never writes over a file that is there, and makes no folder",
        input: { path: "/Schematics/buffer" },
        arrange: bufferInFiles,
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining('"/Schematics/buffer.wgl.json" is already there.') } });
          expect(await devicesInFile("/Schematics/buffer.wgl.json")).toBe(2);
          expect(await ctx.call("logic_save_schematic", { path: "/No such folder/x" })).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(files.stat("/No such folder")).toBeNull();
        },
      },
      {
        // New puts a sheet there that is no file's. Still the file's, a save would have written a blank sheet into it.
        name: "is the sheet's file no more once New has cleared the sheet",
        input: {},
        arrange: async (ctx) => {
          await bufferInFiles();
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/buffer.wgl.json" } });
          await callOk(ctx, "logic_new_schematic");
          expect(await callOk<{ file: unknown }>(ctx, "logic_get_state")).toMatchObject({ file: null });
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(await devicesInFile("/Schematics/buffer.wgl.json")).toBe(2);
          expect(screen.getByText("Untitled schematic")).toBeInTheDocument();
        },
      },
      {
        name: "is the sheet's file no more once a file from elsewhere has been opened over it",
        input: {},
        arrange: async (ctx) => {
          await bufferInFiles();
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/buffer.wgl.json" } });
          await callOk(ctx, "logic_open_file", { file: { name: "half-adder.json", text: HALF_ADDER_V1 } });
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(await devicesInFile("/Schematics/buffer.wgl.json")).toBe(2);
        },
      },
      {
        name: "does not write a file the user locked in Files, and says how to unlock it",
        input: {},
        arrange: async (ctx) => {
          await bufferInFiles();
          await callOk(ctx, "logic_open_file", { file: { path: "/Schematics/buffer.wgl.json" } });
          await place(ctx, "LED", 400, 40);
          await act(async () => {
            await files.setLocked("/Schematics/buffer.wgl.json", true);
          });
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining('"/Schematics/buffer.wgl.json" is locked.') } });
          expect(await devicesInFile("/Schematics/buffer.wgl.json")).toBe(2);
        },
      },
    ],
    logic_save_file: [
      {
        name: "returns the circuit as JSON the editor opens",
        input: { kind: "circuit" },
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { name: "schematic.json" } });
          expect(triggerDownload).not.toHaveBeenCalled();
          // What it returns opens again as the same circuit.
          await callOk(ctx, "logic_new_schematic");
          expect(await callOk(ctx, "logic_open_file", { file: { name: "schematic.json", text: textOf(result) } })).toMatchObject({ devices: 4, wires: 3 });
        },
      },
      {
        // A sheet set up for debugging was saved without its probes.
        name: "writes the sheet's sniffers, which opening the file puts back",
        input: { kind: "circuit" },
        arrange: async (ctx) => {
          await andGate(ctx);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_edit_sniffers", { op: "add", device: "D2", pin: "Y", name: "Gate out" });
          await callOk(ctx, "logic_set_mode", { mode: "edit" });
        },
        assert: async (result, ctx) => {
          expect(JSON.parse(textOf(result)).sniffers).toEqual([{ target: { deviceId: "D2", pinName: "Y" }, name: "Gate out", color: expect.any(String) }]);

          await callOk(ctx, "logic_new_schematic");
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ counts: { sniffers: 0 } });
          await callOk(ctx, "logic_open_file", { file: { name: "schematic.json", text: textOf(result) } });

          expect(await callOk(ctx, "logic_get_trace", { view: "sniffers" })).toEqual({ sniffers: [{ id: "S0", name: "Gate out", pin: "D2.Y", samples: [] }] });
        },
      },
      {
        name: "downloads a snapshot when asked",
        input: { kind: "snapshot", download: true },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "schematic-snapshot.json", downloaded: true } });
          expect(triggerDownload).toHaveBeenCalledTimes(1);
        },
      },
    ],
    logic_export_image: [
      {
        name: "exports the sheet as an SVG",
        input: { format: "svg" },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { name: expect.stringMatching(/\.svg$/), text: expect.stringContaining("<svg") } }),
      },
      {
        /*
         * An SVG longer than a page came back with a nextOffset, and the
         * schema refused the offset it was to be asked for with.
         */
        name: "hands a long SVG over a page at a time, each asked for at the last one's nextOffset",
        input: { format: "svg", limit: 300 },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: async (result, ctx) => {
          type Page = { text: string; offset: number; total: number; nextOffset: number | null };
          const first = resultOf<Page>(result);
          expect(first).toMatchObject({ offset: 0, nextOffset: 300 });
          expect(first.text).toHaveLength(300);
          expect(first.total).toBeGreaterThan(300);

          // Read to the end, a page at a time.
          let text = first.text;
          for (let next = first.nextOffset; next !== null; ) {
            const page = await callOk<Page>(ctx, "logic_export_image", { format: "svg", offset: next, limit: 300 });
            expect(page.offset).toBe(next);
            text += page.text;
            next = page.nextOffset;
          }

          // The pages, end to end, are the drawing whole.
          const whole = await callOk<Page>(ctx, "logic_export_image", { format: "svg" });
          expect(whole.nextOffset).toBeNull();
          expect(text).toBe(whole.text);
          expect(text).toContain("</svg>");
        },
      },
    ],
    logic_set_view: [
      {
        name: "zooms to a level and switches to pan",
        input: { zoomPercent: 200, mouseMode: "pan" },
        assert: (result) => expect(result).toEqual({ ok: true, result: { zoomPercent: 200, mouseMode: "pan", touchSelect: false } }),
      },
    ],
    logic_set_mode: [
      {
        name: "runs the circuit: the LED lights while both toggles are high, and goes dark when one is clicked low",
        input: { mode: "run" },
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { mode: "run", running: true } });
          await callOk(ctx, "logic_control_runtime", { op: "pause" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 5 });
          expect((await signals(ctx, "D3")).IN).toBe("1");
          await callOk(ctx, "logic_click_device", { device: "D0" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 5 });
          expect((await signals(ctx, "D3")).IN).toBe("0");
        },
      },
    ],
    logic_control_runtime: [
      {
        name: "steps a paused circuit, a tick per step once it has settled",
        input: { op: "step", steps: 3 },
        arrange: async (ctx) => {
          await andGate(ctx);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          // Once the circuit has settled, nothing is queued, so every step completes a tick.
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 10 });
          Object.assign(start, (await callOk<{ runtime: { tick: number; queue: number } }>(ctx, "logic_get_state")).runtime);
        },
        assert: (result) => {
          expect(start.queue).toBe(0);
          expect(result).toMatchObject({ ok: true, result: { tick: start.tick + 3 } });
        },
      },
      {
        /*
         * A Breakpoint was a device that drove an output: nothing paused on
         * it. A run in debug mode stops when its condition becomes true.
         */
        name: "plays a circuit in debug mode until a breakpoint's condition becomes true, and says which stopped it",
        input: { op: "play" },
        arrange: async (ctx) => {
          const toggle = await place(ctx, "VALUE_TOGGLE", 40, 40);
          const breakpoint = await place(ctx, "BREAKPOINT", 200, 40);
          await connect(ctx, `${toggle}.OUT`, `${breakpoint}.COND`);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_control_runtime", { op: "set_clock", intervalMs: 5 });
          // Stepped until the circuit has settled: a toggle starts high, so the breakpoint's condition holds.
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 5 });
          expect((await signals(ctx, "D1")).TRIGGERED).toBe("1");
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { mode: "debug", running: true } });
          // The condition held as the run began: that does not stop it.
          expect(resultOf<{ stoppedAt?: string[] }>(result).stoppedAt).toBeUndefined();

          // Low, and once the breakpoint has seen it, high again.
          await callOk(ctx, "logic_click_device", { device: "D0" });
          await waitFor(async () => expect((await signals(ctx, "D1")).COND).toBe("0"));
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ runtime: { running: true } });
          await callOk(ctx, "logic_click_device", { device: "D0" });

          await waitFor(async () =>
            expect(await callOk(ctx, "logic_get_state")).toMatchObject({
              runtime: { running: false, stepping: true, stoppedAt: ["D1"] },
              notice: { kind: "info", title: "Paused at breakpoint D1" },
            }),
          );
          /*
           * Only logic_get_state names them. A device id is whatever an
           * opened file called the device, and this tool's result is marked
           * as carrying no text the site did not write.
           */
          expect(await callOk(ctx, "logic_control_runtime", { op: "pause" })).toEqual({ mode: "debug", tick: expect.any(Number), queue: expect.any(Number), running: false, intervalMs: 5 });
          expect(await callOk(ctx, "logic_get_state")).toMatchObject({ runtime: { stoppedAt: ["D1"] } });
          // A step on from it: the circuit is no longer where the breakpoint stopped it.
          await callOk(ctx, "logic_control_runtime", { op: "step" });
          expect((await callOk<{ runtime: { stoppedAt?: string[] } }>(ctx, "logic_get_state")).runtime.stoppedAt).toBeUndefined();
        },
      },
      {
        name: "pauses a circuit running in run mode, and plays it again, as the panel's two buttons do",
        input: { op: "pause" },
        arrange: async (ctx) => {
          await andGate(ctx);
          await callOk(ctx, "logic_set_mode", { mode: "run" });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { mode: "run", running: false } });
          expect(await callOk(ctx, "logic_control_runtime", { op: "play" })).toMatchObject({ mode: "run", running: true });
        },
      },
      {
        name: "sets the clock",
        input: { op: "set_clock", intervalMs: 250 },
        arrange: async (ctx) => {
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
        },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { intervalMs: 250 } }),
      },
      {
        name: "refuses in edit mode",
        input: { op: "play" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    logic_click_device: [
      {
        name: "toggles a switch, which powers up high, low",
        input: { device: "D0" },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { device: "D0", type: "VALUE_TOGGLE" } });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
          expect((await signals(ctx, "D0")).OUT).toBe("0");
        },
      },
      {
        name: "clicks a second switch of a paused DIP package without losing the first, and says so at once",
        input: { device: "D0", target: "sw1" },
        arrange: async (ctx) => {
          await place(ctx, "DIP_SWITCH", 40, 40);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          // Paused: nothing runs between this click and the one under test.
          await callOk(ctx, "logic_click_device", { device: "D0", target: "sw0" });
        },
        assert: async (result, ctx) => {
          // The switches are the device's own state, which the click has already changed.
          expect(result).toMatchObject({ ok: true, result: { device: "D0", state: { sw0: true, sw1: true } } });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
          expect(await signals(ctx, "D0")).toMatchObject({ Q0: "1", Q1: "1", Q2: "0" });
        },
      },
      {
        name: "refuses in edit mode",
        input: { device: "D0" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    logic_read_signals: [
      {
        name: "reads every device's pins",
        input: {},
        arrange: async (ctx) => {
          await andGate(ctx);
        },
        assert: (result) => {
          const devices = resultOf<{ devices: { device: string; pins: Record<string, string> }[] }>(result).devices;
          expect(devices.map((device) => device.device)).toEqual(["D0", "D1", "D2", "D3"]);
          expect(Object.keys(devices[2]!.pins).sort()).toEqual(["IN0", "IN1", "Y"]);
        },
      },
      {
        name: "reads the signal a branch through a junction carries",
        input: { devices: ["D2"] },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await place(ctx, "LED", 300, 40);
          await place(ctx, "LED", 300, 200);
          const wire = (await connect(ctx, "D0.OUT", "D1.IN")).id;
          const route = (await schematic(ctx)).wires[0].points as { x: number; y: number }[];
          await callOk(ctx, "logic_connect", { from: { wire, x: (route[0]!.x + route[1]!.x) / 2, y: (route[0]!.y + route[1]!.y) / 2 }, to: { device: "D2", pin: "IN" } });
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 5 });
        },
        // The toggle powers up high, and the branch carries it to the second LED.
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { devices: [{ device: "D2", pins: { IN: "1" } }] } }),
      },
      {
        // An Invalid pin was reported as Z, and a pin that is both an input and an output as Z whatever was on it.
        name: "reads a conflict as Invalid, and the net on a Reference Point",
        input: { devices: ["D2", "D3"] },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await place(ctx, "VALUE_TOGGLE", 40, 160);
          await place(ctx, "LED", 300, 40);
          await place(ctx, "REFERENCE_POINT", 300, 260);
          await connect(ctx, "D0.OUT", "D2.IN");
          await connect(ctx, "D1.OUT", "D2.IN");
          await connect(ctx, "D1.OUT", "D3.P");
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 3 });
          // The second toggle goes LOW against the first, which stays HIGH.
          await callOk(ctx, "logic_click_device", { device: "D1" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 3 });
        },
        assert: (result) =>
          expect(result).toMatchObject({
            ok: true,
            result: {
              devices: [
                // X, as the panels show two drivers that disagree. It read "?".
                { device: "D2", pins: { IN: "X" } },
                { device: "D3", pins: { P: "0" } },
              ],
            },
          }),
      },
    ],
    logic_edit_sniffers: [
      {
        name: "adds a sniffer on a pin, named",
        input: { op: "add", device: "D0", pin: "Y", name: "out" },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { id: "S0", name: "out" } });
          expect(await callOk(ctx, "logic_get_trace", { view: "sniffers" })).toMatchObject({ sniffers: [{ id: "S0", name: "out", pin: "D0.Y" }] });
        },
      },
      {
        name: "refuses a name that is no pin, though every object has one of it",
        input: { op: "add", device: "D0", pin: "constructor", name: "out" },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(await callOk(ctx, "logic_get_trace", { view: "sniffers" })).toMatchObject({ sniffers: [] });
        },
      },
      {
        name: "renames and removes one",
        input: { op: "rename", sniffer: "S0", name: "carry" },
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_edit_sniffers", { op: "add", device: "D0", pin: "Y" });
        },
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { id: "S0", name: "carry" } });
          await callOk(ctx, "logic_edit_sniffers", { op: "remove", sniffer: "S0" });
          expect(await callOk(ctx, "logic_get_trace", { view: "sniffers" })).toEqual({ sniffers: [] });
        },
      },
    ],
    /*
     * The analyzer kept what each sniffer read and could only clear it: the
     * samples could not be opened in a waveform viewer.
     */
    logic_export_trace: [
      {
        name: "returns the samples as a VCD: a signal for the sniffer, and a value where it changes",
        input: {},
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_edit_sniffers", { op: "add", device: "D0", pin: "OUT", name: "Toggle out" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
          await callOk(ctx, "logic_click_device", { device: "D0" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "logic-trace.vcd" } });
          expect(triggerDownload).not.toHaveBeenCalled();
          const vcd = textOf(result).trimEnd().split("\n");
          expect(vcd).toContain("$var wire 1 ! Toggle_out $end");
          // High from power-up for two ticks, low after the click: one value at the start and one change.
          const values = vcd.slice(vcd.indexOf("$enddefinitions $end") + 1).filter((line) => line.endsWith("!"));
          expect(values).toEqual(["1!", "0!"]);
        },
      },
      {
        name: "downloads the file when asked, as the analyzer's Download VCD does",
        input: { download: true },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_edit_sniffers", { op: "add", device: "D0", pin: "OUT" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 1 });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "logic-trace.vcd", downloaded: true } });
          expect(triggerDownload).toHaveBeenCalledTimes(1);
          // The page's own button writes the same file.
          expect(screen.getByRole("button", { name: "Download VCD" })).toBeEnabled();
        },
      },
      {
        name: "says there is nothing to export before any sniffer has read anything",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("logic_edit_sniffers") } }),
      },
    ],
    logic_get_trace: [
      {
        name: "returns a sample per step, each with that step's value",
        input: { view: "sniffers" },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_edit_sniffers", { op: "add", device: "D0", pin: "OUT" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
          await callOk(ctx, "logic_click_device", { device: "D0" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
        },
        assert: (result) => {
          const values = resultOf<{ sniffers: { samples: { value: string }[] }[] }>(result).sniffers[0]!.samples.map((sample) => sample.value);
          // High from power-up, low after the click.
          expect(values).toEqual(["1", "1", "0", "0"]);
        },
      },
      {
        name: "returns what each device computed, the click that started the change with it, newest tick first",
        input: { view: "tick_log" },
        arrange: async (ctx) => {
          await place(ctx, "VALUE_TOGGLE", 40, 40);
          await place(ctx, "INVERTER", 240, 40);
          await connect(ctx, "D0.OUT", "D1.IN");
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 5 });
          await callOk(ctx, "logic_click_device", { device: "D0" });
          await callOk(ctx, "logic_control_runtime", { op: "step", steps: 2 });
        },
        assert: (result) => {
          const ticks = resultOf<{ ticks: { tick: number; computed: { device: string; inputs: Record<string, string> }[] }[] }>(result).ticks;
          expect(ticks[0]!.computed).toEqual([
            // The click drove the toggle low. This line was missing: the log held what a change disturbed, and not the change.
            { device: "D0", type: "VALUE_TOGGLE", inputs: { "<CLICK>": "1" }, outputs: { OUT: "0" }, stateChanges: { currentIndex: { before: 0, after: 1 } } },
            // And the inverter recomputed with it.
            expect.objectContaining({ device: "D1", type: "INVERTER", inputs: { IN: "0" }, outputs: { OUT: "1" } }),
          ]);
          expect(ticks.map((tick) => tick.tick)).toEqual([...ticks.map((tick) => tick.tick)].sort((a, b) => b - a));
        },
      },
    ],
    logic_run_truth_table: [
      {
        // It ran, and gave the rows 00, 11, 00, 11 under two headings of A.
        name: "refuses a table of two inputs that share a letter, and says which",
        input: {},
        arrange: async (ctx) => {
          const { b } = await truthTableCircuit(ctx);
          await callOk(ctx, "logic_set_mode", { mode: "edit" });
          await callOk(ctx, "logic_configure_device", { device: b, config: [{ key: "label", value: "A" }] });
          await callOk(ctx, "logic_set_mode", { mode: "debug" });
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { message: "Two Truth Table Inputs are labelled A. Give each its own letter." } }),
      },
      {
        name: "tabulates an AND gate",
        input: {},
        arrange: async (ctx) => {
          await truthTableCircuit(ctx);
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { inputs: ["A", "B"], outputs: ["Y"] } });
          const { rows } = resultOf<{ rows: { inputs: { A: boolean; B: boolean }; outputs: { Y: string }; status: string }[] }>(result);
          expect(rows).toHaveLength(4);
          for (const row of rows) {
            expect(row.status).toBe("stable");
            expect(row.outputs.Y).toBe(row.inputs.A && row.inputs.B ? "1" : "0");
          }
        },
      },
      {
        name: "refuses outside debug mode",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    logic_run_sheet_test: [
      {
        name: "logs the output following the input",
        input: {
          rows: [
            { tick: 0, inputs: [{ label: "X", value: true }] },
            { tick: 3, inputs: [{ label: "X", value: false }] },
          ],
        },
        arrange: async (ctx) => {
          await place(ctx, "SHEET_INPUT", 40, 40, [{ key: "label", value: "X" }]);
          await place(ctx, "SHEET_OUTPUT", 300, 40, [{ key: "label", value: "Q" }]);
          await connect(ctx, "D0.OUT", "D1.IN");
        },
        assert: (result) => {
          const changes = resultOf<{ changes: { output: string; to: string }[] }>(result).changes;
          expect(changes.map((change) => [change.output, change.to])).toEqual([
            ["Q", "1"],
            ["Q", "0"],
          ]);
        },
      },
      {
        name: "refuses an input the sheet does not have",
        input: { rows: [{ tick: 0, inputs: [{ label: "NOPE", value: true }] }] },
        arrange: async (ctx) => {
          await place(ctx, "SHEET_INPUT", 40, 40, [{ key: "label", value: "X" }]);
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    logic_get_warnings: [
      {
        name: "reports two sheet ports that share a label, which are one pin of the sheet as a device",
        input: {},
        arrange: async (ctx) => {
          await place(ctx, "SHEET_INPUT", 40, 40);
          await place(ctx, "SHEET_OUTPUT", 200, 40, [{ key: "label", value: "IN" }]);
        },
        assert: (result) => {
          const { warnings } = resultOf<{ warnings: { code: string; deviceId?: string; message: string }[] }>(result);
          expect(warnings.filter((warning) => warning.code === "DUPLICATE_PORT_LABEL").map((warning) => [warning.deviceId, warning.message])).toEqual([
            ["D0", 'Two sheet ports are labelled "IN"; each needs a label of its own.'],
            ["D1", 'Two sheet ports are labelled "IN"; each needs a label of its own.'],
          ]);
        },
      },
      {
        name: "reports a gate whose inputs are unconnected",
        input: {},
        arrange: async (ctx) => {
          await place(ctx, "AND", 200, 80);
        },
        assert: (result) => {
          const { errors, warnings } = resultOf<{ errors: { deviceId?: string }[]; warnings: { deviceId?: string }[] }>(result);
          expect([...errors, ...warnings].some((problem) => JSON.stringify(problem).includes("D0"))).toBe(true);
        },
      },
      {
        name: "reports a bus whose two ends name their lines differently",
        input: {},
        arrange: async (ctx) => {
          await place(ctx, "BUS_MAKER", 100, 80);
          await place(ctx, "BUS_SPLITTER", 300, 80);
          await connect(ctx, "D0.BUS", "D1.BUS");
          await callOk(ctx, "logic_configure_device", { device: "D0", config: [{ key: "signalNames", value: "A,B,C,D" }] });
        },
        assert: (result) => {
          const { warnings } = resultOf<{ warnings: { code: string; deviceId?: string; pinName?: string; message: string }[] }>(result);
          expect(warnings.filter((warning) => warning.code === "BUS_SIGNAL_MISMATCH")).toEqual([
            expect.objectContaining({ deviceId: "D1", pinName: "BUS", message: expect.stringContaining("A, B, C, D") }),
          ]);
        },
      },
    ],
  },
});
