import type { Page } from "@playwright/test";
import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, listAgentTools, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/**
 * Chiptune Studio's agent tools in the browser, called through WebMCP as a
 * browser's agent calls them, over the real library in IndexedDB.
 */

const SITE_TOOLS = ["site_get_diagnostics", "site_list_tools", "site_navigate"];
const LIBRARY_TOOLS = [
  "chiptune_delete_songs",
  "chiptune_duplicate_song",
  "chiptune_go_to",
  "chiptune_list_songs",
  "chiptune_pin_song",
  "chiptune_rename_song",
  "chiptune_set_library_view",
  "chiptune_update_song",
];

type Listed = { id: string; name: string; builtIn: boolean }[];

async function listSongs(page: Page): Promise<Listed> {
  const call = await callAgentTool(page, "chiptune_list_songs");
  // The whole answer, so a refusal shows its code and message and not just "false".
  expect(call).toMatchObject({ ok: true });
  return (call.result as { songs: Listed }).songs;
}

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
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

  // Its details, as the card's Edit Metadata sets them: the library's search reads a song's tags.
  expect(await callAgentTool(page, "chiptune_update_song", { id, author: "An Agent", tags: ["agent-made"] })).toMatchObject({
    ok: true,
    result: { author: "An Agent", tags: ["agent-made"] },
  });
  const tagged = await callAgentTool(page, "chiptune_list_songs", { search: "agent-made" });
  expect((tagged.result as { songs: Listed }).songs.map((song) => song.id)).toEqual([id]);

  // The user answers the confirmation on the page; the call waits for them.
  const deleting = callAgentTool(page, "chiptune_delete_songs", { ids: [id] });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(`Delete "Agent Copy II"?`)).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  expect(await deleting).toEqual({ ok: true, result: { deleted: [id] } });
  await expect(page.getByText("Agent Copy II")).toHaveCount(0);
});

test("creates a song from a template on the New Song page, and opens it", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/");
  await waitForAgentTools(page, LIBRARY_TOOLS);

  const goTo = await callAgentTool(page, "chiptune_go_to", { page: "new" });
  expect(goTo).toMatchObject({ ok: true, result: { navigatingTo: "/tools/chiptune-studio/new/" } });
  await waitForAgentTools(page, ["chiptune_create_song", "chiptune_list_templates"]);

  const templates = await callAgentTool(page, "chiptune_list_templates");
  const [template] = templates.result as { id: string }[];
  const created = await callAgentTool(page, "chiptune_create_song", { template: template.id, name: "Agent Tune", bpm: 132 });
  const { id } = created.result as { id: string };
  expect(created).toMatchObject({ ok: true, result: { navigatingTo: `/tools/chiptune-studio/edit/?id=${id}` } });
  await expect(page).toHaveURL(new RegExp(`/edit/\\?id=${id}`));

  await gotoSettled(page, "/tools/chiptune-studio/");
  await waitForAgentTools(page, LIBRARY_TOOLS);
  expect((await listSongs(page)).find((song) => song.id === id)).toMatchObject({ name: "Agent Tune", builtIn: false });
});

test("exports a song's MIDI as a download, as the Export button does", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/");
  await waitForAgentTools(page, LIBRARY_TOOLS);
  const [song] = (await listSongs(page)).filter((entry) => entry.builtIn);

  await callAgentTool(page, "chiptune_go_to", { page: "export", id: song.id });
  await waitForAgentTools(page, ["chiptune_export_song"]);
  const options = await callAgentTool(page, "chiptune_get_export_options");
  expect(options).toMatchObject({ ok: true, result: { song: { name: song.name }, sampleRate: 44100 } });

  const download = page.waitForEvent("download");
  const call = await callAgentTool(page, "chiptune_export_song", { format: "midi", download: true });
  expect(call).toEqual({ ok: true, result: { format: "midi", downloaded: true } });
  expect((await download).suggestedFilename()).toMatch(/\.mid$/);
});

