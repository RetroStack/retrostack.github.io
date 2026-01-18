/**
 * useBinarySelection - Hook for managing byte selection in the hex editor
 *
 * Features:
 * - Single byte selection
 * - Range selection (shift-click, shift-arrow)
 * - Select all
 * - Selection normalization (start <= end)
 * - Clipboard operations
 */

import { useState, useCallback, useMemo } from "react";
import type { ByteSelection } from "@/tools/binary-editor/lib/types";
import { normalizeSelection, getSelectionLength } from "@/tools/binary-editor/lib/types";
import { bytesToHexString } from "@/tools/binary-editor/lib/utils/conversion";

export interface UseBinarySelectionOptions {
  /** Total data length */
  dataLength: number;
  /** Initial selection */
  initialSelection?: ByteSelection | null;
  /** Initial cursor offset */
  initialCursor?: number;
}

export interface UseBinarySelectionResult {
  /** Current selection (may have start > end during drag) */
  selection: ByteSelection | null;
  /** Normalized selection (start <= end) */
  normalizedSelection: ByteSelection | null;
  /** Current cursor offset */
  cursorOffset: number;
  /** Number of selected bytes */
  selectionLength: number;
  /** Whether anything is selected */
  hasSelection: boolean;

  /** Set selection */
  setSelection: (selection: ByteSelection | null) => void;
  /** Set cursor offset */
  setCursorOffset: (offset: number) => void;
  /** Select a single byte */
  selectByte: (offset: number) => void;
  /** Extend selection from anchor to offset */
  extendSelection: (offset: number) => void;
  /** Select range of bytes */
  selectRange: (start: number, end: number) => void;
  /** Select all bytes */
  selectAll: () => void;
  /** Clear selection */
  clearSelection: () => void;
  /** Move cursor by delta (positive = forward, negative = backward) */
  moveCursor: (delta: number, extend?: boolean) => void;
  /** Move cursor to start */
  moveCursorToStart: (extend?: boolean) => void;
  /** Move cursor to end */
  moveCursorToEnd: (extend?: boolean) => void;
  /** Check if offset is within selection */
  isSelected: (offset: number) => boolean;
  /** Get selected bytes from data */
  getSelectedBytes: (data: Uint8Array) => Uint8Array;
  /** Copy selection as hex string to clipboard */
  copyAsHex: (data: Uint8Array) => Promise<void>;
}

/**
 * Hook for managing binary data selection
 */
