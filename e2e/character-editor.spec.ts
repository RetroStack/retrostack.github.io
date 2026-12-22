import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, reloadSettled } from "./support/settle";
import {
  canvasPixels,
  editorCanvas,
  libraryEditButtons,
  openFirstCharacterSet,
  waitForLibrary,
} from "./support/characterEditor";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";

/**
 * E2E tests for the Character ROM Editor
 *
 * Tests cover:
 * 1. Page loading and initial state
 * 2. Character navigation and selection
 * 3. Keyboard navigation
 * 4. Pixel editing operations
 * 5. Transform operations (rotate, flip, invert)
 * 6. Undo/Redo functionality
 */

// The editor opens its tips overlay and onboarding tour on a first visit; the
// overlay's backdrop intercepts every click below it.
test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

/** Click the editor canvas at a fraction of its width and height, which toggles the pixel there. */
async function clickCanvas(page: Page, xFraction: number, yFraction: number): Promise<void> {
  const canvas = editorCanvas(page);
  const box = await canvas.boundingBox();
  expect(box, "the editor canvas is laid out").not.toBeNull();
  await canvas.click({ position: { x: box!.width * xFraction, y: box!.height * yFraction } });
}

test.describe("Character Editor - Library Page", () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/character-rom-editor");
  });

  test("loads the library page", async ({ page }) => {
    await expect(page).toHaveTitle(/Character ROM Editor/i);

    // Should show the library header
    await expect(page.getByRole("heading", { name: /character/i }).first()).toBeVisible();
  });

  test("displays character set cards", async ({ page }) => {
    // A card's Edit action means a set has loaded
    await waitForLibrary(page);
  });

  test("can navigate to edit page from library", async ({ page }) => {
    await waitForLibrary(page);
    await libraryEditButtons(page).first().click();

    // Should navigate to edit page (the site is exported with trailing slashes)
    await expect(page).toHaveURL(/\/edit\/?\?id=/, { timeout: 5000 });
  });
});

