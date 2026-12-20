import { renderHook, act } from "@testing-library/react";
import { useCharacterEditor } from "../useCharacterEditor";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

// The CRUD helpers toast on some operations; none of these tests reach them.
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({ showToast: jest.fn(), success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() }),
}));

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
