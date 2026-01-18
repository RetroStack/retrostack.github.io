/**
 * Binary Edit Operations Hook
 *
 * Provides undo/redo functionality for binary data modifications.
 * Supports overwrite, insert, and delete operations.
 *
 * Uses operation-based undo/redo instead of full state snapshots for memory efficiency
 * when working with large files (up to 16MB).
 *
 * @module hooks/binary-editor/useBinaryEdits
 */
"use client";

import { useState, useCallback, useRef } from "react";

/**
 * Types of edit operations
 */
export type EditOperationType = "overwrite" | "insert" | "delete";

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

export interface UseBinaryEditsOptions {
  /** Initial data */
  initialData?: Uint8Array;
  /** Maximum number of undo operations to remember (default: 100) */
  maxHistory?: number;
  /** Callback when data changes */
  onChange?: (data: Uint8Array, operation: EditOperation) => void;
}

export interface UseBinaryEditsResult {
  /** Current binary data */
  data: Uint8Array;
  /** Set entire data (clears history) */
  setData: (newData: Uint8Array) => void;
  /** Overwrite bytes at offset */
  overwrite: (offset: number, bytes: Uint8Array, label?: string) => void;
  /** Insert bytes at offset (shifts subsequent bytes) */
  insert: (offset: number, bytes: Uint8Array, label?: string) => void;
  /** Delete bytes at offset (shifts subsequent bytes) */
  deleteByte: (offset: number, length: number, label?: string) => void;
  /** Undo last operation */
  undo: () => void;
  /** Redo last undone operation */
  redo: () => void;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Clear all undo/redo history */
  clearHistory: () => void;
  /** Number of operations in undo stack */
  undoCount: number;
  /** Number of operations in redo stack */
  redoCount: number;
  /** Whether data has been modified since last setData */
  isDirty: boolean;
  /** Mark data as clean (e.g., after save) */
  markClean: () => void;
  /** Start batching edits (combine multiple operations into one undo step) */
  startBatch: () => void;
  /** End batch and commit as single operation */
  endBatch: (label?: string) => void;
  /** Whether currently batching */
  isBatching: boolean;
}

/**
 * Hook for managing binary edit operations with undo/redo
 */
