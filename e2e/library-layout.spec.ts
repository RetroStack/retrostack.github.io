import { test, expect } from "@playwright/test";
import { gotoSettled, reloadSettled, settle } from "./support/settle";
import { PHONE, TABLET, expectNoHorizontalOverflow } from "./support/layout";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import {
  ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
} from "@/core/lib/storage/keys";

/**
 * The three library pages scroll sideways on a phone.
 *
 * All three overflowed on the same two shared components — `LibraryFiltersBase`
 * pinned the search box and the sort row side by side at any width, and
 * `SortControls`' dropdown could not shrink below its minimum. Measured at
 * 390px: character-rom-editor +108, chiptune-studio +29, binary-rom-editor +29.
 * All four pages measured 0 at 820, 1023 and 1440, so this is phone-only.
 *
 * Horizontal page scroll is the one layout failure that is both trivially
 * measurable and always wrong: it means content the user can only reach with a
 * gesture no phone UI suggests.
 */

/** Browser-side code cannot see Node imports, so the keys are passed in. */
const sessionKeys = {
  file: ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  name: ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
};

// The tips overlay and the onboarding tour both open on a first visit, and
// their backdrops intercept clicks — and a tour panel of its own is wide enough
// to change what "the page overflows" means.
test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

const LIBRARIES = [
  { name: "character ROM editor", path: "/tools/character-rom-editor" },
  { name: "chiptune studio", path: "/tools/chiptune-studio" },
] as const;

for (const library of LIBRARIES) {
  test.describe(`${library.name} library`, () => {
    test("does not scroll sideways on a phone", async ({ page }) => {
      await page.setViewportSize(PHONE);
      await gotoSettled(page, library.path);
      await expectNoHorizontalOverflow(page, `${library.name} at ${PHONE.width}px`);
    });

    test("does not scroll sideways with the filters expanded", async ({ page }) => {
      // The expanded panel is a second offender: two columns of a 200px-minimum
      // dropdown need more than a phone is wide.
      await page.setViewportSize(PHONE);
      await gotoSettled(page, library.path);

      const filters = page.getByRole("button", { name: /filter/i }).first();
      if ((await filters.count()) > 0) {
        await filters.click();
        await settle(page);
      }

      await expectNoHorizontalOverflow(page, `${library.name} filters at ${PHONE.width}px`);
    });

    test("does not scroll sideways on a tablet", async ({ page }) => {
      await page.setViewportSize(TABLET);
      await gotoSettled(page, library.path);
      await expectNoHorizontalOverflow(page, `${library.name} at ${TABLET.width}px`);
    });
  });
}

/**
 * The binary editor's library needs a document first.
 *
 * Its filter bar does not render on an empty library, and the library *is*
 * empty on a fresh profile — so measuring it without seeding passes for the
 * wrong reason. This stages a file into the editor the way the landing page
 * does, saves it, and then measures the library it lands in.
 */
test.describe("binary ROM editor library", () => {
  // One project, not twelve. Seeding means driving the editor and its Save As
  // dialog, which is several times the work of the cases above and times out
  // under the full matrix running in parallel. What it adds — that the filter
  // bar renders and fits once a document exists — does not vary by engine or
  // device, and the two libraries above already exercise the same shared
  // components on every project.

  async function seedDocument(page: import("@playwright/test").Page) {
    // Seeded at desktop width, then measured at phone width. Below `lg` the
    // editor's Save lives in an overflow menu, and the document ends up in the
    // same IndexedDB store either way — so driving the wide toolbar is the
    // simpler route to the state this test is actually about.
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoSettled(page, "/tools/binary-rom-editor/edit");

    const bytes = new Uint8Array(256);
    for (let i = 0; i < 256; i++) bytes[i] = i;

    await page.evaluate(
      ({ data, keys }) => {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "overflow-probe.bin");
      },
      { data: Buffer.from(bytes).toString("base64"), keys: sessionKeys },
    );

    await reloadSettled(page);

    // "Save As", not "Save": a freshly opened file is not dirty, so Save is
    // disabled — and Save As is what puts a new document into the library.
    await page.getByRole("button", { name: /^save as$/i }).first().click();
    await settle(page);

    // Targeted by placeholder and exact label: the dialog's confirm stays
    // disabled until the name is both non-empty and unused, and a looser
    // selector picked up the description field on some engines.
    // Scoped to the dialog: the toolbar's own (disabled) Save button carries the
    // same accessible name, so an unscoped lookup is ambiguous.
    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Enter document name").fill("Overflow probe");
    const confirm = dialog.getByRole("button", { name: "Save", exact: true });
    await expect(confirm).toBeEnabled();
    await confirm.click();

    // Wait for the toast, which `handleSaveAsConfirm` emits between the awaited
    // write and the navigation. It is the only signal that means the document
    // is in IndexedDB.
    //
    // Two weaker ones were tried first and both lied. `?id=` in the URL is a
    // step *after* the save that a loaded machine had not reached by 30s. The
    // dialog closing looked airtight — `SaveAsModal.handleSave` awaits `onSave`
    // before calling `onClose` — but a run with the dialog gone still landed on
    // the library's empty state, so something closes it without a write and the
    // seed reported success on a document that did not exist.
    await expect(page.getByText('Saved as "Overflow probe"')).toBeVisible({ timeout: 30_000 });
    await settle(page);
  }

  test("does not scroll sideways on a phone, with a document to filter", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "seeding is slow; one project is enough");

    await seedDocument(page);

    await page.setViewportSize(PHONE);
    await gotoSettled(page, "/tools/binary-rom-editor");

    // The premise: without a document the filter bar is not rendered at all and
    // the assertion below would pass on an empty page. Asserting the card too,
    // not just the search box, is what makes the seed's success the thing being
    // relied on rather than assumed.
    await expect(page.getByText("Overflow probe").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByPlaceholder(/search/i).first()).toBeVisible();

    await expectNoHorizontalOverflow(page, `binary library at ${PHONE.width}px`);
  });
});
