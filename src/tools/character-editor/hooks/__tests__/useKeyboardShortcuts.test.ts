import { renderHook, act } from "@testing-library/react";
import { createEditorShortcuts, useKeyboardShortcuts } from "@/tools/character-editor/hooks/useKeyboardShortcuts";

const REQUIRED_ACTIONS = [
  "undo",
  "redo",
  "save",
  "rotateLeft",
  "rotateRight",
  "shiftUp",
  "shiftDown",
  "shiftLeft",
  "shiftRight",
  "invert",
  "flipHorizontal",
  "flipVertical",
  "selectAll",
  "deleteSelected",
  "addCharacter",
  "showHelp",
] as const;

function editorActions() {
  return Object.fromEntries(REQUIRED_ACTIONS.map((name) => [name, jest.fn()])) as Record<
    (typeof REQUIRED_ACTIONS)[number],
    jest.Mock
  >;
}

function press(key: string, init: KeyboardEventInit = {}) {
  window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
}

describe("createEditorShortcuts", () => {
  it("opens the shortcut reference on ?, which is typed with Shift held", () => {
    const actions = editorActions();
    renderHook(() => useKeyboardShortcuts(createEditorShortcuts(actions)));

    act(() => press("?", { shiftKey: true }));

    expect(actions.showHelp).toHaveBeenCalledTimes(1);
  });

  it("ignores ? when Ctrl is also held", () => {
    const actions = editorActions();
    renderHook(() => useKeyboardShortcuts(createEditorShortcuts(actions)));

    act(() => press("?", { shiftKey: true, ctrlKey: true }));

    expect(actions.showHelp).not.toHaveBeenCalled();
  });

  it("declares shift on every binding whose key is a shifted character", () => {
    // The matcher requires the declared modifiers to equal the pressed ones,
    // so a shifted character bound without `shift` can never fire.
    const shifted = createEditorShortcuts(editorActions()).filter((s) => /^[~!@#$%^&*()_+{}|:"<>?]$/.test(s.key));

    expect(shifted.length).toBeGreaterThan(0);
    for (const shortcut of shifted) {
      expect(shortcut.shift).toBe(true);
    }
  });
});

/**
 * The colliding bindings.
 *
 * The shortcut table reuses eleven letters across its eight contexts. Nothing
 * scopes dispatch to a context, though: `useKeyboardShortcutsBase` walks the
 * array in order and returns on the first match, so `context` is a label for
 * the help overlay and array order is the only tie-breaker. That makes these
 * worth a table rather than prose - each row states which action a given key
 * and modifier combination actually reaches.
 */
describe("keys that appear more than once in the table", () => {
  /** Every action the table can call, including the optional ones. */
  function allActions() {
    const names = [
      ...REQUIRED_ACTIONS,
      "duplicateSelected",
      "navigatePrev",
      "navigateNext",
      "navigatePageUp",
      "navigatePageDown",
      "navigateFirst",
      "navigateLast",
      "goToCharacter",
      "showAsciiMap",
      "showTextPreview",
      "showSnapshots",
      "showNotes",
      "exportSet",
      "importSet",
      "pasteHex",
      "shareSet",
      "saveAs",
      "editMetadata",
      "resetChanges",
      "reorderCharacters",
      "copyFromSet",
      "zoomToFit",
      "selectPencil",
      "selectBrush",
      "selectLine",
      "selectRectangle",
      "selectEllipse",
      "selectFill",
      "selectSelection",
      "toggleDrawMode",
      "copySelection",
      "cutSelection",
      "pasteSelection",
      "deleteSelectionPixels",
    ] as const;
    return Object.fromEntries(names.map((name) => [name, jest.fn()])) as Record<string, jest.Mock>;
  }

  function pressWith(key: string, init: KeyboardEventInit = {}) {
    const actions = allActions();
    const { unmount } = renderHook(() =>
      useKeyboardShortcuts(
        createEditorShortcuts(actions as unknown as Parameters<typeof createEditorShortcuts>[0]),
      ),
    );
    act(() => press(key, init));
    // One page to a press. Left mounted, this table would take the next press
    // of a test that makes two, and a key once taken is nobody else's shortcut.
    unmount();
    return actions;
  }

  /** The action names that fired for one key press. */
  function fired(actions: Record<string, jest.Mock>) {
    return Object.entries(actions)
      .filter(([, fn]) => fn.mock.calls.length > 0)
      .map(([name]) => name);
  }

  it.each([
    ["s", {}, "shiftDown"],
    ["s", { ctrlKey: true }, "save"],
    // The site's one map: Shift is the way out to a file, Alt the other thing the letter stands for.
    ["s", { ctrlKey: true, shiftKey: true }, "saveAs"],
    ["s", { ctrlKey: true, altKey: true }, "showSnapshots"],
    ["r", {}, "rotateRight"],
    ["r", { shiftKey: true }, "rotateLeft"],
    ["r", { ctrlKey: true, altKey: true }, "resetChanges"],
    ["z", { ctrlKey: true }, "undo"],
    ["z", { ctrlKey: true, shiftKey: true }, "redo"],
    ["d", {}, "shiftRight"],
    ["d", { ctrlKey: true }, "duplicateSelected"],
    ["a", {}, "shiftLeft"],
    ["a", { ctrlKey: true }, "selectAll"],
    ["c", {}, "selectEllipse"],
    ["c", { ctrlKey: true }, "copySelection"],
    ["v", {}, "flipVertical"],
    ["v", { ctrlKey: true }, "pasteSelection"],
    ["v", { ctrlKey: true, shiftKey: true }, "pasteHex"],
    ["x", {}, "toggleDrawMode"],
    ["x", { ctrlKey: true }, "cutSelection"],
    ["i", {}, "invert"],
    ["i", { ctrlKey: true }, "importSet"],
    ["n", {}, "showNotes"],
    ["n", { ctrlKey: true }, "addCharacter"],
    // Export keeps its bare key beside the chord every editor exports by.
    ["e", {}, "exportSet"],
    ["e", { ctrlKey: true, shiftKey: true }, "exportSet"],
    ["e", { ctrlKey: true, altKey: true }, "shareSet"],
    ["q", {}, "selectSelection"],
    ["k", {}, "copyFromSet"],
  ])("%s with %o reaches %s", (key, init, expected) => {
    expect(fired(pressWith(key, init))).toEqual([expected]);
  });

  it.each([
    ["Delete", "deleteSelectionPixels"],
    ["Backspace", "deleteSelectionPixels"],
  ])("%s reaches the selection's delete while pixels are selected, not the sidebar's", (key, expected) => {
    // Both contexts bind this key with no modifiers, and the first entry in the
    // array wins. The selection's entry is there only while pixels are selected
    // (the page leaves its action out otherwise) and comes first: the sidebar's
    // came first once, and Delete on a pixel selection took whole characters.
    expect(fired(pressWith(key))).toEqual([expected]);
  });

  it("keeps a bare s for the shift, and gives the selection tool a key of its own", () => {
    // `s` was bound bare twice: shift-down in the Editor context and the
    // selection tool in the Drawing context, which first-match-wins never
    // reached. The tool is on q.
    const actions = pressWith("s");
    expect(actions.shiftDown).toHaveBeenCalledTimes(1);
    expect(actions.selectSelection).not.toHaveBeenCalled();
    expect(fired(pressWith("q"))).toEqual(["selectSelection"]);
  });

  it("does not dispatch on a key held with an undeclared modifier", () => {
    // The matcher requires declared and pressed modifiers to be equal, so Alt
    // on a binding that does not ask for it is a miss rather than a loose
    // match into some other context's action.
    expect(fired(pressWith("s", { altKey: true }))).toEqual([]);
  });

  it("ignores every binding while typing in a text field", () => {
    const actions = allActions();
    renderHook(() =>
      useKeyboardShortcuts(
        createEditorShortcuts(actions as unknown as Parameters<typeof createEditorShortcuts>[0]),
      ),
    );
    const field = document.createElement("input");
    document.body.appendChild(field);

    act(() => {
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "s", bubbles: true, cancelable: true }));
    });

    expect(fired(actions)).toEqual([]);
    field.remove();
  });

  it("leaves Ctrl+Z and Ctrl+Y in a text field to the field, and still saves from it", () => {
    // Any shortcut with Ctrl used to fire from a field. Ctrl+Z in the Notes
    // box undid the last pixel edit instead of the last word typed, and the
    // field's own undo never ran.
    const actions = allActions();
    renderHook(() =>
      useKeyboardShortcuts(
        createEditorShortcuts(actions as unknown as Parameters<typeof createEditorShortcuts>[0]),
      ),
    );
    const field = document.createElement("textarea");
    document.body.appendChild(field);
    const undo = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true });

    act(() => {
      field.dispatchEvent(undo);
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "y", ctrlKey: true, bubbles: true, cancelable: true }));
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "a", ctrlKey: true, bubbles: true, cancelable: true }));
    });
    expect(fired(actions)).toEqual([]);
    // Not prevented either, so the field's own undo runs.
    expect(undo.defaultPrevented).toBe(false);

    act(() => {
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true }));
    });
    expect(fired(actions)).toEqual(["save"]);
    field.remove();
  });
});
