import type { Page } from "@playwright/test";
import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, listAgentTools, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/**
 * The Logic Simulator's agent tools in the browser, called through WebMCP as
 * a browser's agent calls them, over the real canvas and runtime.
 */

const LOGIC_TOOLS = [
  "logic_add_decoration",
  "logic_arrange",
  "logic_click_device",
  "logic_configure_device",
  "logic_connect",
  "logic_control_runtime",
  "logic_delete_items",
  "logic_edit_decoration",
  "logic_edit_history",
  "logic_edit_sniffers",
  "logic_export_image",
  "logic_export_trace",
  "logic_get_schematic",
  "logic_get_state",
  "logic_get_trace",
  "logic_get_warnings",
  "logic_list_devices",
  "logic_move_items",
  "logic_new_schematic",
  "logic_open_file",
  "logic_place_device",
  "logic_read_signals",
  "logic_recover",
  "logic_run_sheet_test",
  "logic_run_truth_table",
  "logic_save_file",
  "logic_save_schematic",
  "logic_select",
  "logic_set_mode",
  "logic_set_view",
  "logic_use_clipboard",
];

const devicesDrawn = (page: Page) => page.locator("svg[data-schematic-canvas] g.devices-layer > g");

async function call(page: Page, name: string, input: Record<string, unknown> = {}) {
  const result = await callAgentTool(page, name, input);
  expect(result, name).toMatchObject({ ok: true });
  return result.result as Record<string, unknown>;
}

/** Two toggles into an AND gate into an LED: D0 and D1, the gate D2, the LED D3. */
async function andGate(page: Page) {
  for (const [type, x, y] of [
    ["VALUE_TOGGLE", 40, 40],
    ["VALUE_TOGGLE", 40, 160],
    ["AND", 220, 100],
    ["LED", 400, 100],
  ] as const) {
    await call(page, "logic_place_device", { type, x, y });
  }
  for (const [from, to] of [
    ["D0.OUT", "D2.IN0"],
    ["D1.OUT", "D2.IN1"],
    ["D2.Y", "D3.IN"],
  ]) {
    const [fromDevice, fromPin] = from.split(".");
    const [toDevice, toPin] = to.split(".");
    await call(page, "logic_connect", { from: { device: fromDevice, pin: fromPin }, to: { device: toDevice, pin: toPin } });
  }
}

const ledInput = async (page: Page) =>
  ((await call(page, "logic_read_signals", { devices: ["D3"] })).devices as { pins: Record<string, string> }[])[0]!.pins.IN;

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
});

test("registers the Logic tools, and site_navigate waits for them", async ({ page }) => {
  await gotoSettled(page, "/");
  await waitForAgentTools(page, ["site_navigate"]);
  const navigation = await callAgentTool(page, "site_navigate", { route: "/tools/logic" });
  expect(navigation).toMatchObject({ ok: true, result: { route: "/tools/logic", ready: true } });
  expect(await listAgentTools(page)).toEqual(expect.arrayContaining(LOGIC_TOOLS));
});

