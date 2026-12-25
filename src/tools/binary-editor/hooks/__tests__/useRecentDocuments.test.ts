/*
 * The editor has always written down which files it opened, and nothing read
 * the list. The library shows the ones it still holds, most recent first.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { useRecentDocuments } from "../useRecentDocuments";
import { createSerializedDocument } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { RecentFile } from "@/tools/binary-editor/lib/storage/interfaces";

const opened = (id: string, openedAt: number): RecentFile => ({ id, name: `was ${id}`, openedAt });

function storageHolding(recent: RecentFile[]) {
  let held = recent;
  return {
    getRecentFiles: jest.fn(async () => held),
    clearRecentFiles: jest.fn(async () => {
      held = [];
    }),
  };
}

const documents = [createSerializedDocument("Alpha"), createSerializedDocument("Beta"), createSerializedDocument("Gamma")];

describe("useRecentDocuments", () => {
  it("gives the documents the library still holds, in the order they were opened", async () => {
    const storage = storageHolding([opened("beta", 3), opened("ghost", 2), opened("alpha", 1)]);

    const { result } = renderHook(() => useRecentDocuments(documents, { storage }));

    await waitFor(() => expect(result.current.recent.map((doc) => doc.metadata.name)).toEqual(["Beta", "Alpha"]));
  });

  it("has none before the list is read, and none when nothing was opened", async () => {
    const storage = storageHolding([]);

    const { result } = renderHook(() => useRecentDocuments(documents, { storage }));

    expect(result.current.recent).toEqual([]);
    await waitFor(() => expect(storage.getRecentFiles).toHaveBeenCalled());
    expect(result.current.recent).toEqual([]);
  });

  it("forgets the list when it is cleared", async () => {
    const storage = storageHolding([opened("beta", 3)]);
    const { result } = renderHook(() => useRecentDocuments(documents, { storage }));
    await waitFor(() => expect(result.current.recent).toHaveLength(1));

    await act(async () => {
      await result.current.clear();
    });

    expect(result.current.recent).toEqual([]);
    expect(storage.clearRecentFiles).toHaveBeenCalledTimes(1);
  });

  it("reads as none when the list cannot be read", async () => {
    const storage = { getRecentFiles: jest.fn(async () => Promise.reject(new Error("blocked"))), clearRecentFiles: jest.fn(async () => {}) };
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    const { result } = renderHook(() => useRecentDocuments(documents, { storage }));

    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(result.current.recent).toEqual([]);
    warn.mockRestore();
  });
});
