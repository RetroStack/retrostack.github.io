import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, type Page, type WorkerInfo } from "@playwright/test";
import { gotoSettled, settle } from "./settle";

/**
 * Shared helpers for the tools imported from the WebGAL and Z80 apps.
 *
 * Until the Chrome audit these three had 39 lines of e2e between them, all of it
 * asserting that a route renders a landmark. Everything below exists so the
 * interaction specs can drive them the way a person does — the audit's defects
 * were all in interaction, none visible from a smoke test.
 *
 * These tools keep their standalone chrome (see CLAUDE.md), so they have no site
 * header and their controls are addressed by their own labels, not the site's.
 *
 * Every selector here was checked against the rendered DOM. Where a tool has no
 * stable hook the helper uses the structure that exists (`.devices-layer`,
 * `.wires-layer`) rather than a `data-testid` that would have to be invented —
 * adding those belongs with the specs that need them, not with the harness.
 */

export const ROUTES = {
  ide: "/tools/ide",
  gal: "/tools/gal",
  logic: "/tools/logic",
  logicDevices: "/tools/logic/devices",
  assemblyConverter: "/tools/assembly-converter",
  disassembler: "/tools/disassembler",
  tapeConverter: "/tools/tape-converter",
  diskConverter: "/tools/disk-converter",
} as const;

// ---------------------------------------------------------------------------
// ROM gating
// ---------------------------------------------------------------------------

const ROM_DIR = join(process.cwd(), "public", "roms");

/** The ROMs on disk. `public/roms/` is gitignored, so a fresh clone has none. */
export function romsOnDisk(): string[] {
  if (!existsSync(ROM_DIR)) return [];
  return readdirSync(ROM_DIR).filter((f) => !f.startsWith("."));
}

export function hasRom(file: string): boolean {
  return existsSync(join(ROM_DIR, file));
}

/** The TRS-80 Model 1 set — the machine the audit could actually boot. */
export const TRS80_ROMS = ["trs80-level2-basic.rom", "trs80-charrom-bank.bin"] as const;

export function hasTrs80Roms(): boolean {
  return TRS80_ROMS.every(hasRom);
}

/**
 * Say out loud that a ROM-gated spec did not run.
 *
 * A suite where everything skipped looks identical to one where everything
 * passed unless something says otherwise — the same reasoning as
 * `src/tools/ide/__tests__/rom-availability.test.ts`, which is the convention
 * this mirrors rather than inventing a second one.
 */
