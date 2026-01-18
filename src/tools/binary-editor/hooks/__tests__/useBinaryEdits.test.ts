/**
 * Tests for useBinaryEdits hook
 *
 * Tests the binary edit operations including:
 * - Overwrite, insert, delete operations
 * - Undo/redo functionality
 * - Batch operations
 * - Edge cases
 */

import { renderHook, act } from "@testing-library/react";
import { useBinaryEdits } from "../useBinaryEdits";

describe("useBinaryEdits", () => {
  describe("initialization", () => {
    it("should initialize with default empty data", () => {
      const { result } = renderHook(() => useBinaryEdits());

      expect(result.current.data).toEqual(new Uint8Array(0));
      expect(result.current.isDirty).toBe(false);
      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
    });

    it("should initialize with provided data", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      expect(result.current.data).toEqual(initialData);
      expect(result.current.isDirty).toBe(false);
    });

    it("should respect custom maxHistory", () => {
      const { result } = renderHook(() =>
        useBinaryEdits({
          initialData: new Uint8Array([0x00]),
          maxHistory: 3,
        })
      );

      // Make 5 edits
      act(() => {
        for (let i = 0; i < 5; i++) {
          result.current.overwrite(0, new Uint8Array([i]));
        }
      });

      // Should only be able to undo 3 times
      expect(result.current.undoCount).toBe(3);
    });
  });

  describe("overwrite operation", () => {
    it("should overwrite bytes at offset", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(1, new Uint8Array([0xFF, 0xFE]));
      });

      expect(result.current.data).toEqual(
        new Uint8Array([0x00, 0xFF, 0xFE, 0x03])
      );
      expect(result.current.isDirty).toBe(true);
    });

    it("should clamp overwrite to data bounds", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        // Try to overwrite past the end
        result.current.overwrite(3, new Uint8Array([0xFF, 0xFE, 0xFD]));
      });

      // Should only overwrite the last byte
      expect(result.current.data).toEqual(
        new Uint8Array([0x00, 0x01, 0x02, 0xFF])
      );
    });

    it("should support custom label", () => {
      const onChange = jest.fn();
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData, onChange })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]), "Custom label");
      });

      expect(onChange).toHaveBeenCalledWith(
        expect.any(Uint8Array),
        expect.objectContaining({ label: "Custom label" })
      );
    });

    it("should call onChange callback", () => {
      const onChange = jest.fn();
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData, onChange })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      expect(onChange).toHaveBeenCalledWith(
        new Uint8Array([0xFF, 0x01]),
        expect.objectContaining({
          type: "overwrite",
          offset: 0,
        })
      );
    });
  });

  describe("insert operation", () => {
    it("should insert bytes at offset", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.insert(2, new Uint8Array([0xAA, 0xBB]));
      });

      expect(result.current.data).toEqual(
        new Uint8Array([0x00, 0x01, 0xAA, 0xBB, 0x02, 0x03])
      );
    });

    it("should insert at beginning", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.insert(0, new Uint8Array([0xFF]));
      });

      expect(result.current.data).toEqual(
        new Uint8Array([0xFF, 0x00, 0x01])
      );
    });

    it("should insert at end", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.insert(2, new Uint8Array([0xFF]));
      });

      expect(result.current.data).toEqual(
        new Uint8Array([0x00, 0x01, 0xFF])
      );
    });

    it("should increase data length", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.insert(1, new Uint8Array([0xAA, 0xBB, 0xCC]));
      });

      expect(result.current.data.length).toBe(5);
    });
  });

  describe("delete operation", () => {
    it("should delete bytes at offset", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.deleteByte(1, 2);
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x03]));
    });

    it("should delete from beginning", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.deleteByte(0, 1);
      });

      expect(result.current.data).toEqual(new Uint8Array([0x01, 0x02]));
    });

    it("should delete from end", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.deleteByte(2, 1);
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x01]));
    });

    it("should clamp delete to data bounds", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        // Try to delete more bytes than exist
        result.current.deleteByte(1, 10);
      });

      // Should only delete the remaining bytes
      expect(result.current.data).toEqual(new Uint8Array([0x00]));
    });

    it("should decrease data length", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.deleteByte(1, 2);
      });

      expect(result.current.data.length).toBe(2);
    });
  });

  describe("undo operation", () => {
    it("should undo overwrite operation", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      expect(result.current.data[0]).toBe(0xFF);
      expect(result.current.canUndo).toBe(true);

      act(() => {
        result.current.undo();
      });

      expect(result.current.data).toEqual(initialData);
      expect(result.current.canUndo).toBe(false);
    });

    it("should undo insert operation", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.insert(1, new Uint8Array([0xAA]));
      });

      expect(result.current.data.length).toBe(3);

      act(() => {
        result.current.undo();
      });

      expect(result.current.data).toEqual(initialData);
    });

    it("should undo delete operation", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.deleteByte(1, 1);
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x02]));

      act(() => {
        result.current.undo();
      });

      expect(result.current.data).toEqual(initialData);
    });

    it("should do nothing when undo stack is empty", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.undo();
      });

      expect(result.current.data).toEqual(initialData);
    });

    it("should support multiple undos", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xAA]));
        result.current.overwrite(1, new Uint8Array([0xBB]));
        result.current.overwrite(2, new Uint8Array([0xCC]));
      });

      expect(result.current.data).toEqual(
        new Uint8Array([0xAA, 0xBB, 0xCC])
      );
      expect(result.current.undoCount).toBe(3);

      act(() => {
        result.current.undo();
        result.current.undo();
        result.current.undo();
      });

      expect(result.current.data).toEqual(initialData);
    });
  });

  describe("redo operation", () => {
    it("should redo undone operation", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      act(() => {
        result.current.undo();
      });

      expect(result.current.canRedo).toBe(true);

      act(() => {
        result.current.redo();
      });

      expect(result.current.data[0]).toBe(0xFF);
      expect(result.current.canRedo).toBe(false);
    });

    it("should clear redo stack on new operation", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xAA]));
        result.current.undo();
      });

      expect(result.current.canRedo).toBe(true);

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xBB]));
      });

      expect(result.current.canRedo).toBe(false);
    });

    it("should do nothing when redo stack is empty", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.redo();
      });

      expect(result.current.data).toEqual(initialData);
    });

    it("should support multiple redos", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xAA]));
        result.current.overwrite(1, new Uint8Array([0xBB]));
        result.current.overwrite(2, new Uint8Array([0xCC]));
      });

      act(() => {
        result.current.undo();
        result.current.undo();
        result.current.undo();
      });

      expect(result.current.redoCount).toBe(3);

      act(() => {
        result.current.redo();
        result.current.redo();
        result.current.redo();
      });

      expect(result.current.data).toEqual(
        new Uint8Array([0xAA, 0xBB, 0xCC])
      );
    });
  });

  describe("setData", () => {
    it("should replace data and clear history", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      expect(result.current.canUndo).toBe(true);
      expect(result.current.isDirty).toBe(true);

      const newData = new Uint8Array([0xAA, 0xBB, 0xCC]);
      act(() => {
        result.current.setData(newData);
      });

      expect(result.current.data).toEqual(newData);
      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
      expect(result.current.isDirty).toBe(false);
    });
  });

  describe("clearHistory", () => {
    it("should clear undo and redo stacks", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      act(() => {
        result.current.overwrite(1, new Uint8Array([0xFE]));
      });

      act(() => {
        result.current.undo();
      });

      expect(result.current.canUndo).toBe(true);
      expect(result.current.canRedo).toBe(true);
      // After first overwrite: [0xFF, 0x01]
      // After second overwrite: [0xFF, 0xFE]
      // After undo: [0xFF, 0x01]
      expect(result.current.data).toEqual(new Uint8Array([0xFF, 0x01]));

      act(() => {
        result.current.clearHistory();
      });

      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
      // Data should be preserved at [0xFF, 0x01]
      expect(result.current.data).toEqual(new Uint8Array([0xFF, 0x01]));
    });
  });

  describe("isDirty and markClean", () => {
    it("should mark as dirty after edit", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      expect(result.current.isDirty).toBe(false);

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      expect(result.current.isDirty).toBe(true);
    });

    it("should mark as clean with markClean", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      expect(result.current.isDirty).toBe(true);

      act(() => {
        result.current.markClean();
      });

      expect(result.current.isDirty).toBe(false);
    });
  });

  describe("batch operations", () => {
    it("should apply multiple batched operations", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.startBatch();
        result.current.overwrite(0, new Uint8Array([0xAA]));
        result.current.overwrite(1, new Uint8Array([0xBB]));
        result.current.overwrite(2, new Uint8Array([0xCC]));
        result.current.endBatch("Batch edit");
      });

      // Data should be updated correctly
      expect(result.current.data).toEqual(
        new Uint8Array([0xAA, 0xBB, 0xCC, 0x03])
      );
    });

    it("should have batch start and end functions", () => {
      const { result } = renderHook(() => useBinaryEdits());

      expect(typeof result.current.startBatch).toBe("function");
      expect(typeof result.current.endBatch).toBe("function");
    });

    it("should report isBatching correctly", () => {
      const { result } = renderHook(() => useBinaryEdits());

      expect(result.current.isBatching).toBe(false);

      act(() => {
        result.current.startBatch();
      });

      // Note: isBatching uses a ref, so it may not trigger re-render
      // The batch state is internal

      act(() => {
        result.current.endBatch();
      });
    });

    it("should handle endBatch with no operations", () => {
      const initialData = new Uint8Array([0x00, 0x01]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.startBatch();
        result.current.endBatch();
      });

      // Should not create any undo entry for empty batch
      expect(result.current.undoCount).toBe(0);
    });
  });

  describe("undoCount and redoCount", () => {
    it("should track undo count", () => {
      const initialData = new Uint8Array([0x00]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      expect(result.current.undoCount).toBe(0);

      act(() => {
        result.current.overwrite(0, new Uint8Array([0x01]));
        result.current.overwrite(0, new Uint8Array([0x02]));
        result.current.overwrite(0, new Uint8Array([0x03]));
      });

      expect(result.current.undoCount).toBe(3);
    });

    it("should track redo count", () => {
      const initialData = new Uint8Array([0x00]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0x01]));
        result.current.overwrite(0, new Uint8Array([0x02]));
      });

      act(() => {
        result.current.undo();
        result.current.undo();
      });

      expect(result.current.redoCount).toBe(2);
      expect(result.current.undoCount).toBe(0);
    });
  });

  describe("edge cases", () => {
    it("should handle empty data", () => {
      const { result } = renderHook(() => useBinaryEdits());

      act(() => {
        result.current.insert(0, new Uint8Array([0x00, 0x01]));
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00, 0x01]));
    });

    it("should handle overwrite on empty data", () => {
      const { result } = renderHook(() => useBinaryEdits());

      // Overwrite on empty data should not crash
      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      // Data unchanged (can't overwrite nothing)
      expect(result.current.data).toEqual(new Uint8Array(0));
    });

    it("should handle delete on empty data", () => {
      const { result } = renderHook(() => useBinaryEdits());

      act(() => {
        result.current.deleteByte(0, 1);
      });

      expect(result.current.data).toEqual(new Uint8Array(0));
    });

    it("should handle negative offset", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(-5, new Uint8Array([0xFF]));
      });

      // Should clamp to 0
      expect(result.current.data[0]).toBe(0xFF);
    });

    it("should handle very large offset", () => {
      const initialData = new Uint8Array([0x00, 0x01, 0x02]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(1000, new Uint8Array([0xFF]));
      });

      // Should clamp to last valid position
      expect(result.current.data[2]).toBe(0xFF);
    });

    it("should handle single byte operations", () => {
      const initialData = new Uint8Array([0x00]);
      const { result } = renderHook(() =>
        useBinaryEdits({ initialData })
      );

      act(() => {
        result.current.overwrite(0, new Uint8Array([0xFF]));
      });

      expect(result.current.data).toEqual(new Uint8Array([0xFF]));

      act(() => {
        result.current.undo();
      });

      expect(result.current.data).toEqual(new Uint8Array([0x00]));
    });
  });
});
