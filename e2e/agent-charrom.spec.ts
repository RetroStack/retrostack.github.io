import { expect, test } from "@playwright/test";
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
  await expect(dialog.getByText("Delete this character set?")).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toEqual({ ok: true, result: { deleted: [id] } });
  await expect(page.getByText("Agent font")).toHaveCount(0);
});
