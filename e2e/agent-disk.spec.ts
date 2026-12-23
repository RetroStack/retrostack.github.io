import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Disk Converter's agent tools in the browser, through WebMCP. */

const TOOLS = ["disk_clear_image", "disk_convert_image", "disk_get_image", "disk_open_file"];

/** A two-track JV1 image whose sectors carry their own index. */
const JV1 = Buffer.from(Uint8Array.from({ length: 2 * 10 * 256 }, (_, index) => Math.floor(index / 256) + 1)).toString("base64");

/**
 * A JV3 image of `sectors`, each a track, a sector number and the flags byte
 * of its table entry, with 256 bytes of data apiece.
 */
function jv3(sectors: [track: number, sector: number, flags: number][]): string {
  const header = 2901 * 3 + 1;
  const image = new Uint8Array(header + sectors.length * 256).fill(0xff, 0, header);
  sectors.forEach((entry, index) => image.set(entry, index * 3));
  return Buffer.from(image).toString("base64");
}
const sectors = (perTrack: number, flags: number) => Array.from({ length: 2 * perTrack }, (_, index): [number, number, number] => [Math.floor(index / perTrack), index % perTrack, flags]);

/** Eighteen double-density sectors a track: more than a JV1, or the DMK written here, holds. */
const DOUBLE_DENSITY = jv3(sectors(18, 0x80));
/** A plain disk with a second side, which no conversion carries across. */
const TWO_SIDED = jv3([...sectors(10, 0x00), ...sectors(10, 0x10)]);

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/disk-converter/");
  await waitForAgentTools(page, TOOLS);
});

test("opens a JV1 image, converts it to DMK through a download, and clears it", async ({ page }) => {
  const opened = await callAgentTool(page, "disk_open_file", { file: { name: "games.jv1", base64: JV1 } });
  expect(opened).toMatchObject({ ok: true, result: { format: { id: "jv1" }, geometry: { tracks: 2 } } });
  await expect(page.getByRole("heading", { name: "games.jv1" })).toBeVisible();

  const download = page.waitForEvent("download");
  const converted = await callAgentTool(page, "disk_convert_image", { to: "dmk", download: true });
  expect(converted).toMatchObject({ ok: true, result: { name: "games.dmk", downloaded: true } });
  expect((await download).suggestedFilename()).toBe("games.dmk");

  await callAgentTool(page, "disk_clear_image");
  await expect(page.getByRole("heading", { name: "games.jv1" })).toBeHidden();
});

test("says what a conversion would leave behind, on the page and to the agent, and still makes it", async ({ page }) => {
  const loss = "Side 1 (20 sectors): left out. Only side 0 is converted.";
  const opened = await callAgentTool(page, "disk_open_file", { file: { name: "two-sided.jv3", base64: TWO_SIDED } });
  expect(opened).toMatchObject({ ok: true, result: { convertsTo: ["jv1", "dmk"], conversions: [{ to: "jv1", losses: [loss] }, { to: "dmk", losses: [loss] }] } });

  const notes = page.getByRole("list", { name: "What converting this disk would lose" });
  await expect(notes.getByText(loss)).toHaveCount(2);
  await expect(page.getByRole("button", { name: /DMK/ })).toBeEnabled();

  const converted = await callAgentTool(page, "disk_convert_image", { to: "dmk" });
  expect(converted).toMatchObject({ ok: true, result: { name: "two-sided.dmk", losses: [loss] } });
});

test("does not offer a format the disk cannot be written in, and refuses it with the page's reason", async ({ page }) => {
  const reason = "JV1 holds 10 sectors of 256 bytes on every track and nothing else. This disk has 18 sectors a track.";
  const opened = await callAgentTool(page, "disk_open_file", { file: { name: "double.jv3", base64: DOUBLE_DENSITY } });
  // Eighteen double-density sectors a track: a DMK holds them, a JV1 cannot.
  expect(opened).toMatchObject({ ok: true, result: { convertsTo: ["dmk"], conversions: [{ to: "jv1", refused: reason }, { to: "dmk", refused: null, losses: [] }] } });

  await expect(page.getByRole("button", { name: /JV1/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /DMK/ })).toBeEnabled();
  await expect(page.getByText(reason)).toBeVisible();

  const refused = await callAgentTool(page, "disk_convert_image", { to: "jv1", download: true });
  expect(refused).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining(reason) } });
});