test.describe("Character Editor - Links made before sets were files", () => {
  test("opens a bundled set by the id it always had, and moves the address on to its file", async ({ page }) => {
    // What a bookmark made on the published site looks like: the set named by
    // its key in the bundle, opened cold. Sets are files now and have ids of
    // their own, and this used to answer "Character set not found".
    await gotoSettled(page, "/tools/character-rom-editor/edit?id=apple-i-chargen");

    await expect(page.getByText("Apple I", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Character set not found")).toHaveCount(0);
    // Autosave and snapshots are keyed on the address, so it has to name the file.
    await expect(page).toHaveURL(/\/edit\/?\?id=[0-9a-f]{8}-[0-9a-f-]{27}$/);
  });
});

test.describe("Character Editor - Library Pagination", () => {
  // The library ships with over a hundred bundled sets, so it always has
  // several pages. These tests used to wrap everything in
  // `if (await control.isVisible({ timeout }))` - and `isVisible` does not
  // wait, so a control that rendered a moment late, or not at all, skipped
  // every assertion and the test passed.
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/character-rom-editor");
    await waitForLibrary(page);
  });

  const pageSizeDropdown = (page: Page) => page.getByRole("button", { name: "Items per page" });
  const pageIndicator = (page: Page) => page.getByText(/^\d+\s*\/\s*\d+$/);
  const option = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

  /** "3 / 6" as [3, 6]. */
  async function readPages(page: Page): Promise<[number, number]> {
    const match = /^(\d+)\s*\/\s*(\d+)$/.exec((await pageIndicator(page).textContent()) ?? "");
    expect(match, "the page indicator reads as current / total").not.toBeNull();
    return [Number(match![1]), Number(match![2])];
  }

  /** The "117 character sets" line, as a number. */
  async function readTotal(page: Page): Promise<number> {
    const text = await page.getByText(/^\d+ character sets?$/).textContent();
    return Number.parseInt(text ?? "", 10);
  }

  test("displays pagination controls when there are enough items", async ({ page }) => {
    await expect(page.getByText("Show:")).toBeVisible();
    await expect(pageSizeDropdown(page)).toBeVisible();

    const [current, total] = await readPages(page);
    expect(current).toBe(1);
    expect(total).toBeGreaterThan(1);
  });

  test("page size dropdown contains expected options", async ({ page }) => {
    await pageSizeDropdown(page).click();

    for (const size of ["20", "50", "100", "All"]) {
      await expect(option(page, size)).toBeVisible();
    }
  });

  test("changing page size updates displayed items", async ({ page }) => {
    const total = await readTotal(page);
    expect(total).toBeGreaterThan(20);
    // The default page holds twenty.
    await expect(libraryEditButtons(page)).toHaveCount(20);

    await pageSizeDropdown(page).click();
    await option(page, "All").click();

    await expect(libraryEditButtons(page)).toHaveCount(total);
  });

  test("page navigation buttons work correctly", async ({ page }) => {
    const [, total] = await readPages(page);
    const next = page.getByRole("button", { name: "Next page" });
    const previous = page.getByRole("button", { name: "Previous page" });

    // Nothing comes before the first page.
    await expect(previous).toBeDisabled();

    await next.click();
    await expect(pageIndicator(page)).toHaveText(new RegExp(`^2\\s*/\\s*${total}$`));

    await previous.click();
    await expect(pageIndicator(page)).toHaveText(new RegExp(`^1\\s*/\\s*${total}$`));
  });

  test("first and last page buttons work", async ({ page }) => {
    const [, total] = await readPages(page);

    await page.getByRole("button", { name: "Last page" }).click();
    await expect(pageIndicator(page)).toHaveText(new RegExp(`^${total}\\s*/\\s*${total}$`));
    // Nothing comes after the last page.
    await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();

    await page.getByRole("button", { name: "First page" }).click();
    await expect(pageIndicator(page)).toHaveText(new RegExp(`^1\\s*/\\s*${total}$`));
  });

  test("filters still show correct total count with pagination", async ({ page }) => {
    const total = await readTotal(page);

    const searchInput = page.getByPlaceholder(/Search/);
    await searchInput.fill("Commodore");

    // The count line names both numbers once a filter hides some of the sets.
    const filtered = page.getByText(/^Showing \d+ of \d+ character sets$/);
    await expect(filtered).toBeVisible();
    const [, shown, of] = /^Showing (\d+) of (\d+)/.exec((await filtered.textContent()) ?? "") ?? [];
    expect(Number(of)).toBe(total);
    expect(Number(shown)).toBeGreaterThan(0);
    expect(Number(shown)).toBeLessThan(total);

    await searchInput.clear();
    await expect(page.getByText(new RegExp(`^${total} character sets$`))).toBeVisible();
  });

  test("page resets to 1 when filters change", async ({ page }) => {
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(pageIndicator(page)).toHaveText(/^2\s*\//);

    // "characters" is in most of the bundled names, so the filtered list still
    // has several pages and the indicator stays on screen to be read.
    await page.getByPlaceholder(/Search/).fill("characters");

    await expect(pageIndicator(page)).toHaveText(/^1\s*\//);
  });

  test("selecting 'All' hides page navigation but shows page size selector", async ({ page }) => {
    await pageSizeDropdown(page).click();
    await option(page, "All").click();

    // One page holds everything, so there is nothing to step through.
    await expect(pageIndicator(page)).toHaveCount(0);
    await expect(pageSizeDropdown(page)).toBeVisible();
  });

  test("page size preference persists after page reload", async ({ page }) => {
    await pageSizeDropdown(page).click();
    await option(page, "50").click();
    await expect(libraryEditButtons(page)).toHaveCount(50);

    await reloadSettled(page);

    await expect(pageSizeDropdown(page)).toContainText("50", { timeout: 30_000 });
    await expect(libraryEditButtons(page)).toHaveCount(50, { timeout: 30_000 });
  });
});

test.describe("Character Editor - Edit Page", () => {
  test.beforeEach(async ({ page }) => {
    await openFirstCharacterSet(page);
  });

  test("loads editor page with all main components", async ({ page }) => {
    // Verify the page loaded correctly
    await expect(page).toHaveURL(/\/edit\/?\?id=/);

    // Main layout should be visible
    // Header with character set name
    const header = page.locator("header, [class*='header'], [class*='Header']").first();
    await expect(header).toBeVisible();

    // Editor canvas area should be visible
    const canvasArea = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvasArea).toBeVisible({ timeout: 5000 });
  });

  test("displays toolbar with action buttons", async ({ page }) => {
    // Toolbar should have common actions
    // Look for toolbar buttons by their labels or roles
    const toolbar = page.locator('[class*="toolbar"], [class*="Toolbar"], [role="toolbar"]').first();

    // If no explicit toolbar, look for button groups
    const saveButton = page.getByRole("button", { name: /save/i }).first();
    const undoButton = page.getByRole("button", { name: /undo/i }).first();
    const helpButton = page.getByRole("button", { name: /help/i }).first();

    // At least one of these should be visible
    const toolbarOrButtons = await Promise.all([
      toolbar.isVisible().catch(() => false),
      saveButton.isVisible().catch(() => false),
      undoButton.isVisible().catch(() => false),
      helpButton.isVisible().catch(() => false),
    ]);

    expect(toolbarOrButtons.some((v) => v)).toBeTruthy();
  });

  test("displays character grid in sidebar", async ({ page }) => {
    // The sidebar should show a grid of characters
    const characterGrid = page.locator('[role="listbox"][aria-label*="haracter"]').first();

    // Or look for the sidebar component
    const sidebar = page.locator('[class*="sidebar"], [class*="Sidebar"]').first();

    // Try to find either the grid or sidebar
    const gridVisible = await characterGrid.isVisible().catch(() => false);
    const sidebarVisible = await sidebar.isVisible().catch(() => false);

    // At least sidebar or grid should exist
    expect(gridVisible || sidebarVisible).toBeTruthy();
  });

  test("shows editor canvas with pixel grid", async ({ page }) => {
    // The main editor canvas should be visible. Scope to the editor canvas
    // container: the sidebar renders small thumbnail canvases first in the
    // DOM, so a bare canvas locator picks up a 26px preview instead.
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 5000 });

    // Canvas should have reasonable dimensions
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(50);
    expect(box!.height).toBeGreaterThan(50);
  });
});

