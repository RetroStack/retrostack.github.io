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
 * The first baselines were captured *before* that work so the diffs would be
 * reviewable; they have since been regenerated with the page recomposed, a
 * document actually loaded and the first-run notices suppressed. Only the
 * (test, project) pairs this file runs have a baseline, so changing a skip
 * means adding or deleting PNGs.
 *
 * Baselines live in e2e/visual-binary-editor.spec.ts-snapshots/.
 */

import { test, expect, Page } from "@playwright/test";
import { createStoredBinaryDocument, openBinaryEditorWithBytes, rampBytes } from "./support/binaryEditor";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { gotoSettled, hideDevIndicator, settleForScreenshot } from "./support/settle";

/**
 * The document wait in `openEditorWithDocument` is allowed 30s, and the test
 * budget has to exceed it with room for navigation, so a genuinely slow load
 * fails on the wait - with a message naming the missing grid - rather than on
 * the test timeout. 90s also covers a cold on-demand route compile when the
 * full matrix hits the dev server at once.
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

// Same first-run overlays as the character editor, plus the storage-info toast,
// which that spec does not yet suppress.
test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

/**
 * Open the edit page with a document already loaded: a deterministic 1 KiB
 * ramp. Fixed content matters - the hex grid, the file size in the header and
 * the checksum readout all render from it, so anything random would make the
 * baselines unstable. `openBinaryEditorWithBytes` has the story of why it is
 * seeded the way it is.
 */
async function openEditorWithDocument(page: Page): Promise<void> {
  await openBinaryEditorWithBytes(page, rampBytes(1024), "visual-fixture.bin");

  // Both sidebars keep working after the document lands, and both transients
  // sit inside the full-page shots: the file-info panel shows "Calculating..."
  // until the checksums resolve and the character-ROM panel "Analyzing..."
  // while it scans for regions. A count of 0 also holds at viewports where the
  // sidebars are not rendered.
  await expect(page.getByText("Calculating...")).toHaveCount(0);
  await expect(page.getByText("Analyzing...")).toHaveCount(0);

  await settleForScreenshot(page);
}

test.describe("Binary Editor Visual Regression - Library", () => {
  test("library default state", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor");
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot("binary-library-default.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });
});

test.describe("Binary Editor Visual Regression - Edit View", () => {
  test("edit page empty state", async ({ page }) => {
    await gotoSettled(page, "/tools/binary-rom-editor/edit");
    // Hydration is not the state being photographed: the page shows its
    // "Loading editor..." spinner until the document effect has run, and the
    // spinner's animation then stops the screenshot from ever stabilising.
    // Wait for the state being photographed. (Two elements carry the text on
    // large screens - the empty state and the file-info panel.)
    await expect(page.getByText("No file loaded").first()).toBeVisible({ timeout: 30_000 });
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot("binary-edit-empty.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });

  test("edit page with a document loaded", async ({ page, isMobile }) => {
    // Document-load shots run on the four desktop browser projects only. The
    // layout keys on CSS breakpoints (`useIsSmallScreen` is max-width 1023px),
    // which the Responsive block below pins once per breakpoint on chromium;
    // the emulated projects add touch, a user agent and a device pixel ratio,
    // none of which this layout reacts to, so they would cost seven baselines
    // without adding a signal. An earlier version of this comment blamed the
    // fixture's stability under emulation - the emulated projects never ran
    // the fixture; the instability was a seeding race on the desktop projects,
    // fixed in `openEditorWithDocument`.
    test.skip(Boolean(isMobile), "document-load shots run on the desktop browser projects only");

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
    // ipad-pro-12 is 1024px wide and does render this header, but it is an
    // emulated device, and document-load shots run on the desktop browser
    // projects only - see "edit page with a document loaded".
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
    // Same rule as the header: large-screen chrome, desktop browser projects
    // only.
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
  // (HexDataGrid.tsx:232) handles only navigation - arrows, Home, End - so
  // typing hex digits over a byte does nothing. The only wired edit paths are
  // cut and paste (`views/edit/Page.tsx:478,480`), which need clipboard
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
    await gotoSettled(page, "/tools/binary-rom-editor/compare");
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot("binary-compare-empty.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });
});

test.describe("Binary Editor Visual Regression - Export", () => {
  test("export page with a document", async ({ page }) => {
    // The page exports a stored document: 4 KB of zeroes, so the preview is the same every run.
    const id = await createStoredBinaryDocument(page, "visual-fixture");

    await gotoSettled(page, `/tools/binary-rom-editor/export/?id=${id}`);
    await expect(page.getByRole("heading", { name: "Export Format" })).toBeVisible({ timeout: 30_000 });
    await hideDevIndicator(page);
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot("binary-export.png", FULL_SHOT);
  });
});

