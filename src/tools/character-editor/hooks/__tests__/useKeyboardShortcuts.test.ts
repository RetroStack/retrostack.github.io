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
