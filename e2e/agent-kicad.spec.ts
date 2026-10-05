import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { zipSync } from "fflate";
import { prepareViewer } from "./support/schematics";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";

/** The KiCad Viewer's library and import pages through WebMCP, over the browser's own storage. */

const LIBRARY_TOOLS = [
  "kicad_delete_projects",
  "kicad_go_to",
  "kicad_list_projects",
  "kicad_open_project",
  "kicad_pin_project",
  "kicad_rename_project",
  "kicad_set_library_view",
];

const IMPORT_TOOLS = ["kicad_go_to", "kicad_import_project"];

/** The mini fixture's KiCad files, zipped inside a folder as GitHub's Download ZIP packs a repository. */
function miniZip(): string {
  const dir = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
  const entries = Object.fromEntries(
    readdirSync(dir)
      .filter((name) => /\.kicad_(pro|sch)$/.test(name))
      .map((name) => [`mini-main/${name}`, new Uint8Array(readFileSync(path.join(dir, name)))]),
  );
  return Buffer.from(zipSync(entries)).toString("base64");
}

const cards = (page: Page) => page.locator("main .card-retro").getByRole("heading", { level: 3 });

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "WebMCP ships in Chromium");
  await installWebMcp(page);
  await prepareViewer(page);
});

test("pins and finds a hosted board in the library, then opens it at its own address", async ({ page }) => {
  await gotoSettled(page, "/tools/schematics/");
  await waitForAgentTools(page, LIBRARY_TOOLS, 60_000);

  expect(await callAgentTool(page, "kicad_pin_project", { id: "XRX", pinned: true })).toMatchObject({ ok: true, result: { pinned: true } });
  await expect(cards(page).first()).toHaveText("XRX");

  const shown = await callAgentTool(page, "kicad_set_library_view", { search: "Rev G" });
  expect(shown).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "TRS-80 Model I Rev G", origin: "built-in", hasBoard: true }] } });
  await expect(cards(page)).toHaveText(["TRS-80 Model I Rev G"]);

  const opening = await callAgentTool(page, "kicad_open_project", { id: "TRS-80 Model I Rev G" });
  expect(opening).toEqual({ ok: true, result: { navigatingTo: "/tools/schematics/trs80-model-i-g-e1/" } });
  await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-g-e1\/?$/, { timeout: 60_000 });
});

test("imports a project, then renames and deletes it in the library, the delete confirmed on the page", async ({ page }) => {
  await gotoSettled(page, "/tools/schematics/import/");
  await waitForAgentTools(page, IMPORT_TOOLS);

  // The fixture has no board, which the import notes, so the page stays to say so.
  const imported = await callAgentTool(page, "kicad_import_project", { file: { name: "mini-main.zip", base64: miniZip() } });
  expect(imported).toMatchObject({ ok: true, result: { name: "Mini fixture.kicad.json", folder: "/KiCad Projects" } });
  expect((imported.result as { notes: string[] }).notes).toContain("mini.kicad_pcb not found; the project has no board view");
  await expect(page.getByText(/no board view/)).toBeVisible();

  expect(await callAgentTool(page, "kicad_go_to", { page: "library" })).toEqual({ ok: true, result: { navigatingTo: "/tools/schematics/" } });
  await expect(page).toHaveURL(/\/tools\/schematics\/?$/);
  await waitForAgentTools(page, LIBRARY_TOOLS, 60_000);

  const listed = await callAgentTool(page, "kicad_list_projects", { origin: ["imported"] });
  expect(listed).toMatchObject({ ok: true, result: { matched: 1, projects: [{ name: "Mini fixture", origin: "imported", hasBoard: false }] } });

  expect(await callAgentTool(page, "kicad_rename_project", { id: "Mini fixture", name: "Mini renamed" })).toMatchObject({ ok: true, result: { name: "Mini renamed" } });
  await expect(cards(page).filter({ hasText: "Mini renamed" })).toBeVisible();

  // The user answers the confirmation on the page; the call waits for them.
  const deleting = callAgentTool(page, "kicad_delete_projects", { ids: ["Mini renamed"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Delete this project?")).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toMatchObject({ ok: true, result: { deleted: [expect.any(String)] } });
  await expect(cards(page).filter({ hasText: "Mini renamed" })).toHaveCount(0);
});
