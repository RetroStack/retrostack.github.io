import { test, expect } from "@playwright/test";
import { canvasPixels, editorCanvas, openCharacterSet } from "./support/characterEditor";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { gotoSettled, settleForScreenshot } from "./support/settle";
import { pinTheme } from "./support/theme";
import { chromiumOnly, largeScreenOnly } from "./support/projects";

/**
 * Visual regression tests for the Character ROM Editor
 *
 * These tests capture screenshots of various editor states to detect
 * unintended visual changes. Screenshots are compared against baseline
 * images stored in e2e/visual-character-editor.spec.ts-snapshots/
 *
 * Visual states covered:
 * 1. Library view - character set listing
 * 2. Editor default state - first character selected
 * 3. Character selected - different character highlighted
 * 4. Transform toolbar, in the large-screen layout
 * 5. Mobile responsive layouts
 * 6. Dark and light themes
 */

/**
 * A built-in character set, used as the fixture for every editor screenshot.
 *
 * Built-in ids are stable (`lib/data/builtinCharsets.json`), so pinning one
 * keeps the baselines reproducible instead of depending on whatever the library
 * happens to list first.
 */
const FIXTURE_SET_ID = "apple-i-chargen";

/**
 * Wait until the library's first page is fully populated. Seeding the
 * built-in sets is asynchronous, and a fixed delay races it - the full-page
 * screenshot height then varies by however many card rows had rendered.
 * Page one holds exactly 20 cards (the default page size) once settled.
 */
async function waitForFullLibraryPage(page: import("@playwright/test").Page): Promise<void> {
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(20, {
    timeout: 30_000,
  });
}

// The tips overlay and onboarding tour both auto-open on a first visit and
// would otherwise appear in every baseline and block canvas clicks.
//
// The storage toast goes with them. It appears 1.5s after mount and stays 4s,
// so whether a shot contains it depends on how long the page had been up —
// `editor-tablet-ipad-mini-iphone-16` had a baseline recorded *with* the toast
// covering the bottom bar and the zoom toolbar still unrendered, and only
// failed once a run happened to be quick enough to miss it. The other two
// visual specs already suppress it.
test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

test.describe("Character Editor Visual Regression - Library", () => {
  test("library page default state", async ({ page }) => {
    await gotoSettled(page, "/tools/character-rom-editor");
    await settleForScreenshot(page);

    // Wait for every page-1 card so full-page height is deterministic
    await waitForFullLibraryPage(page);

    await expect(page).toHaveScreenshot("library-default.png", {
      fullPage: true,
      // Full-page capture of the heaviest page; webkit's font wait can
      // exceed the default 5s under a full-matrix run.
      timeout: 20_000,
    });
  });

  test("library page mobile view", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoSettled(page, "/tools/character-rom-editor");
    await settleForScreenshot(page);

    // Wait for every page-1 card so full-page height is deterministic
    await waitForFullLibraryPage(page);

    await expect(page).toHaveScreenshot("library-mobile.png", {
      fullPage: true,
      // Full-page capture of the heaviest page; webkit's font wait can
      // exceed the default 5s under a full-matrix run.
      timeout: 20_000,
    });
  });

  test("library page tablet view", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 820, height: 1180 });
    await gotoSettled(page, "/tools/character-rom-editor");
    await settleForScreenshot(page);

    // Wait for every page-1 card so full-page height is deterministic
    await waitForFullLibraryPage(page);

    await expect(page).toHaveScreenshot("library-tablet.png", {
      fullPage: true,
      // Full-page capture of the heaviest page; webkit's font wait can
      // exceed the default 5s under a full-matrix run.
      timeout: 20_000,
    });
  });
});

test.describe("Character Editor Visual Regression - Editor Default", () => {
  test("editor default state", async ({ page }) => {
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-default.png", {
      fullPage: true,
    });
  });

  test("editor with canvas visible", async ({ page }) => {
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Focus on the main editor area (canvas + sidebar)
    const mainContent = page.locator("main").first();
    await expect(mainContent).toBeVisible();

    await expect(mainContent).toHaveScreenshot("editor-main-content.png");
  });
});

