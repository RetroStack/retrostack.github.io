import { expect, test } from "./support/fixtures";
import { gal } from "./support/importedTools";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, listAgentTools, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/**
 * The GAL Assembler's agent tools in the browser, called through WebMCP as a
 * browser's agent calls them, with the real Monaco editor and output panel.
 */

const GAL_TOOLS = [
  "gal_export_jedec",
  "gal_export_source",
  "gal_get_output",
  "gal_get_source",
  "gal_load_example",
  "gal_open_file",
  "gal_open_jedec",
  "gal_save_file",
  "gal_set_source",
  "gal_set_view",
];

const AND_GATE = `GAL16V8
AndGate

A B NC NC NC NC NC NC NC GND
NC NC NC NC NC NC NC NC Y VCC

Y = A * B

DESCRIPTION:
One AND gate.
`;

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
});

test("registers the GAL tools, and site_navigate waits for them", async ({ page }) => {
  await gotoSettled(page, "/");
  await waitForAgentTools(page, ["site_navigate"]);
  const call = await callAgentTool(page, "site_navigate", { route: "/tools/gal" });
  expect(call).toMatchObject({ ok: true, result: { route: "/tools/gal", ready: true } });
  expect((call.result as { tools: string[] }).tools).toEqual(expect.arrayContaining(GAL_TOOLS));
  expect(await listAgentTools(page)).toEqual(expect.arrayContaining(GAL_TOOLS));
});

test.describe("on the GAL page", () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/gal/");
    await waitForAgentTools(page, GAL_TOOLS);
  });

  test("writes the source into the editor and returns its compile", async ({ page }) => {
    const call = await callAgentTool(page, "gal_set_source", { text: AND_GATE });
    expect(call).toMatchObject({ ok: true, result: { success: true, galType: "GAL16V8", outputs: 1 } });
    await expect(page.locator(".monaco-editor").getByText("AndGate")).toBeVisible();
    await expect(page.getByText("Compiled", { exact: true })).toBeVisible();

    const olmcs = await callAgentTool(page, "gal_get_output", { part: "olmcs" });
    const equations = (olmcs.result as { equation: string | null }[]).map((olmc) => olmc.equation).filter(Boolean);
    expect(equations).toEqual(["Y = B * A"]);
  });

  test("asks before replacing a design the user typed, and leaves it when they say no", async ({ page }) => {
    // Typed once Monaco's input has the focus, and read once it has all arrived.
    // A click on the text and typing at once lost the first characters on a
    // loaded machine, and the case failed on a source without "; mine ".
    await gal.caretToEnd(page);
    await page.keyboard.type("; mine ");
    await expect.poll(() => gal.text(page)).toContain("; mine ");
    const mine = ((await callAgentTool(page, "gal_get_source", {})).result as { text: string }).text;
    expect(mine).toContain("; mine ");

    const writing = callAgentTool(page, "gal_set_source", { text: AND_GATE });
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Replace the Source?")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    expect(await writing).toMatchObject({ ok: false, error: { code: "declined" } });
    expect(((await callAgentTool(page, "gal_get_source", {})).result as { text: string }).text).toBe(mine);
  });

  test("saves the JEDEC file as a download named after the device", async ({ page }) => {
    const download = page.waitForEvent("download");
    const call = await callAgentTool(page, "gal_export_jedec", { download: true });
    expect(call).toMatchObject({ ok: true, result: { name: "gal16v8.jed", downloaded: true } });
    expect((await download).suggestedFilename()).toBe("gal16v8.jed");
  });

  test("switches the output tab and zooms the internals", async ({ page }) => {
    await callAgentTool(page, "gal_set_view", { tab: "pin" });
    await expect(page.getByRole("tab", { name: "Pin Table" })).toHaveAttribute("aria-selected", "true");

    const reset = await callAgentTool(page, "gal_set_view", { zoom: "reset" });
    const zoomed = await callAgentTool(page, "gal_set_view", { zoom: "in" });
    await expect(page.getByRole("tab", { name: "Internals" })).toHaveAttribute("aria-selected", "true");
    expect((zoomed.result as { zoom: number }).zoom).toBeGreaterThan((reset.result as { zoom: number }).zoom);
  });
});