export function useBinarySelection({
  dataLength,
  initialSelection = null,
  initialCursor = 0,
}: UseBinarySelectionOptions): UseBinarySelectionResult {
  const [selection, setSelectionState] = useState<ByteSelection | null>(initialSelection);
  const [cursorOffset, setCursorOffsetState] = useState(initialCursor);

  // Clamp offset to valid range
  const clampOffset = useCallback(
    (offset: number): number => {
      return Math.max(0, Math.min(offset, dataLength - 1));
    },
    [dataLength],
  );

  // Set selection with validation
  const setSelection = useCallback(
    (newSelection: ByteSelection | null) => {
      if (!newSelection) {
        setSelectionState(null);
        return;
      }

      setSelectionState({
        start: clampOffset(newSelection.start),
        end: clampOffset(newSelection.end),
        anchor: clampOffset(newSelection.anchor),
      });
    },
    [clampOffset],
  );

  // Set cursor with validation
  const setCursorOffset = useCallback(
    (offset: number) => {
      setCursorOffsetState(clampOffset(offset));
    },
    [clampOffset],
  );

  // Normalized selection (start <= end)
  const normalizedSelection = useMemo(() => {
    if (!selection) return null;
    return normalizeSelection(selection);
  }, [selection]);

  // Selection length
  const selectionLength = useMemo(() => {
    return getSelectionLength(normalizedSelection);
  }, [normalizedSelection]);

  // Has selection
  const hasSelection = selection !== null;

  // Select single byte
  const selectByte = useCallback(
    (offset: number) => {
      const clamped = clampOffset(offset);
      setSelectionState({
        start: clamped,
        end: clamped,
        anchor: clamped,
      });
      setCursorOffsetState(clamped);
    },
    [clampOffset],
  );

  // Extend selection from anchor
  const extendSelection = useCallback(
    (offset: number) => {
      if (!selection) {
        selectByte(offset);
        return;
      }

      const clamped = clampOffset(offset);
      setSelectionState({
        start: selection.anchor,
        end: clamped,
        anchor: selection.anchor,
      });
      setCursorOffsetState(clamped);
    },
    [selection, clampOffset, selectByte],
  );

  // Select range
  const selectRange = useCallback(
    (start: number, end: number) => {
      const clampedStart = clampOffset(start);
      const clampedEnd = clampOffset(end);
      setSelectionState({
        start: clampedStart,
        end: clampedEnd,
        anchor: clampedStart,
      });
      setCursorOffsetState(clampedEnd);
    },
    [clampOffset],
  );

  // Select all
  const selectAll = useCallback(() => {
    if (dataLength === 0) return;
    setSelectionState({
      start: 0,
      end: dataLength - 1,
      anchor: 0,
    });
    setCursorOffsetState(dataLength - 1);
  }, [dataLength]);

  // Clear selection
  const clearSelection = useCallback(() => {
    setSelectionState(null);
  }, []);

  // Move cursor
  const moveCursor = useCallback(
    (delta: number, extend: boolean = false) => {
      const newOffset = clampOffset(cursorOffset + delta);

      if (extend && selection) {
        setSelectionState({
          start: selection.anchor,
          end: newOffset,
          anchor: selection.anchor,
        });
      } else {
        setSelectionState({
          start: newOffset,
          end: newOffset,
          anchor: newOffset,
        });
      }

      setCursorOffsetState(newOffset);
    },
    [cursorOffset, selection, clampOffset],
  );

  // Move cursor to start
  const moveCursorToStart = useCallback(
    (extend: boolean = false) => {
      if (extend && selection) {
        setSelectionState({
          start: selection.anchor,
          end: 0,
          anchor: selection.anchor,
        });
      } else {
        setSelectionState({
          start: 0,
          end: 0,
          anchor: 0,
        });
      }
      setCursorOffsetState(0);
    },
    [selection],
  );

  // Move cursor to end
  const moveCursorToEnd = useCallback(
    (extend: boolean = false) => {
      const endOffset = dataLength - 1;

      if (extend && selection) {
        setSelectionState({
          start: selection.anchor,
          end: endOffset,
          anchor: selection.anchor,
        });
      } else {
        setSelectionState({
          start: endOffset,
          end: endOffset,
          anchor: endOffset,
        });
      }
      setCursorOffsetState(endOffset);
    },
    [dataLength, selection],
  );

  // Check if offset is selected
  const isSelected = useCallback(
    (offset: number): boolean => {
      if (!normalizedSelection) return false;
      return offset >= normalizedSelection.start && offset <= normalizedSelection.end;
    },
    [normalizedSelection],
  );

  // Get selected bytes
  const getSelectedBytes = useCallback(
    (data: Uint8Array): Uint8Array => {
      if (!normalizedSelection) return new Uint8Array(0);
      return data.slice(normalizedSelection.start, normalizedSelection.end + 1);
    },
    [normalizedSelection],
  );

  // Copy selection as hex string
  const copyAsHex = useCallback(
    async (data: Uint8Array): Promise<void> => {
      const selectedBytes = getSelectedBytes(data);
      if (selectedBytes.length === 0) return;

      const hexString = bytesToHexString(selectedBytes, " ", true);

      try {
        await navigator.clipboard.writeText(hexString);
      } catch (error) {
        console.error("Failed to copy to clipboard:", error);
      }
    },
    [getSelectedBytes],
  );

  return {
    selection,
    normalizedSelection,
    cursorOffset,
    selectionLength,
    hasSelection,
    setSelection,
    setCursorOffset,
    selectByte,
    extendSelection,
    selectRange,
    selectAll,
    clearSelection,
    moveCursor,
    moveCursorToStart,
    moveCursorToEnd,
    isSelected,
    getSelectedBytes,
    copyAsHex,
  };
}
