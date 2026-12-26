import { expect, test } from "./support/fixtures";
import { IDE_SPECS } from "@/tools/ide/lib/agent/ide/specs";
import { ide } from "./support/importedTools";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, listAgentTools, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/**
 * The Assembly IDE's agent tools in the browser, called through WebMCP as a
 * browser's agent calls them, against the real emulator worker and Monaco.
 * The Altair 8800 boots without ROMs, so the suite runs on it.
 */

const IDE_TOOLS = IDE_SPECS.map((spec) => spec.name);

/** MVI A,42H · STA 0100H · HLT */
const PROGRAM = ["    ORG 0000H", "START:", "    MVI A,42H", "    STA 0100H", "    HLT", ""].join("\n");

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("retrostack-ide-settings")) {
      localStorage.setItem("retrostack-ide-settings", JSON.stringify({ cpu: "i8080", syntaxVariant: "i8080-intel", machineId: "altair8800" }));
    }
  });
});

test("registers every IDE tool, and site_navigate waits for them", async ({ page }) => {
  await gotoSettled(page, "/");
  await waitForAgentTools(page, ["site_navigate"]);
  const call = await callAgentTool(page, "site_navigate", { route: "/tools/ide" });
  expect(call).toMatchObject({ ok: true, result: { route: "/tools/ide", ready: true } });
  const listed = (await listAgentTools(page)).filter((name) => name.startsWith("ide_"));
  expect(listed.sort()).toEqual([...IDE_TOOLS].sort());
});

test.describe("on the IDE", () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/ide/");
    await waitForAgentTools(page, IDE_TOOLS, 30_000);
  });

  test("writes a program into the editor, assembles it and steps it in the worker", async ({ page }) => {
    expect(await callAgentTool(page, "ide_write_source", { text: PROGRAM })).toMatchObject({ ok: true, result: { lines: 6 } });
    await expect(page.locator(".monaco-editor").getByText("MVI A,42H")).toBeVisible();

    expect(await callAgentTool(page, "ide_build", {})).toMatchObject({ ok: true, result: { ok: true, bytes: 6 } });
    const step = await callAgentTool(page, "ide_control", { op: "step" });
    expect(step).toMatchObject({ ok: true, result: { runState: "paused", pc: "0002" } });

    const state = await callAgentTool(page, "ide_get_state", {});
    expect((state.result as { registers: { a: number } }).registers.a).toBe(0x42);

    const memory = await callAgentTool(page, "ide_read_memory", { address: 0, length: 6 });
    expect((memory.result as { rows: string[] }).rows[0]).toMatch(/^0000: 3E 42 32 00 01 76/);
  });

  test("stops at a breakpoint it sets, and the Breakpoints panel lists it", async ({ page }) => {
    await callAgentTool(page, "ide_write_source", { text: PROGRAM });
    await callAgentTool(page, "ide_build", {});
    await callAgentTool(page, "ide_edit_breakpoints", { op: "add", kind: "address", address: 2 });
    await callAgentTool(page, "ide_set_view", { open: ["breakpoints"] });
    await expect(page.locator(".flexlayout__layout").getByText("0002").first()).toBeVisible();

    const run = await callAgentTool(page, "ide_control", { op: "run" });
    expect(run).toMatchObject({ ok: true, result: { runState: "paused", pc: "0002" } });
  });

  test("presses a key on the KIM-1's keypad where the machine's own scan reads it", async ({ page }) => {
    // Row 1 of the keypad selected as the monitor selects it; the program stores at $10 what the row read once a key is down.
    const scan = ["    .ORG $0200", "    LDA #$1E", "    STA $1743", "    LDA #$00", "    STA $1741", "    LDA #$02", "    STA $1742", "SCAN:", "    LDA $1740", "    CMP #$FF", "    BEQ SCAN", "    STA $10", "DONE:", "    JMP DONE", ""].join("\n");
    expect(await callAgentTool(page, "ide_switch_machine", { machine: "kim1" })).toMatchObject({ ok: true, result: { machine: "kim1" } });
    expect(await callAgentTool(page, "ide_write_source", { text: scan })).toMatchObject({ ok: true });
    expect(await callAgentTool(page, "ide_build", { run: true })).toMatchObject({ ok: true, result: { ok: true, runState: "running" } });

    expect(await callAgentTool(page, "ide_type_keys", { keys: ["A"], holdMs: 200 })).toMatchObject({ ok: true, result: { typed: 1, skipped: [] } });

    // A is in row 1 on PA3: every line high but that one.
    const memory = await callAgentTool(page, "ide_read_memory", { address: 0x10, length: 1 });
    expect((memory.result as { rows: string[] }).rows[0]).toMatch(/^0010: F7/);
  });

  test("toggles a program in on the Altair's front panel and runs it, the agent and the panel's own switches alike", async ({ page }) => {
    // MVI A,81H / OUT 0FFH / JMP 0002H, as it is done on the panel: the address and EXAMINE, a byte and DEPOSIT, then DEPOSIT NEXT.
    const program = [0x3e, 0x81, 0xd3, 0xff, 0xc3, 0x02, 0x00];
    expect(await callAgentTool(page, "ide_type_keys", { switches: 0x0000, keys: ["EXAMINE"] })).toMatchObject({ ok: true });
    for (const [index, byte] of program.entries()) {
      const deposited = await callAgentTool(page, "ide_type_keys", { switches: byte, keys: [index === 0 ? "DEPOSIT" : "DEPOSIT NEXT"] });
      expect((deposited.result as { lamps: { data: string } }).lamps.data).toBe(byte.toString(2).padStart(8, "0"));
    }
    const memory = await callAgentTool(page, "ide_read_memory", { address: 0, length: 7 });
    expect((memory.result as { rows: string[] }).rows[0]).toMatch(/^0000: 3E 81 D3 FF C3 02 00/);

    // The panel's own switches: every one down for address 0000, EXAMINE, and RUN.
    const panel = page.getByText("ALTAIR 8800", { exact: true }).locator("..");
    for (const up of await panel.getByRole("switch", { checked: true }).all()) await up.click();
    await expect(panel.getByRole("switch", { checked: true })).toHaveCount(0);
    await panel.getByRole("button", { name: "EXAMINE", exact: true }).click();
    await panel.getByRole("button", { name: "RUN", exact: true }).click();

    // What the program puts out at port FF is on the lamps: an output cycle, with 81H on the data bus.
    await expect
      .poll(async () => (await callAgentTool(page, "ide_read_output", { device: "screen" })).result, { timeout: 10_000 })
      .toMatchObject({ kind: "lamps", data: "10000001", lit: ["OUT"] });

    await panel.getByRole("button", { name: "STOP", exact: true }).click();
    await expect
      .poll(async () => (await callAgentTool(page, "ide_read_output", { device: "screen" })).result, { timeout: 10_000 })
      .toMatchObject({ lit: ["MEMR", "M1", "WO"] });
  });

  test("replaces the user's program only once they confirm", async ({ page }) => {
    // The user writes a program of their own in the editor.
    await ide.setSource(page, "; my own program\n");
    await expect(page.locator(".monaco-editor").getByText("; my own program")).toBeVisible();

    const pending = callAgentTool(page, "ide_load_example", { example: 0 });
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Replace the program?")).toBeVisible();
    await dialog.getByRole("button", { name: "Replace" }).click();
    expect(await pending).toMatchObject({ ok: true, result: { title: "Altair 8800 — LED Pattern" } });
    await expect(page.locator(".monaco-editor").getByText("Rotating LED Pattern")).toBeVisible();
  });
});
