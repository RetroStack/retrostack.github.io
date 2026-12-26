/**
 * The tips' images against the service worker's precache list.
 *
 * The service worker downloads every path on its list when it installs, for
 * every visitor, whether or not they ever open the tips. A path on that list
 * that no tip shows is bytes spent on nothing, and nothing else would notice:
 * the file exists, so the install succeeds.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TIPS_CATEGORIES } from "../content";
import { createEditorShortcuts } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import { CHARACTER_EDITOR_ONBOARDING_STEPS as ONBOARDING_STEPS } from "@/tools/character-editor/lib/onboarding/steps";

const tipImages = new Set(
  TIPS_CATEGORIES.flatMap((category) => category.tips.map((tip) => tip.image)).filter(
    (image): image is string => typeof image === "string",
  ),
);

const precachedTipImages = [
  ...readFileSync(join(process.cwd(), "public/sw.js"), "utf8").matchAll(/"(\/images\/tips\/[^"]+)"/g),
].map((match) => match[1]);

describe("the tips' images", () => {
  it("are what the service worker precaches from the tips folder, and nothing more", () => {
    // Guards the list itself: an empty match would pass the check below vacuously.
    expect(precachedTipImages.length).toBeGreaterThan(0);

    expect(precachedTipImages.filter((path) => !tipImages.has(path))).toEqual([]);
  });
});

/*
 * A tip that names a key the editor does not bind teaches something that does
 * nothing. Several did: Left and Right for the next character, which Up and
 * Down are. Every key a tip names is held to the editor's own table.
 */
describe("the keys the tips name", () => {
  /** Every action given, so the table lists every binding it can. */
  const everyAction = new Proxy({}, { get: () => () => undefined, has: () => true }) as Parameters<typeof createEditorShortcuts>[0];
  const bound = new Set(
    createEditorShortcuts(everyAction).flatMap((shortcut) => {
      const key = shortcut.key.toLowerCase();
      const written = `${shortcut.ctrl ? "ctrl+" : ""}${shortcut.shift ? "shift+" : ""}${shortcut.alt ? "alt+" : ""}${key}`;
      // A sign typed with Shift is named by the sign alone: "?", not "Shift+?".
      return shortcut.shift && !/^[a-z]$/.test(key) ? [written, written.replace("shift+", "")] : [written];
    }),
  );
  const NAMED: Record<string, string> = { left: "arrowleft", right: "arrowright", up: "arrowup", down: "arrowdown" };
  /** "Shift+R" as the table writes it: "shift+r". A mouse gesture is no key, and is left out. */
  const keysOf = (shortcut: string) =>
    shortcut
      .split("/")
      .map((part) => part.trim().toLowerCase())
      .filter((part) => part !== "" && !part.endsWith("click"))
      .map((part) => {
        const pieces = part.split("+");
        const key = pieces.pop()!;
        return [...pieces, NAMED[key] ?? key].join("+");
      });

  it("are all keys the editor binds", () => {
    expect(bound.size).toBeGreaterThan(20);
    const unbound = TIPS_CATEGORIES.flatMap((category) => category.tips)
      .flatMap((tip) => (tip.shortcut ? keysOf(tip.shortcut).map((key) => [tip.id, key]) : []))
      .filter(([, key]) => !bound.has(key));

    expect(unbound).toEqual([]);
  });
});

/*
 * What a tip says the editor does, held to what it does. Each of these said
 * otherwise: that navigation wraps, that Go To finds a typed character, that
 * the whole session can be undone, that Similar compares sizes, and that the
 * Overlay button brings a removed overlay back.
 */
describe("what the tips say the editor does", () => {
  const tip = (id: string) => TIPS_CATEGORIES.flatMap((category) => category.tips).find((candidate) => candidate.id === id)!;

  it("moves between characters with Up and Down, and stops at the ends", () => {
    expect(tip("arrow-keys").shortcut).toBe("Up/Down");
    expect(tip("arrow-keys").description).toMatch(/Up and Down arrow keys/);
    expect(tip("arrow-keys").description).toMatch(/stops at the first and the last/);
    expect(tip("arrow-keys").description).not.toMatch(/wrap/i);
  });

  it("takes a number in Go To, decimal or hex, and no typed character", () => {
    expect(tip("go-to-dialog").description).toMatch(/0x41, \$41 or 41h/);
    expect(tip("go-to-dialog").description).not.toMatch(/ASCII character to find|0-255/);
  });

  it("keeps the last 100 steps to undo, not the whole session", () => {
    // MAX_HISTORY_ENTRIES in useCharacterEditor.
    for (const id of ["undo-redo", "history-timeline"]) {
      expect([id, tip(id).description]).toEqual([id, expect.stringMatching(/last 100 steps/)]);
      expect(tip(id).description).not.toMatch(/entire editing session|full history/);
    }
  });

  it("finds similar sets by how their characters look, not by their size", () => {
    expect(tip("similar-sets").description).toMatch(/look most like yours/);
    expect(tip("similar-sets").description).not.toMatch(/similar dimensions/);
  });

  // The bar was said to appear "when multiple characters are selected" and to "apply transforms, copy": it is selection mode's, and offers these.
  it("says what the selection bar offers, and both ways out of selection mode", () => {
    const bar = tip("selection-bar").description;
    expect(bar).toMatch(/In selection mode/);
    expect(bar).toMatch(/All and None/);
    expect(bar).toMatch(/invert, duplicate or delete/);
    expect(bar).toMatch(/Done or press Escape/);
    expect(bar).not.toMatch(/apply transforms, copy|When multiple characters are selected/);
    expect(tip("long-press").description).not.toMatch(/batch operations/);
  });

  it("removes the overlay when its button is clicked again", () => {
    expect(tip("toggle-overlay").description).toMatch(/removes it/);
    expect(tip("toggle-overlay").description).not.toMatch(/toggle it on and off|settings are preserved/);
  });
});

describe("the formats the help says can be imported", () => {
  // Six importers; the tip and the tour named four, leaving out the two bitmap font formats.
  it("names the bitmap fonts, BDF and PSF, in the import tip and the tour", () => {
    const importTip = TIPS_CATEGORIES.flatMap((category) => category.tips).find((candidate) => /^Import characters from/.test(candidate.description))!;
    const importStep = ONBOARDING_STEPS.find((candidate) => candidate.id === "import")!;

    for (const text of [importTip.description, importStep.description]) {
      expect(text).toMatch(/BDF/);
      expect(text).toMatch(/PSF/);
      // The font importer takes WOFF2 as well.
      expect(text).toMatch(/WOFF2/);
    }
  });
});

describe("what the onboarding tour says", () => {
  const step = (id: string) => ONBOARDING_STEPS.find((candidate) => candidate.id === id)!;

  it("names the keys the transforms are bound to", () => {
    // It taught [ and ] for rotate, which R is, and Shift+Arrow for the shift, which W, A, S and D are.
    expect(step("transforms").description).toMatch(/R and Shift\+R/);
    expect(step("transforms").description).toMatch(/W, A, S and D/);
    expect(step("transforms").description).not.toMatch(/\[ and \]|Shift\+Arrow/);
  });

  it("calls the library's button what it is called", () => {
    expect(step("done").description).toMatch(/click Add to create your own/);
    expect(step("done").description).not.toMatch(/'New'/);
  });
});
