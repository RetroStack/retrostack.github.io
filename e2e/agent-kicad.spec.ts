import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/fixtures";
import { zipSync } from "fflate";
import { inspector, param, prepareViewer, REV_G, schematicCanvas } from "./support/schematics";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The KiCad Viewer's library, import and viewer pages through WebMCP, over the browser's own storage. */

const LIBRARY_TOOLS = [
  "kicad_delete_projects",
  "kicad_download_project",
  "kicad_go_to",
  "kicad_list_projects",
  "kicad_open_project",
  "kicad_pin_project",
  "kicad_rename_project",
  "kicad_set_library_view",
];

const IMPORT_TOOLS = ["kicad_go_to", "kicad_import_project"];
const VIEWER_TOOLS = [
  "kicad_download_project",
  "kicad_find_items",
  "kicad_get_notes",
  "kicad_get_project",
  "kicad_get_selection",
  "kicad_get_sheet",
  "kicad_go_to",
  "kicad_select_items",
  "kicad_set_view",
];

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
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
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
  await expect(dialog.getByText(`Delete "Mini renamed"?`)).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toMatchObject({ ok: true, result: { deleted: [expect.any(String)] } });
  await expect(cards(page).filter({ hasText: "Mini renamed" })).toHaveCount(0);
});

test("finds and selects a pin's net on a hosted board, reads its pins, and turns the board over", async ({ page }) => {
  await page.goto(REV_G);
  await waitForAgentTools(page, VIEWER_TOOLS, 60_000);
  await expect(schematicCanvas(page)).toBeVisible({ timeout: 60_000 });

  expect(await callAgentTool(page, "kicad_get_project")).toMatchObject({ ok: true, result: { title: expect.stringContaining("TRS-80"), board: { footprints: expect.any(Number) } } });
  const found = await callAgentTool(page, "kicad_find_items", { query: "Z40:6" });
  expect(found).toMatchObject({ ok: true, result: { results: [{ kind: "pin", pin: "Z40:6", net: "/CPU/ZCLK", select: "pin:Z40:6" }] } });

  // The pin's net is selected, as the search box selects it, and the address bar follows.
  expect(await callAgentTool(page, "kicad_select_items", { items: ["pin:Z40:6"] })).toMatchObject({ ok: true, result: { selected: [{ name: "/CPU/ZCLK" }] } });
  await expect(inspector(page).getByText("1 item selected")).toBeVisible();
  await expect.poll(() => param(page, "select")).toBe("net:/CPU/ZCLK");
  const pins = await callAgentTool(page, "kicad_get_selection", { format: "tsv" });
  expect((pins.result as { text: string }).text).toContain("\tZ40\t");

  expect(await callAgentTool(page, "kicad_set_view", { boardSide: "back" })).toMatchObject({ ok: true, result: { boardSide: "back" } });
  await expect(page.getByRole("region", { name: "PCB" })).toContainText("PCB · Back");
  await expect.poll(() => param(page, "side")).toBe("back");

  // Parts coloured by a diagnosis, as a test harness link colours them: the legend and the address follow.
  const marks = [
    { ref: "Z19", state: "suspect" },
    { ref: "Z20", state: "suspect" },
    { ref: "Z1", state: "tested-good" },
  ];
  expect(await callAgentTool(page, "kicad_set_view", { marks })).toMatchObject({ ok: true, result: { marks: { suspect: ["Z19", "Z20"], "tested-good": ["Z1"] } } });
  await expect(page.getByRole("region", { name: "Diagnosis" })).toContainText("Suspect2");
  await expect.poll(() => param(page, "mark")).toBe("suspect:Z19-20|tested-good:Z1");
  expect(await callAgentTool(page, "kicad_get_project")).toMatchObject({ ok: true, result: { view: { marks: { suspect: ["Z19", "Z20"] } } } });
});

test("opens an imported project by its file, where the viewer's tools read it", async ({ page }) => {
  await gotoSettled(page, "/tools/schematics/import/");
  await waitForAgentTools(page, IMPORT_TOOLS);
  await callAgentTool(page, "kicad_import_project", { file: { name: "mini-main.zip", base64: miniZip() } });
  await callAgentTool(page, "kicad_go_to", { page: "library" });
  await waitForAgentTools(page, LIBRARY_TOOLS, 60_000);

  const opening = await callAgentTool(page, "kicad_open_project", { id: "Mini fixture" });
  expect((opening.result as { navigatingTo: string }).navigatingTo).toMatch(/^\/tools\/schematics\/view\/\?file=/);
  await expect(page).toHaveURL(/\/tools\/schematics\/view\/\?file=/);
  await waitForAgentTools(page, VIEWER_TOOLS, 60_000);
  const project = await callAgentTool(page, "kicad_get_project");
  expect(project).toMatchObject({ ok: true, result: { title: "Mini fixture", board: null, view: { link: expect.stringMatching(/\/tools\/schematics\/view\/\?file=/) } } });
  expect(await callAgentTool(page, "kicad_get_sheet", { sheet: "ChanA" })).toMatchObject({ ok: true, result: { sheet: "/ChanA/", parent: "Root" } });
});
