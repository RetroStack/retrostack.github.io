import { act, renderHook } from "@testing-library/react";
import { useCharacterSelection } from "@/tools/character-editor/hooks/useCharacterSelection";
import { useCharacterCRUD } from "@/tools/character-editor/hooks/useCharacterCRUD";
import { useCharacterTransforms } from "@/tools/character-editor/hooks/useCharacterTransforms";
import { useEditorModals } from "@/tools/character-editor/hooks/useEditorModals";
import type { Character, CharacterSetConfig } from "@/core/lib/rom/types";
import {
  createMockCharacter,
  createMockCharacters,
  createMockConfig,
} from "@/tools/character-editor/lib/__tests__/testUtils";

/**
 * The three hooks the editor page composes to hold its state - which
 * characters are selected, what add/delete/resize do to the list, and what the
 * transforms do to the pixels - plus the modal manager that decides which of
 * the fourteen dialogs is open.
 *
 * All four take callbacks or nothing at all, so none needs storage or a DOM.
 * `useCharacterTransforms` reaches for `useToast`, which throws outside a
 * provider, so that one module is mocked; everything else runs for real.
 */

jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  }),
}));

type EditorState = { characters: Character[]; config: CharacterSetConfig };

/** A mutable editor state plus the labels each update was recorded under. */
function stateModel(characters: Character[], config = createMockConfig()) {
  let state: EditorState = { characters, config };
  const labels: Array<string | undefined> = [];
  return {
    get characters() {
      return state.characters;
    },
    get config() {
      return state.config;
    },
    labels,
    updateState: (updater: (s: EditorState) => EditorState, label?: string) => {
      // The real hook clones before handing state to the updater; mirroring
      // that here keeps the mutation style of the production callbacks valid.
      state = updater({
        characters: [...state.characters.map((c) => ({ pixels: c.pixels.map((r) => [...r]) }))],
        config: { ...state.config },
      });
      labels.push(label);
    },
  };
}

