import { test, expect, type Page } from "@playwright/test";
import { settle } from "./support/settle";
import { ide } from "./support/importedTools";
import { chromiumOnly } from "./support/projects";

/**
 * The IDE's panels used native `<select>` elements — twelve of them.
 *
 * Against the repo's own rule (CLAUDE.md: use `SingleSelectDropdown`), and they
 * rendered as un-themed OS widgets measuring 157x25 on a phone, under the 32px
 * touch minimum. Measured in Chrome before the change, mounting each panel in
 * turn: Memory 2, Breakpoints 1, Profiler 1, Configuration 1, Floppy 2,
 * Settings 3 — with zero shared dropdowns anywhere.
 *
 * Two of the twelve carried behaviour a plain swap would have lost. The
 * Configuration panel's ROM and character-set pickers were *uncontrolled*
 * (`defaultValue` plus a ref that `handleModeChange` wrote `"-1"` back into),
 * so making them shared dropdowns meant giving them real state. And several
 * lists are written in an order that means something — screen scales, track
 * counts, address spaces — which the shared dropdown sorts away unless asked
 * not to.
 *
 * One project, not twelve: booting the IDE and walking its panels is expensive,
 * and what is asserted here does not vary by engine or device.
 */

/**
 * Booting the IDE, resetting its layout and mounting a panel is well past the
 * 30s default when eight workers share one `next dev` server: the run that
 * exposed this spent the whole budget before `settle` and then timed out inside
 * it, on a selector that had already resolved.
 */
test.describe.configure({ timeout: 90_000 });

/** Reset first — a prior spec's layout persists in localStorage. */
async function openIde(page: Page): Promise<void> {
  await ide.goto(page);
  await page.getByRole("button", { name: /^view$/i }).first().click();
  await settle(page);
  await page.locator("button", { hasText: /^Reset Layout$/ }).last().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await settle(page);
}

/** Select a panel's tab in the dock. */
async function openPanel(page: Page, name: string): Promise<void> {
  await ide.openPanel(page, name);
  await settle(page);
}

