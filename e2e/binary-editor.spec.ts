/**
 * E2E tests for Binary ROM Editor
 *
 * Tests the hex editor functionality including:
 * - Page navigation and loading
 * - Hex display
 * - Basic interactions
 */

import { test, expect, type Page } from "@playwright/test";
import { createStoredBinaryDocument, openBinaryEditorWithBytes, rampBytes } from "./support/binaryEditor";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import { collectPageErrors } from "./support/pageErrors";
import { gotoSettled, reloadSettled } from "./support/settle";

// The editor opens its tips overlay on a first visit, a moment after the
// document. Its backdrop takes every click meant for the grid.
test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

/** The hex cell at `offset`. The ASCII column carries the same attribute and comes after it. */
function hexCell(page: Page, offset: number) {
  return page.getByTestId("hex-data-grid").locator(`[data-offset="${offset}"]`).first();
}

/**
 * Where the cursor is, read from the cell that is drawn as the cursor.
 *
 * The status bar says it in words, but only in the large-screen layout, and
 * these tests run at every width.
 */
async function cursorOffset(page: Page): Promise<number | null> {
  const offsets = await page
    .getByTestId("hex-data-grid")
    .locator("[data-offset]")
    .evaluateAll((cells) =>
      cells
        .filter((cell) => cell.classList.contains("bg-retro-cyan/40"))
        .map((cell) => Number(cell.getAttribute("data-offset"))),
    );
  const distinct = [...new Set(offsets)];
  return distinct.length === 1 ? distinct[0] : null;
}

test.describe("Binary ROM Editor - Landing Page", () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor");
  });

  test("page loads with correct title", async ({ page }) => {
    await expect(page).toHaveTitle(/Binary ROM Editor|RetroStack/i);
  });

  test("landing page displays main content", async ({ page }) => {
    // The page should have loaded and contain editor-related content
    const pageContent = await page.content();
    const hasContent =
      pageContent.toLowerCase().includes("binary") ||
      pageContent.toLowerCase().includes("rom") ||
      pageContent.toLowerCase().includes("editor") ||
      pageContent.toLowerCase().includes("hex");
    expect(hasContent).toBe(true);
  });

  test("drag and drop zone is visible", async ({ page }) => {
    // The drop zone should be visible
    await expect(page.getByText(/drag.*drop|drop.*file/i)).toBeVisible();
  });

  test("Open File button or area exists", async ({ page }) => {
    // Either a button or a clickable area to open files should exist
    const openButton = page.getByRole("button", { name: /Open|Browse|Select/i });
    const openLink = page.getByText(/Open|Browse|Select/i).first();

    const hasOpenButton = (await openButton.count()) > 0;
    const hasOpenText = (await openLink.count()) > 0;
    expect(hasOpenButton || hasOpenText).toBe(true);
  });

  test("feature cards are displayed", async ({ page }) => {
    // Check that feature descriptions are present
    const pageContent = await page.content();
    const hasHexFeature = pageContent.toLowerCase().includes("hex");
    const hasEditFeature = pageContent.toLowerCase().includes("edit");
    expect(hasHexFeature || hasEditFeature).toBe(true);
  });
});

test.describe("Binary ROM Editor - Opening a file", () => {
  // The picker offers .hex, and the editor showed the file's own text: 3A 30 34 ...
  test("opens an Intel HEX file as the bytes it describes", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor");

    await page.locator("input[type='file']").setInputFiles({
      name: "kernal.hex",
      mimeType: "text/plain",
      buffer: Buffer.from(":04000000DEADBEEFC4\n:00000001FF\n"),
    });

    await expect(hexCell(page, 0)).toHaveText("DE", { timeout: 30_000 });
    await expect(hexCell(page, 3)).toHaveText("EF");
    await expect(hexCell(page, 4)).toHaveCount(0);
  });
});

test.describe("Binary ROM Editor - A file opened from the library", () => {
  // It opens at /edit with no id. Saved, it still had none: a reload found an empty editor.
  test("has a URL of its own once it is saved, and is there after a reload", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor");
    await page.locator("input[type='file']").setInputFiles({
      name: "boot.rom",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([0xde, 0xad, 0xbe, 0xef]),
    });
    await expect(hexCell(page, 0)).toHaveText("DE", { timeout: 30_000 });
    expect(new URL(page.url()).searchParams.get("id")).toBeNull();

    await page.getByTestId("hex-data-grid").focus();
    await page.keyboard.press("Control+s");

    await expect(page).toHaveURL(/\/edit\/?\?id=[\w-]+$/, { timeout: 15_000 });
    await reloadSettled(page);
    await expect(hexCell(page, 0)).toHaveText("DE", { timeout: 30_000 });
    await expect(hexCell(page, 3)).toHaveText("EF");
    await expect(hexCell(page, 4)).toHaveCount(0);
  });
});

