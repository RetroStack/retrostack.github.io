import { renderHook, act, waitFor } from "@testing-library/react";
import { useSnapshotsBase } from "../useSnapshotsBase";
import type { SnapshotBase, ISnapshotStorageBase } from "@/core/lib/storage/snapshotInterfaces";

/**
 * Mock snapshot type for testing
 */
interface MockSnapshot extends SnapshotBase {
  entityId: string;
  data: string;
}

/**
 * Creates a mock storage implementation with in-memory state
 */
const createMockStorage = (): ISnapshotStorageBase<MockSnapshot> & {
  _snapshots: MockSnapshot[];
} => {
  let snapshots: MockSnapshot[] = [];

  return {
    get _snapshots() {
      return snapshots;
    },
    set _snapshots(value: MockSnapshot[]) {
      snapshots = value;
    },
    getForEntity: jest.fn(async (entityId: string) =>
      snapshots.filter((s) => s.entityId === entityId)
    ),
    getById: jest.fn(async (id: string) =>
      snapshots.find((s) => s.id === id) ?? null
    ),
    save: jest.fn(async (snapshot: MockSnapshot) => {
      snapshots.push(snapshot);
    }),
    delete: jest.fn(async (id: string) => {
      snapshots = snapshots.filter((s) => s.id !== id);
    }),
    deleteAllForEntity: jest.fn(async (entityId: string) => {
      snapshots = snapshots.filter((s) => s.entityId !== entityId);
    }),
    rename: jest.fn(async (id: string, newName: string) => {
      const snapshot = snapshots.find((s) => s.id === id);
      if (snapshot) {
        snapshot.name = newName;
      }
    }),
    getCount: jest.fn(async (entityId: string) =>
      snapshots.filter((s) => s.entityId === entityId).length
    ),
    isAtCapacity: jest.fn(async (entityId: string) =>
      snapshots.filter((s) => s.entityId === entityId).length >= 10
    ),
    getMaxSnapshots: jest.fn(() => 10),
  };
};

/**
 * Helper to create a mock snapshot
 */
const createSnapshot = (
  entityId: string,
  name: string,
  data: string,
  id?: string
): MockSnapshot => ({
  id: id ?? `snapshot-${Date.now()}-${Math.random()}`,
  entityId,
  name,
  data,
  createdAt: Date.now(),
});

