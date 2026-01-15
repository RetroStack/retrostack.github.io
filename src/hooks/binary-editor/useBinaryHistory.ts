/**
 * Binary History Hook with Timeline Slider Support
 *
 * Provides undo/redo functionality with timeline slider navigation for binary data.
 * Uses a hybrid approach:
 * - Stores full state snapshots at configurable intervals for efficient slider navigation
 * - Maintains operation chain for memory efficiency with large files (up to 16MB)
 * - Supports batching for drag operations
 *
 * @module hooks/binary-editor/useBinaryHistory
 */
"use client";

import { useState, useCallback, useRef, useMemo, useEffect } from "react";

/**
 * Types of edit operations
 */
export type EditOperationType = "overwrite" | "insert" | "delete" | "set";

/**
 * An edit operation that can be applied/undone
 */
export interface EditOperation {
  /** Type of operation */
  type: EditOperationType;
  /** Byte offset where the operation was applied */
  offset: number;
  /** Data that was written (for overwrite/insert) */
  data?: Uint8Array;
  /** Original data that was replaced (for overwrite/delete - enables undo) */
  originalData?: Uint8Array;
  /** Number of bytes affected */
  length: number;
  /** Human-readable label */
  label?: string;
  /** Timestamp */
  timestamp: number;
}

/**
 * A single entry in the history timeline
 */
export interface HistoryEntry {
  /** Human-readable label describing the operation */
  label: string;
  /** Timestamp when this state was created */
  timestamp: number;
  /** The operation that created this state */
  operation: EditOperation | null;
  /** Optional cached data snapshot for efficient slider navigation */
  snapshot?: Uint8Array;
}

export interface UseBinaryHistoryOptions {
  /** Initial data */
  initialData?: Uint8Array;
  /** Maximum number of history entries (default: 100) */
  maxHistory?: number;
  /** Interval at which to store full snapshots for slider navigation (default: 10) */
  snapshotInterval?: number;
  /** Callback when data changes */
  onChange?: (data: Uint8Array, operation: EditOperation) => void;
}

export interface UseBinaryHistoryResult {
  /** Current binary data */
  data: Uint8Array;
  /** Set entire data (resets history) */
  setData: (newData: Uint8Array) => void;
  /** Apply an edit operation */
  applyEdit: (operation: Omit<EditOperation, "timestamp">) => void;
  /** Overwrite bytes at offset (convenience method) */
  overwrite: (offset: number, bytes: Uint8Array, label?: string) => void;
  /** Insert bytes at offset (convenience method) */
  insert: (offset: number, bytes: Uint8Array, label?: string) => void;
  /** Delete bytes at offset (convenience method) */
  deleteByte: (offset: number, length: number, label?: string) => void;
  /** Undo last operation */
  undo: () => void;
  /** Redo last undone operation */
  redo: () => void;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Clear all history */
  clearHistory: () => void;
  /** Full history timeline for slider */
  history: HistoryEntry[];
  /** Current position in history (0-based) */
  historyIndex: number;
  /** Jump to a specific point in history */
  jumpToHistory: (index: number) => void;
  /** Total number of entries in history */
  totalHistoryEntries: number;
  /** Number of undo operations available */
  undoCount: number;
  /** Number of redo operations available */
  redoCount: number;
  /** Whether data has been modified since last setData */
  isDirty: boolean;
  /** Mark data as clean (e.g., after save) */
  markClean: () => void;
  /** Start batching edits */
  startBatch: () => void;
  /** End batch and commit as single operation */
  endBatch: (label?: string) => void;
  /** Whether currently batching */
  isBatching: boolean;
}

/**
 * Internal state structure
 */
interface HistoryState {
  past: HistoryEntry[];
  present: HistoryEntry;
  future: HistoryEntry[];
  currentData: Uint8Array;
}

/**
 * Apply an operation to binary data
 */
function applyOperation(currentData: Uint8Array, op: EditOperation): Uint8Array {
  switch (op.type) {
    case "overwrite": {
      if (!op.data) return currentData;
      const result = new Uint8Array(currentData);
      for (let i = 0; i < op.data.length && op.offset + i < result.length; i++) {
        result[op.offset + i] = op.data[i];
      }
      return result;
    }

    case "insert": {
      if (!op.data) return currentData;
      const result = new Uint8Array(currentData.length + op.data.length);
      result.set(currentData.slice(0, op.offset), 0);
      result.set(op.data, op.offset);
      result.set(currentData.slice(op.offset), op.offset + op.data.length);
      return result;
    }

    case "delete": {
      if (op.length <= 0) return currentData;
      const result = new Uint8Array(currentData.length - op.length);
      result.set(currentData.slice(0, op.offset), 0);
      result.set(currentData.slice(op.offset + op.length), op.offset);
      return result;
    }

    case "set": {
      return op.data ? new Uint8Array(op.data) : currentData;
    }

    default:
      return currentData;
  }
}