test.describe("Character Editor Visual Regression - Character Selection", () => {
  test("character selected state", async ({ page }) => {
    // The sidebar character grid is only interactive in the large-screen layout.
    // Below `lg` the grid items render into the DOM but are not clickable - the
    // click resolves the locator and then times out - so this assertion is
    // scoped to the layout it is actually about. The small-screen layouts have
    // their own full-page screenshots in the Mobile/Tablet blocks below.
    largeScreenOnly(page, "sidebar grid is not interactive below lg");

    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Find and click on a different character in the grid (not the first one)
    const gridItems = page.locator('[role="option"], [data-grid-index]');
    const itemCount = await gridItems.count();

    if (itemCount > 5) {
      // Select the 6th character to show a different selection
      await gridItems.nth(5).click();
      await expect(gridItems.nth(5)).toHaveAttribute("aria-selected", "true");
    }

    await expect(page).toHaveScreenshot("editor-character-selected.png", {
      fullPage: true,
    });
  });

  test("sidebar with selection highlighted", async ({ page }) => {
    // The sidebar character grid is only interactive in the large-screen layout.
    // Below `lg` the grid items render into the DOM but are not clickable - the
    // click resolves the locator and then times out - so this assertion is
    // scoped to the layout it is actually about. The small-screen layouts have
    // their own full-page screenshots in the Mobile/Tablet blocks below.
    largeScreenOnly(page, "sidebar grid is not interactive below lg");

    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Select a character in the middle of the grid
    const gridItems = page.locator('[role="option"], [data-grid-index]');
    const itemCount = await gridItems.count();

    if (itemCount > 10) {
      await gridItems.nth(10).click();
      await expect(gridItems.nth(10)).toHaveAttribute("aria-selected", "true");
    }

    // Capture just the sidebar area
    const sidebar = page.locator('[class*="sidebar"], [class*="Sidebar"]').first();
    await expect(sidebar).toHaveScreenshot("editor-sidebar-selection.png");
  });
});

test.describe("Character Editor Visual Regression - Mobile Views", () => {
  test("editor mobile view - iPhone SE", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 375, height: 667 });
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-mobile-iphone-se.png", {
      fullPage: true,
    });
  });

  test("editor mobile view - iPhone 16", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 393, height: 852 });
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-mobile-iphone-16.png", {
      fullPage: true,
    });
  });

  test("editor mobile view - iPhone 16 Pro Max", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 430, height: 932 });
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-mobile-iphone-16-pro-max.png", {
      fullPage: true,
    });
  });
});

test.describe("Character Editor Visual Regression - Tablet Views", () => {
  test("editor tablet view - iPad Mini", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 744, height: 1133 });
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-tablet-ipad-mini.png", {
      fullPage: true,
    });
  });

  test("editor tablet view - iPad", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 820, height: 1180 });
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-tablet-ipad.png", {
      fullPage: true,
    });
  });

  test("editor tablet view - iPad Pro 12", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 1024, height: 1366 });
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-tablet-ipad-pro-12.png", {
      fullPage: true,
    });
  });
});

test.describe("Character Editor Visual Regression - Desktop Wide", () => {
  test("editor wide desktop view", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own size; the device projects bring theirs");
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-desktop-wide.png", {
      fullPage: true,
    });
  });
});

test.describe("Character Editor Visual Regression - Theme", () => {
  test("editor dark theme (default)", async ({ page }) => {
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Ensure dark theme is active (default)
    const htmlClass = await page.locator("html").getAttribute("class");
    const isDark = !htmlClass?.includes("light");

    if (isDark) {
      await expect(page).toHaveScreenshot("editor-dark-theme.png", {
        fullPage: true,
      });
    }
  });

  test("editor light theme", async ({ page }) => {
    // Chosen before the page loads, as a user's choice is on their next visit.
    // The class used to be put on the document afterwards, which recorded a
    // page that was light in its colours and dark in everything read on mount.
    await pinTheme(page, "light");
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("editor-light-theme.png", {
      fullPage: true,
    });
  });
});

test.describe("Character Editor Visual Regression - UI Components", () => {
  test("toolbar buttons visible", async ({ page }) => {
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Capture the toolbar area
    const toolbar = page.locator('[class*="toolbar"], [class*="Toolbar"], [role="toolbar"]').first();
    await expect(toolbar).toHaveScreenshot("editor-toolbar.png");
  });

  test("transform toolbar visible", async ({ page }) => {
    // The toolbar is the column to the right of the canvas in the large-screen
    // layout. This test used to look for it by `title` and by a class name
    // containing "transform", neither of which the toolbar has, behind two
    // `if (await x.isVisible())` guards - so it never took a screenshot, and
    // there was no baseline to miss.
    largeScreenOnly(page, "the transform toolbar is a column only in the large-screen layout");

    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    await expect(page.getByTestId("transform-toolbar")).toHaveScreenshot("editor-transform-toolbar.png");
  });

  test("editor canvas area", async ({ page }) => {
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Capture the canvas element
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();

    await expect(canvas).toHaveScreenshot("editor-canvas.png");
  });

  test("character grid in sidebar", async ({ page }) => {
    // Below `lg` the list is in a sheet that is closed, and its picture there
    // was of an empty box: six baselines that could not have failed.
    largeScreenOnly(page, "the character list is in a closed sheet below lg");
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Find the character grid
    const characterGrid = page.locator('[role="listbox"][aria-label*="haracter"]').first();
    await expect(characterGrid).toHaveScreenshot("editor-character-grid.png");
  });
});