test.describe("Binary ROM Editor - Edit View", () => {
  test("edit page loads successfully", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor/edit");

    // Page should load without crashing
    await expect(page).toHaveURL(/edit/);
  });

  test("edit page shows empty state or file picker", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor/edit");

    // Should show either empty state or prompt to open file
    const pageContent = await page.content();
    const hasEmptyState =
      pageContent.toLowerCase().includes("no file") ||
      pageContent.toLowerCase().includes("no data") ||
      pageContent.toLowerCase().includes("open") ||
      pageContent.toLowerCase().includes("load");
    expect(hasEmptyState).toBe(true);
  });

  test("edit page shows status bar with offset", async ({ page, viewport }) => {
    // The status bar exists only in the large-screen editor layout; the
    // small-screen composition (below lg, 1024px) does not render one.
    test.skip(!viewport || viewport.width < 1024, "Status bar is large-screen only");

    await gotoSettled(page, "/tools/binary-rom-editor/edit");

    // Status bar should be present (shows offset)
    await expect(page.getByText(/Offset/i)).toBeVisible({ timeout: 5000 });
  });

  test("loads file from session storage and displays hex", async ({ page }) => {
    await openBinaryEditorWithBytes(page, rampBytes());

    // The bytes are 00 to FF in order, so each cell shows its own offset. The
    // page's HTML holds "00" somewhere whether or not a file loaded, which is
    // all this used to look for.
    await expect(hexCell(page, 0)).toHaveText("00");
    await expect(hexCell(page, 15)).toHaveText("0F");
    await expect(hexCell(page, 16)).toHaveText("10");
  });

  test("displays file size after loading", async ({ page }) => {
    await openBinaryEditorWithBytes(page, rampBytes());

    // The file-info panel reports the size once the document has loaded; a
    // one-shot read of page.content() raced that load.
    await expect(page.getByText(/256/).first()).toBeVisible();
  });

  test("clicking hex cell updates selection", async ({ page }) => {
    const errors = collectPageErrors(page);
    await openBinaryEditorWithBytes(page, rampBytes());

    // A document opens with the cursor on its first byte.
    await expect.poll(() => cursorOffset(page)).toBe(0);

    await hexCell(page, 5).click();

    await expect.poll(() => cursorOffset(page)).toBe(5);
    expect(errors).toEqual([]);
  });
});

test.describe("Binary ROM Editor - Keyboard Navigation", () => {
  /** Press `key` with the grid focused and wait for the cursor to land on `offset`. */
  async function pressAndExpect(page: Page, key: string, offset: number): Promise<void> {
    await page.keyboard.press(key);
    await expect.poll(() => cursorOffset(page), { message: `${key} moves the cursor to ${offset}` }).toBe(offset);
  }

  test("arrow keys navigate without errors", async ({ page }) => {
    const errors = collectPageErrors(page);
    await openBinaryEditorWithBytes(page, rampBytes());
    await page.getByTestId("hex-data-grid").focus();
    await expect.poll(() => cursorOffset(page)).toBe(0);

    // Sixteen bytes to a row: right and left step by one, down and up by a row.
    await pressAndExpect(page, "ArrowRight", 1);
    await pressAndExpect(page, "ArrowDown", 17);
    await pressAndExpect(page, "ArrowLeft", 16);
    await pressAndExpect(page, "ArrowUp", 0);
    // The first byte is as far as left and up go.
    await pressAndExpect(page, "ArrowLeft", 0);
    await pressAndExpect(page, "ArrowUp", 0);

    expect(errors).toEqual([]);
  });

  // Enter in a cell's editor also reached the grid, which opened the editor again on the
  // byte just left; and the editor took the focus with it, so the arrows did nothing after.
  test("edits a byte from the keyboard and goes on with the arrows", async ({ page }) => {
    const errors = collectPageErrors(page);
    await openBinaryEditorWithBytes(page, rampBytes());
    const grid = page.getByTestId("hex-data-grid");
    await grid.focus();
    await pressAndExpect(page, "ArrowRight", 1);

    await page.keyboard.press("Enter");
    await expect(grid.locator("input")).toBeFocused();
    await page.keyboard.type("A");
    await page.keyboard.press("Enter");

    await expect(hexCell(page, 1)).toHaveText("0A");
    await expect(grid.locator("input")).toHaveCount(0);
    await expect.poll(() => cursorOffset(page)).toBe(2);
    await expect(grid).toBeFocused();
    await pressAndExpect(page, "ArrowRight", 3);
    await pressAndExpect(page, "ArrowDown", 19);

    expect(errors).toEqual([]);
  });

  test("Go to Offset goes there on Enter", async ({ page }) => {
    const errors = collectPageErrors(page);
    await openBinaryEditorWithBytes(page, rampBytes());
    await page.getByTestId("hex-data-grid").focus();
    await expect.poll(() => cursorOffset(page)).toBe(0);

    await page.keyboard.press("Control+g");
    const dialog = page.getByRole("dialog", { name: "Go to offset" });
    await dialog.getByRole("textbox").fill("40");
    // The dialog was a form, and Enter in a form's field clicks its first button with no type: Cancel.
    await page.keyboard.press("Enter");

    await expect(dialog).toHaveCount(0);
    await expect.poll(() => cursorOffset(page)).toBe(0x40);
    expect(errors).toEqual([]);
  });

  test("Home and End keys work", async ({ page }) => {
    const errors = collectPageErrors(page);
    await openBinaryEditorWithBytes(page, rampBytes());

    // Start in the middle of the second row.
    await hexCell(page, 21).click();
    await page.getByTestId("hex-data-grid").focus();
    await expect.poll(() => cursorOffset(page)).toBe(21);

    // Home and End go to the ends of the row; with Ctrl, to the ends of the file.
    await pressAndExpect(page, "Home", 16);
    await pressAndExpect(page, "End", 31);
    await pressAndExpect(page, "Control+Home", 0);
    await pressAndExpect(page, "Control+End", 255);

    expect(errors).toEqual([]);
  });
});