/**
 * Create the reverse operation for undo
 */
function createReverseOperation(op: EditOperation): EditOperation {
  switch (op.type) {
    case "overwrite":
      return {
        type: "overwrite",
        offset: op.offset,
        data: op.originalData,
        originalData: op.data,
        length: op.length,
        label: `Undo: ${op.label || "overwrite"}`,
        timestamp: Date.now(),
      };

    case "insert":
      return {
        type: "delete",
        offset: op.offset,
        originalData: op.data,
        length: op.data?.length || 0,
        label: `Undo: ${op.label || "insert"}`,
        timestamp: Date.now(),
      };

    case "delete":
      return {
        type: "insert",
        offset: op.offset,
        data: op.originalData,
        length: op.originalData?.length || 0,
        label: `Undo: ${op.label || "delete"}`,
        timestamp: Date.now(),
      };

    case "set":
      return {
        type: "set",
        offset: 0,
        data: op.originalData,
        originalData: op.data,
        length: op.originalData?.length || 0,
        label: `Undo: ${op.label || "set"}`,
        timestamp: Date.now(),
      };

    default:
      return op;
  }
}

/**
 * Reconstruct data at a specific history index by applying operations from nearest snapshot
 */
function reconstructDataAtIndex(
  entries: HistoryEntry[],
  targetIndex: number,
  initialData: Uint8Array
): Uint8Array {
  if (targetIndex < 0 || targetIndex >= entries.length) {
    return initialData;
  }

  // Find nearest snapshot before or at targetIndex
  let snapshotIndex = -1;
  let snapshotData = initialData;

  for (let i = targetIndex; i >= 0; i--) {
    if (entries[i].snapshot) {
      snapshotIndex = i;
      snapshotData = entries[i].snapshot!;
      break;
    }
  }

  // Apply operations from snapshot to target
  let result = snapshotData;
  for (let i = snapshotIndex + 1; i <= targetIndex; i++) {
    const entry = entries[i];
    if (entry.operation) {
      result = applyOperation(result, entry.operation);
    }
  }

  return result;
}

/**
 * Hook for binary editor history with timeline slider support
 */
