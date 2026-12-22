/**
 * Tests for useBinaryHistory hook
 *
 * The hook behind the binary editor's undo/redo and timeline slider. Besides
 * the edit semantics it pins two properties the editor relies on: every edit
 * produces exactly one history entry and one onChange call (also under
 * StrictMode), and a batch entry keeps only the bytes it touched.
 */

import { StrictMode } from "react";
import { renderHook, act } from "@testing-library/react";
import { useBinaryHistory } from "../useBinaryHistory";

describe("useBinaryHistory", () => {
  describe("initialization", () => {
    it("should initialize with default empty data", () => {
      const { result } = renderHook(() => useBinaryHistory());

      expect(result.current.data).toEqual(new Uint8Array(0));
      expect(result.current.isDirty).toBe(false);
      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
      expect(result.current.history).toHaveLength(1);
      expect(result.current.historyIndex).toBe(0);
    });

    it("should initialize with provided data", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() => useBinaryHistory({ initialData }));

      expect(result.current.data).toEqual(initialData);
      expect(result.current.isDirty).toBe(false);
    });

    it("should respect custom maxHistory", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00]), maxHistory: 3 }));

      act(() => {
        for (let i = 0; i < 5; i++) {
          result.current.overwrite(0, new Uint8Array([i]));
        }
      });

      expect(result.current.undoCount).toBe(3);
    });
  });

  describe("overwrite operation", () => {
    it("should overwrite bytes at offset", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01, 0x02, 0x03]) }));

      act(() => {
        result.current.overwrite(1, new Uint8Array([0xff, 0xfe]));
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0xff, 0xfe, 0x03]));
      expect(result.current.isDirty).toBe(true);
    });

    it("should clamp overwrite to data bounds", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01, 0x02, 0x03]) }));

      act(() => {
        result.current.overwrite(3, new Uint8Array([0xff, 0xfe, 0xfd]));
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x01, 0x02, 0xff]));
    });

    it("should call onChange synchronously with the new data and the operation", () => {
      const onChange = jest.fn();
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]), onChange }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xff]), "Custom label");
        expect(onChange).toHaveBeenCalledTimes(1);
      });

      expect(onChange).toHaveBeenCalledWith(
        new Uint8Array([0xff, 0x01]),
        expect.objectContaining({ type: "overwrite", offset: 0, label: "Custom label" }),
      );
    });

    it("should label entries after the operation", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]) }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xff]));
      });

      expect(result.current.history.map((entry) => entry.label)).toEqual(["Initial state", "Overwrite 1 byte"]);
    });
  });

  describe("insert operation", () => {
    it("should insert bytes at offset", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01, 0x02, 0x03]) }));

      act(() => {
        result.current.insert(2, new Uint8Array([0xaa, 0xbb]));
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x01, 0xaa, 0xbb, 0x02, 0x03]));
    });

    it("should clamp insert to the end of the data", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]) }));

      act(() => {
        result.current.insert(10, new Uint8Array([0xff]));
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x01, 0xff]));
    });
  });

  describe("delete operation", () => {
    it("should delete bytes at offset", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01, 0x02, 0x03]) }));

      act(() => {
        result.current.deleteByte(1, 2);
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x03]));
    });

    it("should clamp delete to data bounds", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01, 0x02]) }));

      act(() => {
        result.current.deleteByte(1, 10);
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00]));
    });

    it("should ignore a delete that touches nothing", () => {
      const { result } = renderHook(() => useBinaryHistory());

      act(() => {
        result.current.deleteByte(0, 1);
      });

      expect(result.current.data).toEqual(new Uint8Array(0));
      expect(result.current.undoCount).toBe(0);
    });
  });

  describe("undo and redo", () => {
    it("should undo and redo overwrite, insert and delete", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() => useBinaryHistory({ initialData }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xff]));
        result.current.insert(1, new Uint8Array([0xaa]));
        result.current.deleteByte(3, 1);
      });
      expect(result.current.data).toEqual(new Uint8Array([0xff, 0xaa, 0x01]));

      act(() => {
        result.current.undo();
      });
      expect(result.current.data).toEqual(new Uint8Array([0xff, 0xaa, 0x01, 0x02]));

      act(() => {
        result.current.undo();
      });
      expect(result.current.data).toEqual(new Uint8Array([0xff, 0x01, 0x02]));

      act(() => {
        result.current.undo();
      });
      expect(result.current.data).toEqual(initialData);
      expect(result.current.canUndo).toBe(false);
      expect(result.current.redoCount).toBe(3);

      act(() => {
        result.current.redo();
        result.current.redo();
        result.current.redo();
      });
      expect(result.current.data).toEqual(new Uint8Array([0xff, 0xaa, 0x01]));
      expect(result.current.canRedo).toBe(false);
    });

    it("should do nothing when the stacks are empty", () => {
      const onChange = jest.fn();
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() => useBinaryHistory({ initialData, onChange }));

      act(() => {
        result.current.undo();
        result.current.redo();
      });

      expect(result.current.data).toEqual(initialData);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("should clear the redo stack on a new operation", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]) }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xaa]));
        result.current.undo();
      });
      expect(result.current.canRedo).toBe(true);

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xbb]));
      });
      expect(result.current.canRedo).toBe(false);
    });

    it("should report the reverse operation to onChange on undo", () => {
      const onChange = jest.fn();
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]), onChange }));

      act(() => {
        result.current.insert(1, new Uint8Array([0xaa]));
      });
      act(() => {
        result.current.undo();
      });

      expect(onChange).toHaveBeenLastCalledWith(
        new Uint8Array([0x00, 0x01]),
        expect.objectContaining({ type: "delete", offset: 1, length: 1 }),
      );
    });

    it("stays exact after the history has been trimmed", () => {
      // Inserting at the front makes every step depend on the one before it,
      // so an undo that rebuilds from the wrong starting point is visible.
      const { result } = renderHook(() => useBinaryHistory({ maxHistory: 3, snapshotInterval: 10 }));

      act(() => {
        for (let i = 1; i <= 5; i++) {
          result.current.insert(0, new Uint8Array([i]));
        }
      });
      expect(result.current.data).toEqual(new Uint8Array([5, 4, 3, 2, 1]));

      act(() => {
        result.current.undo();
      });
      expect(result.current.data).toEqual(new Uint8Array([4, 3, 2, 1]));
    });
  });

  describe("timeline", () => {
    it("stores a snapshot every snapshotInterval entries", () => {
      const { result } = renderHook(() =>
        useBinaryHistory({ initialData: new Uint8Array([0x00]), snapshotInterval: 3 }),
      );

      act(() => {
        for (let i = 1; i <= 6; i++) {
          result.current.overwrite(0, new Uint8Array([i]));
        }
      });

      expect(result.current.history.map((entry) => entry.snapshot !== undefined)).toEqual([
        true,
        false,
        false,
        true,
        false,
        false,
        true,
      ]);
      expect(result.current.history[3].snapshot).toEqual(new Uint8Array([3]));
    });

    it("jumps to any point, across a batch, in either direction", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0, 1, 2, 3]) }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xaa]));
        result.current.startBatch();
        result.current.overwrite(1, new Uint8Array([0xbb]));
        result.current.insert(4, new Uint8Array([0xcc]));
        result.current.endBatch("Batch");
        result.current.overwrite(0, new Uint8Array([0xdd]));
      });
      expect(result.current.totalHistoryEntries).toBe(4);
      expect(result.current.data).toEqual(new Uint8Array([0xdd, 0xbb, 2, 3, 0xcc]));

      act(() => result.current.jumpToHistory(1));
      expect(result.current.data).toEqual(new Uint8Array([0xaa, 1, 2, 3]));
      expect(result.current.historyIndex).toBe(1);

      act(() => result.current.jumpToHistory(3));
      expect(result.current.data).toEqual(new Uint8Array([0xdd, 0xbb, 2, 3, 0xcc]));

      act(() => result.current.jumpToHistory(0));
      expect(result.current.data).toEqual(new Uint8Array([0, 1, 2, 3]));

      act(() => result.current.jumpToHistory(2));
      expect(result.current.data).toEqual(new Uint8Array([0xaa, 0xbb, 2, 3, 0xcc]));
      expect(result.current.canUndo).toBe(true);
      expect(result.current.canRedo).toBe(true);
    });

    it("clamps out-of-range jumps", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0]) }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([1]));
      });
      act(() => result.current.jumpToHistory(99));
      expect(result.current.historyIndex).toBe(1);
      act(() => result.current.jumpToHistory(-5));
      expect(result.current.historyIndex).toBe(0);
      expect(result.current.data).toEqual(new Uint8Array([0]));
    });
  });

  describe("timeline after trimming", () => {
    /**
     * Reproducer: once `past` pins at maxHistory, the old cadence
     * `(past.length + 1) % snapshotInterval` never fires again, trimming
     * discards the entries that held the earlier snapshots, and
     * `jumpToHistory` silently rebuilds from the initial data plus only the
     * surviving operations - data that never existed. The slider then commits
     * that state and auto-save persists it.
     */
    it("jumpToHistory reconstructs exactly once trimming has discarded the snapshots", () => {
      const { result } = renderHook(() =>
        useBinaryHistory({ initialData: new Uint8Array(64), maxHistory: 20, snapshotInterval: 5 }),
      );

      // Edit k writes byte k at offset k - 45 commits against a window of 20.
      act(() => {
        for (let k = 1; k <= 45; k++) {
          result.current.overwrite(k, new Uint8Array([k]));
        }
      });

      // The timeline now holds the states after edits 25..45; index 0 is the
      // state after edit 25: offsets 1..25 written, nothing beyond.
      act(() => {
        result.current.jumpToHistory(0);
      });

      const at0 = result.current.data;
      for (let k = 1; k <= 25; k++) {
        expect(at0[k]).toBe(k);
      }
      expect(at0[26]).toBe(0);
    });

    it("every timeline index reconstructs the true state after trimming", () => {
      const { result } = renderHook(() =>
        useBinaryHistory({ initialData: new Uint8Array(64), maxHistory: 20, snapshotInterval: 5 }),
      );

      act(() => {
        for (let k = 1; k <= 45; k++) {
          result.current.overwrite(k, new Uint8Array([k]));
        }
      });

      // Index i is the state after edit 25 + i. Spot-check the middle and the
      // ends, jumping in both directions.
      for (const [index, lastEdit] of [
        [10, 35],
        [0, 25],
        [20, 45],
      ] as const) {
        act(() => {
          result.current.jumpToHistory(index);
        });
        const data = result.current.data;
        for (let k = 1; k <= lastEdit; k++) {
          expect(data[k]).toBe(k);
        }
        expect(data[lastEdit + 1] ?? 0).toBe(0);
      }
    });
  });

  describe("setData and clearHistory", () => {
    it("setData replaces the data and resets history and dirty state", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]) }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xff]));
      });
      expect(result.current.canUndo).toBe(true);
      expect(result.current.isDirty).toBe(true);

      const newData = new Uint8Array([0xaa, 0xbb, 0xcc]);
      act(() => {
        result.current.setData(newData);
      });

      expect(result.current.data).toEqual(newData);
      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
      expect(result.current.isDirty).toBe(false);
      expect(result.current.history).toHaveLength(1);
    });

    it("clearHistory keeps the current data and drops both stacks", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]) }));

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xff]));
      });
      act(() => {
        result.current.overwrite(1, new Uint8Array([0xfe]));
      });
      act(() => {
        result.current.undo();
      });
      expect(result.current.data).toEqual(new Uint8Array([0xff, 0x01]));

      act(() => {
        result.current.clearHistory();
      });

      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
      expect(result.current.data).toEqual(new Uint8Array([0xff, 0x01]));
      expect(result.current.history).toHaveLength(1);
    });
  });

  describe("isDirty and markClean", () => {
    it("marks dirty after an edit and clean after markClean", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]) }));

      expect(result.current.isDirty).toBe(false);
      act(() => {
        result.current.overwrite(0, new Uint8Array([0xff]));
      });
      expect(result.current.isDirty).toBe(true);

      act(() => {
        result.current.markClean();
      });
      expect(result.current.isDirty).toBe(false);
    });
  });

  describe("dirty follows what the stored copy holds, not whether an edit was ever made", () => {
    const bytes = () => new Uint8Array([0x00, 0x01]);
    const open = (onChange?: jest.Mock) => renderHook(() => useBinaryHistory({ initialData: bytes(), onChange }));

    it("is dirty after an undo that leaves the saved bytes behind", () => {
      // Undo, redo and the history slider never touched the flag: after a
      // save, undoing showed bytes the store did not hold and called it clean,
      // so neither auto-save nor the save on leaving wrote them.
      const { result } = open();
      act(() => result.current.overwrite(0, new Uint8Array([0xff])));
      act(() => result.current.markClean());

      act(() => result.current.undo());
      expect(result.current.isDirty).toBe(true);

      act(() => result.current.redo());
      expect(result.current.isDirty).toBe(false);
    });

    it("is dirty after a jump along the history away from the saved bytes, and clean again back on them", () => {
      const { result } = open();
      act(() => result.current.overwrite(0, new Uint8Array([0xff])));
      act(() => result.current.overwrite(1, new Uint8Array([0xee])));
      act(() => result.current.markClean());

      act(() => result.current.jumpToHistory(0));
      expect(result.current.isDirty).toBe(true);

      act(() => result.current.jumpToHistory(2));
      expect(result.current.isDirty).toBe(false);
    });

    it("is clean again after undoing back to the bytes that were saved", () => {
      const { result } = open();
      act(() => result.current.markClean());
      act(() => result.current.overwrite(0, new Uint8Array([0xff])));
      expect(result.current.isDirty).toBe(true);

      act(() => result.current.undo());

      expect(result.current.isDirty).toBe(false);
    });

    it("stays dirty when what was saved is not what the editor holds any more", () => {
      // A save takes time. An edit made while it ran was marked clean with it.
      const { result } = open();
      act(() => result.current.overwrite(0, new Uint8Array([0xff])));
      const sent = result.current.data;
      act(() => result.current.overwrite(1, new Uint8Array([0xee])));

      act(() => result.current.markClean(sent));

      expect(result.current.isDirty).toBe(true);
    });

    it("is clean after markClean with the bytes the editor holds", () => {
      const { result } = open();
      act(() => result.current.overwrite(0, new Uint8Array([0xff])));

      act(() => result.current.markClean(result.current.data));

      expect(result.current.isDirty).toBe(false);
    });

    it("tells its listener about a jump along the history, as it does about undo", () => {
      // The document kept the bytes from before the jump, so the checksums
      // and the size in the file panel described data no longer on screen.
      const onChange = jest.fn();
      const { result } = open(onChange);
      act(() => result.current.overwrite(0, new Uint8Array([0xff])));
      onChange.mockClear();

      act(() => result.current.jumpToHistory(0));

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(Array.from(onChange.mock.calls[0]![0] as Uint8Array)).toEqual([0x00, 0x01]);
    });

    it("keeps the history when the whole buffer is replaced as an edit, so the replacement can be undone", () => {
      const { result } = open();
      act(() => result.current.overwrite(0, new Uint8Array([0xff])));
      act(() => result.current.markClean());

      act(() => result.current.replaceAll(new Uint8Array([9, 9, 9]), "Restore snapshot"));

      expect(Array.from(result.current.data)).toEqual([9, 9, 9]);
      expect(result.current.isDirty).toBe(true);
      expect(result.current.history.at(-1)?.label).toBe("Restore snapshot");

      act(() => result.current.undo());
      expect(Array.from(result.current.data)).toEqual([0xff, 0x01]);
      expect(result.current.isDirty).toBe(false);
    });
  });

  describe("an overwrite with nowhere to go", () => {
    it("does nothing to an empty document: no history entry, and it stays clean", () => {
      // It recorded "Overwrite 0 bytes" - a step Undo could take, and a document
      // that asked to be saved, for an edit that changed nothing.
      const onChange = jest.fn();
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array(0), onChange }));

      act(() => result.current.overwrite(0, new Uint8Array([0xff, 0xee])));

      expect(result.current.data).toHaveLength(0);
      expect(result.current.undoCount).toBe(0);
      expect(result.current.isDirty).toBe(false);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("does nothing with no bytes to write", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([1, 2]) }));

      act(() => result.current.overwrite(0, new Uint8Array(0)));

      expect(result.current.undoCount).toBe(0);
      expect(result.current.isDirty).toBe(false);
    });
  });

  describe("batch operations", () => {
    it("commits a batch as one history entry and one onChange call", () => {
      const onChange = jest.fn();
      const { result } = renderHook(() =>
        useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01, 0x02, 0x03]), onChange }),
      );

      act(() => {
        result.current.startBatch();
        result.current.overwrite(0, new Uint8Array([0xaa]));
        result.current.overwrite(1, new Uint8Array([0xbb]));
        result.current.overwrite(2, new Uint8Array([0xcc]));
        result.current.endBatch("Batch edit");
      });

      expect(result.current.data).toEqual(new Uint8Array([0xaa, 0xbb, 0xcc, 0x03]));
      expect(result.current.undoCount).toBe(1);
      expect(result.current.history[1].label).toBe("Batch edit");
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(new Uint8Array([0xaa, 0xbb, 0xcc, 0x03]), expect.objectContaining({ label: "Batch edit" }));
    });

    it("leaves the entry before a batch under its own label", () => {
      // Each edit inside a batch wrote its label onto the entry the batch started
      // from: the history then listed "Initial state" as "Overwrite 1 byte".
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01, 0x02, 0x03]) }));
      expect(result.current.history[0].label).toBe("Initial state");

      act(() => {
        result.current.startBatch();
        result.current.deleteByte(1, 2);
        result.current.insert(1, new Uint8Array([0xaa]));
        result.current.endBatch("Paste (replace)");
      });

      expect(result.current.history.map((entry) => entry.label)).toEqual(["Initial state", "Paste (replace)"]);
    });

    it("undoes and redoes a batch as a unit", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() => useBinaryHistory({ initialData }));

      act(() => {
        result.current.startBatch();
        result.current.deleteByte(0, 2);
        result.current.insert(0, new Uint8Array([0xaa, 0xbb, 0xcc]));
        result.current.endBatch("Paste (replace)");
      });
      expect(result.current.data).toEqual(new Uint8Array([0xaa, 0xbb, 0xcc, 0x02, 0x03]));

      act(() => {
        result.current.undo();
      });
      expect(result.current.data).toEqual(initialData);
      expect(result.current.canUndo).toBe(false);

      act(() => {
        result.current.redo();
      });
      expect(result.current.data).toEqual(new Uint8Array([0xaa, 0xbb, 0xcc, 0x02, 0x03]));
    });

    it("retains no buffer larger than the edited range for a batch entry", () => {
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array(4096) }));

      act(() => {
        result.current.startBatch();
        result.current.overwrite(0, new Uint8Array([0xaa]));
        result.current.overwrite(1, new Uint8Array([0xbb]));
        result.current.endBatch("Batch edit");
      });

      const entry = result.current.history[result.current.historyIndex];
      expect(entry.snapshot).toBeUndefined();
      expect(entry.operation?.data).toBeUndefined();
      expect(entry.operation?.originalData).toBeUndefined();

      const members = entry.operation?.operations ?? [];
      expect(members).toHaveLength(2);
      const retainedBytes = members.reduce(
        (total, op) => total + (op.data?.length ?? 0) + (op.originalData?.length ?? 0),
        0,
      );
      expect(retainedBytes).toBe(4);
    });

    it("creates no entry for an empty batch", () => {
      const onChange = jest.fn();
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]), onChange }));

      act(() => {
        result.current.startBatch();
        result.current.endBatch();
      });

      expect(result.current.undoCount).toBe(0);
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe("under StrictMode", () => {
    it("produces one history entry and one onChange call per edit", () => {
      const onChange = jest.fn();
      const { result } = renderHook(() => useBinaryHistory({ initialData: new Uint8Array([0x00, 0x01]), onChange }), {
        wrapper: StrictMode,
      });

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xff]));
      });
      act(() => {
        result.current.insert(2, new Uint8Array([0xaa]));
      });

      expect(result.current.data).toEqual(new Uint8Array([0xff, 0x01, 0xaa]));
      expect(result.current.history).toHaveLength(3);
      expect(result.current.undoCount).toBe(2);
      expect(onChange).toHaveBeenCalledTimes(2);

      act(() => {
        result.current.undo();
      });
      expect(result.current.data).toEqual(new Uint8Array([0xff, 0x01]));
      expect(onChange).toHaveBeenCalledTimes(3);
    });
  });
});
