/**
 * Binary History Hook with Timeline Slider Support
 *
 * Provides undo/redo functionality with timeline slider navigation for binary data.
 * Uses a hybrid approach:
 * - Stores full state snapshots at configurable intervals for efficient slider navigation
 * - Keeps one operation per entry (a batch keeps the list of operations it was
 *   made of), so history costs what was edited rather than the size of the file
 * - Supports batching for compound edits such as paste-replace
 *
 * The state is mirrored in a ref. Every edit reads the ref, computes the next
 * state with a pure function, stores it by value and only then notifies
 * onChange. Nothing runs inside a React updater, so StrictMode's double
 * invocation cannot duplicate an edit and React's eager-state path cannot drop
 * one.
 *
 * @module hooks/binary-editor/useBinaryHistory
 */
"use client";

import { useState, useCallback, useRef, useMemo, useEffect } from "react";

/**
 * Types of edit operations
 */
export type EditOperationType = "overwrite" | "insert" | "delete" | "set" | "batch";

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
  /** Member operations of a batch, in the order they were applied */
  operations?: EditOperation[];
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
  /**
   * Commits since the last reset. Drives the snapshot cadence: the old
   * `(past.length + 1) % snapshotInterval` stopped firing forever once `past`
   * pinned at maxHistory, so a long session ended up with no snapshot in the
   * window at all.
   */
  commitCount: number;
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

    case "batch": {
      return (op.operations ?? []).reduce(applyOperation, currentData);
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

    case "batch":
      return {
        type: "batch",
        offset: op.offset,
        length: op.length,
        operations: [...(op.operations ?? [])].reverse().map(createReverseOperation),
        label: `Undo: ${op.label || "batch"}`,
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
 * A history with a single entry holding `data`
 */
function freshState(data: Uint8Array, label: string): HistoryState {
  return {
    past: [],
    present: { label, timestamp: Date.now(), operation: null, snapshot: data },
    future: [],
    currentData: data,
    commitCount: 0,
  };
}

/**
 * Append an entry for `operation`, whose result is `newData`, dropping the
 * oldest entries beyond `maxHistory`
 */
function commitEntry(
  state: HistoryState,
  operation: EditOperation,
  newData: Uint8Array,
  maxHistory: number,
  snapshotInterval: number,
  initialData: Uint8Array
): HistoryState {
  const commitCount = state.commitCount + 1;
  const shouldSnapshot = commitCount % snapshotInterval === 0;
  const entry: HistoryEntry = {
    label: operation.label || `Edit at 0x${operation.offset.toString(16)}`,
    timestamp: operation.timestamp,
    operation,
    snapshot: shouldSnapshot ? newData : undefined,
  };

  let past = [...state.past, state.present];
  if (past.length > maxHistory) {
    const oldestKept = past.length - maxHistory;
    const trimmed = past.slice(-maxHistory);
    // Keep the timeline reconstructable: the oldest surviving entry must
    // carry a snapshot, or every index up to the next snapshot would rebuild
    // from the initial data with the trimmed operations missing. The pre-trim
    // array still satisfies this invariant (its oldest entry is either the
    // fresh-state entry or a previously materialised snapshot), so the
    // reconstruction below is exact and `initialData` is never actually used.
    if (!trimmed[0].snapshot) {
      trimmed[0] = { ...trimmed[0], snapshot: reconstructDataAtIndex(past, oldestKept, initialData) };
    }
    past = trimmed;
  }

  return { past, present: entry, future: [], currentData: newData, commitCount };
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

  // Combined history state, mirrored in a ref so edits can read the latest
  // state synchronously instead of inside an updater
  const [historyState, setHistoryState] = useState<HistoryState>(() => freshState(initialData, "Initial state"));
  const stateRef = useRef(historyState);

  // Dirty flag
  const [isDirty, setIsDirty] = useState(false);

  // Batching state
  const isBatchingRef = useRef(false);
  const batchOperationsRef = useRef<EditOperation[]>([]);

  // Update initial data ref when it changes
  useEffect(() => {
    initialDataRef.current = initialData;
  }, [initialData]);

  const commit = useCallback((next: HistoryState) => {
    stateRef.current = next;
    setHistoryState(next);
  }, []);

  /**
   * Set entire data (resets history)
   */
  const setData = useCallback(
    (newData: Uint8Array) => {
      initialDataRef.current = newData;
      commit(freshState(newData, "Initial state"));
      setIsDirty(false);
      batchOperationsRef.current = [];
      isBatchingRef.current = false;
    },
    [commit]
  );

  /**
   * Apply an edit operation
   */
  const applyEdit = useCallback(
    (partialOp: Omit<EditOperation, "timestamp">) => {
      const operation: EditOperation = {
        ...partialOp,
        timestamp: Date.now(),
      };

      const prev = stateRef.current;
      const newData = applyOperation(prev.currentData, operation);

      if (isBatchingRef.current) {
        // The entry is written by endBatch; until then only the data moves.
        batchOperationsRef.current.push(operation);
        commit({
          ...prev,
          currentData: newData,
          present: {
            ...prev.present,
            label: operation.label || prev.present.label,
          },
        });
        setIsDirty(true);
        return;
      }

      commit(commitEntry(prev, operation, newData, maxHistory, snapshotInterval, initialDataRef.current));
      setIsDirty(true);
      onChange?.(newData, operation);
    },
    [commit, maxHistory, snapshotInterval, onChange]
  );

  /**
   * Overwrite bytes at offset
   */
  const overwrite = useCallback(
    (offset: number, bytes: Uint8Array, label?: string) => {
      const currentData = stateRef.current.currentData;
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
    },
    [applyEdit]
  );

  /**
   * Insert bytes at offset
   */
  const insert = useCallback(
    (offset: number, bytes: Uint8Array, label?: string) => {
      const clampedOffset = Math.max(0, Math.min(offset, stateRef.current.currentData.length));

      applyEdit({
        type: "insert",
        offset: clampedOffset,
        data: new Uint8Array(bytes),
        length: bytes.length,
        label: label || `Insert ${bytes.length} byte${bytes.length !== 1 ? "s" : ""}`,
      });
    },
    [applyEdit]
  );

  /**
   * Delete bytes at offset
   */
  const deleteByte = useCallback(
    (offset: number, length: number, label?: string) => {
      const currentData = stateRef.current.currentData;
      const clampedOffset = Math.max(0, Math.min(offset, currentData.length - 1));
      const actualLength = Math.min(length, currentData.length - clampedOffset);

      if (actualLength <= 0) return;

      const originalData = currentData.slice(clampedOffset, clampedOffset + actualLength);

      applyEdit({
        type: "delete",
        offset: clampedOffset,
        originalData,
        length: actualLength,
        label: label || `Delete ${actualLength} byte${actualLength !== 1 ? "s" : ""}`,
      });
    },
    [applyEdit]
  );

  /**
   * Undo last operation by applying the reverse of the present entry's
   * operation to the current data
   */
  const undo = useCallback(() => {
    const prev = stateRef.current;
    if (prev.past.length === 0) return;

    const lastPast = prev.past[prev.past.length - 1];
    const reverseOp = prev.present.operation ? createReverseOperation(prev.present.operation) : null;
    const newData =
      lastPast.snapshot ??
      (reverseOp
        ? applyOperation(prev.currentData, reverseOp)
        : reconstructDataAtIndex(prev.past, prev.past.length - 1, initialDataRef.current));

    commit({
      past: prev.past.slice(0, -1),
      present: lastPast,
      future: [prev.present, ...prev.future],
      currentData: newData,
      commitCount: prev.commitCount,
    });

    if (reverseOp) {
      onChange?.(newData, reverseOp);
    }
  }, [commit, onChange]);

  /**
   * Redo last undone operation by re-applying the next entry's operation
   */
  const redo = useCallback(() => {
    const prev = stateRef.current;
    if (prev.future.length === 0) return;

    const nextEntry = prev.future[0];
    const newData =
      nextEntry.snapshot ??
      (nextEntry.operation
        ? applyOperation(prev.currentData, nextEntry.operation)
        : reconstructDataAtIndex([...prev.past, prev.present, nextEntry], prev.past.length + 1, initialDataRef.current));

    commit({
      past: [...prev.past, prev.present],
      present: nextEntry,
      future: prev.future.slice(1),
      currentData: newData,
      commitCount: prev.commitCount,
    });

    if (nextEntry.operation) {
      onChange?.(newData, nextEntry.operation);
    }
  }, [commit, onChange]);

  /**
   * Jump to a specific point in history (for slider navigation)
   */
  const jumpToHistory = useCallback(
    (index: number) => {
      const prev = stateRef.current;
      const totalLength = prev.past.length + 1 + prev.future.length;
      const clampedIndex = Math.max(0, Math.min(index, totalLength - 1));

      if (clampedIndex === prev.past.length) return;

      const allEntries = [...prev.past, prev.present, ...prev.future];
      const targetEntry = allEntries[clampedIndex];
      if (!targetEntry) return;

      // Reconstruct data at target index from the nearest snapshot
      const newData = reconstructDataAtIndex(allEntries, clampedIndex, initialDataRef.current);

      commit({
        past: allEntries.slice(0, clampedIndex),
        present: targetEntry,
        future: allEntries.slice(clampedIndex + 1),
        currentData: newData,
        commitCount: prev.commitCount,
      });
    },
    [commit]
  );

  /**
   * Clear all history
   */
  const clearHistory = useCallback(() => {
    commit(freshState(stateRef.current.currentData, "Current state"));
  }, [commit]);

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
    }
  }, []);

  /**
   * End batch and commit it as a single entry that remembers the operations
   * it was made of, so undo can replay them in reverse
   */
  const endBatch = useCallback(
    (label?: string) => {
      const batchOps = batchOperationsRef.current;
      const wasBatching = isBatchingRef.current;
      isBatchingRef.current = false;
      batchOperationsRef.current = [];

      if (!wasBatching || batchOps.length === 0) return;

      const prev = stateRef.current;
      const batchOp: EditOperation = {
        type: "batch",
        offset: Math.min(...batchOps.map((op) => op.offset)),
        length: batchOps.reduce((total, op) => total + op.length, 0),
        operations: batchOps,
        label: label || `Batch: ${batchOps.length} operation${batchOps.length !== 1 ? "s" : ""}`,
        timestamp: Date.now(),
      };

      commit(commitEntry(prev, batchOp, prev.currentData, maxHistory, snapshotInterval, initialDataRef.current));
      onChange?.(prev.currentData, batchOp);
    },
    [commit, maxHistory, snapshotInterval, onChange]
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
