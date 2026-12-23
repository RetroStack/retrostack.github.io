import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Binary ROM Editor library's agent tools in the browser, through WebMCP, over the real library. */

const TOOLS = [
  "binrom_delete_documents",
  "binrom_duplicate_document",
  "binrom_go_to",
  "binrom_list_documents",
  "binrom_open_document",
  "binrom_open_file",
  "binrom_set_library_view",
  "binrom_update_document",
];

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/binary-rom-editor/");
  await waitForAgentTools(page, TOOLS);
});

test("copies a character ROM, renames the copy, finds it on the page, and deletes it", async ({ page }) => {
  // The Character ROM Editor's library stores its built-in sets, which this library then lists as character ROMs.
  await gotoSettled(page, "/tools/character-rom-editor/");
  await expect(page.getByRole("button", { name: /actions/i }).first()).toBeVisible({ timeout: 30_000 });
  await gotoSettled(page, "/tools/binary-rom-editor/");
  await waitForAgentTools(page, TOOLS);

  const listed = await callAgentTool(page, "binrom_list_documents", { limit: 100 });
  const characterRom = (listed.result as { documents: { id: string; characterRom?: boolean }[] }).documents.find((doc) => doc.characterRom);
  expect(characterRom).toBeDefined();

  const copied = await callAgentTool(page, "binrom_duplicate_document", { id: characterRom!.id, name: "Agent copy", open: false });
  const { id } = copied.result as { id: string };
  expect(await callAgentTool(page, "binrom_update_document", { id, name: "Agent font", tags: ["agent"] })).toMatchObject({ ok: true, result: { name: "Agent font", tags: ["agent"] } });

  expect(await callAgentTool(page, "binrom_set_library_view", { search: "Agent font" })).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ id }] } });
  await expect(page.getByText("Agent font").first()).toBeVisible();

  // The user answers the confirmation on the page; the call waits for them.
  const deleting = callAgentTool(page, "binrom_delete_documents", { ids: [id] });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(`Delete "Agent font"?`)).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toEqual({ ok: true, result: { deleted: [id] } });
  await expect(page.getByText("Agent font")).toHaveCount(0);
});

test("opens a file in the editor without saving it", async ({ page }) => {
  const opened = await callAgentTool(page, "binrom_open_file", { file: { name: "agent.rom", base64: Buffer.from(Array.from({ length: 256 }, (_, i) => i)).toString("base64") } });
  expect(opened).toEqual({ ok: true, result: { name: "agent.rom", size: 256, navigatingTo: "/tools/binary-rom-editor/edit" } });
  await expect(page).toHaveURL(/\/tools\/binary-rom-editor\/edit\/?$/);
  await expect(page.getByText("agent.rom").first()).toBeVisible({ timeout: 30_000 });
});

test("creates a document on the New page and imports an Intel HEX file on the Import page", async ({ page }) => {
  await gotoSettled(page, "/tools/binary-rom-editor/add/");
  await waitForAgentTools(page, ["binrom_create_document", "binrom_go_to", "binrom_list_copy_sources"]);
  const created = await callAgentTool(page, "binrom_create_document", { name: "Agent blank", size: 64, fill: "aa" });
  expect(created).toMatchObject({ ok: true, result: { name: "Agent blank", size: 64 } });
  await expect(page).toHaveURL(/\/tools\/binary-rom-editor\/edit\/?\?id=/);

  await gotoSettled(page, "/tools/binary-rom-editor/import/");
  await waitForAgentTools(page, ["binrom_go_to", "binrom_import_file"]);
  const imported = await callAgentTool(page, "binrom_import_file", { file: { name: "agent.hex", text: ":0401000041424344F1\n:00000001FF\n" } });
  expect(imported).toMatchObject({ ok: true, result: { name: "agent", format: "intel-hex", size: 4, startAddress: 256 } });
  await expect(page.getByText("Import Successful!")).toBeVisible();
});

test("compares two files on the Compare page and steps through the differences", async ({ page }) => {
  await gotoSettled(page, "/tools/binary-rom-editor/compare/");
  await waitForAgentTools(page, ["binrom_compare_files", "binrom_get_differences", "binrom_go_to", "binrom_set_compare_view"]);
  const bytes = (values: number[]) => Buffer.from(values).toString("base64");
  const compared = await callAgentTool(page, "binrom_compare_files", {
    original: { name: "old.bin", base64: bytes([0, 1, 2, 3, 4, 5, 6, 7]) },
    modified: { name: "new.bin", base64: bytes([0, 9, 9, 3, 4, 5, 8, 7]) },
  });
  expect(compared).toMatchObject({ ok: true, result: { summary: "3 modified (2 regions)", region: 0 } });
  await expect(page.getByText("3 modified (2 regions)")).toBeVisible();

  expect(await callAgentTool(page, "binrom_get_differences", {})).toMatchObject({ ok: true, result: { total: 2, regions: [{ start: 1, original: "01 02", modified: "09 09" }, { start: 6 }] } });
  expect(await callAgentTool(page, "binrom_set_compare_view", { step: "next" })).toMatchObject({ ok: true, result: { offset: 6, region: 1 } });
});