describe("useCharacterSelection", () => {
  const setup = (characterCount = 8, initialIndex?: number) =>
    renderHook(() => useCharacterSelection({ characterCount, initialIndex }));

  it("starts at the first character", () => {
    const { result } = setup();
    expect(result.current.selectedIndex).toBe(0);
  });

  it("honours an explicit starting index", () => {
    const { result } = setup(8, 3);
    expect(result.current.selectedIndex).toBe(3);
  });

  it("always includes the focused character among the selected indices", () => {
    // The editor draws whatever is in `selectedIndices`; leaving the focused
    // one out would show an empty canvas.
    const { result } = setup();
    expect([...result.current.selectedIndices]).toEqual([0]);
  });

  it("moves the focus", () => {
    const { result } = setup();
    act(() => result.current.setSelectedIndex(4));
    expect(result.current.selectedIndex).toBe(4);
    expect(result.current.selectedIndices.has(4)).toBe(true);
  });

  it("treats a plain click as moving the focus and dropping the batch", () => {
    // Not an additive selection: a plain click replaces whatever was selected.
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(2, false, true));
    act(() => result.current.toggleBatchSelection(5, false));
    expect(result.current.selectedIndex).toBe(5);
    expect(result.current.batchSelection.size).toBe(0);
  });

  it("adds to the batch on a ctrl-click, without moving the focus", () => {
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(3, false, true));
    expect(result.current.batchSelection.has(3)).toBe(true);
    expect(result.current.selectedIndex).toBe(0);
  });

  it("extends a range from the anchor to the shift-clicked index", () => {
    // The clicked index becomes the focus and the rest of the range the batch,
    // so the union is the whole span.
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(2, false));
    act(() => result.current.toggleBatchSelection(5, true));
    expect(result.current.selectedIndex).toBe(5);
    expect([...result.current.selectedIndices].sort((a, b) => a - b)).toEqual([2, 3, 4, 5]);
    expect(result.current.batchSelection.has(5)).toBe(false);
  });

  it("extends a range backwards as well as forwards", () => {
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(5, false));
    act(() => result.current.toggleBatchSelection(2, true));
    expect([...result.current.selectedIndices].sort((a, b) => a - b)).toEqual([2, 3, 4, 5]);
  });

  it("removes a character from the batch when ctrl-clicked again", () => {
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(3, false, true));
    act(() => result.current.toggleBatchSelection(3, false, true));
    expect(result.current.batchSelection.has(3)).toBe(false);
  });

  it("promotes another batch member when the focus itself is ctrl-clicked", () => {
    // Rather than deselecting everything, which would leave nothing to draw.
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(3, false, true));
    act(() => result.current.toggleBatchSelection(0, false, true));
    expect(result.current.selectedIndex).toBe(3);
    expect(result.current.batchSelection.has(0)).toBe(true);
  });

  it("selects every character", () => {
    const { result } = setup(5);
    act(() => result.current.selectAll());
    expect(result.current.selectedIndices.size).toBe(5);
  });

  it("clears the batch but keeps the focus", () => {
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(3, false, true));
    act(() => result.current.clearBatchSelection());
    expect(result.current.batchSelection.size).toBe(0);
    expect(result.current.selectedIndices.has(0)).toBe(true);
  });

  it("resets to the start, dropping the batch", () => {
    const { result } = setup();
    act(() => result.current.setSelectedIndex(4));
    act(() => result.current.toggleBatchSelection(6, false, true));
    act(() => result.current.resetSelection());
    expect(result.current.selectedIndex).toBe(0);
    expect(result.current.batchSelection.size).toBe(0);
  });

  it("resets to a chosen index", () => {
    const { result } = setup();
    act(() => result.current.resetSelection(2));
    expect(result.current.selectedIndex).toBe(2);
  });

  it("pulls the focus back inside the list after a delete", () => {
    // Deleting the last characters must not leave the focus past the end,
    // which would render an undefined character.
    const { result } = setup(8, 7);
    act(() => result.current.adjustSelectionAfterDelete(3));
    expect(result.current.selectedIndex).toBeLessThanOrEqual(4);
    expect(result.current.selectedIndex).toBeGreaterThanOrEqual(0);
  });

  it("never goes below zero, even deleting everything", () => {
    const { result } = setup(8, 7);
    act(() => result.current.adjustSelectionAfterDelete(8));
    expect(result.current.selectedIndex).toBe(0);
  });
  it("selects exactly the characters given, focusing the first", () => {
    const { result } = setup();
    act(() => result.current.toggleBatchSelection(1, false, true));
    act(() => result.current.selectIndices([5, 2, 5, 7]));
    expect(result.current.selectedIndex).toBe(5);
    expect([...result.current.batchSelection].sort()).toEqual([2, 7]);
    expect([...result.current.selectedIndices].sort()).toEqual([2, 5, 7]);
  });

  it("extends a range from the first of them, as a shift-click after it would", () => {
    const { result } = setup();
    act(() => result.current.selectIndices([3, 6]));
    act(() => result.current.toggleBatchSelection(5, true));
    expect([...result.current.selectedIndices].sort()).toEqual([3, 4, 5]);
  });

  it("keeps the selection when given nothing to select", () => {
    const { result } = setup(8, 4);
    act(() => result.current.selectIndices([]));
    expect(result.current.selectedIndex).toBe(4);
  });
});

