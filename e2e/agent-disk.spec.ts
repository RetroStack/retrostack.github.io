import { expect, test } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";

/** The Disk Converter's agent tools in the browser, through WebMCP. */

const TOOLS = ["disk_clear_image", "disk_convert_image", "disk_get_image", "disk_open_file"];

/** A two-track JV1 image whose sectors carry their own index. */
const JV1 = Buffer.from(Uint8Array.from({ length: 2 * 10 * 256 }, (_, index) => Math.floor(index / 256) + 1)).toString("base64");

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "WebMCP ships in Chromium");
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