test.describe("Character Editor - Character Navigation", () => {
  test.beforeEach(async ({ page, viewport }) => {
    // The character grid sidebar moves into a bottom sheet below lg
    // (1024px); driving it there is a small-screen pass of its own.
    test.skip(!viewport || viewport.width < 1024, "Sidebar grid is large-screen only");
    await openFirstCharacterSet(page);
  });

  test("clicking character in grid changes selection", async ({ page }) => {
    const first = page.locator('[data-grid-index="0"]');
    const second = page.locator('[data-grid-index="1"]');
    // The editor opens on the first character.
    await expect(first).toHaveAttribute("aria-selected", "true");

    await second.click();

    await expect(second).toHaveAttribute("aria-selected", "true");
    await expect(first).toHaveAttribute("aria-selected", "false");
  });

  test("selected character is visually highlighted", async ({ page }) => {
    // Find the selected character (should have ring styling or aria-selected)
    const selectedItem = page.locator('[aria-selected="true"], [class*="ring-retro-cyan"]').first();

    await expect(selectedItem).toBeVisible({ timeout: 5000 });
  });

  test("navigation updates character index display", async ({ page }) => {
    // The header names the character being edited: "Char 0/64".
    await expect(page.getByText(/^Char 0\/\d+$/)).toBeVisible();

    await page.locator('[data-grid-index="1"]').click();

    await expect(page.getByText(/^Char 1\/\d+$/)).toBeVisible();
  });
});

