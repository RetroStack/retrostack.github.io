import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Disassembler's agent tools in the browser, through WebMCP. */

const TOOLS = ["disasm_export_asm", "disasm_get_listing", "disasm_open_file", "disasm_set_options"];

/** LD A,1 · LD (4000h),A · JP C000h */
const PROGRAM = Buffer.from([0x3e, 0x01, 0x32, 0x00, 0x40, 0xc3, 0x00, 0xc0]).toString("base64");

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/disassembler/");
  await waitForAgentTools(page, TOOLS);
});

test("loads a binary at an address, lists it in the chosen syntax, and reads the listing back", async ({ page }) => {
  const opened = await callAgentTool(page, "disasm_open_file", { file: { name: "game.rom", base64: PROGRAM } });
  expect(opened).toMatchObject({ ok: true, result: { size: 8, instructions: 3 } });
  await expect(page.getByText("3 instructions")).toBeVisible();

  await callAgentTool(page, "disasm_set_options", { address: "C000", syntax: "z80-modern" });
  await expect(page.getByPlaceholder("0000")).toHaveValue("C000");
  await expect(page.getByText("0xC000", { exact: true })).toBeVisible();

  const read = await callAgentTool(page, "disasm_get_listing");
  expect((read.result as { listing: { text: string } }).listing.text).toContain("C005  C3 00 C0    JP    0xC000");
});

test("exports the .asm source, and saves it through a download only when asked", async ({ page }) => {
  await callAgentTool(page, "disasm_open_file", { file: { name: "game.rom", base64: PROGRAM } });
  const returned = await callAgentTool(page, "disasm_export_asm");
  expect(returned).toMatchObject({ ok: true, result: { name: "game.asm", downloaded: false } });
  expect((returned.result as { text: string }).text).toContain("JP      0C000h          ; 0005: C3 00 C0");

  const download = page.waitForEvent("download");
  await callAgentTool(page, "disasm_export_asm", { download: true });
  expect((await download).suggestedFilename()).toBe("game.asm");
});
