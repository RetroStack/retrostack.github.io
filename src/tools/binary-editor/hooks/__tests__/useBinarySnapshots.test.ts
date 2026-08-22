import { renderHook, act, waitFor } from "@testing-library/react";
import { useBinarySnapshots } from "../useBinarySnapshots";
import { createMockSnapshotStorage } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { MAX_SNAPSHOTS_PER_DOCUMENT } from "@/tools/binary-editor/lib/storage/keys";

describe("useBinarySnapshots", () => {
  beforeEach(() => {
    // The base hook logs every failed storage call; the failures below are deliberate.
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function renderLoaded(documentId: string | null = "doc-1", storage = createMockSnapshotStorage()) {
    const rendered = renderHook(() => useBinarySnapshots(documentId, { storage }));
    await act(async () => {});
    return rendered;
  }

  it("reports success and failure as results instead of throwing", async () => {
    const { result } = await renderLoaded();

    let created: boolean | undefined;
    await act(async () => {
      created = await result.current.createSnapshot("First", new Uint8Array([1, 2, 3]), "three bytes");
    });
    expect(created).toBe(true);
    await waitFor(() => expect(result.current.count).toBe(1));
    const id = result.current.snapshots[0].id;

    let restored: Uint8Array | null = null;
    await act(async () => {
      restored = await result.current.restoreSnapshot(id);
    });
    expect(restored).toEqual(new Uint8Array([1, 2, 3]));

    let missing: Uint8Array | null | undefined;
    await act(async () => {
      missing = await result.current.restoreSnapshot("does-not-exist");
    });
    expect(missing).toBeNull();

    let renamed: boolean | undefined;
    await act(async () => {
      renamed = await result.current.renameSnapshot(id, "Renamed");
    });
    expect(renamed).toBe(true);
    await waitFor(() => expect(result.current.snapshots[0].name).toBe("Renamed"));

    let renamedMissing: boolean | undefined;
    await act(async () => {
      renamedMissing = await result.current.renameSnapshot("does-not-exist", "x");
    });
    expect(renamedMissing).toBe(false);

    let deleted: boolean | undefined;
    await act(async () => {
      deleted = await result.current.deleteSnapshot(id);
    });
    expect(deleted).toBe(true);
    await waitFor(() => expect(result.current.count).toBe(0));
  });

  it("refuses to create a snapshot without a document", async () => {
    const { result } = await renderLoaded(null);

    let created: boolean | undefined;
    await act(async () => {
      created = await result.current.createSnapshot("Orphan", new Uint8Array(1));
    });

    expect(created).toBe(false);
    expect(result.current.count).toBe(0);
  });

  it("enforces the per-document limit from keys.ts", async () => {
    const { result } = await renderLoaded();
    expect(result.current.maxSnapshots).toBe(MAX_SNAPSHOTS_PER_DOCUMENT);

    for (let i = 0; i < MAX_SNAPSHOTS_PER_DOCUMENT; i++) {
      await act(async () => {
        await result.current.createSnapshot(`Snapshot ${i}`, new Uint8Array([i]));
      });
    }
    await waitFor(() => expect(result.current.isAtCapacity).toBe(true));

    let extra: boolean | undefined;
    await act(async () => {
      extra = await result.current.createSnapshot("One too many", new Uint8Array(1));
    });
    expect(extra).toBe(false);
    expect(result.current.count).toBe(MAX_SNAPSHOTS_PER_DOCUMENT);
  });

  it("keeps its callbacks referentially stable across re-renders", async () => {
    const { result, rerender } = await renderLoaded();

    const { createSnapshot, restoreSnapshot, deleteSnapshot, deleteAllSnapshots, renameSnapshot } = result.current;
    rerender();

    expect(result.current.createSnapshot).toBe(createSnapshot);
    expect(result.current.restoreSnapshot).toBe(restoreSnapshot);
    expect(result.current.deleteSnapshot).toBe(deleteSnapshot);
    expect(result.current.deleteAllSnapshots).toBe(deleteAllSnapshots);
    expect(result.current.renameSnapshot).toBe(renameSnapshot);
  });
});