test("writes a melody in the editor, and asks before leaving it unsaved", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/new/");
  await waitForAgentTools(page, ["chiptune_create_song"]);
  await callAgentTool(page, "chiptune_create_song", { template: "simple-loop", name: "Agent Melody" });
  await waitForAgentTools(page, ["chiptune_write_notes", "chiptune_get_song"]);

  const song = await callAgentTool(page, "chiptune_get_song");
  const [pattern] = (song.result as { patterns: { id: string }[] }).patterns;
  const written = await callAgentTool(page, "chiptune_write_notes", { patternId: pattern.id, voices: [{ text: "C-4 . E-4 . G-4 . C-5 ." }] });
  expect(written).toMatchObject({ ok: true, result: { change: "Wrote 4 notes", notes: 4 } });

  // The editor's own Duplicate: the copy is saved with what is not saved here yet, and the song stays open.
  const copied = await callAgentTool(page, "chiptune_duplicate_song", { id: "Agent Melody", name: "Agent Melody Copy", open: false });
  expect(copied).toMatchObject({ ok: true, result: { id: expect.any(String) } });
  await expect(page.getByText('Duplicated "Agent Melody"')).toBeVisible();

  // The song is unsaved now, so leaving asks the user first, in the agent dialog.
  const leaving = callAgentTool(page, "chiptune_go_to", { page: "library" });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Leave without saving?")).toBeVisible();
  await dialog.getByRole("button", { name: "Leave" }).click();
  expect(await leaving).toEqual({ ok: true, result: { navigatingTo: "/tools/chiptune-studio/" } });
  await expect(page).toHaveURL(/\/tools\/chiptune-studio\/$/);
});

test("names, moves and deletes a track, as the rail's menu does", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/new/");
  await waitForAgentTools(page, ["chiptune_create_song"]);
  await callAgentTool(page, "chiptune_create_song", { template: "simple-loop", name: "Agent Tracks" });
  await waitForAgentTools(page, ["chiptune_edit_track", "chiptune_get_song"]);

  const added = await callAgentTool(page, "chiptune_edit_track", { op: "add", chip: "sid" });
  const { trackId } = added.result as { trackId: string };
  expect(await callAgentTool(page, "chiptune_edit_track", { op: "update", trackId, name: "Percussion" })).toMatchObject({ ok: true, result: { name: "Percussion" } });
  await expect(page.getByTestId("track-rail").getByText("Percussion")).toBeVisible();

  // The chip's own settings, as the track's Chip Settings set them: the rail's badge is the chip's model.
  expect(await callAgentTool(page, "chiptune_edit_track", { op: "update", trackId, chipConfig: { model: "8580", filter: { cutoff: 800 } } })).toMatchObject({
    ok: true,
    result: { chipConfig: { model: "8580", filter: { cutoff: 800 } } },
  });
  await expect(page.getByTestId("track-rail").getByText("8580")).toBeVisible();

  expect(await callAgentTool(page, "chiptune_edit_track", { op: "move", trackId, toIndex: 0 })).toMatchObject({ ok: true, result: { index: 0 } });
  await expect(page.getByTestId("track-rail").getByTestId("track-name").first()).toHaveText("Percussion");

  expect(await callAgentTool(page, "chiptune_edit_track", { op: "remove", trackId })).toMatchObject({ ok: true, result: { name: "Percussion" } });
  await expect(page.getByTestId("track-rail").getByText("Percussion")).toHaveCount(0);
});

test("plays a shared song before it is saved, and keeps nothing by listening", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/new/");
  await waitForAgentTools(page, ["chiptune_create_song"]);
  await callAgentTool(page, "chiptune_create_song", { template: "full-band", name: "Agent Postcard" });
  await waitForAgentTools(page, ["chiptune_share_link"]);
  const { url } = (await callAgentTool(page, "chiptune_share_link")).result as { url: string };

  await gotoSettled(page, new URL(url).pathname + new URL(url).hash);
  await waitForAgentTools(page, ["chiptune_play_shared_song", "chiptune_get_shared_song"]);
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  // Playwright evaluates with a user gesture, so the page already counts as
  // clicked; the refusal before a click is proved in the contract test.
  expect(await callAgentTool(page, "chiptune_play_shared_song", { action: "play" })).toEqual({ ok: true, result: { playing: true } });
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();

  expect(await callAgentTool(page, "chiptune_play_shared_song", { action: "stop" })).toEqual({ ok: true, result: { playing: false } });
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  // Still only a link: Save to Library is where it would be kept.
  await expect(page.getByRole("button", { name: "Save to Library" })).toBeEnabled();
});