test.describe("Character Editor - Keyboard Navigation", () => {
  test.beforeEach(async ({ page, viewport }) => {
    // Keyboard navigation drives the sidebar grid, which moves into a
    // bottom sheet below lg (1024px).
    test.skip(!viewport || viewport.width < 1024, "Sidebar grid is large-screen only");
    await openFirstCharacterSet(page);
  });

  test("arrow keys navigate between characters", async ({ page }) => {
    // The sidebar's key handler is a React onKeyDown on its container, so
    // focus must sit inside it. Click the first tile and focus it
    // explicitly - WebKit does not focus buttons on click.
    const firstTile = page.locator('[data-grid-index="0"]');
    await firstTile.click();
    await firstTile.focus();
    await expect(firstTile).toHaveAttribute("aria-selected", "true");

    // Arrow right moves the selection to the next character
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('[data-grid-index="1"]')).toHaveAttribute("aria-selected", "true");

    // Arrow left moves it back
    await page.keyboard.press("ArrowLeft");
    await expect(firstTile).toHaveAttribute("aria-selected", "true");
  });

  test("keyboard shortcuts for undo work", async ({ page }) => {
    const original = await canvasPixels(page);
    await clickCanvas(page, 1 / 2, 1 / 2);
    await expect.poll(() => canvasPixels(page)).not.toBe(original);

    await page.keyboard.press("Control+z");

    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("Help shortcut opens help modal", async ({ page }) => {
    // A real keyboard reports "?" with Shift held; "Shift+/" would report "/".
    await page.keyboard.press("Shift+?");

    // Help modal should appear
    const helpModal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"]').first();
    await expect(helpModal).toBeVisible({ timeout: 3000 });
  });
});

test.describe("Character Editor - Pixel Editing", () => {
  test.beforeEach(async ({ page }) => {
    await openFirstCharacterSet(page);
  });

  test("clicking on canvas pixel toggles it", async ({ page }) => {
    const original = await canvasPixels(page);

    await clickCanvas(page, 1 / 3, 1 / 3);
    await expect.poll(() => canvasPixels(page)).not.toBe(original);

    // The same pixel again puts it back.
    await clickCanvas(page, 1 / 3, 1 / 3);
    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("drag painting works on canvas", async ({ page }) => {
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 5000 });

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Perform a drag operation across the canvas
    const startX = box!.x + box!.width / 4;
    const startY = box!.y + box!.height / 4;
    const endX = box!.x + (box!.width * 3) / 4;
    const endY = box!.y + (box!.height * 3) / 4;

    const original = await canvasPixels(page);

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 10 });
    await page.mouse.up();

    // A stroke across the diagonal changes more than the one pixel a click does.
    const afterStroke = await canvasPixels(page);
    expect(afterStroke).not.toBe(original);
    await page.keyboard.press("Control+z");
    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("canvas shows crosshair cursor for interactive mode", async ({ page }) => {
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 5000 });

    // Canvas should have crosshair cursor class
    const cursorClass = await canvas.getAttribute("class");
    expect(cursorClass).toContain("cursor-crosshair");
  });
});

