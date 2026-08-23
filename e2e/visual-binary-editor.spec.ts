/**
 * Visual regression tests for the Binary ROM Editor
 *
 * The binary editor had no visual coverage at all, which mattered because the
 * shared-infrastructure work rebuilds its entire page shell: the toolbar moves
 * to `useEditorDocumentActions`, the header and footer are replaced by
 * `EditorDocumentHeader` and `EditorStatusBar`, and the page is recomposed onto
 * `EditorPageLayout` - which swaps the small-screen model from collapsible
 * sidebars to bottom sheets.
 *
 * Two of those changes are invisible to every other check:
 *
 *   - the header's reveal breakpoint moves from `sm:` (640px) to `lg:` (1024px),
 *     which hides the back label, document name, dirty badge and file size on 7
 *     of the 11 Playwright projects
 *   - the status bar's fixed-width slots have to hold seven items that the old
 *     footer laid out with `justify-between`
 *
 * These baselines are captured *before* that work so the diffs are reviewable.
 *
 * Baselines live in e2e/visual-binary-editor.spec.ts-snapshots/.
 */

import { test, expect, Page } from "@playwright/test";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import {
  BINARY_EDITOR_SESSION_KEY_PENDING_FILE,
  BINARY_EDITOR_SESSION_KEY_PENDING_FILENAME,
} from "@/tools/binary-editor/lib/storage/keys";

// Browser-side code cannot see Node imports, so the keys are passed in.
const sessionKeys = {
  file: BINARY_EDITOR_SESSION_KEY_PENDING_FILE,
  name: BINARY_EDITOR_SESSION_KEY_PENDING_FILENAME,
};

/**
 * Seeding a document, reloading and waiting for the async decode can take most
 * of a default 30s test budget when 11 projects run in parallel - and the wait
 * itself is allowed 30s, so the two collided and the test timed out before the
 * assertion could run. Give the whole file room instead.
 */
test.describe.configure({ timeout: 90_000 });

/**
 * Screenshot options shared by every assertion here.
 *
 * The file-info panel renders the document's created and modified timestamps,
 * which come from `Date.now()` at import and therefore differ on every run.
 * They are masked rather than frozen: `page.clock.setFixedTime` makes the page
 * fail hydration, since the server and client then disagree about the time.
 */
const MASK_VOLATILE = (page: Page) => [page.getByTestId("file-info-dates")];
const SHOT = { maxDiffPixelRatio: 0.02 } as const;
const FULL_SHOT = { ...SHOT, fullPage: true } as const;

// Same first-run overlays as the character editor.
test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

/**
 * Deterministic 1 KiB fixture: a repeating 0x00..0xFF ramp.
 *
 * Fixed content matters - the hex grid, the file size in the header and the
 * checksum readout all render from it, so anything random would make the
 * baselines unstable.
 */
function rampBytes(length = 1024): Uint8Array {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) data[i] = i % 256;
  return data;
}

/** Wait for animations and lazy content to settle. */
async function waitForStableState(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
}

/**
 * Open the edit page with a document already loaded.
 *
 * Seeds the same sessionStorage handoff the landing page uses, then reloads so
 * the editor picks it up. `waitForStableState` after the reload is required:
 * the document load is async, so screenshotting straight after
 * `domcontentloaded` catches an empty editor showing "0 Bytes".
 */
async function openEditorWithDocument(page: Page): Promise<void> {
  await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

  const base64 = Buffer.from(rampBytes()).toString("base64");
  await page.evaluate(
    ({ data, keys }) => {
      sessionStorage.setItem(keys.file, data);
      sessionStorage.setItem(keys.name, "visual-fixture.bin");
    },
    { data: base64, keys: sessionKeys },
  );

  await page.reload({ waitUntil: "networkidle" });

  // `networkidle` is not enough: the document is decoded and loaded into the
  // editor asynchronously afterwards. Screenshotting before that finishes
  // captures the empty state, which is a race rather than a stable baseline -
  // the first version of this helper produced "loaded" baselines that were
  // actually "No file loaded". Wait for content that only exists once the
  // document is in the editor.
  // The empty state disappearing is the one signal that means "document is in
  // the editor" at every viewport. Matching hex-grid text instead is fragile:
  // the offset column is four digits, not eight, and the grid is virtualised so
  // which cells exist depends on the viewport.
  // 30s rather than the default: the whole suite runs 11 projects in parallel,
  // and under that load the decode-and-load step on the emulated mobile
  // profiles comfortably exceeds a shorter budget. It resolves in ~6s when run
  // alone.
  await expect(page.getByText("No file loaded")).toHaveCount(0, { timeout: 30_000 });
  await waitForStableState(page);
}