export function announceRomSkip(what: string, needed: readonly string[], workerInfo: WorkerInfo): void {
  // The cases this speaks for run on one project. The other ten never had them to skip.
  if (workerInfo.project.name !== "chromium") return;
  const missing = needed.filter((f) => !hasRom(f));
  if (missing.length === 0) return;

  // Once in a run, not once in every worker: the first to put the marker down
  // speaks. Playwright empties the output folder when a run starts.
  try {
    mkdirSync(workerInfo.project.outputDir, { recursive: true });
    writeFileSync(join(workerInfo.project.outputDir, `.rom-skip-${what.replace(/\W+/g, "-")}`), "", { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return;
  }
  console.warn(
    `\n[ROMs] "${what}" DID NOT RUN — missing ${missing.length} of ${needed.length}:\n` +
      missing.map((f) => `  - ${f}`).join("\n") +
      `\nDrop them into public/roms/ to exercise this spec.\n`,
  );
}

// ---------------------------------------------------------------------------
// GAL Assembler
// ---------------------------------------------------------------------------

export const gal = {
  async goto(page: Page): Promise<void> {
    await gotoSettled(page, ROUTES.gal);
    await expect(page.getByRole("heading", { name: "GAL Assembler" })).toBeVisible();
  },

  editor(page: Page): Locator {
    return page.locator(".monaco-editor").first();
  },

  /**
   * Replace the whole source and wait for the 300ms compile debounce.
   *
   * Goes through Monaco's model rather than simulated typing. Setting up a
   * fixture by typing is unreliable — click-to-focus does not always land in
   * Monaco's hidden input, and any suggest widget that opens mid-fixture edits
   * the text being staged. `setValue` still fires the model's change event, so
   * React sees it exactly as it would a real edit.
   *
   * Tests that are *about* typing must use real keystrokes; this is for arranging
   * the state they start from.
   */
  async setSource(page: Page, source: string): Promise<void> {
    await expect(gal.editor(page)).toBeVisible();
    await page.waitForFunction(() => {
      const m = (window as unknown as { monaco?: { editor: { getModels(): unknown[] } } }).monaco;
      return !!m && m.editor.getModels().length > 0;
    });
    await page.evaluate((src) => {
      const monaco = (window as unknown as {
        monaco: { editor: { getModels(): { setValue(v: string): void }[] } };
      }).monaco;
      monaco.editor.getModels()[0].setValue(src);
    }, source);
    await gal.waitForCompile(page);
  },

  /**
   * Wait out the 300ms compile debounce.
   *
   * Scoped to the tab strip's status indicator: "Compiling..." also renders in
   * the content area while the panel is loading, and an unscoped match is a
   * strict-mode violation. The literal is three periods, not an ellipsis
   * character — matching the wrong one would silently never wait.
   */
  async waitForCompile(page: Page): Promise<void> {
    await expect(gal.tabStrip(page).getByText("Compiling...")).toBeHidden({ timeout: 15_000 });
  },

  /** The scrollable output tab strip. */
  tabStrip(page: Page): Locator {
    return page.locator("[data-gal-tabs]");
  },

  /**
   * The editor's full text, read from Monaco's model rather than the viewport.
   *
   * Returns "" until Monaco has loaded, so it is safe inside an `expect.poll`
   * that starts before the editor is ready.
   */
  async text(page: Page): Promise<string> {
    return page.evaluate(() => {
      const monaco = (window as unknown as {
        monaco?: { editor: { getModels(): { getValue(): string }[] } };
      }).monaco;
      return monaco?.editor.getModels()[0]?.getValue() ?? "";
    });
  },

  /**
   * Put the caret at the end of the document and focus the editor.
   *
   * Not `ControlOrMeta+End`: on macOS that resolves to Meta+End, which Monaco
   * does not bind to end-of-file, so the caret silently stays where it was and
   * the subsequent typing lands in the middle of the source.
   */
  async caretToEnd(page: Page): Promise<void> {
    await gal.editor(page).click();
    await page.evaluate(() => {
      const monaco = (window as unknown as {
        monaco: {
          editor: {
            getEditors(): {
              getModel(): { getLineCount(): number; getLineMaxColumn(n: number): number };
              setPosition(p: { lineNumber: number; column: number }): void;
              focus(): void;
            }[];
          };
        };
      }).monaco;
      const editor = monaco.editor.getEditors()[0];
      const model = editor.getModel();
      const line = model.getLineCount();
      editor.setPosition({ lineNumber: line, column: model.getLineMaxColumn(line) });
      editor.focus();
    });
    // Keys sent before Monaco's input has the focus go nowhere. On a loaded
    // machine the first one or two of a typed text were lost that way.
    await page.waitForFunction(() =>
      (window as unknown as { monaco: { editor: { getEditors(): { hasTextFocus(): boolean }[] } } }).monaco.editor.getEditors()[0].hasTextFocus(),
    );
  },

  /**
   * Open the suggest widget through the editor's own action.
   *
   * Quick suggestions are debounced, and Monaco suppresses them immediately
   * after a programmatic model change, so waiting for one to appear by itself
   * failed on nine of the eleven projects under a loaded machine. This is the
   * same command Ctrl+Space runs, and it is a *precondition* of the tests that
   * use it — what they assert is what the next key does once the widget is up,
   * not how it got there.
   */
  async triggerSuggest(page: Page): Promise<void> {
    await page.evaluate(() => {
      const monaco = (window as unknown as {
        monaco: {
          editor: {
            getEditors(): { trigger(s: string, h: string, p: unknown): void }[];
          };
        };
      }).monaco;
      monaco.editor.getEditors()[0].trigger("e2e", "editor.action.triggerSuggest", {});
    });
  },

  /** Whether Monaco's suggestion popup is currently showing. */
  async suggestOpen(page: Page): Promise<boolean> {
    return page.evaluate(() => {
      const w = document.querySelector(".suggest-widget");
      return !!(w && w.classList.contains("visible"));
    });
  },

  /**
   * The suggestion the widget currently has selected, or null.
   *
   * The stronger precondition, and the one the keyboard tests actually need.
   * The widget gets its `visible` class before its rows are computed, so a test
   * that waited only for `suggestOpen` could press Tab against an empty list —
   * which inserts a literal tab and reads as "completion is broken". That
   * happened on ten of the eleven projects under load and on none of them alone.
   */
  async suggestSelection(page: Page): Promise<string | null> {
    return page.evaluate(() => {
      const w = document.querySelector(".suggest-widget");
      if (!w || !w.classList.contains("visible")) return null;
      const row = w.querySelector(".monaco-list-row.focused");
      return row?.textContent?.trim() ?? null;
    });
  },

  /** Load one of the built-in example designs by name. */
  async loadExample(page: Page, name: RegExp): Promise<void> {
    await page.getByRole("button", { name: /Examples/i }).click();
    await page.getByText(name).first().click();
    await gal.waitForCompile(page);
  },

  /** The output tabs are plain buttons today; `getByRole("tab")` lands once they gain tab semantics. */
  outputTab(page: Page, name: GalTabName): Locator {
    return page
      .getByRole("tab", { name, exact: true })
      .or(page.getByRole("button", { name, exact: true }))
      .first();
  },

  async openTab(page: Page, name: GalTabName): Promise<void> {
    await gal.outputTab(page, name).click();
  },

  /** The rendered JEDEC text, for asserting against a golden. */
  async jedecText(page: Page): Promise<string> {
    await gal.openTab(page, "JEDEC");
    return (await page.locator("pre").first().innerText()).trim();
  },

  /**
   * Every compilation error the output panel is showing, as rendered.
   *
   * `OutputPanel` renders them as `<li>` under an `<h3>Compilation Errors</h3>`,
   * so the list is located from that heading rather than by position.
   */
  async errors(page: Page): Promise<string[]> {
    const list = page.locator("ul").filter({ has: page.locator("li") });
    const heading = page.getByRole("heading", { name: "Compilation Errors" });
    if ((await heading.count()) === 0) return [];
    return list.first().locator("li").allInnerTexts();
  },
};

export type GalTabName = "JEDEC" | "Fuse Table" | "Pin Table" | "Chip Diagram" | "Internals";

// ---------------------------------------------------------------------------
// Logic Simulator
// ---------------------------------------------------------------------------

export const logic = {
  async goto(page: Page): Promise<void> {
    await gotoSettled(page, ROUTES.logic);
    await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  },

  async gotoDevices(page: Page): Promise<void> {
    await gotoSettled(page, ROUTES.logicDevices);
    await expect(page.locator("svg").first()).toBeVisible();
  },

  /** `SchematicCanvas.tsx:801` — the one element the whole editor draws into. */
  canvas(page: Page): Locator {
    return page.locator("svg[data-schematic-canvas]");
  },

  /**
   * Switch between Edit, Run and Debug.
   *
   * Run and Debug carry a glyph prefix ("▶", "⏸") that lands in the accessible
   * name, so an anchored `^Run$` never matches them — the name is "▶ Run".
   */
  async setMode(page: Page, mode: "Edit" | "Run" | "Debug"): Promise<void> {
    await page.getByRole("button", { name: new RegExp(`(^|\\s)${mode}$`) }).click();
    await settle(page);
  },

  /** How many devices are on the sheet (`SchematicCanvas.tsx:827`). */
  async deviceCount(page: Page): Promise<number> {
    return page.locator(".devices-layer > *").count();
  },

  /**
   * Every wire path's `d` (`WiresLayer.tsx:136`).
   *
   * This is the assertion that catches a re-route that did not happen: after a
   * move, align or rotate, an unchanged `d` means the drawing and the model have
   * diverged — and the status bar will still say "No issues".
   */
  async wirePaths(page: Page): Promise<string[]> {
    return page.evaluate(() =>
      [...document.querySelectorAll(".wires-layer path")].map((p) => p.getAttribute("d") ?? ""),
    );
  },

  /** Resolved stroke colours, for asserting that a mode actually shows signal state. */
  async wireStrokes(page: Page): Promise<string[]> {
    return page.evaluate(() =>
      [...document.querySelectorAll(".wires-layer path")].map((p) => getComputedStyle(p).stroke),
    );
  },

  /** Devices whose showcase demo failed to parse, across the catalogue. */
  parseError(page: Page): Locator {
    return page.getByText("Schematic Parse Error");
  },
};

// ---------------------------------------------------------------------------
// Assembly IDE
// ---------------------------------------------------------------------------

export const ide = {
  async goto(page: Page): Promise<void> {
    await gotoSettled(page, ROUTES.ide);
    await expect(page.getByRole("button", { name: /Build & Run/ })).toBeVisible();
  },

  editor(page: Page): Locator {
    return page.locator(".monaco-editor").first();
  },

  /**
   * Replace the whole buffer, through Monaco's model.
   *
   * Not click + Ctrl+A + type. Two things went wrong that way: the select-all
   * did not reliably land in Monaco's hidden input, so the tool's own welcome
   * comment stayed at the top and every line number was off by two; and
   * auto-indent added leading whitespace to each typed line. Both are invisible
   * until a test asserts on a line number, and then they are baffling.
   *
   * `setValue` still fires the model's change event, so React sees it exactly as
   * it would a real edit. Tests that are *about* typing use real keystrokes;
   * this is for arranging the state they start from — the same split as
   * `gal.setSource`.
   */
  async setSource(page: Page, source: string): Promise<void> {
    await expect(ide.editor(page)).toBeVisible();
    await page.waitForFunction(() => {
      const m = (window as unknown as { monaco?: { editor: { getModels(): unknown[] } } }).monaco;
      return !!m && m.editor.getModels().length > 0;
    });
    // The model the editor is showing, not the first one Monaco holds: each
    // buffer (a machine's assembly, its BASIC, a project file) has its own.
    await page.evaluate((src) => {
      const monaco = (window as unknown as {
        monaco: { editor: { getEditors(): { getModel(): { setValue(v: string): void } | null }[] } };
      }).monaco;
      monaco.editor.getEditors()[0]?.getModel()?.setValue(src);
    }, source);
  },

  /**
   * Select a docked panel by its tab name. Fails when the dock has no such tab.
   *
   * It used to look once, without waiting, and answer `false`, which callers
   * asserted on, skipped on or ignored: a panel that had gone from the layout,
   * or was not drawn yet, showed up as a skipped test.
   *
   * Not a plain `.click()`. flexlayout keeps every tab in the DOM at full size
   * and lays its overflow badge *over* the ones that do not fit, so at 1280px —
   * Playwright's default width — `document.elementFromPoint` on the Memory tab's
   * centre returns `flexlayout__tab_button_overflow_count`, and the click
   * selects whatever the badge's menu does instead. That made every "open a
   * panel and look at it" test a coin toss.
   *
   * So: click the tab when it is actually on top, and otherwise go through the
   * badge's menu, which is the affordance a user has for the same tabs.
   */
  async openPanel(page: Page, name: string): Promise<void> {
    const tab = page
      .locator(".flexlayout__tab_button", { hasText: new RegExp(`^${name}$`, "i") })
      .first();
    // In the DOM, not visible: a tab under the overflow badge is one this opens.
    await expect(tab, `the IDE's dock has no "${name}" tab`).toBeAttached();

    const onTop = await tab.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && (hit === el || el.contains(hit));
    });

    if (onTop) {
      await tab.click();
    } else {
      // The badge belongs to the tab's own tabset, so scope to it rather than
      // taking the first badge on the page.
      // Whole-word match: four of the tab's ancestors have a class *starting*
      // `flexlayout__tabset`, and the innermost of them holds no badge.
      const tabset = tab.locator(
        "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' flexlayout__tabset ')][1]",
      );
      await tabset.locator(".flexlayout__tab_button_overflow").first().click();
      await page
        .locator(".flexlayout__popup_menu_item", { hasText: new RegExp(`^${name}$`, "i") })
        .first()
        .click();
    }

    await expect(
      page.locator(".flexlayout__tab_button--selected", { hasText: new RegExp(`^${name}$`, "i") }),
    ).toHaveCount(1);
  },

  async assemble(page: Page): Promise<void> {
    await page.getByRole("button", { name: "Assemble", exact: true }).click();
  },

  async buildAndRun(page: Page): Promise<void> {
    await page.getByRole("button", { name: /Build & Run/ }).click();
  },

  /**
   * The status bar's run state. `StatusBar.tsx:26` renders exactly one of these
   * three words, so matching on them is stable without a test id.
   *
   * "unknown" when none of them is on the page. That used to read as "Ready",
   * so a status bar that was missing, or not drawn yet, passed for an idle one.
   */
  async runState(page: Page): Promise<"Ready" | "Running" | "Paused" | "unknown"> {
    for (const state of ["Running", "Paused", "Ready"] as const) {
      if ((await page.getByText(state, { exact: true }).count()) > 0) return state;
    }
    return "unknown";
  },

  /**
   * The editor's full text, read from Monaco's model rather than the viewport.
   *
   * Monaco virtualises its lines, so `innerText` is what happens to be scrolled
   * into view. Returns "" until Monaco has loaded, so it is safe inside a poll
   * that starts before the editor is ready.
   */
  async text(page: Page): Promise<string> {
    return page.evaluate(() => {
      const monaco = (window as unknown as {
        monaco?: { editor: { getEditors(): { getModel(): { getValue(): string } | null }[] } };
      }).monaco;
      return monaco?.editor.getEditors()[0]?.getModel()?.getValue() ?? "";
    });
  },

  /** Put the caret in the editor, through Monaco: a click on its container does not reliably land in its input. */
  async focusEditor(page: Page): Promise<void> {
    await page.evaluate(() => {
      const monaco = (window as unknown as { monaco: { editor: { getEditors(): { focus(): void }[] } } }).monaco;
      monaco.editor.getEditors()[0]?.focus();
    });
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest(".monaco-editor"))).toBe(true);
  },

  /**
   * Press the editor's undo key.
   *
   * Not `ControlOrMeta+z`: that follows the machine the test runs on, while
   * Monaco picks Cmd or Ctrl from the browser's user agent - and Playwright's
   * desktop Chromium reports Windows on a Mac. The wrong one is not an error,
   * it simply does nothing, and a test of what undo must not do then passes.
   */
  async undo(page: Page): Promise<void> {
    await ide.focusEditor(page);
    const mac = await page.evaluate(() => navigator.userAgent.includes("Macintosh"));
    await page.keyboard.press(mac ? "Meta+z" : "Control+z");
  },

  /** The machine selector's current label, e.g. "TRS-80 Model 1". */
  async machineName(page: Page): Promise<string> {
    return (await page.locator("header, [class*='toolbar']").first().innerText()).split("\n")[0]?.trim() ?? "";
  },
};
