import { expect, test } from "./support/fixtures";
import { gotoSettled, settle } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Files page's agent tools in the browser, through WebMCP, over the browser's own storage. */

const TOOLS = [
  "files_create_folder",
  "files_delete_item",
  "files_download_file",
  "files_get_item",
  "files_get_space",
  "files_list_folder",
  "files_open_item",
  "files_rename_item",
  "files_search_files",
  "files_set_flags",
  "files_set_view",
];

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/files/");
  await waitForAgentTools(page, TOOLS);
});

test("creates, shows, renames and deletes a folder, the delete confirmed on the page", async ({ page }) => {
  const created = await callAgentTool(page, "files_create_folder", { path: "/Agent Drafts" });
  expect(created).toMatchObject({ ok: true, result: { path: "/Agent Drafts", kind: "folder" } });
  const root = await callAgentTool(page, "files_list_folder", { path: "/" });
  expect((root.result as { items: { name: string }[] }).items.map((item) => item.name)).toContain("Agent Drafts");

  await callAgentTool(page, "files_set_view", { select: "/Agent Drafts" });
  await expect(page.getByRole("complementary", { name: "Selected item" }).getByText("/Agent Drafts")).toBeVisible();

  const renamed = await callAgentTool(page, "files_rename_item", { path: "/Agent Drafts", name: "Agent Archive" });
  expect(renamed).toMatchObject({ ok: true, result: { path: "/Agent Archive" } });

  // The user answers the confirmation on the page; the call waits for them.
  const deleting = callAgentTool(page, "files_delete_item", { path: "/Agent Archive" });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText('Delete "Agent Archive"?')).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toEqual({ ok: true, result: { deleted: "/Agent Archive" } });
  await expect(page.getByText('Deleted "Agent Archive"')).toBeVisible();
});

test("opens a character ROM in its editor, where the set loads", async ({ page }) => {
  // The bundled sets are written into the filesystem the first time their own tool opens.
  await gotoSettled(page, "/tools/character-rom-editor");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await settle(page);
  await gotoSettled(page, "/tools/files/");
  await waitForAgentTools(page, TOOLS);

  const roms = await callAgentTool(page, "files_list_folder", { path: "/Character ROMs" });
  const first = (roms.result as { items: { path: string; kind: string }[] }).items.find((item) => item.kind === "file");
  test.skip(!first, "no bundled character ROMs on this run");

  const opened = await callAgentTool(page, "files_open_item", { path: first!.path });

  expect(opened).toMatchObject({ ok: true, result: { navigatingTo: expect.stringContaining("/tools/character-rom-editor/edit/?file=") } });
  await expect(page).toHaveURL(/character-rom-editor\/edit\/?\?file=/);
  await expect(page.getByTestId("editor-canvas")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("No character set ID provided")).toHaveCount(0);
});