export function useBinaryHistory({
  initialData = new Uint8Array(0),
  maxHistory = 100,
  snapshotInterval = 10,
  onChange,
}: UseBinaryHistoryOptions = {}): UseBinaryHistoryResult {
  // Store initial data for reconstruction
  const initialDataRef = useRef(initialData);

  // Combined history state
  const [historyState, setHistoryState] = useState<HistoryState>(() => ({
    past: [],
    present: {
      label: "Initial state",
      timestamp: Date.now(),
      operation: null,
      snapshot: initialData,
    },
    future: [],
    currentData: initialData,
  }));

  // Dirty flag
  const [isDirty, setIsDirty] = useState(false);

  // Batching state
  const isBatchingRef = useRef(false);
  const batchOperationsRef = useRef<EditOperation[]>([]);
  const batchStartDataRef = useRef<Uint8Array | null>(null);

  // Update initial data ref when it changes
  useEffect(() => {
    initialDataRef.current = initialData;
  }, [initialData]);

  /**
   * Set entire data (resets history)
   */
  const setData = useCallback((newData: Uint8Array) => {
    initialDataRef.current = newData;
    setHistoryState({
      past: [],
      present: {
        label: "Initial state",
        timestamp: Date.now(),
        operation: null,
        snapshot: newData,
      },
      future: [],
      currentData: newData,
    });
    setIsDirty(false);
    batchOperationsRef.current = [];
    batchStartDataRef.current = null;
    isBatchingRef.current = false;
  }, []);

  /**
   * Apply an edit operation
   */
  const applyEdit = useCallback(
    (partialOp: Omit<EditOperation, "timestamp">) => {
      const operation: EditOperation = {
        ...partialOp,
        timestamp: Date.now(),
      };

      setHistoryState((prev) => {
        const newData = applyOperation(prev.currentData, operation);

        if (isBatchingRef.current) {
          batchOperationsRef.current.push(operation);
          return {
            ...prev,
            currentData: newData,
            present: {
              ...prev.present,
              label: operation.label || prev.present.label,
            },
          };
        }

        // Determine if we should store a snapshot
        const totalPast = prev.past.length;
        const shouldSnapshot = (totalPast + 1) % snapshotInterval === 0;

        const newEntry: HistoryEntry = {
          label: operation.label || `Edit at 0x${operation.offset.toString(16)}`,
          timestamp: operation.timestamp,
          operation,
          snapshot: shouldSnapshot ? newData : undefined,
        };

        let newPast = [...prev.past, prev.present];
        if (newPast.length > maxHistory) {
          newPast = newPast.slice(-maxHistory);
        }

        onChange?.(newData, operation);

        return {
          past: newPast,
          present: newEntry,
          future: [],
          currentData: newData,
        };
      });

      setIsDirty(true);
    },
    [maxHistory, snapshotInterval, onChange]
  );

  /**
   * Overwrite bytes at offset
   */
  const overwrite = useCallback(
    (offset: number, bytes: Uint8Array, label?: string) => {
      setHistoryState((prev) => {
        const currentData = prev.currentData;
        const clampedOffset = Math.max(0, Math.min(offset, currentData.length - 1));
        const actualLength = Math.min(bytes.length, currentData.length - clampedOffset);

        const originalData = currentData.slice(clampedOffset, clampedOffset + actualLength);

        applyEdit({
          type: "overwrite",
          offset: clampedOffset,
          data: bytes.slice(0, actualLength),
          originalData,
          length: actualLength,
          label: label || `Overwrite ${actualLength} byte${actualLength !== 1 ? "s" : ""}`,
        });

        return prev;
      });
    },
    [applyEdit]
  );

  /**
   * Insert bytes at offset
   */
  const insert = useCallback(
    (offset: number, bytes: Uint8Array, label?: string) => {
      setHistoryState((prev) => {
        const clampedOffset = Math.max(0, Math.min(offset, prev.currentData.length));

        applyEdit({
          type: "insert",
          offset: clampedOffset,
          data: new Uint8Array(bytes),
          length: bytes.length,
          label: label || `Insert ${bytes.length} byte${bytes.length !== 1 ? "s" : ""}`,
        });

        return prev;
      });
    },
    [applyEdit]
  );

  /**
   * Delete bytes at offset
   */
  const deleteByte = useCallback(
    (offset: number, length: number, label?: string) => {
      setHistoryState((prev) => {
        const currentData = prev.currentData;
        const clampedOffset = Math.max(0, Math.min(offset, currentData.length - 1));
        const actualLength = Math.min(length, currentData.length - clampedOffset);

        if (actualLength <= 0) return prev;

        const originalData = currentData.slice(clampedOffset, clampedOffset + actualLength);

        applyEdit({
          type: "delete",
          offset: clampedOffset,
          originalData,
          length: actualLength,
          label: label || `Delete ${actualLength} byte${actualLength !== 1 ? "s" : ""}`,
        });

        return prev;
      });
    },
    [applyEdit]
  );

  /**
   * Undo last operation
   */
  const undo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.past.length === 0) return prev;

      const lastPast = prev.past[prev.past.length - 1];
      const newPast = prev.past.slice(0, -1);

      // Reconstruct data at the previous state
      const allEntries = [...newPast, lastPast];
      const newData = reconstructDataAtIndex(
        allEntries,
        allEntries.length - 1,
        initialDataRef.current
      );

      const reverseOp = prev.present.operation
        ? createReverseOperation(prev.present.operation)
        : null;

      if (reverseOp) {
        onChange?.(newData, reverseOp);
      }

      return {
        past: newPast,
        present: lastPast,
        future: [prev.present, ...prev.future],
        currentData: newData,
      };
    });
  }, [onChange]);

  /**
   * Redo last undone operation
   */
  const redo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.future.length === 0) return prev;

      const nextFuture = prev.future[0];
      const newFuture = prev.future.slice(1);

      // Reconstruct data at the next state
      const allEntries = [...prev.past, prev.present, nextFuture];
      const newData = reconstructDataAtIndex(
        allEntries,
        allEntries.length - 1,
        initialDataRef.current
      );

      if (nextFuture.operation) {
        onChange?.(newData, nextFuture.operation);
      }

      return {
        past: [...prev.past, prev.present],
        present: nextFuture,
        future: newFuture,
        currentData: newData,
      };
    });
  }, [onChange]);

  /**
   * Jump to a specific point in history (for slider navigation)
   */
  const jumpToHistory = useCallback((index: number) => {
    setHistoryState((prev) => {
      const totalLength = prev.past.length + 1 + prev.future.length;
      const clampedIndex = Math.max(0, Math.min(index, totalLength - 1));

      if (clampedIndex === prev.past.length) return prev;

      const allEntries = [...prev.past, prev.present, ...prev.future];
      const targetEntry = allEntries[clampedIndex];

      if (!targetEntry) return prev;

      // Reconstruct data at target index
      const newData = reconstructDataAtIndex(
        allEntries,
        clampedIndex,
        initialDataRef.current
      );

      return {
        past: allEntries.slice(0, clampedIndex),
        present: targetEntry,
        future: allEntries.slice(clampedIndex + 1),
        currentData: newData,
      };
    });
  }, []);

  /**
   * Clear all history
   */
  const clearHistory = useCallback(() => {
    setHistoryState((prev) => ({
      past: [],
      present: {
        label: "Current state",
        timestamp: Date.now(),
        operation: null,
        snapshot: prev.currentData,
      },
      future: [],
      currentData: prev.currentData,
    }));
  }, []);

  /**
   * Mark data as clean
   */
  const markClean = useCallback(() => {
    setIsDirty(false);
  }, []);

  /**
   * Start batching edits
   */
  const startBatch = useCallback(() => {
    if (!isBatchingRef.current) {
      isBatchingRef.current = true;
      batchOperationsRef.current = [];
      batchStartDataRef.current = historyState.currentData;
    }
  }, [historyState.currentData]);

  /**
   * End batch and commit as single operation
   */
  const endBatch = useCallback(
    (label?: string) => {
      if (!isBatchingRef.current || batchOperationsRef.current.length === 0) {
        isBatchingRef.current = false;
        batchOperationsRef.current = [];
        batchStartDataRef.current = null;
        return;
      }

      const batchOps = batchOperationsRef.current;
      const startData = batchStartDataRef.current;

      isBatchingRef.current = false;
      batchOperationsRef.current = [];
      batchStartDataRef.current = null;

      setHistoryState((prev) => {
        // Create a combined operation representing the batch
        const combinedOp: EditOperation = {
          type: "set",
          offset: 0,
          data: new Uint8Array(prev.currentData),
          originalData: startData || new Uint8Array(0),
          length: prev.currentData.length,
          label: label || `Batch: ${batchOps.length} operation${batchOps.length !== 1 ? "s" : ""}`,
          timestamp: Date.now(),
        };

        // Determine if we should store a snapshot
        const totalPast = prev.past.length;
        const shouldSnapshot = (totalPast + 1) % snapshotInterval === 0;

        const newEntry: HistoryEntry = {
          label: combinedOp.label!,
          timestamp: combinedOp.timestamp,
          operation: combinedOp,
          snapshot: shouldSnapshot ? prev.currentData : undefined,
        };

        let newPast = [...prev.past, prev.present];
        if (newPast.length > maxHistory) {
          newPast = newPast.slice(-maxHistory);
        }

        onChange?.(prev.currentData, combinedOp);

        return {
          past: newPast,
          present: newEntry,
          future: [],
          currentData: prev.currentData,
        };
      });
    },
    [maxHistory, snapshotInterval, onChange]
  );

  // Derived values
  const { past, present, future, currentData } = historyState;

  const history = useMemo(() => {
    return [...past, present, ...future];
  }, [past, present, future]);

  const totalHistoryEntries = past.length + 1 + future.length;
  const historyIndex = past.length;
  const canUndo = past.length > 0;
  const canRedo = future.length > 0;
  const undoCount = past.length;
  const redoCount = future.length;
  const isBatching = isBatchingRef.current;

  return {
    data: currentData,
    setData,
    applyEdit,
    overwrite,
    insert,
    deleteByte,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
    history,
    historyIndex,
    jumpToHistory,
    totalHistoryEntries,
    undoCount,
    redoCount,
    isDirty,
    markClean,
    startBatch,
    endBatch,
    isBatching,
  };
}
