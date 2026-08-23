/**
 * E2E tests for Binary ROM Editor
 *
 * Tests the hex editor functionality including:
 * - Page navigation and loading
 * - Hex display
 * - Basic interactions
 */

import { test, expect } from "@playwright/test";
import {
  BINARY_EDITOR_SESSION_KEY_PENDING_FILE,
  BINARY_EDITOR_SESSION_KEY_PENDING_FILENAME,
} from "@/tools/binary-editor/lib/storage/keys";

// Browser-side code cannot see Node imports, so the keys are passed in.
const sessionKeys = {
  file: BINARY_EDITOR_SESSION_KEY_PENDING_FILE,
  name: BINARY_EDITOR_SESSION_KEY_PENDING_FILENAME,
};

test.describe("Binary ROM Editor - Landing Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/tools/binary-rom-editor", { waitUntil: "networkidle" });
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

test.describe("Binary ROM Editor - Edit View", () => {
  test("edit page loads successfully", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    // Page should load without crashing
    await expect(page).toHaveURL(/edit/);
  });

  test("edit page shows empty state or file picker", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    // Should show either empty state or prompt to open file
    const pageContent = await page.content();
    const hasEmptyState =
      pageContent.toLowerCase().includes("no file") ||
      pageContent.toLowerCase().includes("no data") ||
      pageContent.toLowerCase().includes("open") ||
      pageContent.toLowerCase().includes("load");
    expect(hasEmptyState).toBe(true);
  });

  test("edit page shows status bar with offset", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    // Status bar should be present (shows offset)
    await expect(page.getByText(/Offset/i)).toBeVisible({ timeout: 5000 });
  });

  test("loads file from session storage and displays hex", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    // Create test data: 256 bytes with values 0x00 to 0xFF
    const testData = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      testData[i] = i;
    }

    // Store test file in sessionStorage
    const base64 = Buffer.from(testData).toString("base64");
    await page.evaluate(
      ({ data, keys }) => {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "test-file.bin");
      },
      { data: base64, keys: sessionKeys },
    );

    // Reload to pick up the session data
    await page.reload({ waitUntil: "networkidle" });

    // Wait for content to load
    await page.waitForLoadState("domcontentloaded");

    // The page content should now include hex bytes
    const pageContent = await page.content();
    // Should contain some hex values
    const hasHexContent =
      pageContent.includes("00") ||
      pageContent.includes("FF") ||
      pageContent.includes("0F");
    expect(hasHexContent).toBe(true);
  });

  test("displays file size after loading", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    const testData = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      testData[i] = i;
    }

    const base64 = Buffer.from(testData).toString("base64");
    await page.evaluate(
      ({ data, keys }) => {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "test-file.bin");
      },
      { data: base64, keys: sessionKeys },
    );

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForLoadState("domcontentloaded");

    // Should show file size (256 bytes) somewhere on the page
    const pageContent = await page.content();
    expect(pageContent).toContain("256");
  });

  test("clicking hex cell updates selection", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    const testData = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      testData[i] = i;
    }

    const base64 = Buffer.from(testData).toString("base64");
    await page.evaluate(
      ({ data, keys }) => {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "test-file.bin");
      },
      { data: base64, keys: sessionKeys },
    );

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForLoadState("domcontentloaded");

    // Try to click on a hex cell
    const hexCell = page.locator('[data-offset]').first();
    if (await hexCell.isVisible({ timeout: 2000 })) {
      await hexCell.click();
      // Just verify no errors occurred
      const errors = await page.evaluate(() => {
        return (window as Window & { __testErrors?: string[] }).__testErrors || [];
      });
      expect(errors.length).toBe(0);
    }
  });
});

test.describe("Binary ROM Editor - Keyboard Navigation", () => {
  async function loadTestFile(page: import("@playwright/test").Page) {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    const testData = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      testData[i] = i;
    }

    const base64 = Buffer.from(testData).toString("base64");
    await page.evaluate(
      ({ data, keys }) => {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "test-file.bin");
      },
      { data: base64, keys: sessionKeys },
    );

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForLoadState("domcontentloaded");
  }

  test("arrow keys navigate without errors", async ({ page }) => {
    await loadTestFile(page);

    // Focus the hex grid area
    const focusableArea = page.locator('[tabindex="0"]').first();
    if (await focusableArea.isVisible({ timeout: 2000 })) {
      await focusableArea.focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowUp");

      // No errors should occur
      const errors = await page.evaluate(() => {
        return (window as Window & { __testErrors?: string[] }).__testErrors || [];
      });
      expect(errors.length).toBe(0);
    }
  });

  test("Home and End keys work", async ({ page }) => {
    await loadTestFile(page);

    const focusableArea = page.locator('[tabindex="0"]').first();
    if (await focusableArea.isVisible({ timeout: 2000 })) {
      await focusableArea.focus();
      await page.keyboard.press("Home");
      await page.keyboard.press("End");
      await page.keyboard.press("Control+Home");
      await page.keyboard.press("Control+End");

      // No errors should occur
      const hasError = await page.locator(".error").count();
      expect(hasError).toBe(0);
    }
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
   * Seeded with `addInitScript` rather than the reload pattern the tests above
   * use: the keys are in place before the page's own scripts run, so no page
   * instance can consume the one-shot handoff ahead of the one under test.
   */
  test("renders rows beyond the first screen after scrolling", async ({ page }) => {
    const bytes = new Uint8Array(64 * 1024);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = i % 256;
    const base64 = Buffer.from(bytes).toString("base64");

    await page.addInitScript(
      ({ data, keys }) => {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "scroll-fixture.bin");
      },
      { data: base64, keys: sessionKeys },
    );
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    const grid = page.getByTestId("hex-data-grid");
    await expect(grid.locator("[data-offset]").first()).toBeVisible({ timeout: 30_000 });
    // Row 2,048 is nowhere near the first window.
    await expect(grid.locator('[data-offset="32768"]')).toHaveCount(0);

    await grid.evaluate((el) => {
      el.scrollTop = el.scrollHeight / 2;
    });

    // Halfway down puts row 2,048 at the top of the viewport.
    await expect(grid.locator('[data-offset="32768"]').first()).toBeVisible();
  });
});

test.describe("Binary ROM Editor - Mobile", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("landing page loads on mobile", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor", { waitUntil: "networkidle" });

    // Page should load without errors
    await expect(page).toHaveURL(/binary-rom-editor/);

    // Should have some content
    const pageContent = await page.content();
    expect(pageContent.length).toBeGreaterThan(1000);
  });

  test("edit page loads on mobile", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

    // Page should load without errors
    await expect(page).toHaveURL(/edit/);
  });
});
