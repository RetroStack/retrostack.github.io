import { expect, test } from "@playwright/test";
import { createDefaultConfig } from "@/core/lib/rom/types";
import { encodeCharacterSet } from "@/tools/character-editor/lib/storage/sharing";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";

/** The Character ROM Editor's agent tools in the browser, through WebMCP, over the real library. */

const LIBRARY_TOOLS = ["charrom_delete_sets", "charrom_duplicate_set", "charrom_go_to", "charrom_list_sets", "charrom_open_set", "charrom_set_library_view", "charrom_update_set"];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "WebMCP ships in Chromium");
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
