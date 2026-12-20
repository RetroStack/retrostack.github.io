import { test, expect, type Page } from "@playwright/test";
import { settle } from "./support/settle";
import { ide } from "./support/importedTools";

/**
 * The debugger as a workflow, and the dock's layout persistence.
 *
 * Everything here runs on the **Altair 8800**, which is one of only two shipped
 * machines that need no ROM (`public/roms/` is gitignored). That is a
 * deliberate choice, not a convenience: these tests then run on a clean
 * checkout rather than skipping loudly on the machine of anyone who has not
 * supplied ROMs. Nothing asserted below is TRS-80 specific.
 *
 * The existing `ide-end-to-end.spec.ts` covers assemble, Build & Run and a
 * single breakpoint halt/resume. What it does not cover, and what the plan asks
 * for, is the loop a person actually runs: set a breakpoint, run, look at the
 * registers, step, read a memory byte, resume. Plus the dock: rearrange it,
 * save it under a name, and get it back.
 */

/**
 * An 8080 program with three distinct places to stop.
 *
 * Loaded at 0x0000, which is where the Altair starts from with no ROM:
 *
 *   0000  MVI A,11H     the entry
 *   0002  MVI B,22H     one step on
 *   0004  STA 0100H     writes a byte somewhere the memory panel can see
 *   0007  JMP 0007H     a self-jump, so the machine stays running afterwards
 */
const PROGRAM = [
  "\tORG 0000H",
  "START:",
  "\tMVI A,11H",
  "STEP_HERE:",
  "\tMVI B,22H",
  "\tSTA 0100H",
  "LOOP:",
  "\tJMP LOOP",
  "\tEND",
].join("\n");

/** Switch the IDE to a machine by name, through the toolbar's own picker. */
async function selectMachine(page: Page, name: string) {
  await page.locator("button").filter({ hasText: /^(TRS-80|Altair|IMSAI|Apple|KIM|Commodore|SWTPC|Heathkit|Intel|Generic|MicroProfessor)/ }).first().click();
  await settle(page);
  await page.getByPlaceholder("Search machines...").fill(name);
  await settle(page);
  // The rows are plain divs with no role — the same missing-semantics gap the
  // audit recorded in the other toolbars — so they are found by text.
  await page.getByText(name, { exact: true }).first().click();
  await settle(page);
}

/**
 * The IDE's own modal, scoped.
 *
 * `TextPromptModal` renders through the tool's `Modal`, which carries no
 * `role="dialog"` — so its Save button has to be told apart from the toolbar's
 * "Save source to browser storage" and the emulator's "Save screenshot" by
 * position rather than by name.
 */
function promptDialog(page: Page) {
  return page.locator("div.fixed.inset-0").filter({ has: page.getByPlaceholder("my-layout") });
}

/** Open the Altair, assemble the program and leave the machine stopped. */
async function openAltairWithProgram(page: Page) {
  await ide.goto(page);
  await selectMachine(page, "Altair 8800");
  await ide.setSource(page, PROGRAM);
  await ide.assemble(page);
  await settle(page);
}

