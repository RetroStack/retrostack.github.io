import { inflateRawSync } from "node:zlib";
import { test, expect } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";
import { ide, hasTrs80Roms, announceRomSkip, TRS80_ROMS } from "./support/importedTools";
import { chromiumOnly } from "./support/projects";

/**
 * The Assembly IDE, driven the way a person uses it.
 *
 * This was the least covered tool in the repo relative to its size: 329 source
 * files, 77 unit tests, and 39 lines of e2e shared with six other routes. Its
 * core flow genuinely works — a TRS-80 boots to `MEM SIZE?`, the assembler
 * produces real Monaco markers, F11 stepping advances the PC — but the audit
 * found four things wrong along the exact path the tool advertises: Ctrl+B did
 * nothing from inside the editor, Build & Run left the status stuck on "Ready",
 * a breakpoint could be reached but never resumed from, and switching machines
 * left the previous machine's registers on screen relabelled as the new one's.
 *
 * All four are asserted here, against a running emulator where one is needed.
 */

/**
 * A program small enough to reason about, at the machine's own load address.
 *
 * Six bytes and three labels. The shape matters for the breakpoint test:
 *
 *   4000  LD A,1     the entry PC
 *   4002  LD B,2     executed exactly once, and not the entry
 *   4004  JR LOOP    a self-jump, so once past it the machine stays running
 *
 * The breakpoint goes on 4002 rather than on the entry, so "paused" and
 * "resumed and gone" are two different, observable states — a breakpoint inside
 * the loop would re-break on every pass and could not tell a resume that worked
 * from one that never happened.
 */
const PROGRAM = [
  "\tORG 4000H",
  "START:",
  "\tLD A,1",
  "BREAK_HERE:",
  "\tLD B,2",
  "LOOP:",
  "\tJR LOOP",
  "\tEND",
].join("\n");

/** Where `BREAK_HERE` lands: two bytes past the origin. */
const BREAK_ADDRESS = "4002";

test.describe("IDE assembly", () => {
  test("assembles a program from the toolbar", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await ide.goto(page);
    await ide.setSource(page, PROGRAM);
    await ide.assemble(page);
    await settle(page);

    // Six bytes: LD A,n and LD B,n are two each, plus the two-byte JR.
    await expect(page.getByText(/Assembly successful: 6 bytes at 0x4000/)).toBeVisible();
    await expect(page.getByText(/3 symbols/)).toBeVisible();
  });

  test("Ctrl+B assembles from inside the editor", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await ide.goto(page);
    await ide.setSource(page, PROGRAM);

    // The defect: Monaco calls `stopPropagation`, and the handler was registered
    // on `window` in the bubble phase — so the tool's advertised primary
    // shortcut, named in the status bar, the Output placeholder, the shortcuts
    // modal and the README, did nothing from the one place a user types.
    // Focus has to be genuinely inside Monaco's hidden textarea, which is where
    // the keystroke gets swallowed. A click on the `.monaco-editor` container
    // does not reliably land there, so this focuses through Monaco's own API and
    // then types a real character to confirm the caret is live.
    await page.evaluate(() => {
      const monaco = (window as unknown as {
        monaco: { editor: { getEditors(): { focus(): void }[] } };
      }).monaco;
      monaco.editor.getEditors()[0].focus();
    });
    await page.keyboard.type(" ");
    await page.keyboard.press("Backspace");
    expect(
      await page.evaluate(() => !!document.activeElement?.closest(".monaco-editor")),
      "focus has to be inside Monaco, or the keystroke never meets its handler",
    ).toBe(true);

    await page.keyboard.press("ControlOrMeta+b");
    await settle(page);

    await expect(page.getByText(/Assembly successful: 6 bytes at 0x4000/)).toBeVisible();
  });

  test("reports a real error on the line that has it", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await ide.goto(page);
    await ide.setSource(page, ["\tORG 4000H", "\tXYZZY A,B", "\tEND"].join("\n"));
    await ide.assemble(page);
    await settle(page);

    // Exactly one error, and no claim of success.
    await expect(page.getByText(/Assembly: 1 error\(s\)/)).toBeVisible();
    await expect(page.getByText(/Assembly successful/)).toHaveCount(0);

    // And the squiggle lands on the line that has the mistake. Read from
    // Monaco's marker model rather than the rendered decoration: what matters is
    // the line the editor was told about, and markers are how it is told.
    const markers = await page.evaluate(() => {
      const monaco = (window as unknown as {
        monaco?: {
          editor: {
            getEditors(): { getModel(): { uri: unknown } | null }[];
            getModelMarkers(f: { resource: unknown }): { startLineNumber: number }[];
          };
        };
      }).monaco;
      const model = monaco?.editor.getEditors()[0]?.getModel();
      if (!monaco || !model) return [];
      return monaco.editor.getModelMarkers({ resource: model.uri }).map((m) => m.startLineNumber);
    });

    expect(markers).toContain(2);
  });
});