describe("useCharacterCRUD", () => {
  function setup(count = 4) {
    const model = stateModel(createMockCharacters(count, 8, 8));
    const onSelectionChange = jest.fn();
    const onClearBatchSelection = jest.fn();
    const { result, rerender } = renderHook(
      (props: { selectedIndices: Set<number>; selectedIndex: number }) =>
        useCharacterCRUD({
          updateState: model.updateState,
          selectedIndices: props.selectedIndices,
          selectedIndex: props.selectedIndex,
          characterCount: model.characters.length,
          onSelectionChange,
          onClearBatchSelection,
        }),
      { initialProps: { selectedIndices: new Set([0]), selectedIndex: 0 } }
    );
    return { model, result, rerender, onSelectionChange, onClearBatchSelection };
  }

  it("appends a blank character to the end", () => {
    const { model, result } = setup();
    act(() => result.current.addCharacter());
    expect(model.characters).toHaveLength(5);
    expect(model.characters[4].pixels.flat().every((on) => !on)).toBe(true);
  });

  it("inserts a blank character after the focused one", () => {
    const { model, result } = setup();
    act(() => result.current.insertCharacterAfter());
    expect(model.characters).toHaveLength(5);
    // The insert lands at index 1, immediately after the focused index 0.
    expect(model.characters[1].pixels.flat().every((on) => !on)).toBe(true);
  });

  it("appends a batch of characters in one update", () => {
    const { model, result } = setup();
    act(() => result.current.addCharacters(createMockCharacters(3, 8, 8)));
    expect(model.characters).toHaveLength(7);
    expect(model.labels).toHaveLength(1);
  });

  it("duplicates the selection", () => {
    const { model, result } = setup();
    act(() => result.current.duplicateSelected());
    expect(model.characters).toHaveLength(5);
  });

  it("deletes the selection and tells the caller to fix its indices", () => {
    const { model, result, onSelectionChange, onClearBatchSelection } = setup();
    act(() => result.current.deleteSelected());
    expect(model.characters).toHaveLength(3);
    expect(onClearBatchSelection).toHaveBeenCalled();
    expect(onSelectionChange).toHaveBeenCalled();
  });

  it("copies one character over another", () => {
    const source = createMockCharacter(8, 8, "filled");
    const model = stateModel([source, createMockCharacter(8, 8, "empty")]);
    const { result } = renderHook(() =>
      useCharacterCRUD({
        updateState: model.updateState,
        selectedIndices: new Set([0]),
        selectedIndex: 0,
        characterCount: 2,
        onSelectionChange: jest.fn(),
        onClearBatchSelection: jest.fn(),
      })
    );
    act(() => result.current.copyCharacter(0, 1));
    expect(model.characters[1].pixels.flat().every((on) => on)).toBe(true);
  });

  it("replaces a single character in place", () => {
    const { model, result } = setup();
    act(() => result.current.updateCharacter(2, createMockCharacter(8, 8, "filled")));
    expect(model.characters[2].pixels.flat().every((on) => on)).toBe(true);
    expect(model.characters).toHaveLength(4);
  });

  it("replaces the whole list", () => {
    const { model, result } = setup();
    act(() => result.current.setCharacters(createMockCharacters(2, 8, 8)));
    expect(model.characters).toHaveLength(2);
  });

  it("resizes every character and the config together", () => {
    // A config that disagrees with the character dimensions serialises to a
    // corrupt ROM, so both have to move at once.
    const { model, result } = setup();
    act(() => result.current.resizeCharacters(16, 16, "tl"));
    expect(model.config).toMatchObject({ width: 16, height: 16 });
    expect(model.characters[0].pixels).toHaveLength(16);
    expect(model.characters[0].pixels[0]).toHaveLength(16);
  });

  it("indexes the source array by the same index, not sequentially", () => {
    // Replacing index 2 reads sourceCharacters[2], so a one-element source
    // silently replaces nothing. Non-obvious, and worth pinning: a caller that
    // passes a compacted list of just the replacements gets no effect at all.
    const { model, result } = setup();
    const shortSource = [createMockCharacter(8, 8, "filled")];
    act(() => result.current.replaceCharactersAtIndices(shortSource, new Set([2])));
    expect(model.characters[2].pixels.flat().some((on) => on)).toBe(false);

    const alignedSource = createMockCharacters(4, 8, 8);
    alignedSource[2] = createMockCharacter(8, 8, "filled");
    act(() => result.current.replaceCharactersAtIndices(alignedSource, new Set([2])));
    expect(model.characters[2].pixels.flat().every((on) => on)).toBe(true);
    expect(model.characters[0].pixels.flat().every((on) => on)).toBe(false);
  });

  it("ignores an empty index set rather than rewriting everything", () => {
    const { model, result } = setup();
    act(() => result.current.replaceCharactersAtIndices(createMockCharacters(4, 8, 8), new Set()));
    expect(model.labels).toEqual([]);
  });

  it("labels the replacement, defaulting to a partial restore", () => {
    const { model, result } = setup();
    const source = createMockCharacters(4, 8, 8);
    act(() => result.current.replaceCharactersAtIndices(source, new Set([1])));
    expect(model.labels).toContain("Partial restore");
    act(() => result.current.replaceCharactersAtIndices(source, new Set([1]), "Import"));
    expect(model.labels).toContain("Import");
  });
});

