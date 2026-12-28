import { allTerms, findTerm, GLOSSARY, searchGlossary } from "../glossary";
import { allShortcuts, CHIPTUNE_BINDINGS, forPlatform, MOD, SHORTCUT_GROUPS, writtenKeys } from "../shortcuts";

describe("glossary", () => {
  it("defines every term exactly once", () => {
    const terms = allTerms().map((entry) => entry.term);
    expect(new Set(terms).size).toBe(terms.length);
  });

  it("says where each term lives in the tool", () => {
    // A definition without a place to look at is half an explanation.
    const missing = allTerms().filter((entry) => !entry.where.trim());
    expect(missing).toEqual([]);
  });

  it("keeps each definition to a couple of sentences", () => {
    // The brief was one plain sentence each; two is the working limit before it
    // stops being a glossary and becomes a manual.
    const tooLong = allTerms().filter((entry) => entry.definition.split(". ").length > 3);
    expect(tooLong.map((entry) => entry.term)).toEqual([]);
  });

  it("only cross-references terms it actually defines", () => {
    // A dangling "see also" is worse than none: it tells a beginner there is
    // more to read and then does not have it.
    const dangling = allTerms().flatMap((entry) =>
      (entry.see ?? []).filter((reference) => !findTerm(reference)).map((reference) => `${entry.term} → ${reference}`),
    );
    expect(dangling).toEqual([]);
  });

  it("never sends a term to itself", () => {
    const selfReferences = allTerms().filter((entry) => (entry.see ?? []).includes(entry.term));
    expect(selfReferences.map((entry) => entry.term)).toEqual([]);
  });

  it("covers every term the plan promised a beginner would need", () => {
    for (const term of ["Pattern", "Clip", "Voice", "ADSR", "Arpeggio", "PWM", "LFSR", "Ring modulation", "Hard sync"]) {
      expect(findTerm(term)).toBeDefined();
    }
  });

  it("groups terms without leaving a section empty", () => {
    for (const section of GLOSSARY) {
      expect(section.entries.length).toBeGreaterThan(0);
      expect(section.blurb).toBeTruthy();
    }
  });

  it("finds a term by name, whatever the case", () => {
    expect(findTerm("adsr")?.term).toBe("ADSR");
    expect(findTerm("SID")?.term).toBe("SID");
  });

  it("searches definitions as well as names", () => {
    const results = searchGlossary("commodore");
    expect(results.map((entry) => entry.term)).toContain("SID");
  });

  it("returns everything for an empty search", () => {
    expect(searchGlossary("  ")).toHaveLength(allTerms().length);
  });

  it("returns nothing rather than everything for a term it does not know", () => {
    expect(searchGlossary("dodecaphony")).toEqual([]);
  });
});