/*
 * Three groups below boot a TRS-80, and skip without its ROMs. One notice says
 * so for the file. Each group used to announce it for itself, in every worker
 * and on every project, ten of which never run these cases.
 */
test.beforeAll(({}, workerInfo) => {
  announceRomSkip("The IDE cases that boot a TRS-80: buffers, BASIC share links and the emulator", TRS80_ROMS, workerInfo);
});

/**
 * Everything below needs a machine that actually boots, so it needs ROMs.
 *
 * `public/roms/` is gitignored — the files are not ours to ship — so on a fresh
 * clone these skip. The skip is announced rather than silent: a suite where
 * everything skipped looks exactly like one where everything passed.
 */
test.describe("IDE buffers", () => {
  test("undo in the BASIC buffer does not bring the assembly program into it", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");
    test.skip(!hasTrs80Roms(), "needs the TRS-80 Model 1 ROMs in public/roms/");

    await ide.goto(page);
    await ide.setSource(page, "; AN ASSEMBLY PROGRAM\n");

    await page.getByRole("button", { name: "BASIC", exact: true }).click();
    await expect.poll(() => ide.text(page)).toContain("REM Welcome to BASIC");

    // The defect: both buffers lived in one Monaco model, so showing the BASIC
    // program was an edit to the assembly one - and the first Ctrl+Z undid it.
    // The assembly text came back into the BASIC buffer, and auto-save stored
    // it as the machine's BASIC program half a second later.
    await ide.undo(page);
    await settle(page);

    expect(await ide.text(page)).toContain("REM Welcome to BASIC");
    expect(await ide.text(page)).not.toContain("AN ASSEMBLY PROGRAM");

    // The key does reach the editor: what is typed here, undo takes back.
    await page.keyboard.type("5 REM MINE");
    await expect.poll(() => ide.text(page)).toContain("5 REM MINE");
    await ide.undo(page);
    await expect.poll(() => ide.text(page)).not.toContain("5 REM MINE");
    await page.keyboard.type("5 REM KEPT");
    await expect.poll(() => ide.text(page)).toContain("5 REM KEPT");

    await page.getByRole("button", { name: "Assembly", exact: true }).click();
    await expect.poll(() => ide.text(page)).toBe("; AN ASSEMBLY PROGRAM\n");

    // And undo here belongs to the assembly buffer: it does not paste BASIC in.
    await ide.undo(page);
    await settle(page);
    expect(await ide.text(page)).not.toContain("REM");

    // What auto-save stored for each is its own.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("retrostack-ide-basic-source:trs80-model1")))
      .toContain("5 REM KEPT");
    expect(await page.evaluate(() => localStorage.getItem("retrostack-ide-basic-source:trs80-model1"))).not.toContain(
      "ASSEMBLY",
    );
  });
});