describe("useSnapshotsBase", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("initialization", () => {
    it("starts with empty snapshots and loading=false after initial load", async () => {
      const storage = createMockStorage();
      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      // Wait for initial load to complete
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.snapshots).toEqual([]);
      expect([result.current.loadError, result.current.actionError]).toEqual([null, null]);
    });

    it("initializes count to 0 when no snapshots exist", async () => {
      const storage = createMockStorage();
      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.count).toBe(0);
    });

    it("initializes isAtCapacity to false when no snapshots exist", async () => {
      const storage = createMockStorage();
      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.isAtCapacity).toBe(false);
    });

    it("returns maxSnapshots from storage", async () => {
      const storage = createMockStorage();
      (storage.getMaxSnapshots as jest.Mock).mockReturnValue(5);

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.maxSnapshots).toBe(5);
    });
  });

  describe("loading snapshots", () => {
    it("loads snapshots for entity on mount", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
        createSnapshot("entity-1", "Snapshot B", "data-b", "snap-2"),
        createSnapshot("entity-2", "Other Entity", "data-c", "snap-3"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.snapshots).toHaveLength(2);
      expect(result.current.snapshots[0].name).toBe("Snapshot A");
      expect(result.current.snapshots[1].name).toBe("Snapshot B");
      expect(storage.getForEntity).toHaveBeenCalledWith("entity-1");
    });

    it("reloads snapshots when entityId changes", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Entity 1 Snapshot", "data-1", "snap-1"),
        createSnapshot("entity-2", "Entity 2 Snapshot", "data-2", "snap-2"),
      ];

      const { result, rerender } = renderHook(
        ({ entityId }) =>
          useSnapshotsBase<MockSnapshot, string>({
            entityId,
            storage,
          }),
        { initialProps: { entityId: "entity-1" } }
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.snapshots).toHaveLength(1);
      expect(result.current.snapshots[0].name).toBe("Entity 1 Snapshot");

      rerender({ entityId: "entity-2" });

      await waitFor(() => {
        expect(result.current.snapshots[0]?.name).toBe("Entity 2 Snapshot");
      });

      expect(result.current.snapshots).toHaveLength(1);
    });

    it("updates count based on loaded snapshots", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot 1", "data-1", "snap-1"),
        createSnapshot("entity-1", "Snapshot 2", "data-2", "snap-2"),
        createSnapshot("entity-1", "Snapshot 3", "data-3", "snap-3"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.count).toBe(3);
    });
  });

  describe("loading with disabled", () => {
    it("returns empty snapshots when enabled=false", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          enabled: false,
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.snapshots).toEqual([]);
      expect(storage.getForEntity).not.toHaveBeenCalled();
    });

    it("returns empty snapshots when entityId is null", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: null,
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.snapshots).toEqual([]);
      expect(storage.getForEntity).not.toHaveBeenCalled();
    });

    it("clears snapshots when disabled changes from true to false", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
      ];

      const { result, rerender } = renderHook(
        ({ enabled }) =>
          useSnapshotsBase<MockSnapshot, string>({
            entityId: "entity-1",
            enabled,
            storage,
          }),
        { initialProps: { enabled: true } }
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      rerender({ enabled: false });

      await waitFor(() => {
        expect(result.current.snapshots).toEqual([]);
      });
    });
  });

  describe("loading errors", () => {
    it("handles storage errors and sets error state", async () => {
      const storage = createMockStorage();
      const errorMessage = "Database connection failed";
      (storage.getForEntity as jest.Mock).mockRejectedValue(
        new Error(errorMessage)
      );

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.loadError).toBe(`Could not load the snapshots: ${errorMessage}`);
      expect(result.current.snapshots).toEqual([]);
      // Whose snapshots: "Failed to load snapshots:" did not say.
      expect(consoleSpy).toHaveBeenCalledWith('[snapshots] could not load the snapshots of "entity-1":', expect.any(Error));

      consoleSpy.mockRestore();
    });

    it("handles non-Error exceptions", async () => {
      const storage = createMockStorage();
      (storage.getForEntity as jest.Mock).mockRejectedValue(
        "String error message"
      );

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.loadError).toBe("Could not load the snapshots: String error message");

      consoleSpy.mockRestore();
    });
  });

  describe("saveNewSnapshot", () => {
    it("saves snapshot and refreshes list", async () => {
      const storage = createMockStorage();
      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      let success: boolean = false;
      await act(async () => {
        success = await result.current.saveNewSnapshot("My Snapshot", () =>
          createSnapshot("entity-1", "My Snapshot", "snapshot-data", "snap-new")
        );
      });

      expect(success).toBe(true);
      expect(storage.save).toHaveBeenCalled();
      expect(result.current.snapshots).toHaveLength(1);
      expect(result.current.snapshots[0].name).toBe("My Snapshot");
    });

    it("increments count after saving", async () => {
      const storage = createMockStorage();
      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.count).toBe(0);

      await act(async () => {
        await result.current.saveNewSnapshot("Snapshot 1", () =>
          createSnapshot("entity-1", "Snapshot 1", "data-1", "snap-1")
        );
      });

      expect(result.current.count).toBe(1);

      await act(async () => {
        await result.current.saveNewSnapshot("Snapshot 2", () =>
          createSnapshot("entity-1", "Snapshot 2", "data-2", "snap-2")
        );
      });

      expect(result.current.count).toBe(2);
    });

    it("handles save errors", async () => {
      const storage = createMockStorage();
      const errorMessage = "Save failed";
      (storage.save as jest.Mock).mockRejectedValue(new Error(errorMessage));

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      let success: boolean = true;
      await act(async () => {
        success = await result.current.saveNewSnapshot("My Snapshot", () =>
          createSnapshot("entity-1", "My Snapshot", "data", "snap-new")
        );
      });

      expect(success).toBe(false);
      expect(result.current.actionError).toBe(`Could not save the snapshot: ${errorMessage}`);

      consoleSpy.mockRestore();
    });
  });

  describe("saveNewSnapshot without entityId", () => {
    it("returns false and sets error when entityId is null", async () => {
      const storage = createMockStorage();
      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: null,
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      let success: boolean = true;
      await act(async () => {
        success = await result.current.saveNewSnapshot("My Snapshot", () =>
          createSnapshot("entity-1", "My Snapshot", "data", "snap-new")
        );
      });

      expect(success).toBe(false);
      expect(result.current.actionError).toBe("Save the document before taking a snapshot.");
      expect(storage.save).not.toHaveBeenCalled();
    });
  });

  describe("restore", () => {
    it("finds snapshot and calls restoreFn", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "restored-data", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      const restoreFn = jest.fn((snapshot: MockSnapshot) => snapshot.data);

      let restoredData: string | null = null;
      await act(async () => {
        restoredData = await result.current.restore("snap-1", restoreFn);
      });

      expect(restoreFn).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "snap-1",
          name: "Snapshot A",
          data: "restored-data",
        })
      );
      expect(restoredData).toBe("restored-data");
    });

    it("returns transformed data from restoreFn", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "original", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      let restoredData: string | null = null;
      await act(async () => {
        restoredData = await result.current.restore(
          "snap-1",
          (snapshot) => `transformed-${snapshot.data}`
        );
      });

      expect(restoredData).toBe("transformed-original");
    });
  });

  describe("restore not found", () => {
    it("returns null and sets error when snapshot not found", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      const restoreFn = jest.fn();

      let restoredData: string | null = "initial";
      await act(async () => {
        restoredData = await result.current.restore(
          "non-existent-id",
          restoreFn
        );
      });

      expect(restoredData).toBe(null);
      expect(result.current.actionError).toBe("That snapshot is no longer there.");
      expect(restoreFn).not.toHaveBeenCalled();
    });

    it("handles restoreFn errors", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data", "snap-1"),
      ];

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      const errorMessage = "Restore processing failed";
      const restoreFn = jest.fn(() => {
        throw new Error(errorMessage);
      });

      let restoredData: string | null = "initial";
      await act(async () => {
        restoredData = await result.current.restore("snap-1", restoreFn);
      });

      expect(restoredData).toBe(null);
      expect(result.current.actionError).toBe(`Could not restore the snapshot: ${errorMessage}`);

      consoleSpy.mockRestore();
    });
  });

  describe("remove", () => {
    it("deletes snapshot and refreshes list", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
        createSnapshot("entity-1", "Snapshot B", "data-b", "snap-2"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(2);
      });

      let success: boolean = false;
      await act(async () => {
        success = await result.current.remove("snap-1");
      });

      expect(success).toBe(true);
      expect(storage.delete).toHaveBeenCalledWith("snap-1");
      expect(result.current.snapshots).toHaveLength(1);
      expect(result.current.snapshots[0].id).toBe("snap-2");
    });

    it("decrements count after removing", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
        createSnapshot("entity-1", "Snapshot B", "data-b", "snap-2"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.count).toBe(2);
      });

      await act(async () => {
        await result.current.remove("snap-1");
      });

      expect(result.current.count).toBe(1);
    });

    it("handles delete errors", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
      ];
      const errorMessage = "Delete failed";
      (storage.delete as jest.Mock).mockRejectedValue(new Error(errorMessage));

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      let success: boolean = true;
      await act(async () => {
        success = await result.current.remove("snap-1");
      });

      expect(success).toBe(false);
      expect(result.current.actionError).toBe(`Could not delete the snapshot: ${errorMessage}`);
      // Which snapshot, of what.
      expect(consoleSpy).toHaveBeenCalledWith('[snapshots] could not delete snapshot "snap-1" of "entity-1":', expect.any(Error));

      consoleSpy.mockRestore();
    });
  });

  describe("removeAll", () => {
    it("deletes all snapshots for entity and refreshes", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
        createSnapshot("entity-1", "Snapshot B", "data-b", "snap-2"),
        createSnapshot("entity-2", "Other Entity", "data-c", "snap-3"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(2);
      });

      let success: boolean = false;
      await act(async () => {
        success = await result.current.removeAll();
      });

      expect(success).toBe(true);
      expect(storage.deleteAllForEntity).toHaveBeenCalledWith("entity-1");
      expect(result.current.snapshots).toHaveLength(0);
      // The other entity's snapshot should still exist in storage
      expect(storage._snapshots).toHaveLength(1);
      expect(storage._snapshots[0].entityId).toBe("entity-2");
    });

    it("returns false when entityId is null", async () => {
      const storage = createMockStorage();
      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: null,
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      let success: boolean = true;
      await act(async () => {
        success = await result.current.removeAll();
      });

      expect(success).toBe(false);
      expect(storage.deleteAllForEntity).not.toHaveBeenCalled();
    });

    it("handles deleteAll errors", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
      ];
      const errorMessage = "Delete all failed";
      (storage.deleteAllForEntity as jest.Mock).mockRejectedValue(
        new Error(errorMessage)
      );

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      let success: boolean = true;
      await act(async () => {
        success = await result.current.removeAll();
      });

      expect(success).toBe(false);
      expect(result.current.actionError).toBe(`Could not delete the snapshots: ${errorMessage}`);

      consoleSpy.mockRestore();
    });
  });

  describe("rename", () => {
    it("renames snapshot and refreshes list", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Original Name", "data", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      let success: boolean = false;
      await act(async () => {
        success = await result.current.rename("snap-1", "New Name");
      });

      expect(success).toBe(true);
      expect(storage.rename).toHaveBeenCalledWith("snap-1", "New Name");
      expect(result.current.snapshots[0].name).toBe("New Name");
    });

    it("handles rename errors", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Original Name", "data", "snap-1"),
      ];
      const errorMessage = "Rename failed";
      (storage.rename as jest.Mock).mockRejectedValue(new Error(errorMessage));

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      let success: boolean = true;
      await act(async () => {
        success = await result.current.rename("snap-1", "New Name");
      });

      expect(success).toBe(false);
      expect(result.current.actionError).toBe(`Could not rename the snapshot: ${errorMessage}`);

      consoleSpy.mockRestore();
    });
  });

  describe("refresh", () => {
    it("reloads snapshots from storage", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Initial Snapshot", "data", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      // Simulate external change to storage
      storage._snapshots.push(
        createSnapshot("entity-1", "New Snapshot", "new-data", "snap-2")
      );

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.snapshots).toHaveLength(2);
    });

    it("clears error on successful refresh", async () => {
      const storage = createMockStorage();
      (storage.getForEntity as jest.Mock)
        .mockRejectedValueOnce(new Error("Initial error"))
        .mockResolvedValueOnce([]);

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loadError).toBe("Could not load the snapshots: Initial error");
      });

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.loadError).toBe(null);

      consoleSpy.mockRestore();
    });
  });

  describe("isAtCapacity", () => {
    it("returns true when count >= maxSnapshots", async () => {
      const storage = createMockStorage();
      (storage.getMaxSnapshots as jest.Mock).mockReturnValue(3);
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot 1", "data-1", "snap-1"),
        createSnapshot("entity-1", "Snapshot 2", "data-2", "snap-2"),
        createSnapshot("entity-1", "Snapshot 3", "data-3", "snap-3"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.isAtCapacity).toBe(true);
      expect(result.current.count).toBe(3);
      expect(result.current.maxSnapshots).toBe(3);
    });

    it("returns false when count < maxSnapshots", async () => {
      const storage = createMockStorage();
      (storage.getMaxSnapshots as jest.Mock).mockReturnValue(10);
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot 1", "data-1", "snap-1"),
        createSnapshot("entity-1", "Snapshot 2", "data-2", "snap-2"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.isAtCapacity).toBe(false);
      expect(result.current.count).toBe(2);
      expect(result.current.maxSnapshots).toBe(10);
    });

    it("updates isAtCapacity when adding snapshots", async () => {
      const storage = createMockStorage();
      (storage.getMaxSnapshots as jest.Mock).mockReturnValue(2);
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot 1", "data-1", "snap-1"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.isAtCapacity).toBe(false);

      await act(async () => {
        await result.current.saveNewSnapshot("Snapshot 2", () =>
          createSnapshot("entity-1", "Snapshot 2", "data-2", "snap-2")
        );
      });

      expect(result.current.isAtCapacity).toBe(true);
    });

    it("updates isAtCapacity when removing snapshots", async () => {
      const storage = createMockStorage();
      (storage.getMaxSnapshots as jest.Mock).mockReturnValue(2);
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot 1", "data-1", "snap-1"),
        createSnapshot("entity-1", "Snapshot 2", "data-2", "snap-2"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.isAtCapacity).toBe(true);

      await act(async () => {
        await result.current.remove("snap-1");
      });

      expect(result.current.isAtCapacity).toBe(false);
    });
  });

  describe("count", () => {
    it("reflects current snapshot count accurately", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot 1", "data-1", "snap-1"),
        createSnapshot("entity-1", "Snapshot 2", "data-2", "snap-2"),
        createSnapshot("entity-1", "Snapshot 3", "data-3", "snap-3"),
        createSnapshot("entity-1", "Snapshot 4", "data-4", "snap-4"),
        createSnapshot("entity-1", "Snapshot 5", "data-5", "snap-5"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.count).toBe(5);
    });

    it("returns 0 when no snapshots exist", async () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.count).toBe(0);
    });

    it("only counts snapshots for the current entity", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Entity 1 - Snap 1", "data-1", "snap-1"),
        createSnapshot("entity-1", "Entity 1 - Snap 2", "data-2", "snap-2"),
        createSnapshot("entity-2", "Entity 2 - Snap 1", "data-3", "snap-3"),
        createSnapshot("entity-2", "Entity 2 - Snap 2", "data-4", "snap-4"),
        createSnapshot("entity-2", "Entity 2 - Snap 3", "data-5", "snap-5"),
      ];

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.count).toBe(2);
    });
  });

  describe("edge cases", () => {
    it("handles rapid operations correctly", async () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // Perform rapid operations
      await act(async () => {
        await result.current.saveNewSnapshot("Snap 1", () =>
          createSnapshot("entity-1", "Snap 1", "data-1", "snap-1")
        );
        await result.current.saveNewSnapshot("Snap 2", () =>
          createSnapshot("entity-1", "Snap 2", "data-2", "snap-2")
        );
        await result.current.remove("snap-1");
      });

      expect(result.current.snapshots).toHaveLength(1);
      expect(result.current.snapshots[0].name).toBe("Snap 2");
    });

    it("maintains correct state after multiple errors", async () => {
      const storage = createMockStorage();
      storage._snapshots = [
        createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1"),
      ];

      const consoleSpy = jest.spyOn(console, "error").mockImplementation();

      const { result } = renderHook(() =>
        useSnapshotsBase<MockSnapshot, string>({
          entityId: "entity-1",
          storage,
        })
      );

      await waitFor(() => {
        expect(result.current.snapshots).toHaveLength(1);
      });

      // Cause multiple errors
      (storage.save as jest.Mock).mockRejectedValueOnce(new Error("Save error"));
      (storage.delete as jest.Mock).mockRejectedValueOnce(
        new Error("Delete error")
      );

      await act(async () => {
        await result.current.saveNewSnapshot("New", () =>
          createSnapshot("entity-1", "New", "data", "snap-new")
        );
      });

      expect(result.current.actionError).toBe("Could not save the snapshot: Save error");

      await act(async () => {
        await result.current.remove("snap-1");
      });

      expect(result.current.actionError).toBe("Could not delete the snapshot: Delete error");

      // State should still be consistent
      expect(result.current.snapshots).toHaveLength(1);

      consoleSpy.mockRestore();
    });
  });

  /*
   * One error state served the list and the actions alike. A snapshot that
   * could not be saved (ten are kept at most) put the dialog into "Failed to
   * load snapshots" with its list gone and Save locked, and the page that
   * raised a toast had no reason to put in it.
   */
  describe("a failed action is not a failed load", () => {
    let logged: jest.SpyInstance;
    beforeEach(() => {
      logged = jest.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => logged.mockRestore());

    async function mounted() {
      const storage = createMockStorage();
      storage._snapshots = [createSnapshot("entity-1", "Snapshot A", "data-a", "snap-1")];
      const hook = renderHook(() => useSnapshotsBase<MockSnapshot, string>({ entityId: "entity-1", storage }));
      await waitFor(() => expect(hook.result.current.snapshots).toHaveLength(1));
      return { ...hook, storage };
    }

    it("keeps the list and says why the action failed, to whoever awaited it and to the page", async () => {
      const { result, storage } = await mounted();
      (storage.save as jest.Mock).mockRejectedValueOnce(new Error("Maximum of 10 snapshots per document. Delete an existing snapshot first."));

      let saved = true;
      let reason: string | null = null;
      await act(async () => {
        saved = await result.current.saveNewSnapshot("Eleventh", () => createSnapshot("entity-1", "Eleventh", "data", "snap-11"));
        // Read where the action was awaited, before any render: what a toast is given.
        reason = result.current.lastActionError();
      });

      const said = "Could not save the snapshot: Maximum of 10 snapshots per document. Delete an existing snapshot first.";
      expect(saved).toBe(false);
      expect(reason).toBe(said);
      expect(result.current.actionError).toBe(said);
      expect(result.current.loadError).toBeNull();
      expect(result.current.snapshots.map((snapshot) => snapshot.name)).toEqual(["Snapshot A"]);
    });

    it("forgets the failure once an action succeeds", async () => {
      const { result, storage } = await mounted();
      (storage.delete as jest.Mock).mockRejectedValueOnce(new Error("no"));

      await act(async () => {
        await result.current.remove("snap-1");
      });
      expect(result.current.actionError).toBe("Could not delete the snapshot: no");

      await act(async () => {
        await result.current.rename("snap-1", "Renamed");
      });

      expect(result.current.actionError).toBeNull();
      expect(result.current.lastActionError()).toBeNull();
    });

    it("says a failed load as a load, and takes it back when the list is read again", async () => {
      const storage = createMockStorage();
      (storage.getForEntity as jest.Mock).mockRejectedValueOnce(new Error("store is unavailable"));
      const { result } = renderHook(() => useSnapshotsBase<MockSnapshot, string>({ entityId: "entity-1", storage }));

      await waitFor(() => expect(result.current.loadError).toBe("Could not load the snapshots: store is unavailable"));
      expect(result.current.actionError).toBeNull();

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.loadError).toBeNull();
    });
  });
});
