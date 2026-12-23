import { test, expect } from "@playwright/test";
import { gal } from "./support/importedTools";
import { chromiumOnly } from "./support/projects";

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
/**
 * Put `Q0.R = ` at the end of the buffer, then type the tail for real.
 *
 * Only the last keystrokes need to be real: what is under test is what the
 * *next* key does while the suggest widget is open. Typing all eight characters
 * dropped one on a loaded machine — `Q0.R = C` arrived as `Q.R = C` — and the
 * test then failed as though Enter had accepted a suggestion when nothing of
 * the sort had happened.
 */
async function typeAfterPrefix(page: import("@playwright/test").Page, tail: string) {
  const body = await gal.text(page);
  await gal.setSource(page, `${body}\nQ0.R = `);
  await gal.caretToEnd(page);
  await page.keyboard.type(tail, { delay: 70 });
  await expect
    .poll(() => gal.text(page), { message: "the typed characters did not land" })
    .toContain(`Q0.R = ${tail}`);
}

/**
 * Poll for the widget's current suggestion, re-triggering it every iteration.
 *
 * The trigger is one-shot. Fire it once before Monaco is ready — which is what
 * a loaded machine does — and nothing opens, so a poll that only *reads* waits
 * out its whole timeout against a widget that will never appear. That is
 * exactly how these two tests failed on ten of eleven projects while passing
 * alone. Re-triggering each time is what makes them converge.
 */
function offeredSuggestion(page: import("@playwright/test").Page) {
  return async () => {
    await gal.triggerSuggest(page);
    return gal.suggestSelection(page);
  };
}

/**
 * One project for both keyboard tests.
 *
 * What they assert is a Monaco option — `acceptSuggestionOnEnter: 'off'` in
 * `CodeEditor.tsx:133` — read out of a bundle that is byte-identical on every
 * engine, and the keys are handled by Monaco rather than by the browser. Seven
 * of the eleven projects are touch devices with no physical Enter or Tab key at
 * all, so the assertion is not merely redundant there, it is meaningless.
 *
 * They are also the most timing-sensitive pair in the suite: the suggest widget
 * has to be open with a row selected before the key under test is pressed, and
 * across five full runs these two produced more noise than the rest of the
 * suite combined while passing every time they were run on their own. The same
 * reasoning is already applied in fifteen other spec files here.
 */
test.describe("GAL editor", () => {
  test("Enter breaks the line instead of accepting a suggestion", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "a Monaco option; one engine settles it");

    await gal.goto(page);
    await gal.loadExample(page, /4-Bit Counter/i);

    await typeAfterPrefix(page, "C");

    // Precondition: without the widget up, this test would pass for the wrong
    // reason — it is the open suggestion that Enter used to steal.
    await expect
      .poll(offeredSuggestion(page), { message: "no suggestion was offered" })
      .not.toBeNull();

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

  test("Tab still accepts a suggestion", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "a Monaco option; one engine settles it");

    await gal.goto(page);
    await gal.loadExample(page, /4-Bit Counter/i);

    await typeAfterPrefix(page, "Cle");
    // The exact suggestion, not merely that one exists: it is the thing Tab is
    // then asserted to have inserted.
    await expect
      .poll(offeredSuggestion(page), { message: "'Clear' was never offered" })
      .toBe("Clear");

    await page.keyboard.press("Tab");

    // Completion still has to work — the fix moves it to Tab, it does not remove it.
    await expect.poll(async () => (await gal.text(page)).includes("Q0.R = Clear")).toBe(true);
  });
});

const MINIMAL_PLD = [
  "GAL16V8",
  "FIXTURE",
  "",
  "A B C D E F G H I GND",
  "J K L M N O P Q Y VCC",
  "",
  "Y = A * B",
  "",
].join("\n");

/**
 * The tool had no memory and no way in. Reloading silently replaced whatever the
 * user had written with the first built-in example — nothing was ever written to
 * localStorage — and there were zero file inputs on the route, so a `.pld` on
 * disk could only be pasted. Export existed, which made the round trip one-way.
 */
test.describe("GAL source persistence", () => {
  test("restores the source after a reload", async ({ page }) => {
    await gal.goto(page);
    await gal.setSource(page, MINIMAL_PLD.replace("FIXTURE", "PERSISTED"));

    await page.reload();
    await expect(gal.editor(page)).toBeVisible();

    await expect.poll(async () => (await gal.text(page)).includes("PERSISTED")).toBe(true);
  });

  test("opens a .pld file", async ({ page }) => {
    await gal.goto(page);

    await page.locator('input[type="file"]').setInputFiles({
      name: "fixture.pld",
      mimeType: "text/plain",
      buffer: Buffer.from(MINIMAL_PLD.replace("FIXTURE", "OPENED")),
    });

    await expect.poll(async () => (await gal.text(page)).includes("OPENED")).toBe(true);
    await gal.waitForCompile(page);
    // A file that opens but does not compile would be a half-working import.
    await expect(gal.tabStrip(page).getByText("Compiled")).toBeVisible();
  });
});