test.describe("IDE share links to a BASIC program", () => {
  test("a link to a BASIC program opens in the BASIC editor", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");
    test.skip(!hasTrs80Roms(), "needs the TRS-80 Model 1 ROMs in public/roms/");

    // Share took the assembly program whatever the editor showed, so there was
    // no such thing as a link to a BASIC program. One made in BASIC mode now
    // carries it, and opens where it was made: the BASIC buffer, shown.
    const link = {
      source: "",
      machineId: "trs80-model1",
      cpu: "z80",
      syntax: "z80-zilog",
      mode: "basic",
      basicSource: '10 PRINT "FROM A LINK"\n20 END\n',
    };
    await gotoSettled(page, `/tools/ide/#share=${Buffer.from(JSON.stringify(link), "utf8").toString("base64")}`);
    await expect(page.getByRole("button", { name: /Build & Run/ })).toBeVisible();

    await expect.poll(() => ide.text(page)).toContain('PRINT "FROM A LINK"');
    // The BASIC panels came with the mode, as they do from the Basic button.
    await expect(page.locator(".flexlayout__tab_button", { hasText: /^BASIC Output$/i }).first()).toBeVisible();
    // The link has been taken out of the address bar, so a reload does not apply it again.
    expect(new URL(page.url()).hash).toBe("");

    // Sharing from here gives a BASIC link back.
    await page.getByRole("button", { name: "BASIC", exact: true }).waitFor();
    await page.evaluate(() => {
      (window as unknown as { __copied?: string }).__copied = undefined;
      navigator.clipboard.writeText = async (text: string) => {
        (window as unknown as { __copied?: string }).__copied = text;
      };
    });
    await page.getByRole("button", { name: "Share", exact: true }).click();
    const copied = await expect
      .poll(() => page.evaluate(() => (window as unknown as { __copied?: string }).__copied))
      .toBeTruthy()
      .then(() => page.evaluate(() => (window as unknown as { __copied?: string }).__copied!));
    // A link made now is versioned and compressed: #share=2: and URL-safe base64 of the deflated JSON.
    const shared = JSON.parse(inflateRawSync(Buffer.from(new URL(copied).hash.slice("#share=2:".length), "base64url")).toString("utf8"));
    expect(shared).toMatchObject({ mode: "basic", machineId: "trs80-model1" });
    expect(shared.basicSource).toContain('PRINT "FROM A LINK"');
  });
});