test.describe("Binary ROM Editor - Scrolling", () => {
  /**
   * A file far taller than the viewport: 64 KiB at 16 bytes a row is 4,096
   * rows, of which the grid mounts only the visible window plus overscan. A
   * row from the middle of the file exists only if scrolling actually advances
   * the virtualiser, which is what this checks - jsdom has no layout, so the
   * unit tests can only fake the scroll.
   *
   */
  test("renders rows beyond the first screen after scrolling", async ({ page }) => {
    await openBinaryEditorWithBytes(page, rampBytes(64 * 1024), "scroll-fixture.bin");

    const grid = page.getByTestId("hex-data-grid");
    // Row 2,048 is nowhere near the first window.
    await expect(grid.locator('[data-offset="32768"]')).toHaveCount(0);

    await grid.evaluate((el) => {
      el.scrollTop = el.scrollHeight / 2;
    });

    // Halfway down puts row 2,048 at the top of the viewport.
    // The grid virtualises, so the row is rendered in response to the scroll
    // rather than already being there; under a loaded dev server that lands
    // outside the 5s assertion default.
    await expect(grid.locator('[data-offset="32768"]').first()).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("Binary ROM Editor - Mobile", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("landing page loads on mobile", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor");

    // Page should load without errors
    await expect(page).toHaveURL(/binary-rom-editor/);

    // Should have some content
    const pageContent = await page.content();
    expect(pageContent.length).toBeGreaterThan(1000);
  });

  test("edit page loads on mobile", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor/edit");

    // Page should load without errors
    await expect(page).toHaveURL(/edit/);
  });
});

test.describe("Binary ROM Editor - Export Page", () => {
  /*
   * The page drew its own shell, with 32px above its title where the site's
   * header is 56 to 72px tall and fixed: the back link and the title were
   * under it.
   */
  test("starts below the site's header, as a sub-page of the editor", async ({ page }) => {
    const id = await createStoredBinaryDocument(page, "Layout check");

    await gotoSettled(page, `/tools/binary-rom-editor/export/?id=${id}`);
    await expect(page.getByRole("heading", { name: "Export Format" })).toBeVisible({ timeout: 30_000 });

    const header = (await page.locator("header").first().boundingBox())!;
    const back = page.getByRole("link", { name: "Back to Editor" });
    const title = page.getByRole("heading", { level: 1, name: "Export Binary Data" });
    expect((await back.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
    await expect(back).toHaveAttribute("href", new RegExp(`/tools/binary-rom-editor/edit/?\\?id=${id}$`));
    await expect(page.getByText(/^Export "Layout check" \(4(\.0+)? KB\) in your preferred format$/)).toBeVisible();

    // And no wider than the screen: the preview's lines do not wrap, and held the
    // three cards 110px past the right edge of a phone.
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
});