test.describe("on the Logic Simulator page", () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/logic/");
    await waitForAgentTools(page, LOGIC_TOOLS);
  });

  test("builds a circuit on the canvas, runs it, and clicks a switch", async ({ page }) => {
    await andGate(page);
    await expect(devicesDrawn(page)).toHaveCount(4);
    expect(await call(page, "logic_get_state")).toMatchObject({ counts: { devices: 4, wires: 3 } });

    await call(page, "logic_set_mode", { mode: "run" });
    await call(page, "logic_control_runtime", { op: "pause" });
    await call(page, "logic_control_runtime", { op: "step", steps: 5 });
    // Both toggles power up high.
    expect(await ledInput(page)).toBe("1");

    await call(page, "logic_click_device", { device: "D0" });
    await call(page, "logic_control_runtime", { op: "step", steps: 5 });
    expect(await ledInput(page)).toBe("0");
  });

  test("paints a patterned fill", async ({ page }) => {
    // The pattern's id held the colour percent-encoded, `%23ff0000`. A
    // browser decodes a `url()`'s fragment before it looks the id up, found
    // no such pattern, and left the shape unfilled. Only pixels can tell:
    // the attribute and the pattern element were both there.
    await call(page, "logic_add_decoration", {
      kind: "rectangle",
      x: 120,
      y: 120,
      width: 160,
      height: 120,
      style: { strokeColor: "#00ff00", fillColor: "#ff0000", fillPattern: "horizontal-lines" },
    });
    const filled = page.locator('svg[data-schematic-canvas] g.decorations-layer rect[fill^="url("]');
    await expect(filled).toHaveCount(1);

    const box = (await filled.boundingBox())!;
    const inside = await page.screenshot({ clip: { x: box.x + 20, y: box.y + 20, width: 60, height: 60 } });
    const redPixels = await page.evaluate(async (png) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      let red = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i]! > 150 && data[i + 1]! < 90 && data[i + 2]! < 90) red += 1;
      }
      return red;
    }, inside.toString("base64"));

    expect(redPixels).toBeGreaterThan(50);
  });

  test("tabulates the circuit's truth table in debug mode", async ({ page }) => {
    await call(page, "logic_place_device", { type: "TRUTH_TABLE_INPUT", x: 40, y: 40, config: [{ key: "label", value: "A" }] });
    await call(page, "logic_place_device", { type: "TRUTH_TABLE_INPUT", x: 40, y: 160, config: [{ key: "label", value: "B" }] });
    await call(page, "logic_place_device", { type: "OR", x: 220, y: 100 });
    await call(page, "logic_connect", { from: { device: "D0", pin: "OUT" }, to: { device: "D2", pin: "IN0" } });
    await call(page, "logic_connect", { from: { device: "D1", pin: "OUT" }, to: { device: "D2", pin: "IN1" } });
    await call(page, "logic_set_mode", { mode: "debug" });
    await call(page, "logic_edit_sniffers", { op: "add", device: "D2", pin: "Y", name: "Y" });

    const table = await call(page, "logic_run_truth_table");
    const rows = table.rows as { inputs: { A: boolean; B: boolean }; outputs: { Y: string } }[];
    expect(rows).toHaveLength(4);
    for (const row of rows) expect(row.outputs.Y).toBe(row.inputs.A || row.inputs.B ? "1" : "0");
  });

  test("clears the sheet only once the user confirms", async ({ page }) => {
    await andGate(page);
    const pending = callAgentTool(page, "logic_new_schematic");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Start a New Schematic?")).toBeVisible();
    await dialog.getByRole("button", { name: "Start New" }).click();
    expect(await pending).toMatchObject({ ok: true, result: { cleared: true } });
    await expect(devicesDrawn(page)).toHaveCount(0);
  });

  test("New asks only over unsaved work, in the page's own dialog", async ({ page }) => {
    // It was a browser confirm box, shown every time - over a blank sheet too.
    let browserDialogs = 0;
    page.on("dialog", (dialog) => {
      browserDialogs += 1;
      void dialog.dismiss();
    });
    const newSchematic = page.getByRole("button", { name: "New Schematic" });

    await newSchematic.click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);

    await andGate(page);
    expect(await call(page, "logic_get_state")).toMatchObject({ unsavedChanges: true });
    await newSchematic.click();
    const question = page.getByRole("alertdialog");
    await expect(question.getByText("Start a New Schematic?")).toBeVisible();
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect(devicesDrawn(page)).toHaveCount(4);

    await newSchematic.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Start New" }).click();
    await expect(devicesDrawn(page)).toHaveCount(0);
    await expect(page.getByText("Started a new schematic.")).toBeVisible();
    expect(await call(page, "logic_get_state")).toMatchObject({ unsavedChanges: false });
    expect(browserDialogs).toBe(0);
  });

  test("the browser warns before a reload only while the sheet has unsaved work", async ({ page }) => {
    // What the browser does first when a tab is reloaded or closed.
    const warns = () =>
      page.evaluate(() => {
        const event = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      });
    expect(await warns()).toBe(false);

    await andGate(page);
    await expect.poll(warns).toBe(true);

    const download = page.waitForEvent("download");
    await call(page, "logic_save_file", { kind: "circuit", download: true });
    expect((await download).suggestedFilename()).toBe("schematic.json");
    await expect.poll(warns).toBe(false);
  });

  test("exports the sheet as an SVG download", async ({ page }) => {
    await andGate(page);
    const download = page.waitForEvent("download");
    const result = await call(page, "logic_export_image", { format: "svg", download: true });
    expect(result).toMatchObject({ downloaded: true });
    expect((await download).suggestedFilename()).toMatch(/\.svg$/);
  });
});

test.describe("on the Device Showcase", () => {
  const DEVICES_TOOLS = ["devices_list_showcases", "devices_open_showcase", "devices_open_catalog_page", "devices_read_signals", "devices_click_device"];

  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/logic/devices/");
    await waitForAgentTools(page, DEVICES_TOOLS);
  });

  test("serves its own tools, and none of the editor's", async ({ page }) => {
    expect((await listAgentTools(page)).filter((name) => name.startsWith("logic_"))).toEqual([]);
  });

  test("opens a demo, whose own tools then answer for it", async ({ page }) => {
    expect(await call(page, "devices_open_showcase", { device: "PUSH_BUTTON" })).toMatchObject({ title: "Push Button Demo" });
    await expect(page.getByRole("heading", { level: 2 })).toHaveText("Push Button Demo");
    const sheet = JSON.parse((await call(page, "devices_get_schematic")).text as string);
    expect(sheet.devices.map((device: { type: string }) => device.type)).toEqual(["VCC", "PUSH_BUTTON", "LED"]);
  });

  test("saves a demo as a file the Logic Simulator opens", async ({ page }) => {
    const saved = await call(page, "devices_save_file", { kind: "circuit" });
    expect(saved).toMatchObject({ name: "schematic.json" });

    await gotoSettled(page, "/tools/logic/");
    await waitForAgentTools(page, ["logic_open_file"]);
    expect(await call(page, "logic_open_file", { file: { name: "and-demo.json", text: saved.text } })).toMatchObject({ kind: "circuit", devices: 4, wires: 3 });
  });

  test("leads to the open device's catalogue page", async ({ page }) => {
    await call(page, "devices_open_showcase", { device: "74LS00" });
    expect(await call(page, "devices_open_catalog_page")).toMatchObject({ navigatingTo: "/resources/components/74ls00" });
    await page.waitForURL(/\/resources\/components\/74ls00/);
  });
});
