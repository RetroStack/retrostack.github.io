import { test, expect } from "@playwright/test";
import { gal } from "./support/importedTools";

/**
 * The GAL editor accepted an autocomplete suggestion when the user pressed Enter,
 * instead of breaking the line.
 *
 * Every equation in a `.pld` file ends in an identifier, so Monaco's suggest
 * widget was open essentially all the time. On the built-in 4-Bit Counter, which
 * declares pins `Clock` and `Clear`, typing `Q0.R = C` and pressing Enter turned
 * the line into `Q0.R = Clear` and inserted no newline at all: the editor
 * rewrote a finished expression and swallowed the keystroke.
 *
 * Measured before the fix: 48 lines in, 48 lines out, and the line read
 * `Q0.R = Clear`. After: 48 in, 49 out, and the line still reads `Q0.R = C`.
 */
test.describe("GAL editor", () => {
  test("Enter breaks the line instead of accepting a suggestion", async ({ page }) => {
    await gal.goto(page);
    await gal.loadExample(page, /4-Bit Counter/i);

    await gal.caretToEnd(page);
    await page.keyboard.type("Q0.R = C", { delay: 70 });

    // Precondition: without the widget up, this test would pass for the wrong
    // reason — it is the open suggestion that Enter used to steal.
    await expect
      .poll(() => gal.suggestOpen(page), { message: "suggest widget never opened" })
      .toBe(true);

    const before = await gal.text(page);
    await page.keyboard.press("Enter");

    await expect
      .poll(async () => (await gal.text(page)).split("\n").length)
      .toBe(before.split("\n").length + 1);

    const after = await gal.text(page);
    expect(after).toContain("Q0.R = C\n");
    expect(after).not.toContain("Q0.R = Clear");
    expect(after).not.toContain("Q0.R = Clock");
  });

  test("Tab still accepts a suggestion", async ({ page }) => {
    await gal.goto(page);
    await gal.loadExample(page, /4-Bit Counter/i);

    await gal.caretToEnd(page);
    await page.keyboard.type("Q0.R = Cle", { delay: 70 });
    await expect.poll(() => gal.suggestOpen(page)).toBe(true);

    await page.keyboard.press("Tab");

    // Completion still has to work — the fix moves it to Tab, it does not remove it.
    await expect.poll(async () => (await gal.text(page)).includes("Q0.R = Clear")).toBe(true);
  });
});
