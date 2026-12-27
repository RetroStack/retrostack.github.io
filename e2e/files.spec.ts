import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";

/**
 * The Files browser, over the filesystem every tool saves into.
 *
 * The round trip is the point: a document saved from another tool has to
 * appear here, be renameable, and open back into the tool it came from. That
 * is the integration between this tool and every other one, and no unit test
 * can stand in for it — each half runs against its own filesystem instance.
 *
 * Bundled content is seeded on first visit, so the built-in protections can be
 * asserted without creating anything.
 */

/** The listing pane; the folder tree carries the same names. */
function listing(page: Page) {
  return page.getByRole("listbox", { name: "Files" });
}

/** The details rail, whose buttons share their names with the modals'. */
function details(page: Page) {
  return page.getByRole("complementary", { name: "Selected item" });
}

async function openFiles(page: Page): Promise<void> {
  await gotoSettled(page, "/tools/files");
  await expect(listing(page)).toBeVisible();
}

test.describe("the Files browser", () => {
  test("opens on the folders the tools save into", async ({ page }) => {
    await openFiles(page);

    await expect(listing(page).getByRole("option", { name: /Character ROMs/ })).toBeVisible();
    await expect(listing(page).getByRole("option", { name: /Songs/ })).toBeVisible();
  });

  test("shows a character set saved by its own editor", async ({ page }) => {
    // The bundled sets are seeded into the filesystem the first time the
    // character editor's library opens, which is the same store this browses.
    await gotoSettled(page, "/tools/character-rom-editor");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await settle(page);

    await openFiles(page);
    await listing(page).getByRole("option", { name: /Character ROMs/ }).dblclick();
    await settle(page);

    await expect(listing(page).getByRole("option")).not.toHaveCount(0);
  });

  test("shows a song Chiptune Studio keeps, and Open loads it in the editor", async ({ page }) => {
    // Songs are files. The example songs are put into the library the first
    // time it opens, which is the same store this browses; before songs were
    // files, /Songs stayed empty and Open only went to the tool.
    await gotoSettled(page, "/tools/chiptune-studio");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Neon Arcade", { exact: true }).first()).toBeVisible({ timeout: 30_000 });

    await openFiles(page);
    await listing(page).getByRole("option", { name: /Songs/ }).dblclick();
    await settle(page);
    const song = listing(page).getByRole("option", { name: /Neon Arcade\.rsong\.json/ });
    await expect(song).toBeVisible();

    await song.click();
    await details(page).getByRole("button", { name: "Open", exact: true }).click();

    await expect(page).toHaveURL(/\/tools\/chiptune-studio\/edit\/\?file=/);
    await expect(page.getByText("Neon Arcade", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/no longer in your library/i)).toHaveCount(0);
  });

  test("keeps a GAL source saved from the assembler, and Open restores it there", async ({ page }) => {
    // The source is the working copy the assembler always kept; the strip
    // above its editor saves it to Files. Before, /GAL stayed empty and Open
    // only went to the tool.
    await gotoSettled(page, "/tools/gal");
    await page.getByRole("button", { name: "Save As", exact: true }).click();
    await page.getByLabel("File name").fill("round-trip");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("round-trip.pld", { exact: true })).toBeVisible();

    await openFiles(page);
    await listing(page).getByRole("option", { name: /GAL/ }).dblclick();
    await settle(page);
    const file = listing(page).getByRole("option", { name: /round-trip\.pld/ });
    await expect(file).toBeVisible();

    await file.click();
    await details(page).getByRole("button", { name: "Open", exact: true }).click();

    // The link is a request made once: it is taken off the address, and the file is the open one.
    await expect(page).toHaveURL(/\/tools\/gal\/$/);
    await expect(page.getByText("round-trip.pld", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Unsaved changes")).toHaveCount(0);
  });

  test("keeps an assembly source saved from the IDE, and Open restores it there", async ({ page }) => {
    // A program was kept in the browser, per machine, and went anywhere else only as a
    // download. The strip under the IDE's toolbar saves it to Files; before, /Assembly
    // stayed empty and Open only went to the tool.
    await gotoSettled(page, "/tools/ide");
    await page.getByRole("button", { name: "Save As", exact: true }).click();
    await page.getByLabel("File name").fill("round-trip");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("round-trip.asm", { exact: true }).first()).toBeVisible();

    await openFiles(page);
    await listing(page).getByRole("option", { name: /Assembly/ }).dblclick();
    await settle(page);
    const file = listing(page).getByRole("option", { name: /round-trip\.asm/ });
    await expect(file).toBeVisible();

    await file.click();
    await details(page).getByRole("button", { name: "Open", exact: true }).click();

    // The link is a request made once: it is taken off the address, and the file is the program's.
    await expect(page).toHaveURL(/\/tools\/ide\/$/);
    await expect(page.locator("[data-ide-file-strip]").getByText("round-trip.asm", { exact: true })).toBeVisible();
    await expect(page.locator("[data-ide-file-strip]").getByLabel("Unsaved changes")).toHaveCount(0);
  });

  test("keeps a schematic saved from the Logic Simulator, and Open restores it there", async ({ page }) => {
    // A sheet was kept nowhere but in a download. The strip under the simulator's
    // file toolbar saves it to Files; before, /Schematics stayed empty and Open
    // only went to the tool.
    await gotoSettled(page, "/tools/logic");
    await page.getByRole("button", { name: "Save As", exact: true }).click();
    await page.getByLabel("File name").fill("round-trip");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("round-trip.wgl.json", { exact: true })).toBeVisible();

    await openFiles(page);
    await listing(page).getByRole("option", { name: /Schematics/ }).dblclick();
    await settle(page);
    const file = listing(page).getByRole("option", { name: /round-trip\.wgl\.json/ });
    await expect(file).toBeVisible();

    await file.click();
    await details(page).getByRole("button", { name: "Open", exact: true }).click();

    // The link is a request made once: it is taken off the address, and the file is the sheet's.
    await expect(page).toHaveURL(/\/tools\/logic\/$/);
    await expect(page.getByText("round-trip.wgl.json", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Unsaved changes")).toHaveCount(0);
  });

  test("creates a folder, and it is there afterwards", async ({ page }) => {
    await openFiles(page);

    await page.getByRole("button", { name: "New Folder" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Scratch");
    await page.getByRole("dialog").getByRole("button", { name: "Create" }).click();
    await settle(page);

    await expect(listing(page).getByRole("option", { name: /Scratch/ })).toBeVisible();

    // And it survives a reload, because it is in the filesystem rather than in
    // component state.
    await openFiles(page);
    await expect(listing(page).getByRole("option", { name: /Scratch/ })).toBeVisible();
  });

  test("renames a folder of the user's own", async ({ page }) => {
    await openFiles(page);
    await page.getByRole("button", { name: "New Folder" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Before");
    await page.getByRole("dialog").getByRole("button", { name: "Create" }).click();
    await settle(page);

    await listing(page).getByRole("option", { name: /Before/ }).click();
    await details(page).getByRole("button", { name: "Rename" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("After");
    await page.getByRole("dialog").getByRole("button", { name: "Rename" }).click();
    await settle(page);

    await expect(listing(page).getByRole("option", { name: /After/ })).toBeVisible();
    await expect(listing(page).getByRole("option", { name: /Before/ })).toHaveCount(0);
  });

  test("shows a second tab what the first one did, without a reload", async ({ page, context }) => {
    // Each tab answers from an index it built when it opened. Before tabs told
    // each other what they committed, the second one went on showing, and
    // saving from, what it had loaded.
    await openFiles(page);
    const other = await context.newPage();
    await openFiles(other);

    await page.getByRole("button", { name: "New Folder" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Shared");
    await page.getByRole("dialog").getByRole("button", { name: "Create" }).click();
    await settle(page);

    await expect(listing(other).getByRole("option", { name: /Shared/ })).toBeVisible();

    // And the other way: a rename made in the second tab reaches the first.
    await listing(other).getByRole("option", { name: /Shared/ }).click();
    await details(other).getByRole("button", { name: "Rename" }).click();
    await other.getByRole("textbox", { name: "Name" }).fill("Renamed");
    await other.getByRole("dialog").getByRole("button", { name: "Rename" }).click();
    await settle(other);

    await expect(listing(page).getByRole("option", { name: /Renamed/ })).toBeVisible();
    await expect(listing(page).getByRole("option", { name: /Shared/ })).toHaveCount(0);
  });

  test("searches across every folder", async ({ page }) => {
    await openFiles(page);

    await page.getByLabel("Search").fill("ROM");
    await settle(page);

    await expect(page.getByText(/match(es)? across every folder/)).toBeVisible();
  });

  test("refuses to delete or rename a built-in, and says why", async ({ page }) => {
    // Seed the bundled content by visiting the tool that owns it.
    await gotoSettled(page, "/tools/character-rom-editor");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await settle(page);

    await openFiles(page);
    await listing(page).getByRole("option", { name: /Character ROMs/ }).dblclick();
    await settle(page);

    const first = listing(page).getByRole("option").first();
    await first.click();
    await settle(page);

    // The visit above stored the bundled sets, so the folder's first file is one
    // of them. This used to look once for "Built-in" and, not finding it, check
    // that Rename was enabled instead: bundled content that had lost its mark
    // passed.
    const rail = details(page);
    await expect(rail.getByText("Built-in")).toBeVisible();
    // The integration between this tool and every other one: what another
    // tool marks read-only, this one refuses to touch.
    await expect(rail.getByRole("button", { name: "Delete" })).toBeDisabled();
    await expect(rail.getByRole("button", { name: "Rename" })).toBeDisabled();
    await expect(rail.getByRole("button", { name: /^(Lock|Unlock)$/ })).toBeDisabled();
  });

  test("opens a file back into the tool that wrote it", async ({ page }) => {
    await gotoSettled(page, "/tools/character-rom-editor");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await settle(page);

    await openFiles(page);
    await listing(page).getByRole("option", { name: /Character ROMs/ }).dblclick();
    await settle(page);

    // Counted once the listing is there. Counted at once, it could be empty,
    // and the test then skipped where the folder had merely not been drawn.
    const files = listing(page).getByRole("option");
    await expect(files.first()).toBeVisible();
    const count = await files.count();

    // The first row may be the folder's own entry; the Open button is enabled
    // only for a file whose type a tool claims.
    for (let index = 0; index < count; index += 1) {
      await files.nth(index).click();
      const open = details(page).getByRole("button", { name: "Open" });
      if (await open.isEnabled()) {
        await open.click();
        await expect(page).toHaveURL(/character-rom-editor\/edit\/?\?file=/);
        // The set itself, not just the route: the editor used to answer a link
        // from Files with "No character set ID provided".
        await expect(page.getByTestId("editor-canvas")).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText("No character set ID provided")).toHaveCount(0);
        return;
      }
    }
    throw new Error(`None of the ${count} files in Character ROMs offered Open.`);
  });
});
