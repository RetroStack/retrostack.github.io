import { expect, test } from "./support/fixtures";
import { transitionsToWav } from "@/tools/ide/lib/tape-converter/convert";
import { getEncodingAdapter } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Tape Converter's agent tools in the browser, through WebMCP. */

const TOOLS = [
  "tape_convert_all",
  "tape_convert_tape",
  "tape_get_content",
  "tape_get_tape",
  "tape_list_formats",
  "tape_open_file",
  "tape_set_encoding",
  "tape_set_view",
];

/** Sixteen bytes as a Kansas City Standard WAV, made by the converter's own encoder. */
function kcsWav(): string {
  const kcs = getEncodingAdapter("kcs")!;
  const bytes = new Uint8Array(Array.from({ length: 16 }, (_, index) => 0xff - index));
  return Buffer.from(transitionsToWav(kcs.encode(bytes, kcs.referenceClockHz), kcs.referenceClockHz)).toString("base64");
}

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/tape-converter/");
  await waitForAgentTools(page, TOOLS);
});

test("re-encodes a tape for another system: opened, decoded, shown, converted and saved", async ({ page }) => {
  const opened = await callAgentTool(page, "tape_open_file", { file: { name: "data.wav", base64: kcsWav() } });
  expect(opened).toMatchObject({ ok: true, result: { format: { id: "wav" }, encoding: null } });
  await expect(page.getByText("data.wav")).toBeVisible();

  const decoded = await callAgentTool(page, "tape_set_encoding", { encoding: "kcs" });
  expect(decoded).toMatchObject({ ok: true, result: { decodedBytes: 16 } });
  await callAgentTool(page, "tape_set_view", { tab: "hex" });
  await expect(page.getByText(/FF FE FD FC FB FA F9 F8/)).toBeVisible();

  const dump = await callAgentTool(page, "tape_get_content", { tab: "hex" });
  expect((dump.result as { text: string }).text).toMatch(/^00000000 {2}FF FE FD FC/);

  const download = page.waitForEvent("download");
  const saved = await callAgentTool(page, "tape_convert_tape", { to: "wav", encoding: "c64", download: true });
  expect(saved).toMatchObject({ ok: true, result: { name: "data_c64.wav", downloaded: true } });
  expect((await download).suggestedFilename()).toBe("data_c64.wav");
});