describe("useCharacterTransforms", () => {
  function setup(characters: Character[], selected: number[] = [0]) {
    const model = stateModel(characters);
    const { result } = renderHook(() =>
      useCharacterTransforms({
        updateState: model.updateState,
        selectedIndices: new Set(selected),
        selectedIndex: selected[0] ?? 0,
        characters: model.characters,
      })
    );
    return { model, result };
  }

  it("toggles a single pixel", () => {
    const { model, result } = setup([createMockCharacter(8, 8, "empty")]);
    act(() => result.current.toggleSelectedPixel(1, 2));
    expect(model.characters[0].pixels[1][2]).toBe(true);
  });

  it("sets a pixel to an explicit value", () => {
    const { model, result } = setup([createMockCharacter(8, 8, "filled")]);
    act(() => result.current.setSelectedPixel(1, 2, false));
    expect(model.characters[0].pixels[1][2]).toBe(false);
  });

  it("reports a pixel as on, off or mixed across the selection", () => {
    // The toolbar needs the third state: two selected characters that
    // disagree cannot show a simple on/off.
    const empty = createMockCharacter(8, 8, "empty");
    const filled = createMockCharacter(8, 8, "filled");
    const { result } = setup([empty, filled], [0, 1]);
    expect(result.current.getSelectedPixelState(0, 0)).toBe("mixed");
  });

  it("reports agreement when every selected character matches", () => {
    const { result } = setup([createMockCharacter(8, 8, "filled")], [0]);
    expect(result.current.getSelectedPixelState(0, 0)).toBe("same-on");
    const off = setup([createMockCharacter(8, 8, "empty")], [0]);
    expect(off.result.current.getSelectedPixelState(0, 0)).toBe("same-off");
  });

  it("inverts the selection", () => {
    const { model, result } = setup([createMockCharacter(8, 8, "empty")]);
    act(() => result.current.invertSelected());
    expect(model.characters[0].pixels.flat().every((on) => on)).toBe(true);
  });

  it("clears and fills the selection", () => {
    const { model, result } = setup([createMockCharacter(8, 8, "filled")]);
    act(() => result.current.clearSelected());
    expect(model.characters[0].pixels.flat().some((on) => on)).toBe(false);
    act(() => result.current.fillSelected());
    expect(model.characters[0].pixels.flat().every((on) => on)).toBe(true);
  });

  it("flips horizontally", () => {
    const asymmetric = createMockCharacter(8, 8, "empty");
    asymmetric.pixels[0][0] = true;
    const { model, result } = setup([asymmetric]);
    act(() => result.current.flipSelectedHorizontal());
    expect(model.characters[0].pixels[0][7]).toBe(true);
    expect(model.characters[0].pixels[0][0]).toBe(false);
  });

  it("flips vertically", () => {
    const asymmetric = createMockCharacter(8, 8, "empty");
    asymmetric.pixels[0][0] = true;
    const { model, result } = setup([asymmetric]);
    act(() => result.current.flipSelectedVertical());
    expect(model.characters[0].pixels[7][0]).toBe(true);
  });

  it("rotates right, moving the top-left pixel to the top-right", () => {
    const asymmetric = createMockCharacter(8, 8, "empty");
    asymmetric.pixels[0][0] = true;
    const { model, result } = setup([asymmetric]);
    act(() => result.current.rotateSelected("right"));
    expect(model.characters[0].pixels[0][7]).toBe(true);
  });

  it("rotates left in the opposite direction", () => {
    const asymmetric = createMockCharacter(8, 8, "empty");
    asymmetric.pixels[0][0] = true;
    const { model, result } = setup([asymmetric]);
    act(() => result.current.rotateSelected("left"));
    expect(model.characters[0].pixels[7][0]).toBe(true);
  });

  it("shifts without wrapping, dropping what falls off the edge", () => {
    const one = createMockCharacter(8, 8, "empty");
    one.pixels[0][0] = true;
    const { model, result } = setup([one]);
    act(() => result.current.shiftSelected("left", false));
    expect(model.characters[0].pixels.flat().some((on) => on)).toBe(false);
  });

  it("wraps a shift around the edge when asked", () => {
    const one = createMockCharacter(8, 8, "empty");
    one.pixels[0][0] = true;
    const { model, result } = setup([one]);
    act(() => result.current.shiftSelected("left", true));
    expect(model.characters[0].pixels[0][7]).toBe(true);
  });

  it("centres the drawn pixels within the character", () => {
    const corner = createMockCharacter(8, 8, "empty");
    corner.pixels[0][0] = true;
    corner.pixels[0][1] = true;
    const { model, result } = setup([corner]);
    act(() => result.current.centerSelected());
    expect(model.characters[0].pixels[0][0]).toBe(false);
    expect(model.characters[0].pixels.flat().filter(Boolean)).toHaveLength(2);
  });

  it("transforms every character in a multiple selection", () => {
    const { model, result } = setup(
      [createMockCharacter(8, 8, "empty"), createMockCharacter(8, 8, "empty")],
      [0, 1]
    );
    act(() => result.current.invertSelected());
    expect(model.characters[0].pixels[0][0]).toBe(true);
    expect(model.characters[1].pixels[0][0]).toBe(true);
  });

  it("scales the selection", () => {
    const { model, result } = setup([createMockCharacter(8, 8, "filled")]);
    act(() => result.current.scaleSelected(0.5, "tl", "nearest"));
    expect(model.characters[0].pixels).toHaveLength(8);
    expect(model.characters[0].pixels.flat().some((on) => on)).toBe(true);
  });

  it("leaves the history label to the caller", () => {
    // The transforms call updateState with no label of their own, so the
    // history entry is named by whatever default the editor applies. Pinned so
    // that adding labels here becomes a deliberate change rather than a
    // surprise to the history slider.
    const { model, result } = setup([createMockCharacter(8, 8, "empty")]);
    act(() => result.current.invertSelected());
    act(() => result.current.flipSelectedHorizontal());
    expect(model.labels).toEqual([undefined, undefined]);
  });
});

describe("useEditorModals", () => {
  it("starts with nothing open", () => {
    const { result } = renderHook(() => useEditorModals());
    expect(result.current.isOpen("resize")).toBe(false);
  });

  it("opens and closes a modal by name", () => {
    const { result } = renderHook(() => useEditorModals());
    act(() => result.current.open("resize"));
    expect(result.current.isOpen("resize")).toBe(true);
    act(() => result.current.close("resize"));
    expect(result.current.isOpen("resize")).toBe(false);
  });

  it("keeps the fourteen dialogs independent", () => {
    const { result } = renderHook(() => useEditorModals());
    act(() => result.current.open("resize"));
    expect(result.current.isOpen("snapshots")).toBe(false);
  });
});
