import { expect, test, type Page } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, listAgentTools, waitForAgentTools } from "./support/webmcp";

/**
 * Chiptune Studio's agent tools in the browser, called through WebMCP as a
 * browser's agent calls them, over the real library in IndexedDB.
 */

const SITE_TOOLS = ["site_list_tools", "site_navigate"];
const LIBRARY_TOOLS = [
  "chiptune_delete_songs",
  "chiptune_duplicate_song",
  "chiptune_go_to",
  "chiptune_list_songs",
  "chiptune_pin_song",
  "chiptune_rename_song",
  "chiptune_set_library_view",
];

type Listed = { id: string; name: string; builtIn: boolean }[];

async function listSongs(page: Page): Promise<Listed> {
  const call = await callAgentTool(page, "chiptune_list_songs");
  expect(call.ok).toBe(true);
  return (call.result as { songs: Listed }).songs;
}

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "WebMCP ships in Chromium");
  await installWebMcp(page);
});

test("site_navigate waits for the library to load its songs", async ({ page }) => {
  await gotoSettled(page, "/");
  await waitForAgentTools(page, ["site_navigate"]);
  const call = await callAgentTool(page, "site_navigate", { route: "/tools/chiptune-studio" });
  expect(call).toMatchObject({ ok: true, result: { route: "/tools/chiptune-studio", ready: true } });
  expect(await listAgentTools(page)).toEqual([...LIBRARY_TOOLS, ...SITE_TOOLS].sort());
  // Ready means loaded: the built-in songs are there to list at once.
  expect((await listSongs(page)).filter((song) => song.builtIn).length).toBeGreaterThan(0);
});

test("copies a built-in song, renames the copy and deletes it once the user confirms", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/");
  await waitForAgentTools(page, LIBRARY_TOOLS);
  const [original] = (await listSongs(page)).filter((song) => song.builtIn);

  const copied = await callAgentTool(page, "chiptune_duplicate_song", { id: original.id, name: "Agent Copy", open: false });
  const { id } = copied.result as { id: string };
  expect((await listSongs(page)).find((song) => song.id === id)).toMatchObject({ name: "Agent Copy", builtIn: false });

  await callAgentTool(page, "chiptune_rename_song", { id, name: "Agent Copy II" });
  await expect(page.getByText("Agent Copy II")).toBeVisible();

  // The user answers the confirmation on the page; the call waits for them.
  const deleting = callAgentTool(page, "chiptune_delete_songs", { ids: [id] });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Delete this song?")).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toEqual({ ok: true, result: { deleted: [id] } });
  await expect(page.getByText("Agent Copy II")).toHaveCount(0);
});
