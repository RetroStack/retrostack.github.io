import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Assembly Converter's agent tools in the browser, through WebMCP. */

const TOOLS = ["asmconv_convert", "asmconv_export_output", "asmconv_get_text", "asmconv_list_syntaxes", "asmconv_load_example", "asmconv_swap"];
const Z80 = "START:  LD      A,(HL)\n        INC     HL\n        JP      START\n";

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/assembly-converter/");
  await waitForAgentTools(page, TOOLS);
});

test("converts Z80 to 8080 on the page, and back again with a swap", async ({ page }) => {
  const converted = await callAgentTool(page, "asmconv_convert", { source: Z80, from: "z80-zilog", to: "i8080-intel" });
  expect(converted).toMatchObject({ ok: true, result: { to: { syntax: "i8080-intel" }, warnings: [] } });
  const [source, output] = await page.getByRole("textbox").all();
  await expect(source).toHaveValue(Z80);
  await expect(output).toHaveValue("START:\tMOV A,M\n\tINX H\n\tJMP START");
  await expect(page.getByText("Converted successfully")).toBeVisible();

  // The swap puts the output where that source is, and the page keeps no
  // history: the user is asked first.
  const swapping = callAgentTool(page, "asmconv_swap");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Replace the Source?")).toBeVisible();
  await dialog.getByRole("button", { name: "Replace" }).click();
  expect(await swapping).toMatchObject({ ok: true });
  await expect(output).toHaveValue("START:\tLD A,(HL)\n\tINC HL\n\tJP START");
});

test("leaves typed source alone when the user says no", async ({ page }) => {
  await callAgentTool(page, "asmconv_convert", { source: Z80, from: "z80-zilog", to: "i8080-intel" });

  const loading = callAgentTool(page, "asmconv_load_example", { name: "6502 Standard — Add Bytes" });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Replace the Source?")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  expect(await loading).toMatchObject({ ok: false, error: { code: "declined" } });
  await expect(page.getByRole("textbox").first()).toHaveValue(Z80);
});

test("loads an example with its syntax", async ({ page }) => {
  const loaded = await callAgentTool(page, "asmconv_load_example", { name: "6502 Standard — Add Bytes" });
  expect(loaded).toMatchObject({ ok: true, result: { from: { cpu: "m6502" }, to: { cpu: "m6502" } } });
  await expect(page.getByRole("textbox").first()).toHaveValue(/ADC {5}\$11/);
});

test("exports the converted output as the file Download saves", async ({ page }) => {
  await callAgentTool(page, "asmconv_convert", { source: Z80, from: "z80-zilog", to: "i8080-intel" });

  const exported = await callAgentTool(page, "asmconv_export_output");

  expect(exported).toMatchObject({
    ok: true,
    result: { name: "converted-i8080-intel.asm", text: "START:\tMOV A,M\n\tINX H\n\tJMP START", downloaded: false },
  });
});
