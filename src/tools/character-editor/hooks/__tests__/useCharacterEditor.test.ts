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

  it("keeps markSaved referentially stable across edits", () => {
    const { result } = renderHook(() => useCharacterEditor(createMockCharacterSet({ characterCount: 4 })));
    const { markSaved } = result.current;

    act(() => {
      result.current.toggleSelectedPixel(1, 1);
    });

    expect(result.current.markSaved).toBe(markSaved);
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
