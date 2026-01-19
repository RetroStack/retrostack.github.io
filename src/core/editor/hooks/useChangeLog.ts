/**
 * Change Log Hook (Base)
 *
 * Generic hook for tracking operations performed in any editor.
 * Maintains a rolling log of changes with:
 * - Operation type (generic, tool-specific types can be used)
 * - Human-readable description
 * - Affected indices (optional)
 * - Timestamps
 *
 * Provides export functionality for debugging and sharing.
 *
 * @module core/editor/hooks/useChangeLog
 */
"use client";

import { useState, useCallback, useRef } from "react";

/**
 * A single change log entry with generic operation type
 */
export interface ChangeLogEntry<T extends string = string> {
  /** Unique entry ID */
  id: string;
  /** When the change occurred */
  timestamp: number;
  /** Type of operation */
  type: T;
  /** Human-readable description */
  description: string;
  /** Affected item indices (optional) */
  affectedIndices: number[];
  /** Optional additional details */
  details?: string;
}

export interface UseChangeLogOptions {
  /** Maximum number of entries to keep (default: 100) */
  maxEntries?: number;
  /** Whether logging is enabled (default: true) */
  enabled?: boolean;
  /** Title for export (default: "Change Log") */
  exportTitle?: string;
}

export interface UseChangeLogResult<T extends string = string> {
  /** List of log entries (newest first) */
  entries: ChangeLogEntry<T>[];
  /** Log a new operation */
  log: (type: T, description: string, affectedIndices?: number[], details?: string) => void;
  /** Clear all log entries */
  clear: () => void;
  /** Export log as text */
  exportAsText: (title?: string) => string;
  /** Get entry by ID */
  getEntry: (id: string) => ChangeLogEntry<T> | undefined;
  /** Total number of entries */
  count: number;
}

/**
 * Generate a unique ID for log entries
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generic hook for tracking changes/operations in an editor.
 *
 * @example
 * // Basic usage
 * const { entries, log, clear } = useChangeLog();
 * log("edit", "Modified character #42", [42]);
 *
 * @example
 * // With custom operation types
 * type MyOps = "draw" | "erase" | "transform";
 * const { log } = useChangeLog<MyOps>();
 * log("draw", "Drew a line");
 *
 * @example
 * // With configuration
 * const { exportAsText } = useChangeLog({
 *   maxEntries: 50,
 *   exportTitle: "My Editor - Change Log"
 * });
 */
export function useChangeLog<T extends string = string>(
  options: UseChangeLogOptions = {}
): UseChangeLogResult<T> {
  const { maxEntries = 100, enabled = true, exportTitle = "Change Log" } = options;

  const [entries, setEntries] = useState<ChangeLogEntry<T>[]>([]);
  const idCounterRef = useRef(0);

  // Log a new operation
  const log = useCallback(
    (
      type: T,
      description: string,
      affectedIndices: number[] = [],
      details?: string
    ) => {
      if (!enabled) return;

      const entry: ChangeLogEntry<T> = {
        id: generateId() + "-" + (idCounterRef.current++),
        timestamp: Date.now(),
        type,
        description,
        affectedIndices,
        details,
      };

      setEntries((prev) => {
        const newEntries = [entry, ...prev];
        // Trim to max entries
        if (newEntries.length > maxEntries) {
          return newEntries.slice(0, maxEntries);
        }
        return newEntries;
      });
    },
    [enabled, maxEntries]
  );

  // Clear all entries
  const clear = useCallback(() => {
    setEntries([]);
  }, []);

  // Export log as text
  const exportAsText = useCallback(
    (title?: string) => {
      if (entries.length === 0) {
        return "No changes logged.";
      }

      const exportHeader = title ?? exportTitle;
      const lines = [
        exportHeader,
        `Exported: ${new Date().toLocaleString()}`,
        `Total entries: ${entries.length}`,
        "",
        "---",
        "",
      ];

      // Reverse to show oldest first in export
      const sortedEntries = [...entries].reverse();

      for (const entry of sortedEntries) {
        const time = new Date(entry.timestamp).toLocaleTimeString();
        const date = new Date(entry.timestamp).toLocaleDateString();
        lines.push(`[${date} ${time}] ${entry.type.toUpperCase()}`);
        lines.push(`  ${entry.description}`);
        if (entry.affectedIndices.length > 0) {
          const indices =
            entry.affectedIndices.length <= 5
              ? entry.affectedIndices.map((i) => `#${i}`).join(", ")
              : `${entry.affectedIndices.slice(0, 5).map((i) => `#${i}`).join(", ")} +${entry.affectedIndices.length - 5} more`;
          lines.push(`  Affected: ${indices}`);
        }
        if (entry.details) {
          lines.push(`  Details: ${entry.details}`);
        }
        lines.push("");
      }

      return lines.join("\n");
    },
    [entries, exportTitle]
  );

  // Get entry by ID
  const getEntry = useCallback(
    (id: string) => {
      return entries.find((e) => e.id === id);
    },
    [entries]
  );

  return {
    entries,
    log,
    clear,
    exportAsText,
    getEntry,
    count: entries.length,
  };
}
