import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./support/fixtures";
import { createDefaultConfig } from "@/core/lib/rom/types";
import { encodeCharacterSet } from "@/tools/character-editor/lib/storage/sharing";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Character ROM Editor's agent tools in the browser, through WebMCP, over the real library. */

const LIBRARY_TOOLS = ["charrom_delete_sets", "charrom_duplicate_set", "charrom_go_to", "charrom_list_sets", "charrom_open_set", "charrom_set_library_view", "charrom_update_set"];

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
});

test("copies a built-in set, renames the copy, finds it on the page, and deletes it", async ({ page }) => {
  await gotoSettled(page, "/tools/character-rom-editor/");
  await waitForAgentTools(page, LIBRARY_TOOLS);

  const listed = await callAgentTool(page, "charrom_list_sets", { origin: ["built-in"], limit: 1 });
  const [builtIn] = (listed.result as { sets: { id: string }[] }).sets;
  expect(builtIn).toBeDefined();

  const copied = await callAgentTool(page, "charrom_duplicate_set", { id: builtIn!.id, name: "Agent copy", open: false });
  const { id } = copied.result as { id: string };
  expect(await callAgentTool(page, "charrom_update_set", { id, name: "Agent font" })).toEqual({ ok: true, result: { id, name: "Agent font" } });

  expect(await callAgentTool(page, "charrom_set_library_view", { search: "Agent font" })).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ id }] } });
  await expect(page.getByText("Agent font").first()).toBeVisible();

  // The user answers the confirmation on the page; the call waits for them.
  const deleting = callAgentTool(page, "charrom_delete_sets", { ids: [id] });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(`Delete "Agent font"?`)).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toEqual({ ok: true, result: { deleted: [id] } });
  await expect(page.getByText("Agent font")).toHaveCount(0);
});

test("creates a set on the New page, exports it on Export All, and opens an importer from the hub", async ({ page }) => {
  await gotoSettled(page, "/tools/character-rom-editor/add/");
  await waitForAgentTools(page, ["charrom_create_set", "charrom_go_to", "charrom_list_copy_sources"]);
  const created = await callAgentTool(page, "charrom_create_set", { name: "Agent blank", width: 6, height: 9, characters: 4 });
  const { id, navigatingTo } = created.result as { id: string; navigatingTo: string };
  expect(navigatingTo).toBe(`/tools/character-rom-editor/edit?id=${id}`);
  await page.waitForURL(new RegExp(`/edit/?\\?id=${id}`));

  await gotoSettled(page, "/tools/character-rom-editor/export-all/");
  await waitForAgentTools(page, ["charrom_export_sets", "charrom_go_to", "charrom_list_sets"]);
  const exported = await callAgentTool(page, "charrom_export_sets", { ids: ["Agent blank"] });
  const file = JSON.parse((exported.result as { text: string }).text) as { characterSets: { metadata: { id: string }; config: { width: number; height: number } }[] };
  expect(file.characterSets).toEqual([expect.objectContaining({ metadata: expect.objectContaining({ id }), config: expect.objectContaining({ width: 6, height: 9 }) })]);

  await gotoSettled(page, "/tools/character-rom-editor/import/");
  await waitForAgentTools(page, ["charrom_go_to"]);
  expect(await callAgentTool(page, "charrom_go_to", { page: "import-text" })).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/import/text/" } });
  await page.waitForURL(/\/import\/text\/$/);
});

test("reads a shared set's glyphs and saves it to the library", async ({ page }) => {
  const diagonal = { pixels: Array.from({ length: 8 }, (_, row) => Array.from({ length: 8 }, (_, col) => row === col)) };
  await gotoSettled(page, `/tools/character-rom-editor/shared/#${encodeCharacterSet("Agent share", "", [diagonal], createDefaultConfig())}`);
  await waitForAgentTools(page, ["charrom_get_shared", "charrom_go_to", "charrom_save_shared"]);

  expect(await callAgentTool(page, "charrom_get_shared", {})).toMatchObject({
    ok: true,
    result: { name: "Agent share", width: 8, height: 8, characters: 1, glyphs: [{ index: 0, rows: ["#.......", ".#......", "..#.....", "...#....", "....#...", ".....#..", "......#.", ".......#"] }] },
  });
  const saved = await callAgentTool(page, "charrom_save_shared", { name: "Agent saved share" });
  const { id } = saved.result as { id: string };
  await page.waitForURL(new RegExp(`/edit/?\\?id=${id}`));
});