test.describe("Character Editor - Transform Operations", () => {
  test.beforeEach(async ({ page, viewport }) => {
    // The transform toolbar sits in the large-screen layout; below lg it
    // lives behind a bottom-sheet panel.
    test.skip(!viewport || viewport.width < 1024, "Transform toolbar is large-screen only");
    await openFirstCharacterSet(page);
  });

  test("rotate buttons are visible in toolbar", async ({ page }) => {
    const toolbar = page.getByTestId("transform-toolbar");
    await expect(toolbar.getByRole("button", { name: "Rotate Left", exact: true })).toBeVisible();
    await expect(toolbar.getByRole("button", { name: "Rotate Right", exact: true })).toBeVisible();
  });

  test("flip horizontal button is functional", async ({ page }) => {
    const flip = page.getByRole("button", { name: "Flip Horizontal", exact: true });
    const original = await canvasPixels(page);

    await flip.click();
    await expect.poll(() => canvasPixels(page)).not.toBe(original);

    // A mirror image mirrored is the character again.
    await flip.click();
    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("invert button toggles all pixels", async ({ page }) => {
    const invert = page.getByRole("button", { name: "Invert Colors", exact: true });
    const original = await canvasPixels(page);

    await invert.click();
    await expect.poll(() => canvasPixels(page)).not.toBe(original);

    await invert.click();
    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("shift buttons move character content", async ({ page }) => {
    const original = await canvasPixels(page);

    await page.getByRole("button", { name: "Shift Up", exact: true }).click();
    const shifted = await canvasPixels(page);
    expect(shifted).not.toBe(original);

    // Up then down is where it started: rows wrap rather than fall off.
    await page.getByRole("button", { name: "Shift Down", exact: true }).click();
    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("keyboard shortcut R rotates character", async ({ page }) => {
    const original = await canvasPixels(page);

    await page.keyboard.press("r");
    const quarterTurn = await canvasPixels(page);
    expect(quarterTurn).not.toBe(original);

    // Four quarter turns make a full one.
    for (let turn = 0; turn < 3; turn += 1) await page.keyboard.press("r");
    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("keyboard shortcut I inverts character", async ({ page }) => {
    const original = await canvasPixels(page);

    await page.keyboard.press("i");
    await expect.poll(() => canvasPixels(page)).not.toBe(original);

    await page.keyboard.press("i");
    await expect.poll(() => canvasPixels(page)).toBe(original);
  });
});

test.describe("Character Editor - Undo/Redo", () => {
  test.beforeEach(async ({ page }) => {
    await openFirstCharacterSet(page);
  });

  test("undo button is visible", async ({ page }) => {
    const undoBtn = page.getByRole("button", { name: /undo/i }).first();
    await expect(undoBtn).toBeVisible({ timeout: 5000 });
  });

  test("redo button is visible", async ({ page }) => {
    const redoBtn = page.getByRole("button", { name: /redo/i }).first();
    await expect(redoBtn).toBeVisible({ timeout: 5000 });
  });

  test("Ctrl+Z undoes last change", async ({ page }) => {
    const original = await canvasPixels(page);
    await clickCanvas(page, 1 / 2, 1 / 2);
    await expect.poll(() => canvasPixels(page)).not.toBe(original);

    await page.keyboard.press("Control+z");

    await expect.poll(() => canvasPixels(page)).toBe(original);
  });

  test("Ctrl+Y redoes undone change", async ({ page }) => {
    const original = await canvasPixels(page);
    await clickCanvas(page, 1 / 2, 1 / 2);
    await expect.poll(() => canvasPixels(page)).not.toBe(original);
    const edited = await canvasPixels(page);

    await page.keyboard.press("Control+z");
    await expect.poll(() => canvasPixels(page)).toBe(original);

    await page.keyboard.press("Control+y");
    await expect.poll(() => canvasPixels(page)).toBe(edited);
  });

  test("Ctrl+Shift+Z also redoes (alternative)", async ({ page }) => {
    const original = await canvasPixels(page);
    await clickCanvas(page, 1 / 2, 1 / 2);
    await expect.poll(() => canvasPixels(page)).not.toBe(original);
    const edited = await canvasPixels(page);

    await page.keyboard.press("Control+z");
    await expect.poll(() => canvasPixels(page)).toBe(original);

    await page.keyboard.press("Control+Shift+z");
    await expect.poll(() => canvasPixels(page)).toBe(edited);
  });

  test("multiple undo/redo operations work correctly", async ({ page }) => {
    // Three edits, and what the canvas showed after each.
    const states = [await canvasPixels(page)];
    for (const at of [1 / 3, 1 / 2, 2 / 3]) {
      await clickCanvas(page, at, at);
      await expect.poll(() => canvasPixels(page)).not.toBe(states[states.length - 1]);
      states.push(await canvasPixels(page));
    }

    // Undo walks back through them one at a time...
    for (const expected of [states[2], states[1], states[0]]) {
      await page.keyboard.press("Control+z");
      await expect.poll(() => canvasPixels(page)).toBe(expected);
    }

    // ...and one redo brings back the first edit only.
    await page.keyboard.press("Control+y");
    await expect.poll(() => canvasPixels(page)).toBe(states[1]);
  });
});

test.describe("Character Editor - Shortcuts behind a dialog", () => {
  test.beforeEach(async ({ page, viewport }) => {
    test.skip(!viewport || viewport.width < 1024, "Keyboard shortcuts; large-screen layout");
    await openFirstCharacterSet(page);
  });

  test("the ASCII map keeps the editor's keys off the character behind it, and closes on M", async ({ page }) => {
    const original = await canvasPixels(page);

    await page.keyboard.press("m");
    const map = page.getByRole("dialog", { name: "Character Map" });
    await expect(map).toBeVisible();

    // R rotated and I inverted the character under the map, and E left for the
    // export wizard, while the map was all that could be seen.
    const editing = page.url();
    await page.keyboard.press("r");
    await page.keyboard.press("i");
    await page.keyboard.press("e");
    await expect(map).toBeVisible();
    expect(page.url()).toBe(editing);

    // "Press M to toggle", its footer says.
    await page.keyboard.press("m");
    await expect(map).toHaveCount(0);
    expect(await canvasPixels(page)).toBe(original);
    await expect(page.getByRole("button", { name: "Undo", exact: true }).first()).toBeDisabled();

    // With the map gone the same key edits again.
    await page.keyboard.press("i");
    await expect.poll(() => canvasPixels(page)).not.toBe(original);
  });
});

test.describe("Character Editor - Reordering by keyboard", () => {
  // Escape with a character in hand puts the character back. The dialog used to take the
  // same key and close, and every move made since it opened was lost with it.
  test("Escape during a drag cancels the move and leaves the dialog open", async ({ page }) => {
    await openFirstCharacterSet(page);
    await page.keyboard.press("o");
    const dialog = page.getByRole("dialog", { name: "Reorder Characters" });
    await expect(dialog).toBeVisible();

    const first = dialog.locator('[title="Character 0"]');
    await first.focus();
    await page.keyboard.press("Space");
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");

    await expect(first).not.toHaveAttribute("aria-pressed", "true");
    await expect(dialog).toBeVisible();
    // Nothing moved, so there is nothing to apply.
    await expect(dialog.getByRole("button", { name: "Apply" })).toBeDisabled();

    // With no character in hand, Escape closes the dialog as it always did.
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });
});

test.describe("Character Editor - Leaving with unsaved changes", () => {
  test.beforeEach(async ({ page }) => {
    await openFirstCharacterSet(page);
  });

  test("Export asks first, because the export is made from the saved set", async ({ page, viewport }) => {
    // The E shortcut is a keyboard's; the phone projects have none.
    test.skip(!viewport || viewport.width < 1024, "Keyboard shortcut; large-screen layout");
    const editing = page.url();
    const original = await canvasPixels(page);
    await clickCanvas(page, 1 / 2, 1 / 2);
    await expect.poll(() => canvasPixels(page)).not.toBe(original);
    const edited = await canvasPixels(page);

    // It used to leave for the export wizard at once, which reads the library:
    // the exported file lacked everything drawn since the last save.
    await page.keyboard.press("e");

    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByText("Unsaved Changes")).toBeVisible();
    expect(page.url()).toBe(editing);

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(page.url()).toBe(editing);
    expect(await canvasPixels(page)).toBe(edited);
  });
});

test.describe("Character Editor - Back on a small screen", () => {
  test("asks before leaving a set with unsaved changes", async ({ page, viewport }) => {
    // Under 1024px the editor has one way out, the compact header's Back, and
    // it left without a word: the question was only ever given to the large
    // header.
    test.skip(!viewport || viewport.width >= 1024, "The small-screen layout");
    await openFirstCharacterSet(page);
    const editing = page.url();
    const original = await canvasPixels(page);
    await clickCanvas(page, 1 / 2, 1 / 2);
    await expect.poll(() => canvasPixels(page)).not.toBe(original);

    await page.getByRole("button", { name: "Go back" }).click();

    const question = page.getByRole("alertdialog");
    await expect(question).toBeVisible();
    expect(page.url()).toBe(editing);

    await question.getByRole("button", { name: "Stay" }).click();
    await expect(question).toHaveCount(0);
    expect(page.url()).toBe(editing);

    await page.getByRole("button", { name: "Go back" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
    await expect(page).toHaveURL(/\/tools\/character-rom-editor\/?$/);
  });
});

test.describe("Character Editor - Mobile/Touch Support", () => {
  test("touch targets are adequately sized on mobile", async ({ page, isMobile, viewport }) => {
    // At 1024px and up the editor renders its large-screen layout with
    // compact desktop toolbar buttons, so the touch minimum only applies
    // to the small-screen layout.
    test.skip(!isMobile || !viewport || viewport.width >= 1024, "Mobile only test");

    await openFirstCharacterSet(page);

    // The first buttons on screen: the site header's and the editor toolbar's.
    // 44px is the ideal for touch and 32px the floor this holds them to.
    const buttons = page.locator("button:visible");
    await expect(buttons.first()).toBeVisible();
    const sizes = await buttons.evaluateAll((elements) =>
      elements.slice(0, 5).map((element) => {
        const { width, height } = element.getBoundingClientRect();
        return { label: element.getAttribute("aria-label") ?? element.textContent ?? "", width, height };
      }),
    );

    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) {
      expect(size.width, `"${size.label}" is wide enough to touch`).toBeGreaterThanOrEqual(32);
      expect(size.height, `"${size.label}" is tall enough to touch`).toBeGreaterThanOrEqual(32);
    }
  });

  test("canvas is touch-enabled", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Mobile only test");

    await openFirstCharacterSet(page);

    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible();

    // Canvas should have touch-action set
    const touchAction = await canvas.evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toBe("none");
  });
});

test.describe("Character Editor - Responsive Layout", () => {
  test("layout adapts to viewport size", async ({ page, viewport }) => {
    await openFirstCharacterSet(page);

    // The editor switches to its small-screen layout below lg (1024px),
    // where the sidebar moves into a bottom sheet.
    if (viewport && viewport.width >= 1024) {
      await expect(page.getByTestId("editor-sidebar")).toBeVisible();
    } else {
      const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
      await expect(canvas).toBeVisible();
    }
  });

  test("canvas remains interactive at all sizes", async ({ page }) => {
    await openFirstCharacterSet(page);

    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 5000 });

    // Canvas should be clickable regardless of viewport
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });
});