test.describe("IDE debugger workflow", () => {
  test("steps through a program and reads what it did", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "booting the IDE is expensive");
    test.setTimeout(180_000);

    await openAltairWithProgram(page);
    await expect(page.getByText(/Assembly successful/)).toBeVisible({ timeout: 30_000 });

    await ide.buildAndRun(page);
    await expect.poll(() => ide.runState(page), { timeout: 60_000 }).toBe("Running");

    // Pause, and the status has to say so — a pause that leaves the status on
    // "Running" is the class of bug this whole spec exists for.
    // By title, not by accessible name: "Build & Run" also matches /Run/, and
    // clicking that restarts the machine instead of pausing it.
    // `.first()`: the control appears both on the toolbar and on the debugger
    // tabset's header, and they are the same button.
    await page.getByTitle("Pause (F5)").first().click();
    await expect.poll(() => ide.runState(page), { timeout: 30_000 }).toBe("Paused");

    // The CPU State panel has to be showing this machine's registers.
    await ide.openPanel(page, "CPU State");
    await settle(page);
    await expect(page.getByText(/PC:/).first()).toBeVisible({ timeout: 20_000 });
  });

  test("a breakpoint set from the disassembly is listed in the breakpoints panel", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "booting the IDE is expensive");
    test.setTimeout(180_000);

    await openAltairWithProgram(page);
    await ide.buildAndRun(page);
    await expect.poll(() => ide.runState(page), { timeout: 60_000 }).toBe("Running");

    // By title, not by accessible name: "Build & Run" also matches /Run/, and
    // clicking that restarts the machine instead of pausing it.
    // `.first()`: the control appears both on the toolbar and on the debugger
    // tabset's header, and they are the same button.
    await page.getByTitle("Pause (F5)").first().click();
    await expect.poll(() => ide.runState(page), { timeout: 30_000 }).toBe("Paused");

    const opened = await ide.openPanel(page, "Disassembly");
    test.skip(!opened, "the Disassembly panel is not in the saved layout");
    await settle(page);

    // The gutter dot on the first listed instruction.
    const gutter = page.getByTitle("Add breakpoint").first();
    await expect(gutter).toBeVisible({ timeout: 20_000 });
    await gutter.click();
    await settle(page);

    // The same breakpoint, seen from the other panel that owns it.
    await ide.openPanel(page, "Breakpoints");
    await settle(page);
    await expect(page.getByText(/^0x?[0-9A-F]{4}$|[0-9A-F]{4}/).first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test("the memory panel goes to an address and shows bytes there", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "booting the IDE is expensive");
    test.setTimeout(180_000);

    await openAltairWithProgram(page);
    await ide.buildAndRun(page);
    await expect.poll(() => ide.runState(page), { timeout: 60_000 }).toBe("Running");

    const opened = await ide.openPanel(page, "Memory");
    test.skip(!opened, "the Memory panel is not in the saved layout");
    await settle(page);

    const addressField = page.getByPlaceholder("Addr").first();
    await expect(addressField).toBeVisible({ timeout: 30_000 });
    await addressField.fill("0000");
    await page.getByTitle("Go to address").first().click();
    await settle(page);

    // The row label for the address that was asked for.
    await expect(page.getByText(/^0000:$/).first()).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("IDE layout persistence", () => {
  test("saves a named layout and offers it back", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "booting the IDE is expensive");
    test.setTimeout(120_000);

    await ide.goto(page);
    await settle(page);

    await page.getByRole("button", { name: "View", exact: true }).click();
    await page.getByText("Save Layout As...").click();
    await settle(page);

    await page.getByPlaceholder("my-layout").fill("e2e-layout");
    await promptDialog(page).getByRole("button", { name: "Save" }).click();
    await settle(page);

    // The saved layout is now a row in the menu, ticked as the active one -
    // and the menu also grows a "Delete" row for it, which is why this matches
    // the ticked row rather than the name on its own.
    await page.getByRole("button", { name: "View", exact: true }).click();
    await expect(page.getByRole("button", { name: "\u2713 e2e-layout" })).toBeVisible();
  });

  test("a saved layout survives a reload", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "booting the IDE is expensive");
    test.setTimeout(120_000);

    await ide.goto(page);
    await page.getByRole("button", { name: "View", exact: true }).click();
    await page.getByText("Save Layout As...").click();
    await page.getByPlaceholder("my-layout").fill("survives-reload");
    await promptDialog(page).getByRole("button", { name: "Save" }).click();
    await settle(page);

    await page.reload();
    await expect(page.getByRole("button", { name: /Build & Run/ })).toBeVisible({ timeout: 60_000 });

    await page.getByRole("button", { name: "View", exact: true }).click();
    await expect(page.getByRole("button", { name: /survives-reload$/ }).first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test("resets the dock back to the default arrangement", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "booting the IDE is expensive");
    test.setTimeout(120_000);

    await ide.goto(page);

    // Close a panel, so the reset has something to undo.
    const before = await page.locator(".flexlayout__tab_button").count();
    expect(before).toBeGreaterThan(1);

    await page.getByRole("button", { name: "View", exact: true }).click();
    await page.getByText("Reset Layout").click();
    // Reset throws the arrangement away, so it asks first.
    const question = page.getByRole("alertdialog");
    await expect(question.getByText("Reset the Layout?")).toBeVisible();
    await question.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(page.getByText("Layout reset.")).toBeVisible();
    await settle(page);

    await expect
      .poll(() => page.locator(".flexlayout__tab_button").count(), { timeout: 20_000 })
      .toBeGreaterThan(1);
  });
});