test.describe("Character Editor Visual Regression - Help Modal", () => {
  test("help modal open", async ({ page }) => {
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // The "?" shortcut opens the tips overlay (useKeyboardShortcuts.ts:256).
    // `Shift+/` does not produce the "?" key event the handler matches, so press
    // the character directly.
    //
    // This assertion used to pass for the wrong reason: the tips overlay opened
    // itself on first visit, so the locator matched an already-open dialog and
    // the keypress was never actually exercised. With first-run overlays
    // suppressed, this now tests the shortcut it claims to.
    // A real keyboard reports "?" with Shift held; a bare "?" press does not.
    await page.keyboard.press("Shift+?");

    const helpModal = page.getByRole("dialog").first();
    await expect(helpModal).toBeVisible();

    await expect(page).toHaveScreenshot("editor-help-modal.png", {
      fullPage: true,
    });
  });
});

test.describe("Character Editor Visual Regression - Loading State", () => {
  test("editor loading state", async ({ page }) => {
    // Seed the built-ins, then go straight to the editor without waiting for a
    // full load so the spinner is still on screen.
    //
    // This test carried its own copy of the `a[href*="/edit?id="]` lookup that
    // the edit-page helper used to use. That anchor does not exist - the library
    // navigates with router.push - so this failed on every project too.
    await gotoSettled(page, "/tools/character-rom-editor");
    await page.goto(`/tools/character-rom-editor/edit?id=${FIXTURE_SET_ID}`, { waitUntil: "commit" });

    // Capture the loading state quickly before content loads
    // This may show the loading spinner
    await page.waitForTimeout(100);

    // Check if loading state is visible
    const loadingSpinner = page.locator('[class*="animate-spin"], [class*="loading"]');
    if (await loadingSpinner.isVisible({ timeout: 500 })) {
      await expect(page).toHaveScreenshot("editor-loading.png", {
        fullPage: true,
        maxDiffPixelRatio: 0.05, // More tolerance for loading states
      });
    }
  });
});

test.describe("Character Editor Visual Regression - Error State", () => {
  test("editor error state - invalid ID", async ({ page }) => {
    // Navigate to edit page with invalid ID
    await gotoSettled(page, "/tools/character-rom-editor/edit?id=invalid-id-12345");

    // An id that names nothing ends on the editor's own error screen.
    await expect(page.getByText("Character set not found")).toBeVisible();
    await expect(page).toHaveScreenshot("editor-error-state.png", {
      fullPage: true,
    });
  });
});

test.describe("Character Editor Visual Regression - Header States", () => {
  test("editor header with dirty state", async ({ page }) => {
    await openCharacterSet(page, FIXTURE_SET_ID);
    await settleForScreenshot(page);

    // Make a change, on the drawing canvas. The first canvas in the page is a
    // thumbnail in the sidebar on a large screen, and a click there selects a
    // character and changes nothing.
    const canvas = editorCanvas(page);
    const box = (await canvas.boundingBox())!;
    const drawn = await canvasPixels(page);
    await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect.poll(() => canvasPixels(page)).not.toBe(drawn);

    // The editor's own header, which is where the indicator is. The first
    // <header> of the page is the site's, which has none: this case used to
    // record that one, the same picture dirty or clean.
    //
    // Below `lg` the header of a bundled set shows its read-only badge and no
    // unsaved mark, so there the picture is of that header after an edit.
    const small = (page.viewportSize()?.width ?? 1280) < 1024;
    if (!small) await expect(page.getByTitle("Unsaved changes").first()).toBeVisible();
    const header = page.getByTestId(small ? "small-screen-editor-header" : "editor-document-header");
    await expect(header).toHaveScreenshot("editor-header-dirty.png");
  });
});