test("imports a MIDI file as a new song, and opens it", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/import/");
  await waitForAgentTools(page, ["chiptune_import_song"]);

  // A format 1 file at 120 BPM: a track called Melody with two quarter notes, C and E.
  const midi = "TVRoZAAAAAYAAQACAGBNVHJrAAAACwD/UQMHoSAA/y8ATVRyawAAAB4A/wMGTWVsb2R5AJA8ZGCAPEAAkEBkYIBAQAD/LwA=";
  const imported = await callAgentTool(page, "chiptune_import_song", { file: { name: "Agent Riff.mid", base64: midi } });
  expect(imported).toMatchObject({ ok: true, result: { imported: true } });

  await waitForAgentTools(page, ["chiptune_get_song"]);
  expect(await callAgentTool(page, "chiptune_get_song")).toMatchObject({
    ok: true,
    result: { name: "Agent Riff", tempo: { bpm: 120 }, tracks: [{ name: "Melody", chip: "ay" }] },
  });
});

test("renames a section marker and adds one, as the ruler does", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/new/");
  await waitForAgentTools(page, ["chiptune_create_song"]);
  // The template that comes with Intro, Verse, Chorus and Outro over its 32 bars.
  await callAgentTool(page, "chiptune_create_song", { template: "full-band", name: "Agent Sections" });
  await waitForAgentTools(page, ["chiptune_edit_sections", "chiptune_get_song"]);

  const song = await callAgentTool(page, "chiptune_get_song");
  const sections = (song.result as { sections: { id: string; name: string; bar: number }[] }).sections;
  expect(sections.map((section) => [section.name, section.bar])).toEqual([
    ["Intro", 1],
    ["Verse", 9],
    ["Chorus", 17],
    ["Outro", 25],
  ]);

  expect(await callAgentTool(page, "chiptune_edit_sections", { op: "update", sectionId: sections[1].id, name: "First Verse" })).toMatchObject({
    ok: true,
    result: { name: "First Verse", bar: 9 },
  });
  await expect(page.getByRole("button", { name: "Edit section First Verse" })).toBeVisible();

  expect(await callAgentTool(page, "chiptune_edit_sections", { op: "add", bar: 13, name: "Bridge" })).toMatchObject({ ok: true, result: { bar: 13 } });
  // One marker to a bar.
  expect(await callAgentTool(page, "chiptune_edit_sections", { op: "add", bar: 13 })).toMatchObject({ ok: false, error: { code: "conflict" } });
});

test("plays and stops a song through the real audio path", async ({ page }) => {
  await gotoSettled(page, "/tools/chiptune-studio/");
  await waitForAgentTools(page, LIBRARY_TOOLS);
  const [song] = (await listSongs(page)).filter((entry) => entry.builtIn);
  await callAgentTool(page, "chiptune_go_to", { page: "edit", id: song.id });
  await waitForAgentTools(page, ["chiptune_transport", "chiptune_get_playback"]);

  // Playwright evaluates with a user gesture, so the page already counts as
  // clicked; the refusal before a click is proved in the contract test.
  expect(await callAgentTool(page, "chiptune_transport", { action: "play" })).toEqual({ ok: true, result: { action: "play" } });
  await expect
    .poll(async () => ((await callAgentTool(page, "chiptune_get_playback")).result as { position: { row: number } }).position.row)
    .toBeGreaterThan(0);

  await callAgentTool(page, "chiptune_transport", { action: "stop" });
  await expect.poll(async () => ((await callAgentTool(page, "chiptune_get_playback")).result as { playing: boolean }).playing).toBe(false);
});
