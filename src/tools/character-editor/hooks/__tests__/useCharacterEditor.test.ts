import { renderHook, act } from "@testing-library/react";
import { useCharacterEditor } from "../useCharacterEditor";
import { createMockCharacter, createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

// The CRUD helpers toast on some operations; none of these tests reach them.
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({ showToast: jest.fn(), success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() }),
}));

/** A set whose every pixel is on, so it cannot be mistaken for the blank default. */
const filledSet = (characterCount: number) =>
  createMockCharacterSet({ characters: Array.from({ length: characterCount }, () => createMockCharacter(8, 8, "filled")) });

describe("useCharacterEditor", () => {
  it("clears the dirty flag with markSaved and keeps the edited data and its history", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    expect(result.current.isDirty).toBe(false);

    act(() => {
      result.current.toggleSelectedPixel(0, 0);
    });
    expect(result.current.isDirty).toBe(true);
    expect(result.current.characters[0].pixels[0][0]).toBe(true);
    const edited = result.current.characters;

    act(() => {
      result.current.markSaved();
    });

    expect(result.current.isDirty).toBe(false);
    expect(result.current.characters).toBe(edited);
    expect(result.current.canUndo).toBe(true);
  });

  it("is unsaved again after undoing past a save, and saved on redoing back to it", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    act(() => {
      result.current.toggleSelectedPixel(0, 0);
    });
    act(() => {
      result.current.markSaved();
    });

    // The pixel is in the saved set and no longer on screen.
    act(() => {
      result.current.undo();
    });
    expect(result.current.characters[0].pixels[0][0]).toBe(false);
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.redo();
    });
    expect(result.current.isDirty).toBe(false);
  });

  it("is clean again once every edit since the set was opened is undone", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    act(() => {
      result.current.toggleSelectedPixel(0, 0);
    });
    act(() => {
      result.current.invertSelected();
    });
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.undo();
    });
    act(() => {
      result.current.undo();
    });

    expect(result.current.canUndo).toBe(false);
    expect(result.current.isDirty).toBe(false);
  });

  it("marks what a save wrote, not an edit made while the save was running", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    act(() => {
      result.current.toggleSelectedPixel(0, 0);
    });
    // The page's save handler holds this render's editor while it awaits the library.
    const savedFrom = result.current;
    act(() => {
      result.current.toggleSelectedPixel(1, 1);
    });

    act(() => {
      savedFrom.markSaved();
    });

    // The second pixel is in no store. This used to read as saved.
    expect(result.current.isDirty).toBe(true);
  });

  it("copies a character into every target at once, as one undo step", () => {
    // Copy From with several characters selected. The page copied into them
    // one call at a time, and every call started from the same render's
    // state: only the last target changed, and the history gained a step for
    // each of them.
    const set = createMockCharacterSet({
      characters: [createMockCharacter(), createMockCharacter(8, 8, "filled"), ...Array.from({ length: 3 }, () => createMockCharacter())],
    });
    const { result } = renderHook(() => useCharacterEditor(set));
    const steps = result.current.history.length;

    act(() => {
      result.current.copyCharacter(1, [2, 3, 4]);
    });

    for (const target of [2, 3, 4]) {
      expect(result.current.characters[target]).toEqual(result.current.characters[1]);
      // A copy of its own, not the source again: editing one must not edit the other.
      expect(result.current.characters[target]).not.toBe(result.current.characters[1]);
    }
    expect(result.current.characters[0].pixels[0][0]).toBe(false);
    expect(result.current.history).toHaveLength(steps + 1);

    act(() => {
      result.current.undo();
    });
    for (const target of [2, 3, 4]) expect(result.current.characters[target].pixels[0][0]).toBe(false);
  });

  it("leaves out copy targets that are not in the set, and the source itself", () => {
    const set = createMockCharacterSet({
      characters: [createMockCharacter(8, 8, "filled"), createMockCharacter(), createMockCharacter()],
    });
    const { result } = renderHook(() => useCharacterEditor(set));
    const source = result.current.characters[0];

    act(() => {
      result.current.copyCharacter(0, [0, 2, 7, -1]);
    });

    expect(result.current.characters).toHaveLength(3);
    expect(result.current.characters[2].pixels[0][0]).toBe(true);
    expect(result.current.characters[1].pixels[0][0]).toBe(false);
    expect(result.current.characters[0]).toEqual(source);
  });

  it("opens a recovered draft as unsaved work, with a history of its own", () => {
    // The draft is what autosave kept from an earlier visit. It is in no
    // store, so Save has to be on offer and leaving has to warn. Opening it
    // through `reset` showed it as saved.
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));

    act(() => {
      result.current.recover(filledSet(2));
    });

    expect(result.current.characters).toHaveLength(2);
    expect(result.current.characters[0].pixels[0][0]).toBe(true);
    expect(result.current.isDirty).toBe(true);
    expect(result.current.canUndo).toBe(false);

    act(() => {
      result.current.markSaved();
    });
    expect(result.current.isDirty).toBe(false);
  });

  it("replaces every character as one step that undo takes back", () => {
    // A full snapshot restore. It used to go through `reset`, which threw the
    // history away: the characters it replaced could not be brought back, and
    // the set read as saved.
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    act(() => {
      result.current.toggleSelectedPixel(0, 0);
    });
    const before = result.current.characters;
    const snapshot = filledSet(4);

    act(() => {
      result.current.replaceState({ characters: snapshot.characters, config: snapshot.config }, "Restore snapshot");
    });

    expect(result.current.characters[3].pixels[7][7]).toBe(true);
    expect(result.current.isDirty).toBe(true);
    expect(result.current.history[result.current.historyIndex].label).toBe("Restore snapshot");

    act(() => {
      result.current.undo();
    });
    expect(result.current.characters).toBe(before);
    expect(result.current.characters[0].pixels[0][0]).toBe(true);
    expect(result.current.characters[3].pixels[7][7]).toBe(false);
  });

  it("keeps the selection on a character that exists when the replacement is shorter", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 8 })));
    act(() => {
      result.current.setSelectedIndex(6);
    });
    const shorter = createMockCharacterSet({ characterCount: 3 });

    act(() => {
      result.current.replaceState({ characters: shorter.characters, config: shorter.config });
    });

    expect(result.current.characters).toHaveLength(3);
    expect(result.current.selectedIndex).toBe(2);
  });

  it("does not hand the editor the caller's own characters", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 2 })));
    const source = createMockCharacterSet({ characterCount: 2 });

    act(() => {
      result.current.replaceState({ characters: source.characters, config: source.config });
    });
    act(() => {
      result.current.toggleSelectedPixel(0, 0);
    });

    // The snapshot preview keeps showing what the snapshot holds.
    expect(source.characters[0].pixels[0][0]).toBe(false);
  });

  it("reset loads a new set, clears dirty state and history", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    act(() => {
      result.current.toggleSelectedPixel(0, 0);
    });

    act(() => {
      result.current.reset(createMockCharacterSet({ characterCount: 2 }));
    });

    expect(result.current.characters).toHaveLength(2);
    expect(result.current.isDirty).toBe(false);
    expect(result.current.canUndo).toBe(false);
  });
});

/*
 * Ctrl+A and Delete removed every character: the guard counted the set's
 * characters, not how many of them were selected, so only a set of one was
 * safe. Save then stored a set with nothing in it.
 */
describe("deleting the selected characters", () => {
  it("refuses to delete all of them, changes nothing, and says it deleted nothing", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    act(() => result.current.selectAll());
    expect(result.current.selectedIndices.size).toBe(4);

    let deleted: boolean | undefined;
    act(() => {
      deleted = result.current.deleteSelected();
    });

    expect(deleted).toBe(false);
    expect(result.current.characters).toHaveLength(4);
    expect(result.current.canUndo).toBe(false);
  });

  it("deletes some of them, says so, and leaves the rest", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    act(() => result.current.selectIndices([1, 2]));

    let deleted: boolean | undefined;
    act(() => {
      deleted = result.current.deleteSelected();
    });

    expect(deleted).toBe(true);
    expect(result.current.characters).toHaveLength(2);
  });
});

