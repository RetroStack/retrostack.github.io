import { screen } from "@testing-library/react";
import type { AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { callOk, resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { triggerDownload } from "@/core/lib/download";
import { DEVICES_SPECS } from "@/tools/logic/lib/agent/devices/specs";
import { parseSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { Page } from "@/tools/logic/views/devices/Page";

/**
 * The Device Showcase's agent tools, run against the real page. It opens on
 * the AND gate's demo: two VCC sources D0 and D1 into the gate D2, which
 * drives the LED D3, running.
 */

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

beforeEach(() => {
  push.mockClear();
  jest.mocked(triggerDownload).mockClear();
});

type Ctx = AgentContractContext;


const pins = async (ctx: Ctx, device: string) => (await callOk<{ devices: { pins: Record<string, string> }[] }>(ctx, "devices_read_signals", { devices: [device] })).devices[0]!.pins;
const debug = async (ctx: Ctx) => {
  await callOk(ctx, "devices_set_mode", { mode: "debug" });
  await callOk(ctx, "devices_control_runtime", { op: "step", steps: 5 });
};

runAgentContracts({
  surface: "/tools/logic/devices",
  specs: DEVICES_SPECS,
  render: () => <Page />,
  snapshot: () => screen.getByRole("heading", { level: 2 }).textContent,
  callTimeoutMs: 20_000,
  cases: {
    devices_list_showcases: [
      {
        name: "lists the demos as the picker labels them, with the open one",
        input: { search: "74LS00" },
        assert: (result) =>
          expect(result).toEqual({ ok: true, result: { open: "AND", total: 1, devices: [{ device: "74LS00", label: expect.stringContaining("74LS00") }] } }),
      },
      {
        // The names are shared with the picker and the Properties panel now; the search still matches them.
        name: "finds a category's demos by the category's name",
        input: { search: "Flip-Flops & Latches" },
        assert: (result) => {
          const listed = resultOf<{ total: number; devices: Array<{ label: string }> }>(result);
          expect(listed.total).toBeGreaterThan(0);
          for (const device of listed.devices) expect(device.label).toContain("Flip-Flops & Latches");
        },
      },
      {
        name: "pages through every demo",
        input: { offset: 240, limit: 50 },
        assert: (result) => {
          const listed = resultOf<{ total: number; devices: unknown[] }>(result);
          expect(listed.total).toBe(246);
          expect(listed.devices).toHaveLength(6);
        },
      },
    ],
    devices_open_showcase: [
      {
        name: "opens a demo, which the page then shows and runs",
        input: { device: "PUSH_BUTTON" },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { device: "PUSH_BUTTON", title: "Push Button Demo", catalogPage: null } });
          expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Push Button Demo");
          // The new demo's own tools answer for it.
          const sheet = JSON.parse((await callOk<{ text: string }>(ctx, "devices_get_schematic")).text);
          expect(sheet.devices.map((device: { type: string }) => device.type)).toEqual(["VCC", "PUSH_BUTTON", "LED"]);
        },
      },
      {
        name: "refuses a device that has no demo",
        input: { device: "SHEET_INPUT" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    devices_open_catalog_page: [
      {
        name: "leads to the open device's catalogue page",
        input: {},
        arrange: async (ctx) => {
          await callOk(ctx, "devices_open_showcase", { device: "74LS00" });
        },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { device: "74LS00", navigatingTo: "/resources/components/74ls00" } });
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(push).toHaveBeenCalledWith("/resources/components/74ls00");
        },
      },
      {
        name: "refuses for a device the catalogue does not have",
        input: {},
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
    devices_get_schematic: [
      {
        name: "reads the AND demo's devices and wiring",
        input: {},
        assert: (result) => {
          const sheet = JSON.parse(resultOf<{ text: string }>(result).text);
          expect(sheet.devices.map((device: { id: string; type: string }) => [device.id, device.type])).toEqual([
            ["D0", "VCC"],
            ["D1", "VCC"],
            ["D2", "AND"],
            ["D3", "LED"],
          ]);
        },
      },
    ],
    /*
     * A demo can be saved from its toolbar in Edit mode. An agent could read
     * it with devices_get_schematic, which is a description and no file the
     * simulator opens.
     */
    devices_save_file: [
      {
        name: "returns the demo as the file Download writes, which the simulator's reader takes",
        input: {},
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "schematic.json" } });
          expect(triggerDownload).not.toHaveBeenCalled();
          const parsed = parseSavedSchematic(resultOf<{ text: string }>(result).text);
          if (!parsed.success) throw new Error(parsed.error);
          const { document } = parsed.data;
          expect(document.kind).toBe("circuit");
          expect(document.runtime.devices.map((device) => device.type)).toEqual(["VCC", "VCC", "AND", "LED"]);
          // Every device is on the sheet and every connection has its wire: a file with neither opens to an empty page.
          expect(Object.keys(document.positions)).toEqual(["D0", "D1", "D2", "D3"]);
          expect(document.wires).toHaveLength(3);
        },
      },
      {
        name: "downloads a snapshot, with the state the demo has reached, when asked",
        input: { kind: "snapshot", download: true },
        arrange: debug,
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "schematic-snapshot.json", downloaded: true } });
          expect(triggerDownload).toHaveBeenCalledTimes(1);
        },
      },
    ],
    devices_set_mode: [
      {
        name: "pauses the demo in debug mode",
        input: { mode: "debug" },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { mode: "debug", running: false } }),
      },
    ],
    devices_control_runtime: [
      {
        name: "steps the demo, whose LED lights from both VCC inputs",
        input: { op: "step", steps: 5 },
        arrange: async (ctx) => {
          await callOk(ctx, "devices_set_mode", { mode: "debug" });
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { mode: "debug" } });
          expect((await pins(ctx, "D3")).IN).toBe("1");
        },
      },
    ],
    devices_click_device: [
      {
        name: "flips one switch of a DIP switch by its target",
        input: { device: "D0", target: "sw0" },
        arrange: async (ctx) => {
          await callOk(ctx, "devices_open_showcase", { device: "74LS00" });
          await debug(ctx);
          Object.assign(before, await pins(ctx, "D0"));
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { device: "D0", type: "DIP_SWITCH" } });
          await callOk(ctx, "devices_control_runtime", { op: "step", steps: 5 });
          expect((await pins(ctx, "D0")).Q0).not.toBe(before.Q0);
        },
      },
    ],
    devices_read_signals: [
      {
        name: "reads the AND gate's pins",
        input: { devices: ["D2"] },
        arrange: debug,
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { devices: [{ device: "D2", type: "AND", pins: { IN0: "1", IN1: "1", Y: "1" } }] } }),
      },
    ],
    devices_edit_sniffers: [
      {
        name: "adds a sniffer on the gate's output",
        input: { op: "add", device: "D2", pin: "Y", name: "Y" },
        arrange: debug,
        assert: async (result, ctx) => {
          expect(result).toEqual({ ok: true, result: { id: "S0", name: "Y" } });
          expect(await callOk(ctx, "devices_get_trace", { view: "sniffers" })).toMatchObject({ sniffers: [{ id: "S0", pin: "D2.Y" }] });
        },
      },
    ],
    devices_export_trace: [
      {
        name: "returns the demo's samples as a VCD",
        input: {},
        arrange: async (ctx) => {
          await debug(ctx);
          await callOk(ctx, "devices_edit_sniffers", { op: "add", device: "D2", pin: "Y", name: "Gate" });
          await callOk(ctx, "devices_control_runtime", { op: "step", steps: 2 });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "logic-trace.vcd" } });
          expect(resultOf<{ text: string }>(result).text).toContain("$var wire 1 ! Gate $end");
        },
      },
      {
        name: "names this page's tool when there is nothing to export",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("devices_edit_sniffers") } }),
      },
    ],
    devices_get_trace: [
      {
        name: "samples the gate's output on each step",
        input: { view: "sniffers" },
        arrange: async (ctx) => {
          await debug(ctx);
          await callOk(ctx, "devices_edit_sniffers", { op: "add", device: "D2", pin: "Y" });
          await callOk(ctx, "devices_control_runtime", { op: "step", steps: 3 });
        },
        assert: (result) =>
          expect(result).toMatchObject({ ok: true, result: { sniffers: [{ samples: [{ value: "1" }, { value: "1" }, { value: "1" }] }] } }),
      },
    ],
    devices_run_truth_table: [
      {
        name: "tabulates the Truth Table Input demo, an AND gate",
        input: {},
        arrange: async (ctx) => {
          await callOk(ctx, "devices_open_showcase", { device: "TRUTH_TABLE_INPUT" });
          await debug(ctx);
          await callOk(ctx, "devices_edit_sniffers", { op: "add", device: "D2", pin: "Y", name: "Y" });
        },
        assert: (result) => {
          const { rows } = resultOf<{ rows: { inputs: { A: boolean; B: boolean }; outputs: { Y: string } }[] }>(result);
          expect(rows).toHaveLength(4);
          for (const row of rows) expect(row.outputs.Y).toBe(row.inputs.A && row.inputs.B ? "1" : "0");
        },
      },
    ],
    devices_run_sheet_test: [
      {
        name: "refuses a demo with no sheet inputs or outputs",
        input: { rows: [{ tick: 0, inputs: [] }] },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    devices_get_warnings: [
      {
        name: "finds nothing wrong with the AND demo",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { valid: true, errors: [] } }),
      },
    ],
  },
});

/** What an arrangement read, for its assertion. */
const before: Record<string, string> = {};
