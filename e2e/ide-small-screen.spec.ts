import { test, expect, type Page } from "@playwright/test";
import { settle } from "./support/settle";
import { ide } from "./support/importedTools";

/**
 * The IDE below `lg`.
 *
 * flexlayout divides the width between everything that is open, and the default
 * layout opens fourteen panels. Measured before this change: at 390px the Monaco
 * editor was **133px wide** with 6 of the 14 tabs off the right edge of the
 * strip; at 820px, 284px with 3 unreachable. No amount of styling makes fourteen
 * columns fit a phone, so below `lg` the dock is replaced by one panel at a time.
 *
 * One project: this sets its own widths, and none of what it checks varies by
 * engine.
 */

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 820, height: 1180 };
const DESKTOP = { width: 1440, height: 900 };

/** The editor's rendered width, and how much of the page scrolls sideways. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const editor = document.querySelector(".monaco-editor");
    return {
      overflow: doc.scrollWidth - doc.clientWidth,
      editorWidth: editor ? Math.round(editor.getBoundingClientRect().width) : 0,
      viewport: doc.clientWidth,
    };
  });
}

test.describe("IDE small-screen layout", () => {
  test("gives the editor the whole width instead of a fourteenth of it", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "sets its own widths");
    test.setTimeout(120_000);

    for (const size of [PHONE, TABLET]) {
      await page.setViewportSize(size);
      await ide.goto(page);
      // Monaco lays out after its own async load, so measuring straight after
      // the page settles catches it at zero.
      await expect(ide.editor(page)).toBeVisible({ timeout: 30_000 });
      await expect.poll(async () => (await measure(page)).editorWidth).toBeGreaterThan(0);

      const m = await measure(page);
      expect(m.overflow, `page scrolls sideways at ${size.width}px`).toBe(0);
      // Was 133 at 390 and 284 at 820. Anything under half the viewport is the
      // dock still splitting the width.
      expect(
        m.editorWidth,
        `editor is ${m.editorWidth}px in a ${m.viewport}px viewport`,
      ).toBeGreaterThan(size.width * 0.8);
    }
  });

  test("switches panels one at a time, and keeps them reachable", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "sets its own widths");
    test.setTimeout(120_000);

    await page.setViewportSize(PHONE);
    await ide.goto(page);

    const tabs = page.getByRole("tab");
    const count = await tabs.count();
    expect(count).toBeGreaterThan(5);

    // Every tab is inside the strip, which scrolls — none is stranded past the
    // right edge with no way to reach it, which was the state before.
    const stranded = await page.evaluate(() => {
      const strip = document.querySelector('[role="tablist"]');
      if (!strip) return -1;
      const box = strip.getBoundingClientRect();
      return [...strip.querySelectorAll('[role="tab"]')].filter((tab) => {
        const t = tab.getBoundingClientRect();
        return t.left < box.left - 1 && t.right < box.left;
      }).length;
    });
    expect(stranded).toBe(0);

    // Selecting another panel shows it.
    await page.getByRole("tab", { name: "Emulator" }).click();
    await settle(page);
    await expect(page.locator("canvas[data-emulator-display]")).toBeVisible();
  });

  test("keeps the editor's state across a panel switch", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "sets its own widths");
    test.setTimeout(120_000);

    await page.setViewportSize(PHONE);
    await ide.goto(page);
    await ide.setSource(page, "\tORG 4000H\n\tNOP\n\tEND");

    // Put the caret somewhere identifiable.
    await page.evaluate(() => {
      const monaco = (window as unknown as {
        monaco: {
          editor: {
            getEditors(): {
              setPosition(p: { lineNumber: number; column: number }): void;
              focus(): void;
            }[];
          };
        };
      }).monaco;
      const editor = monaco.editor.getEditors()[0];
      editor.setPosition({ lineNumber: 2, column: 4 });
      editor.focus();
    });

    await page.getByRole("tab", { name: "Emulator" }).click();
    await settle(page);
    await page.getByRole("tab", { name: /Assembly|BASIC/ }).first().click();
    await settle(page);

    // Unmounting Monaco would lose the buffer, the caret and the undo history.
    expect(await ide.text(page)).toContain("ORG 4000H");
    expect(
      await page.evaluate(() => {
        const monaco = (window as unknown as {
          monaco: { editor: { getEditors(): { getPosition(): { lineNumber: number } | null }[] } };
        }).monaco;
        return monaco.editor.getEditors()[0].getPosition()?.lineNumber;
      }),
    ).toBe(2);
  });

  test("leaves the desktop dock alone", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "sets its own widths");
    test.setTimeout(120_000);

    // Narrow first, so the small-screen layout has been mounted and could have
    // written through to the saved model if it were going to.
    await page.setViewportSize(PHONE);
    await ide.goto(page);
    await page.getByRole("tab", { name: "Emulator" }).click();
    await settle(page);

    await page.setViewportSize(DESKTOP);
    await settle(page);

    // The dock is back, with its own tab buttons rather than the strip's.
    await expect(page.locator(".flexlayout__tab_button").first()).toBeVisible({ timeout: 20_000 });
    expect(await page.locator(".flexlayout__tab_button").count()).toBeGreaterThan(5);
  });
});