test("imports a ROM dump, a font and an image sheet through the importers' tools", async ({ page }) => {
  const fixture = (name: string) => readFileSync(join(process.cwd(), "test-fixtures", "character-editor", name)).toString("base64");

  await gotoSettled(page, "/tools/character-rom-editor/import/binary/");
  await waitForAgentTools(page, ["charrom_go_to", "charrom_import_binary"]);
  // cyber.bin is 1 KB of 8×8 characters: 128 of them.
  const rom = await callAgentTool(page, "charrom_import_binary", { file: { name: "cyber.bin", base64: fixture("cyber.bin") }, preview: true, glyphLimit: 0 });
  expect(rom).toEqual({ ok: true, result: { name: "cyber", characters: 128, width: 8, height: 8, bytes: 1024, glyphs: [] } });

  // The real rasterizer, in its worker.
  await gotoSettled(page, "/tools/character-rom-editor/import/font/");
  await waitForAgentTools(page, ["charrom_go_to", "charrom_import_font"]);
  const font = await callAgentTool(page, "charrom_import_font", { file: { name: "OpenDyslexic3-Regular.ttf", base64: fixture("OpenDyslexic3-Regular.ttf") }, startCode: 65, endCode: 66, width: 8, height: 8, preview: true, glyphLimit: 1 });
  expect(font).toMatchObject({ ok: true, result: { characters: 2, imported: 2 } });
  expect((font.result as { glyphs: { rows: string[] }[] }).glyphs[0]!.rows.join("")).toContain("#");
  // The same font packed as WOFF2 draws the same two letters.
  const packed = await callAgentTool(page, "charrom_import_font", { file: { name: "OpenDyslexic3-Regular.woff2", base64: fixture("OpenDyslexic3-Regular.woff2") }, startCode: 65, endCode: 66, width: 8, height: 8, preview: true, glyphLimit: 1 });
  expect((packed.result as { glyphs: unknown[] }).glyphs).toEqual((font.result as { glyphs: unknown[] }).glyphs);

  // A PNG this tool exported carries its own grid, so it needs no settings.
  await gotoSettled(page, "/tools/character-rom-editor/import/image/");
  await waitForAgentTools(page, ["charrom_go_to", "charrom_import_image"]);
  const sheet = await callAgentTool(page, "charrom_import_image", { file: { name: "cyber.png", base64: fixture("cyber.png") }, name: "Agent sheet" });
  const { id } = sheet.result as { id: string };
  expect(sheet).toMatchObject({ ok: true, result: { name: "Agent sheet", width: 8, height: 8 } });
  await page.waitForURL(new RegExp(`/edit/?\\?id=${id}`));
});

test("draws, transforms and saves characters in the editor, and restores a snapshot as a step undo takes back", async ({ page }) => {
  await gotoSettled(page, "/tools/character-rom-editor/add/");
  await waitForAgentTools(page, ["charrom_create_set", "charrom_go_to", "charrom_list_copy_sources"]);
  const created = await callAgentTool(page, "charrom_create_set", { name: "Agent drawing", characters: 4 });
  const { id } = created.result as { id: string };
  await page.waitForURL(new RegExp(`/edit/?\\?id=${id}`));
  await waitForAgentTools(page, ["charrom_get_set", "charrom_set_characters", "charrom_restore_snapshot"]);

  const ring = ["..####..", ".#....#.", "#......#", "#......#", "#......#", "#......#", ".#....#.", "..####.."];
  expect(await callAgentTool(page, "charrom_set_characters", { characters: [{ index: 0, rows: ring }] })).toEqual({ ok: true, result: { changed: [0] } });
  expect(await callAgentTool(page, "charrom_create_snapshot", { name: "Ring" })).toMatchObject({ ok: true, result: { name: "Ring" } });
  await callAgentTool(page, "charrom_transform_characters", { op: "invert", indices: [0] });
  expect(await callAgentTool(page, "charrom_read_characters", { indices: [0] })).toMatchObject({ ok: true, result: { characters: [{ rows: [`##....##`, ...ring.slice(1).map((row) => row.replace(/[#.]/g, (pixel) => (pixel === "#" ? "." : "#")))] }] } });
  expect(await callAgentTool(page, "charrom_save_set", {})).toEqual({ ok: true, result: { name: "Agent drawing", unsavedChanges: false } });

  // A restore of every character is one step of the history, so nothing is asked - and undo takes it back.
  expect(await callAgentTool(page, "charrom_restore_snapshot", { id: "Ring" })).toEqual({ ok: true, result: { restored: "Ring", characters: 4 } });
  expect(await callAgentTool(page, "charrom_read_characters", { indices: [0] })).toMatchObject({ ok: true, result: { characters: [{ rows: ring }] } });
  expect(await callAgentTool(page, "charrom_get_set", {})).toMatchObject({ ok: true, result: { unsavedChanges: true } });

  expect(await callAgentTool(page, "charrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
  expect(await callAgentTool(page, "charrom_read_characters", { indices: [0] })).toMatchObject({ ok: true, result: { characters: [{ rows: [`##....##`, ...ring.slice(1).map((row) => row.replace(/[#.]/g, (pixel) => (pixel === "#" ? "." : "#")))] }] } });
  expect(await callAgentTool(page, "charrom_get_set", {})).toMatchObject({ ok: true, result: { unsavedChanges: false } });
});