describe("shortcuts", () => {
  it("binds each key combination to one action", () => {
    // Two entries claiming the same keys means at least one of them is a lie.
    const keys = allShortcuts().map((entry) => entry.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("gives every entry an action", () => {
    expect(allShortcuts().filter((entry) => !entry.action.trim())).toEqual([]);
  });

  it("names no empty group", () => {
    for (const group of SHORTCUT_GROUPS) {
      expect(group.shortcuts.length).toBeGreaterThan(0);
      expect(group.title).toBeTruthy();
    }
  });

  it("writes the modifier for the reader's own platform", () => {
    // A Mac user who reads "Ctrl+Z", tries Ctrl, and gets nothing has been told
    // something false by the help.
    expect(forPlatform(`${MOD}+S`, true)).toBe("⌘+S");
    expect(forPlatform(`${MOD}+S`, false)).toBe("Ctrl+S");
  });

  it("substitutes every occurrence, not only the first", () => {
    expect(forPlatform(`${MOD}+C then ${MOD}+V`, false)).toBe("Ctrl+C then Ctrl+V");
  });

  it("leaves a plain key alone", () => {
    expect(forPlatform("Space", true)).toBe("Space");
  });

  it("documents the bare keys the editor binds globally", () => {
    // Space, Esc and `?` are heard on the whole page; the rest belong to a
    // focused element, so these are the ones that must be written down. Esc
    // stopped the song from the start and was in no list.
    const keys = allShortcuts().map((entry) => entry.keys);

    expect(keys).toContain("Space");
    expect(keys).toContain("Esc");
    expect(keys).toContain("?");
    expect(allShortcuts().find((entry) => entry.keys === "Esc")?.action).toBe("Stop");
  });

  it("names both keys that redo, each as the reader's platform has it", () => {
    const redo = allShortcuts().find((entry) => entry.action === "Redo")!;

    expect(forPlatform(redo.keys, false)).toBe("Ctrl+Shift+Z / Ctrl+Y");
    expect(forPlatform(redo.keys, true)).toBe("⌘+Shift+Z / ⌘+Y");
  });

  // A press that does something a plain press does not is a shortcut like any other, and was written nowhere.
  it("documents the presses that put a macro's markers on a step", () => {
    const sound = SHORTCUT_GROUPS.find((group) => group.id === "sound")!.shortcuts;

    expect(sound).toEqual([
      { keys: "Alt+Click a step", action: "Start a macro's loop there", note: "Again takes it off" },
      { keys: "Shift+Click a step", action: "Start a macro's release there", note: "Again takes it off" },
    ]);
  });

  it("documents the piano roll's own key map", () => {
    const rollKeys = SHORTCUT_GROUPS.find((group) => group.id === "roll-keyboard")!.shortcuts.map((s) => s.keys);

    expect(rollKeys).toContain("↑ ↓");
    expect(rollKeys).toContain("Shift+← →");
    expect(rollKeys).toContain("Enter");
    expect(rollKeys).toContain("Delete");
  });

  // The arrangement had no keys to document: it was worked with a pointer only.
  it("documents the arrangement's keys, each told apart from the piano roll's", () => {
    const rows = SHORTCUT_GROUPS.find((group) => group.id === "arrangement-keyboard")!.shortcuts;

    expect(rows.map((row) => row.keys)).toEqual(["Enter on a clip", "← → on a clip", "Delete on a clip", "← → on the ruler", "Add Clip in a track's menu"]);
    expect(rows.find((row) => row.keys === "← → on a clip")).toMatchObject({ action: "Move the clip earlier or later", note: "By one snap step" });
    expect(rows.find((row) => row.keys === "← → on the ruler")).toMatchObject({ action: "Move the play position a bar" });
  });

  // The piano keys played under a pointer only, and a macro could only be painted.
  it("documents the keys of the piano keys, the drum grid and a macro's table", () => {
    const rows = SHORTCUT_GROUPS.find((group) => group.id === "sound-keyboard")!.shortcuts;

    expect(rows.map((row) => row.keys)).toEqual([
      "↑ ↓ on the piano keys",
      "Enter on a piano key",
      "Arrows in the drum grid",
      "← → on a macro",
      "↑ ↓ on a macro",
      "Delete on a macro",
    ]);
    expect(rows.find((row) => row.keys === "← → on a macro")).toMatchObject({ action: "Pick a step", note: "On the last step, → adds one" });
  });
});

/*
 * The help listed the keys by hand beside the table that binds them, and the
 * two drifted: Esc stopped the song for months before the help said so. The
 * rows for bound keys are made from the bindings now. These are the rows as
 * they read before, to the letter.
 */
describe("the rows for the keys the editor binds", () => {
  const row = (keys: string) => allShortcuts().find((entry) => entry.keys === keys);

  it("read as they always have", () => {
    expect(row("Space")).toEqual({ keys: "Space", action: "Play or pause", note: "On a button or switch, Space works that instead" });
    expect(row("Esc")).toMatchObject({ action: "Stop" });
    expect(row(`${MOD}+S`)).toMatchObject({ action: "Save" });
    expect(row(`${MOD}+Z`)).toMatchObject({ action: "Undo" });
    expect(row(`${MOD}+Shift+Z / ${MOD}+Y`)).toMatchObject({ action: "Redo" });
    expect(row("?")).toMatchObject({ action: "Open this help" });
    expect(row("D")).toMatchObject({ action: "Draw notes" });
    expect(row("S")).toMatchObject({ action: "Select notes" });
    expect(row("E")).toMatchObject({ action: "Erase notes" });
  });

  it("stand in the groups and the order they did", () => {
    const keysIn = (id: string) => SHORTCUT_GROUPS.find((group) => group.id === id)!.shortcuts.map((entry) => entry.keys);

    expect(keysIn("transport")).toEqual(["Space", "Esc", "Click the ruler"]);
    expect(keysIn("document")).toEqual([`${MOD}+S`, `${MOD}+Z`, `${MOD}+Shift+Z / ${MOD}+Y`, "?"]);
    expect(keysIn("roll-tools")).toEqual(["D", "S", "E"]);
  });
});

describe("the keys the editor binds, and the help", () => {
  it("has a row in the help for every key that is bound", () => {
    const listed = allShortcuts().flatMap((entry) => entry.keys.split(" / "));

    for (const binding of CHIPTUNE_BINDINGS) expect(listed).toContain(writtenKeys(binding));
    // The one that was missing for months.
    expect(CHIPTUNE_BINDINGS.some((binding) => binding.key === "Escape" && binding.id === "stop")).toBe(true);
  });

  it("writes a binding as the help does", () => {
    expect(writtenKeys({ id: "playPause", key: " ", description: "" })).toBe("Space");
    expect(writtenKeys({ id: "stop", key: "Escape", description: "" })).toBe("Esc");
    expect(writtenKeys({ id: "redo", key: "z", ctrl: true, shift: true, description: "" })).toBe(`${MOD}+Shift+Z`);
    expect(writtenKeys({ id: "select", key: "s", description: "" })).toBe("S");
  });

  it("binds no key twice", () => {
    const written = CHIPTUNE_BINDINGS.map((binding) => writtenKeys(binding));

    expect(new Set(written).size).toBe(written.length);
  });
});

/*
 * The help listed a pinch that zooms and a long press that opens a menu. The
 * editor has neither: one finger draws on both surfaces, so the first finger
 * of a pinch has drawn before the second lands. What the help lists is what
 * there is.
 */
describe("getting around", () => {
  const rows = () => SHORTCUT_GROUPS.find((group) => group.id === "canvas")!.shortcuts.map((shortcut) => [shortcut.keys, shortcut.action]);

  it("lists the wheel, and the wheel with Mod held, which zooms", () => {
    expect(rows()).toEqual([
      ["Wheel", "Scroll the pitch range"],
      ["Mod+Wheel", "Zoom the timeline and the piano roll"],
    ]);
  });

  it("lists no gesture the editor does not have", () => {
    expect(allShortcuts().map((shortcut) => shortcut.keys)).not.toEqual(expect.arrayContaining(["Pinch"]));
    expect(allShortcuts().map((shortcut) => shortcut.keys)).not.toEqual(expect.arrayContaining(["Long press"]));
  });
});