test.describe("IDE panel dropdowns", () => {
  test("the debugger panels use the shared dropdown", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await openIde(page);

    await openPanel(page, "Memory");
    await expect(page.locator("select")).toHaveCount(0);
    // Two: the address space and the region jump. The region one fires and
    // resets rather than holding a value, so it keeps showing its placeholder.
    await expect(page.getByRole("button", { name: "Address space" })).toBeVisible();
    const regions = page.getByRole("button", { name: "Jump to a memory region" });
    await expect(regions).toBeVisible();
    await expect(regions).toHaveText(/Regions/);

    await openPanel(page, "Breakpoints");
    await expect(page.locator("select")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Watchpoint type" })).toBeVisible();
  });

  test("a memory region jump moves the view and keeps its placeholder", async ({
    page,
  }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await openIde(page);
    await openPanel(page, "Memory");

    // The region list is built from the machine config, which arrives after the
    // panel first renders — so the control appears a beat later than the panel.
    const regions = page.getByRole("button", { name: "Jump to a memory region" });
    await expect(regions).toBeVisible({ timeout: 15_000 });
    await regions.click();
    await settle(page);

    const options = page.getByRole("option");
    // The premise: the machine declares regions to jump to.
    expect(await options.count()).toBeGreaterThan(0);

    // Regions are keyed by index rather than by address — two of them can start
    // at the same address, and rows keyed by value would then collide. Picking
    // the last one proves the index survives the round trip.
    const chosen = (await options.last().textContent())?.trim() ?? "";
    const address = chosen.match(/\$([0-9A-Fa-f]+)\)/)?.[1];
    expect(address, `expected an address in "${chosen}"`).toBeTruthy();

    await options.last().click();
    await settle(page);

    // The control fires and resets, so it still reads "Regions...".
    await expect(regions).toHaveText(/Regions/);

    // And the view moved to the address that was chosen.
    //
    // Through `[data-memory-row-address]`, not the colour class this used to
    // read: the address column was `span.text-blue-400`, and a restyle that
    // changed its colour would have left this locator matching nothing while
    // still looking like a valid selector.
    const shown = await page.locator("[data-memory-row-address]").first().textContent();
    expect(shown?.replace(/:$/, "").toUpperCase()).toBe(address!.toUpperCase());
  });

  test("the watchpoint type keeps its declared order", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await openIde(page);
    await openPanel(page, "Breakpoints");

    await page.getByRole("button", { name: "Watchpoint type" }).click();
    await settle(page);

    // Write, Read, R/W as declared. Sorted alphabetically this would be
    // R/W, Read, Write — the shared dropdown's default, and a regression.
    expect(
      (await page.getByRole("option").allTextContents()).map((text) => text.trim()),
    ).toEqual(["Write", "Read", "R/W"]);
  });

  test("the settings modal uses the shared dropdown", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await openIde(page);

    await page.locator('button[title*="Settings" i], button[aria-label*="Settings" i]').first().click();
    await settle(page);

    await expect(page.locator("select")).toHaveCount(0);
    for (const name of ["Syntax variant", "Screen scale", "Display preset"]) {
      await expect(page.getByRole("button", { name })).toBeVisible();
    }

    // Screen scale is numeric and ordered: 1x, 2x, 3x.
    const scale = page.getByRole("button", { name: "Screen scale" });
    expect((await scale.textContent())?.trim()).toBe("2x");
    await scale.click();
    await settle(page);
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "1x",
      "2x",
      "3x",
    ]);

    await page.getByRole("option", { name: "3x" }).click();
    await settle(page);
    expect((await scale.textContent())?.trim()).toBe("3x");

    // The preset picker fires and resets, so it never shows a selection.
    await expect(page.getByRole("button", { name: "Display preset" })).toHaveText(/Apply preset/);
  });

  test("the configuration panel's ROM pickers hold their selection", async ({
    page,
  }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await openIde(page);
    await openPanel(page, "Configuration");
    await expect(page.locator("select")).toHaveCount(0);

    // Expand every component section; the pickers live inside them.
    //
    // The panel's own section rows, and only the closed ones, each of which has
    // to open. This used to click every button whose text starts with a
    // triangle, give each click five seconds and swallow its failure. That took
    // in "▶ Build & Run" on the toolbar, closed the sections that were open,
    // and left a section that would not open unchecked.
    const sections = page.locator("button.w-full.text-left");
    const closed = sections.filter({ hasText: /^▶/ });
    await expect(sections.filter({ hasText: /^[▶▼]/ }).first()).toBeVisible();
    for (let left = await closed.count(); left > 0; left -= 1) {
      await closed.first().click();
      await expect(closed).toHaveCount(left - 1);
    }

    await expect(page.locator("select")).toHaveCount(0);

    // These two were uncontrolled before the change: `defaultValue="-1"` with a
    // ref that mode switching wrote back into. A shared dropdown cannot do that,
    // so they had to become stateful — and this is what proves the state works.
    const rom = page.getByRole("button", { name: "ROM image" }).first();
    if ((await rom.count()) > 0) {
      const before = (await rom.textContent())?.trim();
      await rom.click();
      await settle(page);
      const other = page.getByRole("option").filter({ hasNotText: before ?? "" }).first();
      if ((await other.count()) > 0) {
        const wanted = (await other.textContent())?.trim();
        await other.click();
        await settle(page);
        // Uncontrolled, this would snap back to the default on the next render.
        expect((await rom.textContent())?.trim()).toBe(wanted);
      } else {
        await page.keyboard.press("Escape");
      }
    }
  });

  test("the blank-disk dialog uses the shared dropdown", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    // The drives belong to a machine with a floppy controller: the Model I with
    // its expansion interface. On the plain Model I the panel says there are none.
    await page.addInitScript(() => {
      if (!localStorage.getItem("retrostack-ide-settings")) {
        localStorage.setItem("retrostack-ide-settings", JSON.stringify({ cpu: "z80", syntaxVariant: "z80-zilog", machineId: "trs80-model1-ei" }));
      }
    });
    await openIde(page);
    await openPanel(page, "Floppy Drives");

    await page.locator('button[title="Create blank disk image"]').first().click();
    await settle(page);

    await expect(page.locator("select")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Disk format" })).toHaveText(/JV1/);

    // Track counts are numeric and ordered, not alphabetical — sorted as text,
    // "80" would come before "35".
    await page.getByRole("button", { name: "Track count" }).click();
    await settle(page);
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "35",
      "40",
      "80",
    ]);
  });
});
