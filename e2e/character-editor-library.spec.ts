import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, reloadSettled } from "./support/settle";
import {
  libraryEditButtons,
  waitForLibrary,
} from "./support/characterEditor";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";

/**
 * E2E tests for the Character ROM Editor's library page
 *
 * Tests cover:
 * 1. Page loading and initial state
 * 2. Pagination
 *
 * The edit page's tests are in character-editor-edit.spec.ts.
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
    await expect(page).toHaveURL(/\/edit\/?\?id=/);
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