test("exports a new document as Intel HEX on the Export page", async ({ page }) => {
  await gotoSettled(page, "/tools/binary-rom-editor/add/");
  await waitForAgentTools(page, ["binrom_create_document"]);
  const created = await callAgentTool(page, "binrom_create_document", { name: "Agent export", size: 4, fill: "aa" });
  const { id } = created.result as { id: string };

  await gotoSettled(page, `/tools/binary-rom-editor/export/?id=${id}`);
  await waitForAgentTools(page, ["binrom_export_document", "binrom_get_export", "binrom_go_to", "binrom_open_editor", "binrom_set_export_options"]);
  expect(await callAgentTool(page, "binrom_set_export_options", { format: "intel-hex", intelHex: { bytesPerLine: 4 } })).toMatchObject({
    ok: true,
    result: { format: "intel-hex", filename: "Agent export.hex" },
  });
  expect(await callAgentTool(page, "binrom_export_document", {})).toMatchObject({ ok: true, result: { text: ":04000000AAAAAAAA54\n:00000001FF\n" } });
});

test("edits, searches and bookmarks bytes in the editor", async ({ page }) => {
  await callAgentTool(page, "binrom_open_file", { file: { name: "agent.rom", text: "Agent ROM bytes: HELLO" } });
  await expect(page).toHaveURL(/\/tools\/binary-rom-editor\/edit\/?$/);
  await waitForAgentTools(page, ["binrom_get_document", "binrom_read_bytes", "binrom_search_bytes", "binrom_set_bookmark", "binrom_write_bytes"], 60_000);

  expect(await callAgentTool(page, "binrom_get_document", {})).toMatchObject({ ok: true, result: { name: "agent", fileName: "agent.rom", size: 22, unsavedChanges: false } });
  expect(await callAgentTool(page, "binrom_write_bytes", { offset: 0, hex: "61" })).toMatchObject({ ok: true });
  expect(await callAgentTool(page, "binrom_read_bytes", { offset: 0, length: 5 })).toMatchObject({ ok: true, result: { text: "agent" } });

  expect(await callAgentTool(page, "binrom_search_bytes", { pattern: "HELLO", type: "text" })).toMatchObject({ ok: true, result: { matches: 1, offsets: [17] } });
  expect(await callAgentTool(page, "binrom_set_bookmark", { offset: 17, name: "Greeting" })).toMatchObject({ ok: true });
  await expect(page.getByText("Greeting")).toBeVisible();
});

test("saves a document, keeps a snapshot, and undoes an edit in the editor", async ({ page }) => {
  await gotoSettled(page, "/tools/binary-rom-editor/add/");
  await waitForAgentTools(page, ["binrom_create_document"]);
  const created = await callAgentTool(page, "binrom_create_document", { name: "Agent history", size: 16 });
  const { id } = created.result as { id: string };
  await expect(page).toHaveURL(new RegExp(`id=${id}`));
  await waitForAgentTools(page, ["binrom_create_snapshot", "binrom_list_snapshots", "binrom_move_history", "binrom_save_document", "binrom_write_bytes"], 60_000);

  expect(await callAgentTool(page, "binrom_create_snapshot", { name: "Blank" })).toMatchObject({ ok: true, result: { name: "Blank" } });
  expect(await callAgentTool(page, "binrom_write_bytes", { offset: 0, hex: "C3 00 10" })).toMatchObject({ ok: true });
  expect(await callAgentTool(page, "binrom_save_document", {})).toEqual({ ok: true, result: { name: "Agent history", unsavedChanges: false } });
  expect(await callAgentTool(page, "binrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
  expect(await callAgentTool(page, "binrom_read_bytes", { offset: 0, length: 3 })).toMatchObject({ ok: true, result: { hex: "00 00 00" } });
  expect(await callAgentTool(page, "binrom_list_snapshots", {})).toMatchObject({ ok: true, result: { snapshots: [{ name: "Blank", size: 16 }] } });
});
