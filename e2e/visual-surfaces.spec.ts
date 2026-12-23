/**
 * Visual baselines for the surfaces that had none, in both themes.
 *
 * The other visual specs cover the pages a tool opens on. These are the parts
 * a user reaches from there, and they are where status colours, muted text and
 * borders are densest: the KiCad Viewer's chrome and its inspector, the Files
 * details pane, a Substitution Finder result, a part on the Datasheets page, a
 * catalogue part, the assistant's panel and the confirmation an agent's call
 * waits on. A change to a colour token lands on all of them and none of them
 * was in a picture.
 *
 * Every shot is of one element. A full page is long enough for two percent of
 * it to hold a whole panel, and its height moves with anything that arrives
 * late.
 *
 * Baselines live in e2e/visual-surfaces.spec.ts-snapshots/.
 */

import { expect, test, type Locator, type Page } from "@playwright/test";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { REV_G, inspector, openViewer, paneBar, search } from "./support/schematics";
import { gotoSettled, hideDevIndicator, settleForScreenshot } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";

/** The viewer loads a board of several megabytes, and a route's first visit compiles it. */
test.describe.configure({ timeout: 120_000 });

/**
 * The Files details pane writes a date out, in the browser's zone and language.
 *
 * The window is tall enough for each element to be where the page puts it. One
 * that has to be scrolled to ends up under the site's fixed header, which is
 * then in its picture.
 */
test.use({ timezoneId: "UTC", locale: "en-US", viewport: { width: 1280, height: 1000 } });
const NOW = new Date("2026-06-01T12:00:00Z");

const SHOT = { maxDiffPixelRatio: 0.01 } as const;

/** Picks the theme before the page's own scripts read it, so nothing is shot mid-fade. */
async function useTheme(page: Page, theme: "dark" | "light") {
  await page.addInitScript((value) => localStorage.setItem("retrostack-theme", value), theme);
}

async function shoot(page: Page, element: Locator, name: string) {
  await hideDevIndicator(page);
  await settleForScreenshot(page);
  // The pointer is where the last click left it, and a hover state is not what is being recorded.
  await page.mouse.move(0, 0);
  await expect(element).toHaveScreenshot(name, SHOT);
}

for (const theme of ["dark", "light"] as const) {
  test.describe(`Surfaces Visual Regression - ${theme} theme`, () => {
    test.beforeEach(async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "Baselines of the large-screen layout; one engine keeps them");
      await suppressFirstRunOverlays(page);
      await suppressStorageInfoToast(page);
      await useTheme(page, theme);
      await page.clock.setFixedTime(NOW);
    });

    test("the KiCad Viewer's header, a pane's bar and the inspector after a search", async ({ page }) => {
      await openViewer(page, REV_G);
      await shoot(page, page.locator("main header").first(), `viewer-header-${theme}.png`);
      await shoot(page, paneBar(page, "Schematic"), `viewer-pane-bar-${theme}.png`);

      await search(page, "Z40:6");
      await expect(inspector(page).getByText("1 item selected")).toBeVisible();
      await shoot(page, inspector(page), `viewer-inspector-${theme}.png`);
    });

    test("the Files details pane, for a bundled file", async ({ page }) => {
      // The bundled sets are stored the first time their own tool opens.
      await gotoSettled(page, "/tools/character-rom-editor");
      await expect(page.getByRole("button", { name: "Edit", exact: true }).first()).toBeVisible({ timeout: 30_000 });

      await gotoSettled(page, "/tools/files");
      const listing = page.getByRole("listbox", { name: "Files" });
      await listing.getByRole("option", { name: /Character ROMs/ }).dblclick();
      await listing.getByRole("option").first().click();
      const details = page.getByRole("complementary", { name: "Selected item" });
      await expect(details.getByText("Built in")).toBeVisible();
      // The card for the file. The storage meter under it reports what the browser estimates, which is not the same twice.
      await shoot(page, details.locator(":scope > div").first(), `files-details-${theme}.png`);
    });

    test("a Substitution Finder result", async ({ page }) => {
      await gotoSettled(page, "/tools/substitute-finder/?part=2764");
      await expect(page.getByRole("heading", { name: /Drop-in/i })).toBeVisible({ timeout: 20_000 });
      const card = page.locator("article").first();
      await expect(card).toContainText(/Pins that match\s*28\/28/);
      await shoot(page, card, `finder-result-${theme}.png`);
    });

    test("a part on the Datasheets page", async ({ page }) => {
      await gotoSettled(page, "/resources/datasheets/?part=2764");
      await expect(page.getByRole("heading", { name: "2764", level: 2 })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole("table")).toContainText("VPP");
      await shoot(page, page.locator("main .card-retro").first(), `datasheets-part-summary-${theme}.png`);
      // The readings are a page long. They are taken with the page around them, where the header is in its place.
      await shoot(page, page.locator("main"), `datasheets-part-${theme}.png`);
    });

    test("a catalogue part", async ({ page }) => {
      await gotoSettled(page, "/resources/components/z80/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await shoot(page, page.locator("main"), `catalogue-part-${theme}.png`);
    });

    test("the assistant's panel, where the browser has no GPU to give", async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem("retrostack-owner-mode", "true");
        localStorage.setItem("retrostack-assistant-webdriver", "true");
        Object.defineProperty(navigator, "gpu", { configurable: true, value: { requestAdapter: async () => null } });
      });
      await gotoSettled(page, "/");
      await page.getByRole("button", { name: "Assistant" }).click();
      const panel = page.getByRole("dialog", { name: "Assistant" });
      await expect(panel.getByText(/this browser offers no GPU to it/)).toBeVisible();
      await shoot(page, panel, `assistant-panel-${theme}.png`);
    });

    test("the confirmation an agent's destructive call waits on", async ({ page }) => {
      await installWebMcp(page);
      await gotoSettled(page, "/tools/files/");
      await waitForAgentTools(page, ["files_create_folder", "files_delete_item"]);
      expect(await callAgentTool(page, "files_create_folder", { path: "/Agent Drafts" })).toMatchObject({ ok: true });

      const deleting = callAgentTool(page, "files_delete_item", { path: "/Agent Drafts" });
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText('Delete "Agent Drafts"?')).toBeVisible();
      // The box, not the layer it sits on: that one is the whole window, blurred.
      await shoot(page, dialog.locator(":scope > div").nth(1), `agent-confirm-${theme}.png`);

      await dialog.getByRole("button", { name: "Cancel" }).click();
      expect(await deleting).toMatchObject({ ok: false, error: { code: "declined" } });
    });
  });
}