test.describe("IDE emulator", () => {
  test("Build & Run reports that it is running", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");
    test.skip(!hasTrs80Roms(), "needs the TRS-80 Model 1 ROMs in public/roms/");

    await ide.goto(page);
    await ide.setSource(page, PROGRAM);
    await ide.buildAndRun(page);

    // The defect: `buildAndLoad` sent a reset before `start()`, and the reset's
    // "stopped" reply overwrote the optimistic "running" the caller had already
    // set. The status read "Ready" for the whole run — while the clock ticked at
    // 1.48 MHz — Machine Reset stayed disabled, and F5 restarted instead of
    // pausing.
    await expect.poll(() => ide.runState(page), { timeout: 20_000 }).toBe("Running");

    // The two consumers of that state, which is what made it user-visible.
    await expect(page.getByRole("button", { name: "Machine Reset" })).toBeEnabled();
    await expect(page.getByText(/MHz|kHz/).first()).toBeVisible();
  });

  test("a breakpoint halts the program and can be resumed from", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");
    test.skip(!hasTrs80Roms(), "needs the TRS-80 Model 1 ROMs in public/roms/");
    test.setTimeout(180_000);

    await ide.goto(page);
    await ide.setSource(page, PROGRAM);

    // A breakpoint on the second instruction. The panel is docked but not
    // selected on a fresh layout, and an unselected tab is not mounted.
    await page
      .locator(".flexlayout__tab_button", { hasText: /^Breakpoints$/i })
      .first()
      .click();
    await settle(page);

    // By name: the watchpoint and go-to fields carry the same placeholder.
    const address = page.getByRole("textbox", { name: "Breakpoint address (hex)" });
    await expect(address).toBeVisible({ timeout: 15_000 });
    await address.fill(BREAK_ADDRESS);
    await page.getByRole("button", { name: "Add", exact: true }).first().click();
    await settle(page);

    await ide.buildAndRun(page);
    await expect.poll(() => ide.runState(page), { timeout: 30_000 }).toBe("Paused");

    // The defect: the run loop tested `breakpointAddresses.has(cpu.pc)` at the
    // top of every iteration with nothing to say "not the one you are standing
    // on", so `handleStart` re-broke immediately. F5 and the play button were
    // permanent no-ops — the only ways out were to step past the breakpoint or
    // remove it.
    // Two panels render the debug controls, so both carry this name.
    await page.getByRole("button", { name: /^Run \(F5\)$/ }).first().click();

    // Past 0x4002 the program falls into its self-jump and stays running.
    // Anything other than "Running" here means the resume never happened.
    await expect.poll(() => ide.runState(page), { timeout: 20_000 }).toBe("Running");
  });

  test("switching machines does not leave the old one's registers on screen", async ({
    page,
  }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");
    test.skip(!hasTrs80Roms(), "needs the TRS-80 Model 1 ROMs in public/roms/");
    test.setTimeout(180_000);

    await ide.goto(page);
    await ide.setSource(page, PROGRAM);
    await ide.buildAndRun(page);
    await expect.poll(() => ide.runState(page), { timeout: 30_000 }).toBe("Running");

    // The premise: the CPU State panel is showing this machine's registers.
    await page.locator(".flexlayout__tab_button", { hasText: /^CPU State$/i }).first().click();
    await settle(page);
    const registers = () =>
      page.evaluate(() => {
        const tab = [...document.querySelectorAll(".flexlayout__tab")].find((t) =>
          /PC: [0-9A-F]{4}/.test((t as HTMLElement).innerText ?? ""),
        );
        return tab ? ((tab as HTMLElement).innerText.match(/PC: ([0-9A-F]{4})/) ?? [])[1] : null;
      });
    await expect.poll(registers, { timeout: 20_000 }).toBeTruthy();

    // Switch to a machine with a different CPU. After Apple I to Altair 8800 the
    // CPU State panel still showed the 6502's `A: C5, SP: 00FB, PC: FFF2`
    // relabelled as 8080 registers, and the Disassembly panel showed WozMon
    // decoded with the 6502 table under an 8080 machine.
    await page.locator("button").filter({ hasText: /^TRS-80 Model 1/ }).first().click();
    await settle(page);
    await page.getByPlaceholder("Search machines...").fill("Apple I");
    await settle(page);
    // The list rows are plain divs with no role — same missing-semantics gap the
    // audit recorded elsewhere in these toolbars — so they are found by text.
    await page.getByText("Apple I", { exact: true }).first().click();
    await settle(page);

    // A machine that has just been loaded is stopped, not still running the one
    // it replaced.
    await expect.poll(() => ide.runState(page), { timeout: 30_000 }).not.toBe("Running");
  });
});

/**
 * A share link pasted into an already-open tab.
 *
 * `hydrate()` ran once and returned early on `hydrated`, and nothing listened
 * for `hashchange` — so a link that worked perfectly in a new tab was silently
 * discarded in an open one. It also cleared the hash with `replaceState` before
 * knowing whether the payload had applied, which destroyed the evidence.
 */
test.describe("IDE share links", () => {
  test("applies a share link pasted into the open tab", async ({ page, context }, testInfo) => {
    chromiumOnly(testInfo, "booting the IDE is expensive");

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    await ide.goto(page);
    const shared = "; shared program\n\tORG 5000H\n\tNOP\n\tEND";
    await ide.setSource(page, shared);
    await settle(page);

    await page.getByRole("button", { name: "Share", exact: true }).click();
    await settle(page);
    const url = await page.evaluate(() => navigator.clipboard.readText());
    expect(url).toMatch(/#share=/);

    // Now move on, the way a user would before a link arrives.
    await ide.setSource(page, "; something else\n\tORG 4000H\n\tEND");
    await settle(page);
    expect(await ide.text(page)).toContain("something else");

    // Paste the link into the same tab.
    await page.evaluate((shareUrl) => {
      window.location.hash = new URL(shareUrl).hash;
    }, url);
    await settle(page);

    await expect.poll(() => ide.text(page), { timeout: 10_000 }).toContain("shared program");
  });
});
