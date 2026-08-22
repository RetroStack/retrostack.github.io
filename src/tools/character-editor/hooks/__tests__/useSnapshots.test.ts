import { renderHook, act, waitFor } from "@testing-library/react";
import { useSnapshots } from "../useSnapshots";
import {
  createMockSnapshotStorage,
  createMockCharacters,
  createMockConfig,
} from "@/tools/character-editor/lib/__tests__/testUtils";
import type { Character } from "@/tools/character-editor/lib/types";

describe("useSnapshots", () => {
  async function renderLoaded(storage = createMockSnapshotStorage()) {
    const getForEntity = jest.spyOn(storage, "getForEntity");
    const rendered = renderHook(() => useSnapshots({ characterSetId: "set-1", storage }));
    await waitFor(() => expect(getForEntity).toHaveBeenCalled());
    // Let the initial load settle so later identity checks see a quiet hook.
    await act(async () => {});
    return rendered;
  }

  it("keeps its callbacks referentially stable across re-renders", async () => {
    const { result, rerender } = await renderLoaded();

    const { saveNewSnapshot, restore, remove, rename } = result.current;
    rerender();

    expect(result.current.saveNewSnapshot).toBe(saveNewSnapshot);
    expect(result.current.restore).toBe(restore);
    expect(result.current.remove).toBe(remove);
    expect(result.current.rename).toBe(rename);
  });

  it("saves and restores a snapshot through the injected storage", async () => {
    const { result } = await renderLoaded();
    const characters = createMockCharacters(4, 8, 8, ["checkerboard", "diagonal"]);

    let saved = false;
    await act(async () => {
      saved = await result.current.saveNewSnapshot("First", characters, createMockConfig());
    });
    expect(saved).toBe(true);
    await waitFor(() => expect(result.current.snapshots).toHaveLength(1));

    let restored: Character[] | null = null;
    await act(async () => {
      restored = await result.current.restore(result.current.snapshots[0].id);
    });
    expect(restored).toEqual(characters);
  });
});
