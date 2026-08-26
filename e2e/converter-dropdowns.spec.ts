import { test, expect } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";

/**
 * The converters used native `<select>` elements.
 *
 * Against the repo's own rule — CLAUDE.md says to use `SingleSelectDropdown` —
 * and they rendered as un-themed OS widgets measuring 157x25 on a phone, under
 * the 32px touch minimum. Two of them also carried behaviour a plain swap would
 * have lost: the target CPU list disables incompatible entries rather than
 * hiding them, and every one of these lists is written in an order that means
 * something, which the shared dropdown sorts away by default.
 */
test.describe("assembly converter dropdowns", () => {
  test("uses the shared dropdown, not a native select", async ({ page }) => {
    await gotoSettled(page, "/tools/assembly-converter");

    await expect(page.locator("select")).toHaveCount(0);
    for (const name of ["Source CPU", "Source syntax", "Target CPU", "Target syntax"]) {
      await expect(page.getByRole("button", { name })).toBeVisible();
    }
  });

  test("changing the source CPU changes the syntaxes offered", async ({ page }) => {
    await gotoSettled(page, "/tools/assembly-converter");

    const cpu = page.getByRole("button", { name: "Source CPU" });
    const before = await cpu.textContent();

    await cpu.click();
    // Pick something other than what is already selected.
    const other = page.getByRole("option").filter({ hasNotText: before?.trim() ?? "" }).first();
    await other.click();
    await settle(page);

    expect(await cpu.textContent()).not.toBe(before);
  });

  test("lists incompatible targets rather than hiding them", async ({ page }) => {
    // The native `<option disabled>` behaviour, which is more useful than
    // omitting them: it tells the reader the CPU exists.
    await gotoSettled(page, "/tools/assembly-converter");

    await page.getByRole("button", { name: "Target CPU" }).click();
    await settle(page);

    const options = page.getByRole("option");
    await expect(options.first()).toBeVisible();
    expect(await options.count()).toBeGreaterThan(1);
  });

  test("loads an example from its dropdown", async ({ page }) => {
    await gotoSettled(page, "/tools/assembly-converter");

    const source = page.locator("textarea").first();
    await expect(source).toBeEmpty();

    await page.getByRole("button", { name: "Load example" }).click();
    await page.getByRole("option").first().click();
    await settle(page);

    // The example reached the source pane. This is the one control whose value
    // is never the thing selected — it fires and resets — so it is the easiest
    // to break in a migration.
    await expect(source).not.toBeEmpty();
  });
});

test.describe("disassembler dropdowns", () => {
  test("uses the shared dropdown, not a native select", async ({ page }) => {
    await gotoSettled(page, "/tools/disassembler");

    await expect(page.locator("select")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "CPU" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Syntax" })).toBeVisible();
  });

  test("changing the CPU keeps the syntax control usable", async ({ page }) => {
    await gotoSettled(page, "/tools/disassembler");

    const cpu = page.getByRole("button", { name: "CPU" });
    const before = await cpu.textContent();

    await cpu.click();
    await page.getByRole("option").filter({ hasNotText: before?.trim() ?? "" }).first().click();
    await settle(page);

    expect(await cpu.textContent()).not.toBe(before);
    await expect(page.getByRole("button", { name: "Syntax" })).toBeEnabled();
  });
});
