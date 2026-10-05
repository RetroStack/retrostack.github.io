/** @jest-environment jsdom */

import { screen } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import type { AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { triggerDownload } from "@/core/lib/download";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { LOGIC_SPECS } from "@/tools/logic/lib/agent/logic/specs";
import { buildSavedSchematic } from "@/tools/logic/lib/saved-schematic";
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
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  window.localStorage.clear();
  jest.mocked(triggerDownload).mockClear();
});

type Ctx = AgentContractContext;

async function ok<T = Record<string, unknown>>(ctx: Ctx, name: string, input: unknown = {}): Promise<T> {
  const result = await ctx.call(name, input);
  if (!result.ok) throw new Error(`${name}: ${result.error.code}: ${result.error.message}`);
  return result.result as T;
}

const place = async (ctx: Ctx, type: string, x: number, y: number, config?: { key: string; value: string }[]) =>
  (await ok<{ id: string }>(ctx, "logic_place_device", { type, x, y, ...(config ? { config } : {}) })).id;

const connect = (ctx: Ctx, from: string, to: string) => {
  const end = (pin: string) => ({ device: pin.split(".")[0], pin: pin.split(".")[1] });
  return ok<{ id: string }>(ctx, "logic_connect", { from: end(from), to: end(to) });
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


const schematic = async (ctx: Ctx) => JSON.parse((await ok<{ text: string }>(ctx, "logic_get_schematic")).text);
const devicesDrawn = () => document.querySelectorAll("g.devices-layer > g").length;
/** A call's result, which must have succeeded. */
function resultOf<T>(result: AgentResult): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.result as T;
}
const textOf = (result: AgentResult) => resultOf<{ text: string }>(result).text;

/** What an arrangement read, for its assertion. */
const start = { x: 0, y: 0 };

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

/**
 * Ids are the editor's own, from a fresh sheet on every mount: devices D0,
 * D1, ... in placing order, decorations R0, R1, ....
 * `andGate` makes toggles D0 and D1, the gate D2 and the LED D3.
 */
runAgentContracts({
  surface: "/tools/logic",
  specs: LOGIC_SPECS,
  render: () => <Page />,
  snapshot: () => ({ devices: devicesDrawn(), decorations: document.querySelectorAll("[data-decoration-id]").length }),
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
        name: "refuses a config value of the wrong type, placing nothing configured wrongly",
        input: { type: "AND", x: 0, y: 0, config: [{ key: "inputCount", value: "many" }] },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    logic_connect: [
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
          await ok(ctx, "logic_connect", { from: { wire, ...at }, to: { device: "D2", pin: "IN" } });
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
          expect(await ok(ctx, "logic_get_state")).toMatchObject({ counts: { devices: 3, wires: 0 } });
          expect(devicesDrawn()).toBe(3);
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
        name: "refuses to move a locked decoration",
        input: { ids: ["R0"], dx: 10, dy: 0 },
        arrange: async (ctx) => {
          await ok(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
          await ok(ctx, "logic_arrange", { op: "lock", ids: ["R0"] });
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
          expect(await ok(ctx, "logic_get_state")).toMatchObject({ selection: ["D0", "D2"] });
          await ok(ctx, "logic_select", { ids: [] });
          expect(await ok(ctx, "logic_get_state")).toMatchObject({ selection: [] });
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
          await ok(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
        },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { type: "rectangle", style: { strokeColor: "#ff0000", strokeStyle: "dashed" } } }),
      },
      {
        name: "rewrites a text",
        input: { id: "R0", text: "new" },
        arrange: async (ctx) => {
          await ok(ctx, "logic_add_decoration", { kind: "text", x: 0, y: 80, text: "old" });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { text: "new" } });
          expect(screen.getByText("new")).toBeInTheDocument();
        },
      },
      {
        name: "refuses text on a rectangle",
        input: { id: "R0", text: "no" },
        arrange: async (ctx) => {
          await ok(ctx, "logic_add_decoration", { kind: "rectangle", x: 0, y: 0, width: 100, height: 50 });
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
          await ok(ctx, "logic_use_clipboard", { op: "copy", ids: ["D0"] });
        },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { pasted: ["D1"] } });
          expect(devicesDrawn()).toBe(2);
        },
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
          expect(await ok(ctx, "logic_get_state")).toMatchObject({ canPaste: true });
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
          await ok(ctx, "logic_edit_history", { op: "redo" });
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
          await ok(ctx, "logic_new_schematic");
          expect(await ok(ctx, "logic_open_file", { file: { name: "schematic.json", text: textOf(result) } })).toMatchObject({ devices: 4, wires: 3 });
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
    ],
    logic_set_view: [
      {
        name: "zooms to a level and switches to pan",
        input: { zoomPercent: 200, mouseMode: "pan" },
        assert: (result) => expect(result).toEqual({ ok: true, result: { zoomPercent: 200, mouseMode: "pan", touchSelect: false } }),
      },
    ],
  },
});
