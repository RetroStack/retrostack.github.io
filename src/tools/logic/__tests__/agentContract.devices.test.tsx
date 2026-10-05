/** @jest-environment jsdom */

import { screen } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import type { AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { DEVICES_SPECS } from "@/tools/logic/lib/agent/devices/specs";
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

beforeEach(() => push.mockClear());

type Ctx = AgentContractContext;

async function ok<T = Record<string, unknown>>(ctx: Ctx, name: string, input: unknown = {}): Promise<T> {
  const result = await ctx.call(name, input);
  if (!result.ok) throw new Error(`${name}: ${result.error.code}: ${result.error.message}`);
  return result.result as T;
}

/** A call's result, which must have succeeded. */
function resultOf<T>(result: AgentResult): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.result as T;
}

const pins = async (ctx: Ctx, device: string) => (await ok<{ devices: { pins: Record<string, string> }[] }>(ctx, "devices_read_signals", { devices: [device] })).devices[0]!.pins;
const debug = async (ctx: Ctx) => {
  await ok(ctx, "devices_set_mode", { mode: "debug" });
  await ok(ctx, "devices_control_runtime", { op: "step", steps: 5 });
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
          const sheet = JSON.parse((await ok<{ text: string }>(ctx, "devices_get_schematic")).text);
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
          await ok(ctx, "devices_open_showcase", { device: "74LS00" });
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
          await ok(ctx, "devices_set_mode", { mode: "debug" });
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
          await ok(ctx, "devices_open_showcase", { device: "74LS00" });
          await debug(ctx);
          Object.assign(before, await pins(ctx, "D0"));
        },
        assert: async (result, ctx) => {
          expect(result).toMatchObject({ ok: true, result: { device: "D0", type: "DIP_SWITCH" } });
          await ok(ctx, "devices_control_runtime", { op: "step", steps: 5 });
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
          expect(await ok(ctx, "devices_get_trace", { view: "sniffers" })).toMatchObject({ sniffers: [{ id: "S0", pin: "D2.Y" }] });
        },
      },
    ],
    devices_get_trace: [
      {
        name: "samples the gate's output on each step",
        input: { view: "sniffers" },
        arrange: async (ctx) => {
          await debug(ctx);
          await ok(ctx, "devices_edit_sniffers", { op: "add", device: "D2", pin: "Y" });
          await ok(ctx, "devices_control_runtime", { op: "step", steps: 3 });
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
          await ok(ctx, "devices_open_showcase", { device: "TRUTH_TABLE_INPUT" });
          await debug(ctx);
          await ok(ctx, "devices_edit_sniffers", { op: "add", device: "D2", pin: "Y", name: "Y" });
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
