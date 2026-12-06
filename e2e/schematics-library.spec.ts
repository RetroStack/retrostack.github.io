import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { zipSync } from "fflate";
import { gotoSettled, settle } from "./support/settle";
import { LIBRARY, REV_G, box, openViewer, pane, prepareViewer, schematicCanvas } from "./support/schematics";

/**
 * The KiCad Viewer around the viewer: the library, the project files in Files, importing one's
 * own project, printing, and a phone. The viewer itself is `schematics-viewer.spec.ts`.
 */

const PHONES = ["iphone-se", "iphone-16", "iphone-16-pro-max"];

test.beforeEach(async ({ page }) => {
  await prepareViewer(page);
});

/** The mini fixture's KiCad files, zipped inside a folder as GitHub's Download ZIP packs a repository. */
function miniZip(): Buffer {
  const dir = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
  const entries = Object.fromEntries(
    readdirSync(dir)
      .filter((name) => /\.kicad_(pro|sch)$/.test(name))
      .map((name) => [`mini-main/${name}`, new Uint8Array(readFileSync(path.join(dir, name)))]),
  );
  return Buffer.from(zipSync(entries));
}

const main = (page: Page) => page.locator("main");
const card = (page: Page, name: string) => main(page).locator(".card-retro").filter({ has: page.getByRole("heading", { name, exact: true }) });

async function openLibrary(page: Page) {
  await gotoSettled(page, LIBRARY);
  await expect(main(page).getByRole("heading", { name: /^TRS-80 Model I/ })).toHaveCount(8, { timeout: 60_000 });
}

test.describe("the library and Files", () => {
  test("seeds the hosted projects into Files, where Open lands on the project's own page", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");
    await openLibrary(page);
    await expect(card(page, "XRX")).toBeVisible();

    await gotoSettled(page, "/tools/files");
    const listing = page.getByRole("listbox", { name: "Files" });
    await listing.getByRole("option", { name: /KiCad Projects/ }).dblclick();
    await settle(page);
    await expect(listing.getByRole("option", { name: /\.kicad\.json/ })).toHaveCount(9);
    await listing.getByRole("option", { name: /TRS-80 Model I Rev G\.kicad\.json/ }).click();
    await page.getByRole("complementary", { name: "Selected item" }).getByRole("button", { name: "Open" }).click();
    await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-g-e1\/?$/, { timeout: 60_000 });
    await expect(schematicCanvas(page)).toBeVisible({ timeout: 60_000 });
  });

  test("imports a zipped project, opens it, renames it and deletes it", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");
    await openLibrary(page);
    await page.getByRole("link", { name: /Import/ }).first().click();
    await expect(page).toHaveURL(/\/tools\/schematics\/import\/?$/);
    await expect(page.getByRole("button", { name: "Choose a file" })).toBeEnabled();
    await page.locator('input[type="file"][accept*=".zip"]').setInputFiles({ name: "mini-main.zip", mimeType: "application/zip", buffer: miniZip() });

    // The fixture has no board, which the import notes, so the page stops to say so before opening it.
    await expect(page.getByText(/no board view/)).toBeVisible({ timeout: 60_000 });
    await page.getByRole("link", { name: "Open the project" }).click();
    await expect(page).toHaveURL(/\/tools\/schematics\/view\/\?file=/);
    await expect(schematicCanvas(page)).toBeVisible({ timeout: 60_000 });
    await expect(pane(page, "PCB")).toHaveCount(0);

    await openLibrary(page);
    const imported = card(page, "Mini fixture");
    await imported.getByRole("button", { name: "Project actions" }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await page.getByPlaceholder("Enter new name...").fill("Mini renamed");
    await page.getByRole("button", { name: "Rename", exact: true }).click();
    await expect(card(page, "Mini renamed")).toBeVisible();

    await card(page, "Mini renamed").getByRole("button", { name: "Project actions" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(card(page, "Mini renamed")).toHaveCount(0);
    await expect(main(page).getByRole("heading", { name: /^TRS-80 Model I/ })).toHaveCount(8);
  });
});

test("prints only the report, across more than one page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "PDF output is Chromium's");
  // Every pin on ground: far more rows than one page holds.
  await openViewer(page, `${REV_G}?select=net:GND`);
  await page.emulateMedia({ media: "print" });
  await expect(schematicCanvas(page)).toBeHidden();
  await expect(page.locator("header").first()).toBeHidden();
  // The report's own title carries the revision; the page's screen-reader heading does not.
  await expect(page.getByRole("heading", { level: 1, name: /TRS-80 Model I Rev G · Rev/ })).toBeVisible();

  const pdf = (await page.pdf({ format: "A4" })).toString("latin1");
  const pages = pdf.match(/\/Type\s*\/Page(?!s)/g) ?? [];
  expect(pages.length).toBeGreaterThan(1);
});

test.describe("on a phone", () => {
  test("fits the library and the viewer to the screen, with touch-sized pane toggles", async ({ page }, testInfo) => {
    test.skip(!PHONES.includes(testInfo.project.name), "phone projects only");
    await openLibrary(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

    await openViewer(page, REV_G);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    // The icon toggles alone: the canvases' zoom buttons and the text toggles are their own controls.
    const toggles = { Schematic: ["Follow", "Zoom to fit"], PCB: ["View back", "Follow", "Zoom to fit"] } as const;
    for (const [name, labels] of Object.entries(toggles) as [keyof typeof toggles, readonly string[]][]) {
      for (const label of labels) {
        const { width, height } = await box(pane(page, name).getByRole("button", { name: label, exact: true }));
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
      }
    }
  });
});