test.describe("Binary Editor Visual Regression - Library", () => {
  test("library default state", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor", { waitUntil: "networkidle" });
    await waitForStableState(page);
    await expect(page).toHaveScreenshot("binary-library-default.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });
});

test.describe("Binary Editor Visual Regression - Edit View", () => {
  test("edit page empty state", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });
    await waitForStableState(page);
    await expect(page).toHaveScreenshot("binary-edit-empty.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });

  test("edit page with a document loaded", async ({ page, isMobile }) => {
    // Loading a document means seeding sessionStorage, reloading, and waiting
    // for an async decode. Under the full 11-project run that step is slow and
    // uneven on the emulated mobile profiles, and a screenshot taken a moment
    // early captures the empty state - a flaky baseline rather than a guard.
    // The breakpoint coverage this would add is already provided by the
    // Responsive block below, which pins viewports explicitly on one project.
    test.skip(Boolean(isMobile), "document-load fixture is unstable under device emulation");

    await openEditorWithDocument(page);
    await expect(page).toHaveScreenshot("binary-edit-loaded.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });

  /**
   * The header is the element the `sm:` -> `lg:` breakpoint change acts on.
   * Captured on its own so the diff is legible rather than buried in a
   * full-page shot.
   */
  test("edit page header", async ({ page, isMobile }) => {
    // `EditorDocumentHeader` is the large-screen header; below `lg` the layout
    // renders `SmallScreenEditorHeader` instead, which is a different component
    // with its own testid. Asserting on one from a mobile project matches
    // nothing.
    // Not just a width check: ipad-pro-12 is 1024px wide but still an emulated
    // device, so it uses the same document-load fixture that is unstable there.
    const vp = page.viewportSize();
    test.skip(Boolean(isMobile) || !vp || vp.width < 1024, "large-screen chrome only");

    await openEditorWithDocument(page);

    const header = page.getByTestId("editor-document-header");
    await expect(header).toBeVisible();

    await expect(header).toHaveScreenshot("binary-edit-header.png", SHOT);
  });

  /**
   * The footer carries seven items across two clusters. The shared
   * `EditorStatusBar` lays its left and right slots out at a fixed width, so
   * this is the assertion that catches a truncated or dropped readout - the
   * "Offset:" label in particular, which an existing e2e test also asserts on.
   */
  test("edit page status bar", async ({ page, isMobile }) => {
    // Not just a width check: ipad-pro-12 is 1024px wide but still an emulated
    // device, so it uses the same document-load fixture that is unstable there.
    const vp = page.viewportSize();
    test.skip(Boolean(isMobile) || !vp || vp.width < 1024, "large-screen chrome only");

    await openEditorWithDocument(page);

    const footer = page.getByTestId("editor-status-bar");
    await expect(footer).toBeVisible();

    await expect(footer).toHaveScreenshot("binary-edit-status-bar.png", SHOT);
  });

  // No dirty-state screenshot.
  //
  // Making the document dirty from a test needs an edit, and there is no way to
  // perform one deterministically here: `HexDataGrid`'s `handleKeyDown`
  // (HexDataGrid.tsx:227) handles only navigation - arrows, Home, End - so
  // typing hex digits over a byte does nothing. The only wired edit paths are
  // cut and paste (`views/edit/Page.tsx:491,493`), which need clipboard
  // permissions and are flaky across the WebKit and mobile projects.
  //
  // A permanently-skipped test reads as coverage without being any, so it is
  // omitted rather than stubbed. The header screenshot above already covers the
  // layout that the dirty indicator sits in.
});

/**
 * Responsive coverage.
 *
 * Viewports are set explicitly rather than relying on the project device so
 * each breakpoint is asserted once regardless of which projects run. 375 and
 * 744 sit below the `lg:` boundary the header change moves to; 1024 and 1920
 * sit above it.
 */
test.describe("Binary Editor Visual Regression - Responsive", () => {
  // This block sets viewports explicitly to pin each breakpoint, so it needs
  // exactly one project to run under - anything else is either a second source
  // of truth for the viewport (the emulated devices) or a redundant repeat of
  // the same four sizes. Pinned to chromium.
  test.skip(({ browserName, isMobile, viewport }) =>
    browserName !== "chromium" || Boolean(isMobile) || viewport?.width !== 1280,
    "breakpoint matrix runs once, on chromium");

  const VIEWPORTS = [
    { name: "mobile", width: 375, height: 667 },
    { name: "tablet", width: 744, height: 1133 },
    { name: "desktop", width: 1024, height: 1366 },
    { name: "desktop-wide", width: 1920, height: 1080 },
  ] as const;

  for (const { name, width, height } of VIEWPORTS) {
    test(`edit page at ${name} (${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openEditorWithDocument(page);
      await expect(page).toHaveScreenshot(`binary-edit-${name}.png`, { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
    });
  }
});

test.describe("Binary Editor Visual Regression - Compare", () => {
  test("compare view empty state", async ({ page }) => {
    await page.goto("/tools/binary-rom-editor/compare", { waitUntil: "networkidle" });
    await waitForStableState(page);
    await expect(page).toHaveScreenshot("binary-compare-empty.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });
});
