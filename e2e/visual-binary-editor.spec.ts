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
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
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
 * The handoff is one-shot: the page's load effect reads the two sessionStorage
 * keys and removes them in the same pass (`views/edit/Page.tsx`), and the
 * `pendingFileRef` that makes a re-run of that effect safe lives in the
 * component instance, so it survives a re-run but not a reload - while the
 * removal survives both. Whichever page instance runs the effect first after
 * the keys appear consumes the file.
 *
 * The first version of this helper wrote the keys into an already-open edit
 * page with `page.evaluate` and then reloaded. That left the pre-reload page
 * two chances to eat the file: `networkidle` is a network condition, not a
 * hydration one, so under the full 11-project matrix its first effect run
 * could land after the seed; and, until `useBinaryLibrary` made
 * `loadCharacterRom` identity-stable, the effect re-ran when the lazy import
 * of the character storage module finished - a route compile later under
 * `next dev`. Either way the reloaded page fell through to an
 * empty document and the wait below timed out on a page that was never going
 * to change. The failing run's step timings separated cleanly on the length
 * of the reload.
 *
 * Seeding through `addInitScript` closes both windows: the keys are in place
 * before any page script runs, and there is one navigation, so there is no
 * second page instance to lose a race to. The script re-runs on every later
 * navigation of this page, so a test that navigated twice would import the
 * file twice; none here does.
 */
async function openEditorWithDocument(page: Page): Promise<void> {
  const base64 = Buffer.from(rampBytes()).toString("base64");

  await page.addInitScript(
    ({ data, keys }) => {
      try {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "visual-fixture.bin");
      } catch {
        // Unlike the overlay helper, a throw here is not a visible degradation:
        // the document never loads, and the wait below fails on the missing
        // grid rather than silently baselining the empty state.
      }
    },
    { data: base64, keys: sessionKeys },
  );

  await page.goto("/tools/binary-rom-editor/edit", { waitUntil: "networkidle" });

  // A positive signal, not the absence of a negative one. The previous wait -
  // for "No file loaded" to have a count of 0 - was wrong in two ways: it is
  // also satisfied while the page shows its "Loading editor..." spinner, and
  // on the success path there is a render between the two load effects where
  // the empty state is briefly real. Hex and ASCII cells carry `data-offset`
  // and exist only once the grid has data; the grid is the layout's content at
  // every viewport, and rows render from offset 0, so the first cell is always
  // the same one. 30s is an upper bound for a cold route compile under the
  // full matrix, not a delay - it resolves in a few seconds.
  await expect(page.locator("[data-offset]").first()).toBeVisible({ timeout: 30_000 });

  // Both sidebars keep working after the document lands, and both transients
  // sit inside the full-page shots: the file-info panel shows "Calculating..."
  // until the checksums resolve and the character-ROM panel "Analyzing..."
  // while it scans for regions. A count of 0 also holds at viewports where the
  // sidebars are not rendered.
  await expect(page.getByText("Calculating...")).toHaveCount(0);
  await expect(page.getByText("Analyzing...")).toHaveCount(0);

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
    // `networkidle` is not hydration: under the full matrix this page has been
    // caught still on its "Loading editor..." spinner half a second later, and
    // the spinner's animation then stops the screenshot from ever stabilising.
    // Wait for the state being photographed. (Two elements carry the text on
    // large screens - the empty state and the file-info panel.)
    await expect(page.getByText("No file loaded").first()).toBeVisible({ timeout: 30_000 });
    await waitForStableState(page);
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
    await page.goto("/tools/binary-rom-editor/compare", { waitUntil: "networkidle" });
    await waitForStableState(page);
    await expect(page).toHaveScreenshot("binary-compare-empty.png", { ...FULL_SHOT, mask: MASK_VOLATILE(page) });
  });
});
