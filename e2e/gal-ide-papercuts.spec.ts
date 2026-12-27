import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { settle } from "./support/settle";
import { gal, ide } from "./support/importedTools";
import { chromiumOnly } from "./support/projects";

/**
 * Small GAL and IDE defects, each costing one interaction.
 *
 * Three shapes again: a name rendered wrong, a control that gives no
 * confirmation, and a dialog that is not really part of the app.
 */

const FIXTURES = join(process.cwd(), "src", "tools", "gal", "lib", "compiler", "__tests__", "fixtures");

/**
 * `4-bit-counter` declares `/OE` in its pin list — a negated pin name, which is
 * what the double slash rendered wrong. `tristate-outputs`, despite the name,
 * declares none, so it passed the test for the wrong reason.
 */
const COUNTER = readFileSync(join(FIXTURES, "4-bit-counter-gal16v8.pld"), "utf8");

test.describe("GAL pin names", () => {
  test("a negated pin is not slashed twice", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, COUNTER);
    await gal.openTab(page, "Pin Table");

    // The parser kept the "/" in the name *and* set `isNegated`, and every view
    // draws `isNegated` as a leading slash — so `/OE` came out as `//OE` in the
    // Pin Table, the Chip Diagram and the Internals tooltip alike.
    const table = await page.locator("table").first().innerText();
    // The premise: this design has a negated pin at all.
    expect(table).toMatch(/\/OE/);
    expect(table).not.toMatch(/\/\//);
  });
});

test.describe("GAL JEDEC output", () => {
  test("downloads under the device's name and confirms a copy", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, COUNTER);
    await gal.openTab(page, "JEDEC");

    // Every download was `output.jed`, so a second one landed as
    // `output (1).jed` and a folder of them said nothing about which was which.
    const download = page.waitForEvent("download", { timeout: 15_000 });
    await page.getByRole("button", { name: "Download" }).first().click();
    expect((await download).suggestedFilename()).toBe("gal16v8.jed");

    // Copy looked identical before and after, so the only way to know it had
    // worked was to paste somewhere.
    const copy = page.getByRole("button", { name: /^Cop/ });
    await expect(copy).toHaveText("Copy");
    await copy.click();
    await expect(copy).toHaveText("Copied");
  });
});

test.describe("IDE dialogs", () => {
  test("Save asks for a name in the app, not in the browser chrome", async ({
    page,
  }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    // A native prompt would be caught here instead of ever reaching the page.
    let nativeDialogs = 0;
    page.on("dialog", async (d) => {
      nativeDialogs++;
      await d.dismiss();
    });

    await ide.goto(page);
    // The toolbar's Save, which keeps the program in this browser under a name. The strip
    // under the toolbar has a Save of its own, for the program's file in Files.
    await page.getByRole("button", { name: "Save", exact: true }).first().click();
    await settle(page);

    expect(nativeDialogs).toBe(0);
    await expect(page.getByRole("heading", { name: "Save Program" })).toBeVisible();

    // Confirm is disabled until there is something to save under.
    const field = page.getByLabel("Name");
    await field.fill("");
    await expect(page.getByRole("dialog").getByRole("button", { name: "Save", exact: true })).toBeDisabled();

    await field.fill("papercut-probe");
    const confirm = page.getByRole("dialog").getByRole("button", { name: "Save", exact: true });
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await settle(page);

    // It closed, and the source is in the Load list under that name — which
    // also shows on the editor's own tab, hence the scoping.
    await expect(page.getByRole("heading", { name: "Save Program" })).toHaveCount(0);
    await page.getByRole("button", { name: "Load", exact: true }).click();
    await settle(page);
    await expect(page.getByText("papercut-probe").first()).toBeVisible();
  });

  test("no route still reaches for a native prompt", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    let nativeDialogs = 0;
    page.on("dialog", async (d) => {
      nativeDialogs++;
      await d.dismiss();
    });

    await ide.goto(page);

    // Save State and Load State, both under Tools.
    for (const item of ["Save State...", "Load State..."]) {
      await page.getByRole("button", { name: "Tools", exact: true }).click();
      await settle(page);
      await page.getByRole("button", { name: item }).click();
      await settle(page);
      await expect(page.getByLabel("Slot name")).toBeVisible();
      await page.getByRole("button", { name: "Cancel" }).click();
      await settle(page);
    }

    // Save Layout As, under View.
    await page.getByRole("button", { name: /^view$/i }).first().click();
    await settle(page);
    await page.locator("button", { hasText: /^Save Layout As\.\.\.$/ }).click();
    await settle(page);
    await expect(page.getByLabel("Layout name")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    expect(nativeDialogs).toBe(0);
  });
});

test.describe("IDE terminal", () => {
  test("says why it is empty on a machine with no serial port", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await ide.goto(page);
    await ide.openPanel(page, "Terminal");
    await settle(page);

    // The default machine has no serial device — 11 of the 15 do not — and the
    // panel opens for all of them, so it was a blank green screen
    // indistinguishable from a terminal that is connected and idle.
    await expect(page.getByText(/no serial port/i)).toBeVisible();
  });
});
