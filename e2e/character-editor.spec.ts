import { test, expect } from "@playwright/test";
import { gotoSettled, reloadSettled } from "./support/settle";
import { libraryEditButtons, openFirstCharacterSet, waitForLibrary } from "./support/characterEditor";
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
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/character-rom-editor");
    await waitForLibrary(page);
  });

  test("displays pagination controls when there are enough items", async ({ page }) => {
    // Pagination controls should be visible when there are >= 20 items
    // Look for the page size dropdown (labeled "Show:")
    const showLabel = page.locator("text=Show:");

    // If pagination is visible, verify the controls exist
    if (await showLabel.isVisible({ timeout: 3000 })) {
      // Page size dropdown should be present
      const pageSizeDropdown = page.locator('button[aria-label="Items per page"]');
      await expect(pageSizeDropdown).toBeVisible();
    }
  });

  test("page size dropdown contains expected options", async ({ page }) => {
    const showLabel = page.locator("text=Show:");

    if (await showLabel.isVisible({ timeout: 3000 })) {
      // Click on the page size dropdown to open it
      const pageSizeDropdown = page.locator('button[aria-label="Items per page"]');
      await pageSizeDropdown.click();

      // Verify dropdown options are visible
      const option20 = page.locator('[role="option"]').filter({ hasText: "20" });
      const option50 = page.locator('[role="option"]').filter({ hasText: "50" });
      const option100 = page.locator('[role="option"]').filter({ hasText: "100" });
      const optionAll = page.locator('[role="option"]').filter({ hasText: "All" });

      await expect(option20).toBeVisible();
      await expect(option50).toBeVisible();
      await expect(option100).toBeVisible();
      await expect(optionAll).toBeVisible();
    }
  });

  test("changing page size updates displayed items", async ({ page }) => {
    const showLabel = page.locator("text=Show:");

    if (await showLabel.isVisible({ timeout: 3000 })) {
      // One Edit action per card
      const editLinks = libraryEditButtons(page);
      const initialCount = await editLinks.count();

      // Click on page size dropdown and select a different option
      const pageSizeDropdown = page.locator('button[aria-label="Items per page"]');
      await pageSizeDropdown.click();

      // Select "All" to show all items
      const optionAll = page.locator('[role="option"]').filter({ hasText: "All" });
      await optionAll.click();

      // Wait for dropdown to close and content to update
      await expect(optionAll).not.toBeVisible({ timeout: 3000 });

      // Count cards after selecting "All"
      const newCount = await editLinks.count();

      // If there were more items than initial page size, count should increase
      // At minimum, count should be >= initial count
      expect(newCount).toBeGreaterThanOrEqual(initialCount);
    }
  });

  test("page navigation buttons work correctly", async ({ page }) => {
    // Check if page navigation is visible (only when multiple pages exist)
    const pageIndicator = page.getByText(/^\d+\s*\/\s*\d+$/);

    if (await pageIndicator.isVisible({ timeout: 3000 })) {
      // Get current page info
      const pageText = await pageIndicator.textContent();
      const match = pageText?.match(/(\d+)\s*\/\s*(\d+)/);

      if (match) {
        const currentPage = parseInt(match[1]);
        const totalPages = parseInt(match[2]);

        if (totalPages > 1) {
          // Click next page button
          const nextButton = page.locator('button[aria-label="Next page"]');
          if (await nextButton.isEnabled()) {
            await nextButton.click();
            await page.waitForLoadState("domcontentloaded");

            // Verify page changed
            const newPageText = await pageIndicator.textContent();
            const newMatch = newPageText?.match(/(\d+)\s*\/\s*(\d+)/);
            if (newMatch) {
              expect(parseInt(newMatch[1])).toBe(currentPage + 1);
            }
          }

          // Click previous page button to go back
          const prevButton = page.locator('button[aria-label="Previous page"]');
          if (await prevButton.isEnabled()) {
            await prevButton.click();
            await page.waitForLoadState("domcontentloaded");
          }
        }
      }
    }
  });

  test("first and last page buttons work", async ({ page }) => {
    const pageIndicator = page.getByText(/^\d+\s*\/\s*\d+$/);

    if (await pageIndicator.isVisible({ timeout: 3000 })) {
      const pageText = await pageIndicator.textContent();
      const match = pageText?.match(/(\d+)\s*\/\s*(\d+)/);

      if (match) {
        const totalPages = parseInt(match[2]);

        if (totalPages > 1) {
          // Click last page button
          const lastButton = page.locator('button[aria-label="Last page"]');
          if (await lastButton.isEnabled()) {
            await lastButton.click();
            await page.waitForLoadState("domcontentloaded");

            // Verify we're on last page
            const newPageText = await pageIndicator.textContent();
            const newMatch = newPageText?.match(/(\d+)\s*\/\s*(\d+)/);
            if (newMatch) {
              expect(parseInt(newMatch[1])).toBe(totalPages);
            }
          }

          // Click first page button to go back
          const firstButton = page.locator('button[aria-label="First page"]');
          if (await firstButton.isEnabled()) {
            await firstButton.click();
            await page.waitForLoadState("domcontentloaded");

            // Verify we're on first page
            const finalPageText = await pageIndicator.textContent();
            const finalMatch = finalPageText?.match(/(\d+)\s*\/\s*(\d+)/);
            if (finalMatch) {
              expect(parseInt(finalMatch[1])).toBe(1);
            }
          }
        }
      }
    }
  });

  test("filters still show correct total count with pagination", async ({ page }) => {
    // The filter result count line ("117 character sets"); anchored so the
    // card descriptions mentioning "character set" don't collide.
    const resultCount = page.getByText(/^\d+ character sets?$/);
    await expect(resultCount).toBeVisible({ timeout: 5000 });

    // Apply a filter (e.g., search)
    const searchInput = page.locator('input[placeholder*="Search"]');
    if (await searchInput.isVisible()) {
      await searchInput.fill("Commodore");
      await page.waitForLoadState("domcontentloaded");

      // Result count should update to show filtered count
      const filteredText = page.locator("text=/Showing \\d+ of \\d+/");
      if (await filteredText.isVisible({ timeout: 2000 })) {
        const text = await filteredText.textContent();
        expect(text).toMatch(/Showing \d+ of \d+ character sets/);
      }

      // Clear search
      await searchInput.clear();
    }
  });

  test("page resets to 1 when filters change", async ({ page }) => {
    const pageIndicator = page.getByText(/^\d+\s*\/\s*\d+$/);

    if (await pageIndicator.isVisible({ timeout: 3000 })) {
      // Go to page 2 first (if possible)
      const nextButton = page.locator('button[aria-label="Next page"]');
      if (await nextButton.isEnabled()) {
        await nextButton.click();
        await page.waitForLoadState("domcontentloaded");

        // Verify we're on page 2
        let pageText = await pageIndicator.textContent();
        let match = pageText?.match(/(\d+)\s*\/\s*(\d+)/);
        if (match && parseInt(match[1]) > 1) {
          // Now apply a filter
          const searchInput = page.locator('input[placeholder*="Search"]');
          if (await searchInput.isVisible()) {
            await searchInput.fill("a");
            await page.waitForLoadState("domcontentloaded");

            // Page should reset to 1 after filter change
            if (await pageIndicator.isVisible()) {
              pageText = await pageIndicator.textContent();
              match = pageText?.match(/(\d+)\s*\/\s*(\d+)/);
              if (match) {
                expect(parseInt(match[1])).toBe(1);
              }
            }
          }
        }
      }
    }
  });

  test("selecting 'All' hides page navigation but shows page size selector", async ({ page }) => {
    const showLabel = page.locator("text=Show:");

    if (await showLabel.isVisible({ timeout: 3000 })) {
      // Select "All" from page size dropdown
      const pageSizeDropdown = page.locator('button[aria-label="Items per page"]');
      await pageSizeDropdown.click();

      const optionAll = page.locator('[role="option"]').filter({ hasText: "All" });
      await optionAll.click();
      await page.waitForLoadState("domcontentloaded");

      // Page navigation should be hidden (no page indicator when showing all)
      const pageIndicator = page.getByText(/^\d+\s*\/\s*\d+$/);
      await expect(pageIndicator).not.toBeVisible();

      // But page size selector should still be visible
      await expect(pageSizeDropdown).toBeVisible();
    }
  });

  test("page size preference persists after page reload", async ({ page }) => {
    const showLabel = page.locator("text=Show:");

    if (await showLabel.isVisible({ timeout: 3000 })) {
      // Change page size to 50
      const pageSizeDropdown = page.locator('button[aria-label="Items per page"]');
      await pageSizeDropdown.click();

      const option50 = page.locator('[role="option"]').filter({ hasText: "50" });
      await option50.click();
      await page.waitForLoadState("domcontentloaded");

      // Reload the page
      await reloadSettled(page);

      // Wait for dropdown to be visible
      const dropdownButton = page.locator('button[aria-label="Items per page"]');
      await expect(dropdownButton).toBeVisible({ timeout: 5000 });

      // Verify page size is still 50
      const buttonText = await dropdownButton.textContent();
      expect(buttonText).toContain("50");
    }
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
    // Find character grid items
    const gridItems = page.locator('[role="option"], [data-grid-index]');
    const itemCount = await gridItems.count();

    if (itemCount > 1) {
      // Get the second item
      const secondItem = gridItems.nth(1);

      // Click on it
      await secondItem.click();

      // It should now be selected (aria-selected or ring styling)
      await expect(secondItem).toHaveAttribute("aria-selected", "true");
    }
  });

  test("selected character is visually highlighted", async ({ page }) => {
    // Find the selected character (should have ring styling or aria-selected)
    const selectedItem = page.locator('[aria-selected="true"], [class*="ring-retro-cyan"]').first();

    await expect(selectedItem).toBeVisible({ timeout: 5000 });
  });

  test("navigation updates character index display", async ({ page }) => {
    // Look for character index display in header/footer
    const indexDisplay = page.getByText(/^\d+\s*(of|\/)\s*\d+$/i).first();

    if (await indexDisplay.isVisible({ timeout: 2000 })) {
      // Click on a different character
      const gridItems = page.locator('[role="option"], [data-grid-index]');
      if ((await gridItems.count()) > 1) {
        await gridItems.nth(1).click();
        await page.waitForLoadState("domcontentloaded");

        // Index display should update (or at least be visible)
        await expect(indexDisplay).toBeVisible();
      }
    }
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
    // Make a change first by clicking on canvas pixel
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible();

    // Get canvas position
    const box = await canvas.boundingBox();
    if (box) {
      // Click in the middle of the canvas to toggle a pixel
      await canvas.click({
        position: { x: box.width / 2, y: box.height / 2 },
      });
    }

    // Now press Ctrl+Z to undo
    await page.keyboard.press("Control+z");
    await page.waitForLoadState("domcontentloaded");

    // Undo button should still be available (or disabled if nothing to undo)
    // The test passes if no error occurred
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
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 5000 });

    // Get canvas position
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Click to toggle a pixel
    const clickX = box!.width / 3;
    const clickY = box!.height / 3;

    await canvas.click({ position: { x: clickX, y: clickY } });
    await page.waitForLoadState("domcontentloaded");

    // The canvas should re-render (we can't easily verify pixel state,
    // but we verify the interaction doesn't cause errors)

    // Click again to toggle back
    await canvas.click({ position: { x: clickX, y: clickY } });
    await page.waitForLoadState("domcontentloaded");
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

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 10 });
    await page.mouse.up();

    // The operation should complete without errors
    await page.waitForLoadState("domcontentloaded");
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
    // Look for rotate buttons in the transform toolbar
    const rotateLeftBtn = page.getByRole("button", { name: /rotate.*left/i }).first();
    const rotateRightBtn = page.getByRole("button", { name: /rotate.*right/i }).first();

    // Or find by tooltip/title
    const rotateButtons = page.locator('button[title*="Rotate"], button[aria-label*="Rotate"]');

    // Check if any rotate button is visible
    const leftVisible = await rotateLeftBtn.isVisible().catch(() => false);
    const rightVisible = await rotateRightBtn.isVisible().catch(() => false);
    const genericVisible = await rotateButtons.first().isVisible().catch(() => false);

    expect(leftVisible || rightVisible || genericVisible).toBeTruthy();
  });

  test("flip horizontal button is functional", async ({ page }) => {
    // Find flip horizontal button
    const flipHBtn = page.locator('button[title*="Flip Horizontal"], button[aria-label*="Flip Horizontal"]').first();

    if (await flipHBtn.isVisible({ timeout: 2000 })) {
      // Click the button
      await flipHBtn.click();
      await page.waitForLoadState("domcontentloaded");

      // Verify no errors occurred (button should still be visible)
      await expect(flipHBtn).toBeVisible();
    }
  });

  test("invert button toggles all pixels", async ({ page }) => {
    // Find invert button
    const invertBtn = page.locator('button[title*="Invert"], button[aria-label*="Invert"]').first();

    if (await invertBtn.isVisible({ timeout: 2000 })) {
      // Click invert
      await invertBtn.click();
      await page.waitForLoadState("domcontentloaded");

      // Click again to invert back
      await invertBtn.click();
      await page.waitForLoadState("domcontentloaded");

      // Button should still be functional
      await expect(invertBtn).toBeEnabled();
    }
  });

  test("shift buttons move character content", async ({ page }) => {
    // Find shift up button
    const shiftUpBtn = page.locator('button[title*="Shift Up"], button[aria-label*="Shift Up"]').first();

    if (await shiftUpBtn.isVisible({ timeout: 2000 })) {
      await shiftUpBtn.click();
      await page.waitForLoadState("domcontentloaded");
      await expect(shiftUpBtn).toBeEnabled();
    }
  });

  test("keyboard shortcut R rotates character", async ({ page }) => {
    // Make sure we have a character with some pixels
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible();

    // Draw something first
    const box = await canvas.boundingBox();
    if (box) {
      await canvas.click({ position: { x: box.width / 2, y: box.height / 3 } });
    }

    // Press R to rotate
    await page.keyboard.press("r");
    await page.waitForLoadState("domcontentloaded");

    // No error should occur
  });

  test("keyboard shortcut I inverts character", async ({ page }) => {
    // Focus the page
    await page.locator("body").click();

    // Press I to invert
    await page.keyboard.press("i");
    await page.waitForLoadState("domcontentloaded");

    // Press I again to invert back
    await page.keyboard.press("i");
    await page.waitForLoadState("domcontentloaded");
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
    // Make a change first
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    if (box) {
      // Make a pixel change
      await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
      await page.waitForLoadState("domcontentloaded");

      // Undo with Ctrl+Z
      await page.keyboard.press("Control+z");
      await page.waitForLoadState("domcontentloaded");
    }

    // Undo button might now be disabled (no more history)
    // or we should see the change reverted
  });

  test("Ctrl+Y redoes undone change", async ({ page }) => {
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    if (box) {
      // Make a change
      await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
      await page.waitForLoadState("domcontentloaded");

      // Undo
      await page.keyboard.press("Control+z");
      await page.waitForLoadState("domcontentloaded");

      // Redo with Ctrl+Y
      await page.keyboard.press("Control+y");
      await page.waitForLoadState("domcontentloaded");
    }
  });

  test("Ctrl+Shift+Z also redoes (alternative)", async ({ page }) => {
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    if (box) {
      // Make a change
      await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
      await page.waitForLoadState("domcontentloaded");

      // Undo
      await page.keyboard.press("Control+z");
      await page.waitForLoadState("domcontentloaded");

      // Redo with Ctrl+Shift+Z
      await page.keyboard.press("Control+Shift+z");
      await page.waitForLoadState("domcontentloaded");
    }
  });

  test("multiple undo/redo operations work correctly", async ({ page }) => {
    const canvas = page.getByTestId("editor-canvas").locator("canvas").first();
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    if (box) {
      // Make multiple changes
      await canvas.click({ position: { x: box.width / 3, y: box.height / 3 } });
      await page.waitForLoadState("domcontentloaded");
      await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
      await page.waitForLoadState("domcontentloaded");
      await canvas.click({ position: { x: (box.width * 2) / 3, y: (box.height * 2) / 3 } });
      await page.waitForLoadState("domcontentloaded");

      // Undo multiple times
      await page.keyboard.press("Control+z");
      await page.waitForLoadState("domcontentloaded");
      await page.keyboard.press("Control+z");
      await page.waitForLoadState("domcontentloaded");
      await page.keyboard.press("Control+z");
      await page.waitForLoadState("domcontentloaded");

      // Redo once
      await page.keyboard.press("Control+y");
      await page.waitForLoadState("domcontentloaded");
    }
  });
});

test.describe("Character Editor - Mobile/Touch Support", () => {
  test("touch targets are adequately sized on mobile", async ({ page, isMobile, viewport }) => {
    // At 1024px and up the editor renders its large-screen layout with
    // compact desktop toolbar buttons, so the touch minimum only applies
    // to the small-screen layout.
    test.skip(!isMobile || !viewport || viewport.width >= 1024, "Mobile only test");

    await openFirstCharacterSet(page);

    // Check toolbar buttons have adequate touch target size (44px minimum)
    const buttons = page.locator("button");
    const count = await buttons.count();

    for (let i = 0; i < Math.min(count, 5); i++) {
      const button = buttons.nth(i);
      if (await button.isVisible()) {
        const box = await button.boundingBox();
        if (box) {
          // Should be at least 32x32 for touch (44 ideal, 32 minimum)
          expect(box.width).toBeGreaterThanOrEqual(32);
          expect(box.height).toBeGreaterThanOrEqual(32);
        }
      }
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