export function useBinaryEdits({
  initialData = new Uint8Array(0),
  maxHistory = 100,
  onChange,
}: UseBinaryEditsOptions = {}): UseBinaryEditsResult {
  // Current data state
  const [data, setDataState] = useState<Uint8Array>(initialData);

  // Undo/redo stacks
  const [undoStack, setUndoStack] = useState<EditOperation[]>([]);
  const [redoStack, setRedoStack] = useState<EditOperation[]>([]);

  // Dirty flag
  const [isDirty, setIsDirty] = useState(false);

  // Batching state
  const isBatchingRef = useRef(false);
  const batchOperationsRef = useRef<EditOperation[]>([]);
  const batchStartDataRef = useRef<Uint8Array | null>(null);

  /**
   * Apply an operation to the data
   */
  const applyOperation = useCallback(
    (currentData: Uint8Array, op: EditOperation): Uint8Array => {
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
          // Copy bytes before insert point
          result.set(currentData.slice(0, op.offset), 0);
          // Insert new bytes
          result.set(op.data, op.offset);
          // Copy bytes after insert point
          result.set(currentData.slice(op.offset), op.offset + op.data.length);
          return result;
        }

        case "delete": {
          const result = new Uint8Array(currentData.length - op.length);
          // Copy bytes before deletion point
          result.set(currentData.slice(0, op.offset), 0);
          // Copy bytes after deletion point
          result.set(currentData.slice(op.offset + op.length), op.offset);
          return result;
        }

        default:
          return currentData;
      }
    },
    []
  );

  /**
   * Create the reverse operation for undo
   */
  const createReverseOperation = useCallback(
    (op: EditOperation): EditOperation => {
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

        default:
          return op;
      }
    },
    []
  );

  /**
   * Overwrite bytes at offset
   */
  const overwrite = useCallback(
    (offset: number, bytes: Uint8Array, label?: string) => {
      setDataState((currentData) => {
        // Clamp offset to valid range
        const clampedOffset = Math.max(0, Math.min(offset, currentData.length - 1));
        const actualLength = Math.min(bytes.length, currentData.length - clampedOffset);

        // Store original data for undo
        const originalData = currentData.slice(
          clampedOffset,
          clampedOffset + actualLength
        );

        const operation: EditOperation = {
          type: "overwrite",
          offset: clampedOffset,
          data: bytes.slice(0, actualLength),
          originalData,
          length: actualLength,
          label: label || `Overwrite ${actualLength} byte${actualLength !== 1 ? "s" : ""}`,
          timestamp: Date.now(),
        };

        const newData = applyOperation(currentData, operation);

        if (isBatchingRef.current) {
          batchOperationsRef.current.push(operation);
        } else {
          setUndoStack((prev) => {
            const newStack = [...prev, operation];
            return newStack.length > maxHistory ? newStack.slice(-maxHistory) : newStack;
          });
          setRedoStack([]);
        }

        setIsDirty(true);
        onChange?.(newData, operation);

        return newData;
      });
    },
    [applyOperation, maxHistory, onChange]
  );

  /**
   * Insert bytes at offset
   */
  const insert = useCallback(
    (offset: number, bytes: Uint8Array, label?: string) => {
      setDataState((currentData) => {
        // Clamp offset to valid range (can insert at end)
        const clampedOffset = Math.max(0, Math.min(offset, currentData.length));

        const operation: EditOperation = {
          type: "insert",
          offset: clampedOffset,
          data: new Uint8Array(bytes),
          length: bytes.length,
          label: label || `Insert ${bytes.length} byte${bytes.length !== 1 ? "s" : ""}`,
          timestamp: Date.now(),
        };

        const newData = applyOperation(currentData, operation);

        if (isBatchingRef.current) {
          batchOperationsRef.current.push(operation);
        } else {
          setUndoStack((prev) => {
            const newStack = [...prev, operation];
            return newStack.length > maxHistory ? newStack.slice(-maxHistory) : newStack;
          });
          setRedoStack([]);
        }

        setIsDirty(true);
        onChange?.(newData, operation);

        return newData;
      });
    },
    [applyOperation, maxHistory, onChange]
  );

  /**
   * Delete bytes at offset
   */
  const deleteByte = useCallback(
    (offset: number, length: number, label?: string) => {
      setDataState((currentData) => {
        // Clamp to valid range
        const clampedOffset = Math.max(0, Math.min(offset, currentData.length - 1));
        const actualLength = Math.min(length, currentData.length - clampedOffset);

        if (actualLength <= 0) return currentData;

        // Store original data for undo
        const originalData = currentData.slice(
          clampedOffset,
          clampedOffset + actualLength
        );

        const operation: EditOperation = {
          type: "delete",
          offset: clampedOffset,
          originalData,
          length: actualLength,
          label: label || `Delete ${actualLength} byte${actualLength !== 1 ? "s" : ""}`,
          timestamp: Date.now(),
        };

        const newData = applyOperation(currentData, operation);

        if (isBatchingRef.current) {
          batchOperationsRef.current.push(operation);
        } else {
          setUndoStack((prev) => {
            const newStack = [...prev, operation];
            return newStack.length > maxHistory ? newStack.slice(-maxHistory) : newStack;
          });
          setRedoStack([]);
        }

        setIsDirty(true);
        onChange?.(newData, operation);

        return newData;
      });
    },
    [applyOperation, maxHistory, onChange]
  );

  /**
   * Undo last operation
   */
  const undo = useCallback(() => {
    setUndoStack((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;

      const lastOp = prevUndo[prevUndo.length - 1];
      const reverseOp = createReverseOperation(lastOp);

      setDataState((currentData) => {
        const newData = applyOperation(currentData, reverseOp);
        onChange?.(newData, reverseOp);
        return newData;
      });

      // Move operation to redo stack
      setRedoStack((prevRedo) => [...prevRedo, lastOp]);

      // Remove from undo stack
      return prevUndo.slice(0, -1);
    });
  }, [applyOperation, createReverseOperation, onChange]);

  /**
   * Redo last undone operation
   */
  const redo = useCallback(() => {
    setRedoStack((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;

      const lastOp = prevRedo[prevRedo.length - 1];

      setDataState((currentData) => {
        const newData = applyOperation(currentData, lastOp);
        onChange?.(newData, lastOp);
        return newData;
      });

      // Move operation to undo stack
      setUndoStack((prevUndo) => [...prevUndo, lastOp]);

      // Remove from redo stack
      return prevRedo.slice(0, -1);
    });
  }, [applyOperation, onChange]);

  /**
   * Set entire data (clears history)
   */
  const setData = useCallback((newData: Uint8Array) => {
    setDataState(newData);
    setUndoStack([]);
    setRedoStack([]);
    setIsDirty(false);
    batchOperationsRef.current = [];
    batchStartDataRef.current = null;
    isBatchingRef.current = false;
  }, []);

  /**
   * Clear all history
   */
  const clearHistory = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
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
      batchStartDataRef.current = data;
    }
  }, [data]);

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

      // Create a combined operation representing the entire batch
      // For undo purposes, we need to store what the data was before the batch
      const combinedOp: EditOperation = {
        type: "overwrite", // Treat batch as overwrite of entire affected region
        offset: 0,
        data: new Uint8Array(data),
        originalData: startData || new Uint8Array(0),
        length: data.length,
        label: label || `Batch: ${batchOps.length} operation${batchOps.length !== 1 ? "s" : ""}`,
        timestamp: Date.now(),
      };

      setUndoStack((prev) => {
        const newStack = [...prev, combinedOp];
        return newStack.length > maxHistory ? newStack.slice(-maxHistory) : newStack;
      });
      setRedoStack([]);

      isBatchingRef.current = false;
      batchOperationsRef.current = [];
      batchStartDataRef.current = null;
    },
    [data, maxHistory]
  );

  // Derived state
  const canUndo = undoStack.length > 0;
  const canRedo = redoStack.length > 0;
  const undoCount = undoStack.length;
  const redoCount = redoStack.length;
  const isBatching = isBatchingRef.current;

  return {
    data,
    setData,
    overwrite,
    insert,
    deleteByte,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
    undoCount,
    redoCount,
    isDirty,
    markClean,
    startBatch,
    endBatch,
    isBatching,
  };
}
