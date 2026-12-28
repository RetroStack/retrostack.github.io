/**
 * One meaning for a chord, whichever editor is open.
 *
 * Ctrl+Shift+S was Snapshots in the Character ROM Editor and Save As in the
 * Binary ROM Editor, a download of the source in the IDE and of the sheet in
 * the Logic Simulator. Ctrl+Shift+E was Share in one and Export in the
 * others. The shared catalogue of document actions carried the character
 * editor's meanings, and the other editors blanked its hints.
 *
 * The catalogue holds the map now, and every editor that binds one of its
 * actions binds it to the catalogue's chord:
 *
 *   Save       Ctrl+S          Save As    Ctrl+Shift+S    Snapshots  Ctrl+Alt+S
 *   Export     Ctrl+Shift+E    Share      Ctrl+Alt+E
 *   Undo       Ctrl+Z          Redo       Ctrl+Y          Reset      Ctrl+Alt+R
 */
import { DOCUMENT_ACTIONS } from "@/core/editor/lib/documentActions";
import type { DocumentActionId } from "@/core/editor/lib/types";
import { DEFAULT_SHORTCUTS } from "@/tools/binary-editor/hooks/useKeyboardShortcuts";
import { EDITOR_SHORTCUT_HINTS, createEditorShortcuts } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import { IDE_SHORTCUTS } from "@/tools/ide/lib/shortcuts";

const chord = (id: DocumentActionId) => DOCUMENT_ACTIONS[id].shortcut;

it("is the map the catalogue records", () => {
  expect({
    save: chord("save"),
    saveAs: chord("saveAs"),
    snapshots: chord("snapshots"),
    export: chord("export"),
    share: chord("share"),
    undo: chord("undo"),
    redo: chord("redo"),
    reset: chord("reset"),
  }).toEqual({
    save: "Ctrl+S",
    saveAs: "Ctrl+Shift+S",
    snapshots: "Ctrl+Alt+S",
    export: "Ctrl+Shift+E",
    share: "Ctrl+Alt+E",
    undo: "Ctrl+Z",
    redo: "Ctrl+Y",
    reset: "Ctrl+Alt+R",
  });
});

it("gives no two of the catalogue's actions one chord", () => {
  const chords = Object.values(DOCUMENT_ACTIONS).flatMap((action) => (action.shortcut ? [action.shortcut] : []));

  expect(new Set(chords).size).toBe(chords.length);
});

describe("the Character ROM Editor", () => {
  // Its own names for the catalogue's actions.
  const BOUND: Array<[string, DocumentActionId]> = [
    ["save", "save"],
    ["saveAs", "saveAs"],
    ["showSnapshots", "snapshots"],
    ["exportSet", "export"],
    ["shareSet", "share"],
    ["undo", "undo"],
    ["redo", "redo"],
    ["resetChanges", "reset"],
  ];

  /** Every chord the editor's table binds to the action of that name. */
  function chordsOf(name: string): string[] {
    const actions = new Map<string, () => void>();
    const every = new Proxy({} as Parameters<typeof createEditorShortcuts>[0], {
      get(_made, asked: string) {
        if (!actions.has(asked)) actions.set(asked, () => {});
        return actions.get(asked);
      },
    });
    return createEditorShortcuts(every)
      .filter((shortcut) => shortcut.action === actions.get(name))
      .map((shortcut) => `${shortcut.ctrl ? "Ctrl+" : ""}${shortcut.alt ? "Alt+" : ""}${shortcut.shift ? "Shift+" : ""}${shortcut.key.toUpperCase()}`);
  }

  it.each(BOUND)("binds %s to the chord the catalogue gives %s", (name, id) => {
    expect(chordsOf(name)).toContain(chord(id));
  });

  // Where an action has two keys the button shows its first: for these four that is the site's chord.
  it.each(BOUND.filter(([, id]) => ["saveAs", "snapshots", "export", "share"].includes(id)))("shows that chord on the button for %s", (name, id) => {
    expect(EDITOR_SHORTCUT_HINTS[name as keyof typeof EDITOR_SHORTCUT_HINTS]).toBe(chord(id));
  });

  it("gives neither Snapshots nor Share the chord of a save or an export", () => {
    expect(chordsOf("showSnapshots")).toEqual(["Ctrl+Alt+S"]);
    expect(chordsOf("shareSet")).toEqual(["Ctrl+Alt+E"]);
    expect(chordsOf("saveAs")).toEqual(["Ctrl+Shift+S"]);
  });
});

describe("the Binary ROM Editor", () => {
  const written = (id: string) => {
    const bound = DEFAULT_SHORTCUTS.find((shortcut) => shortcut.id === id)!;
    return `${bound.ctrl ? "Ctrl+" : ""}${bound.alt ? "Alt+" : ""}${bound.shift ? "Shift+" : ""}${bound.key.replace(/^Key/, "")}`;
  };

  it.each(["save", "saveAs", "export", "undo", "redo"] as const)("binds %s to the catalogue's chord", (id) => {
    expect(written(id)).toBe(chord(id));
  });

  it("binds neither of the two chords the catalogue gives Snapshots and Share to anything else", () => {
    const taken = DEFAULT_SHORTCUTS.map((shortcut) => written(shortcut.id));

    expect(taken).not.toContain(chord("snapshots"));
    expect(taken).not.toContain(chord("share"));
  });
});

describe("the IDE", () => {
  const keys = (id: string) => IDE_SHORTCUTS.flatMap((group) => [...group.items]).find((item) => item.id === id)!.keys;

  // It has no Save As: its save to a file of one's own is the download of the source, and its export the download of the binary.
  it("keeps the save chords for its saves, and the export chord for its binary", () => {
    expect(keys("saveSource")).toBe(chord("save"));
    expect(keys("downloadSource")).toBe(chord("saveAs"));
    expect(keys("downloadBinary")).toBe(chord("export"));
  });
});
