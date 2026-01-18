/**
 * Tests for useBinarySelection hook
 *
 * Tests the binary data selection functionality including:
 * - Single byte selection
 * - Range selection
 * - Selection extension
 * - Cursor movement
 * - Selection normalization
 * - Clipboard operations
 */

import { renderHook, act } from "@testing-library/react";
import { useBinarySelection } from "../useBinarySelection";

describe("useBinarySelection", () => {
  describe("initialization", () => {
    it("should initialize with null selection by default", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      expect(result.current.selection).toBeNull();
      expect(result.current.normalizedSelection).toBeNull();
      expect(result.current.hasSelection).toBe(false);
      expect(result.current.selectionLength).toBe(0);
    });

    it("should initialize with provided selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 10, end: 20, anchor: 10 },
        })
      );

      expect(result.current.selection).toEqual({ start: 10, end: 20, anchor: 10 });
      expect(result.current.hasSelection).toBe(true);
    });

    it("should initialize with provided cursor offset", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialCursor: 50,
        })
      );

      expect(result.current.cursorOffset).toBe(50);
    });

    it("should default cursor offset to 0", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      expect(result.current.cursorOffset).toBe(0);
    });
  });

  describe("selectByte", () => {
    it("should select a single byte", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectByte(25);
      });

      expect(result.current.selection).toEqual({
        start: 25,
        end: 25,
        anchor: 25,
      });
      expect(result.current.cursorOffset).toBe(25);
      expect(result.current.selectionLength).toBe(1);
    });

    it("should clamp selection to valid range", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectByte(150);
      });

      expect(result.current.selection?.start).toBe(99);
    });

    it("should clamp negative offset to 0", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectByte(-10);
      });

      expect(result.current.selection?.start).toBe(0);
    });
  });

  describe("selectRange", () => {
    it("should select a range of bytes", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectRange(10, 20);
      });

      expect(result.current.selection).toEqual({
        start: 10,
        end: 20,
        anchor: 10,
      });
      expect(result.current.cursorOffset).toBe(20);
    });

    it("should calculate correct selection length", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectRange(10, 20);
      });

      expect(result.current.selectionLength).toBe(11); // inclusive range
    });

    it("should clamp range to valid bounds", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectRange(-5, 150);
      });

      expect(result.current.selection).toEqual({
        start: 0,
        end: 99,
        anchor: 0,
      });
    });
  });

  describe("extendSelection", () => {
    it("should extend selection from anchor", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectByte(10);
      });

      act(() => {
        result.current.extendSelection(20);
      });

      expect(result.current.selection).toEqual({
        start: 10,
        end: 20,
        anchor: 10,
      });
    });

    it("should extend selection backwards", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectByte(20);
      });

      act(() => {
        result.current.extendSelection(10);
      });

      expect(result.current.selection).toEqual({
        start: 20,
        end: 10,
        anchor: 20,
      });
    });

    it("should select byte if no selection exists", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.extendSelection(15);
      });

      expect(result.current.selection).toEqual({
        start: 15,
        end: 15,
        anchor: 15,
      });
    });
  });

  describe("selectAll", () => {
    it("should select all bytes", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.selectAll();
      });

      expect(result.current.selection).toEqual({
        start: 0,
        end: 99,
        anchor: 0,
      });
      expect(result.current.cursorOffset).toBe(99);
      expect(result.current.selectionLength).toBe(100);
    });

    it("should do nothing for empty data", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 0 })
      );

      act(() => {
        result.current.selectAll();
      });

      expect(result.current.selection).toBeNull();
    });
  });

  describe("clearSelection", () => {
    it("should clear the selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 10, end: 20, anchor: 10 },
        })
      );

      act(() => {
        result.current.clearSelection();
      });

      expect(result.current.selection).toBeNull();
      expect(result.current.hasSelection).toBe(false);
    });
  });

  describe("normalizedSelection", () => {
    it("should normalize selection with start > end", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 30, end: 10, anchor: 30 },
        })
      );

      expect(result.current.normalizedSelection).toEqual({
        start: 10,
        end: 30,
        anchor: 30,
      });
    });

    it("should keep selection with start <= end unchanged", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 10, end: 30, anchor: 10 },
        })
      );

      expect(result.current.normalizedSelection).toEqual({
        start: 10,
        end: 30,
        anchor: 10,
      });
    });

    it("should return null for no selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      expect(result.current.normalizedSelection).toBeNull();
    });
  });

  describe("moveCursor", () => {
    it("should move cursor forward", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100, initialCursor: 50 })
      );

      act(() => {
        result.current.moveCursor(5);
      });

      expect(result.current.cursorOffset).toBe(55);
      expect(result.current.selection).toEqual({
        start: 55,
        end: 55,
        anchor: 55,
      });
    });

    it("should move cursor backward", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100, initialCursor: 50 })
      );

      act(() => {
        result.current.moveCursor(-5);
      });

      expect(result.current.cursorOffset).toBe(45);
    });

    it("should clamp cursor to valid range", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100, initialCursor: 50 })
      );

      act(() => {
        result.current.moveCursor(100);
      });

      expect(result.current.cursorOffset).toBe(99);
    });

    it("should not go below 0", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100, initialCursor: 5 })
      );

      act(() => {
        result.current.moveCursor(-20);
      });

      expect(result.current.cursorOffset).toBe(0);
    });

    it("should extend selection when extend is true", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialCursor: 50,
          initialSelection: { start: 50, end: 50, anchor: 50 },
        })
      );

      act(() => {
        result.current.moveCursor(10, true);
      });

      expect(result.current.selection).toEqual({
        start: 50,
        end: 60,
        anchor: 50,
      });
    });
  });

  describe("moveCursorToStart", () => {
    it("should move cursor to start", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100, initialCursor: 50 })
      );

      act(() => {
        result.current.moveCursorToStart();
      });

      expect(result.current.cursorOffset).toBe(0);
    });

    it("should extend selection to start when extend is true", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialCursor: 50,
          initialSelection: { start: 50, end: 50, anchor: 50 },
        })
      );

      act(() => {
        result.current.moveCursorToStart(true);
      });

      expect(result.current.selection).toEqual({
        start: 50,
        end: 0,
        anchor: 50,
      });
    });
  });

  describe("moveCursorToEnd", () => {
    it("should move cursor to end", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100, initialCursor: 50 })
      );

      act(() => {
        result.current.moveCursorToEnd();
      });

      expect(result.current.cursorOffset).toBe(99);
    });

    it("should extend selection to end when extend is true", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialCursor: 50,
          initialSelection: { start: 50, end: 50, anchor: 50 },
        })
      );

      act(() => {
        result.current.moveCursorToEnd(true);
      });

      expect(result.current.selection).toEqual({
        start: 50,
        end: 99,
        anchor: 50,
      });
    });
  });

  describe("isSelected", () => {
    it("should return true for offsets within selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 10, end: 20, anchor: 10 },
        })
      );

      expect(result.current.isSelected(10)).toBe(true);
      expect(result.current.isSelected(15)).toBe(true);
      expect(result.current.isSelected(20)).toBe(true);
    });

    it("should return false for offsets outside selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 10, end: 20, anchor: 10 },
        })
      );

      expect(result.current.isSelected(9)).toBe(false);
      expect(result.current.isSelected(21)).toBe(false);
    });

    it("should return false when no selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      expect(result.current.isSelected(50)).toBe(false);
    });

    it("should work with backwards selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 20, end: 10, anchor: 20 },
        })
      );

      expect(result.current.isSelected(15)).toBe(true);
    });
  });

  describe("getSelectedBytes", () => {
    it("should return selected bytes", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 5, end: 10, anchor: 5 },
        })
      );

      const data = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      const selected = result.current.getSelectedBytes(data);

      expect(selected).toEqual(new Uint8Array([5, 6, 7, 8, 9, 10]));
    });

    it("should return empty array when no selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      const data = new Uint8Array([0, 1, 2, 3, 4, 5]);
      const selected = result.current.getSelectedBytes(data);

      expect(selected.length).toBe(0);
    });

    it("should work with backwards selection", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 10, end: 5, anchor: 10 },
        })
      );

      const data = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      const selected = result.current.getSelectedBytes(data);

      expect(selected).toEqual(new Uint8Array([5, 6, 7, 8, 9, 10]));
    });
  });

  describe("setSelection", () => {
    it("should set selection directly", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.setSelection({ start: 10, end: 20, anchor: 10 });
      });

      expect(result.current.selection).toEqual({
        start: 10,
        end: 20,
        anchor: 10,
      });
    });

    it("should clear selection when passed null", () => {
      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 10, end: 20, anchor: 10 },
        })
      );

      act(() => {
        result.current.setSelection(null);
      });

      expect(result.current.selection).toBeNull();
    });

    it("should clamp selection to valid range", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.setSelection({ start: -10, end: 200, anchor: -10 });
      });

      expect(result.current.selection).toEqual({
        start: 0,
        end: 99,
        anchor: 0,
      });
    });
  });

  describe("setCursorOffset", () => {
    it("should set cursor offset directly", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.setCursorOffset(75);
      });

      expect(result.current.cursorOffset).toBe(75);
    });

    it("should clamp cursor to valid range", () => {
      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      act(() => {
        result.current.setCursorOffset(150);
      });

      expect(result.current.cursorOffset).toBe(99);
    });
  });

  describe("copyAsHex", () => {
    it("should copy selected bytes as hex string", async () => {
      const mockWriteText = jest.fn().mockResolvedValue(undefined);
      Object.assign(navigator, {
        clipboard: {
          writeText: mockWriteText,
        },
      });

      const { result } = renderHook(() =>
        useBinarySelection({
          dataLength: 100,
          initialSelection: { start: 0, end: 2, anchor: 0 },
        })
      );

      const data = new Uint8Array([0xAB, 0xCD, 0xEF]);

      await act(async () => {
        await result.current.copyAsHex(data);
      });

      expect(mockWriteText).toHaveBeenCalledWith("AB CD EF");
    });

    it("should not copy when no selection", async () => {
      const mockWriteText = jest.fn().mockResolvedValue(undefined);
      Object.assign(navigator, {
        clipboard: {
          writeText: mockWriteText,
        },
      });

      const { result } = renderHook(() =>
        useBinarySelection({ dataLength: 100 })
      );

      const data = new Uint8Array([0xAB, 0xCD, 0xEF]);

      await act(async () => {
        await result.current.copyAsHex(data);
      });

      expect(mockWriteText).not.toHaveBeenCalled();
    });
  });
});
