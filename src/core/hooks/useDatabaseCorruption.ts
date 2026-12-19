/**
 * Shared Database Corruption State Hook
 *
 * Tracks IndexedDB corruption state and provides recovery functionality.
 * Subscribe to corruption events from the storage layer and expose state to UI.
 *
 * Uses dependency injection for the corruption handlers to support
 * different storage implementations.
 *
 * @module hooks/useDatabaseCorruption
 */
"use client";

import { useState, useEffect } from "react";
import type { CorruptionSource } from "@/core/lib/storage/corruption";

/**
 * Database corruption state
 */
export interface DatabaseCorruptionState {
  /** Whether the database is corrupted */
  isCorrupted: boolean;
  /** Error message describing the corruption */
  errorMessage?: string;
  /** Who reported it: the file store's faults need the file store's reset. */
  source?: CorruptionSource;
}

/**
 * Handlers for database corruption events
 * These are provided by the tool-specific storage layer
 */
export interface DatabaseCorruptionHandlers {
  /**
   * Subscribe to corruption state changes
   * @param callback Function called when corruption state changes
   * @returns Unsubscribe function
   */
  onDatabaseCorruption: (callback: (state: DatabaseCorruptionState) => void) => () => void;
  /**
   * Get the current corruption state
   */
  getDatabaseCorruptionState: () => DatabaseCorruptionState;
}

export type UseDatabaseCorruptionResult = DatabaseCorruptionState;

/**
 * Hook for tracking database corruption state.
 *
 * Subscribes to corruption events from the storage layer and provides
 * the current corruption state to the UI.
 *
 * @param handlers - Corruption event handlers from the storage layer
 * @returns Current database corruption state
 *
 * @example
 * ```tsx
 * import { onDatabaseCorruption, getDatabaseCorruptionState } from "@/lib/character-editor/storage/storage";
 *
 * const { isCorrupted, errorMessage } = useDatabaseCorruption({
 *   onDatabaseCorruption,
 *   getDatabaseCorruptionState,
 * });
 * ```
 */
export function useDatabaseCorruption(handlers: DatabaseCorruptionHandlers): UseDatabaseCorruptionResult {
  // Initialize state from current corruption state
  const [state, setState] = useState<DatabaseCorruptionState>(() => {
    // This runs only on initial mount to capture any corruption that was already detected
    return handlers.getDatabaseCorruptionState();
  });

  // Keyed on the subscribe function, not on `handlers`: callers build that
  // object inline, so it is new on every render. The manager answers a new
  // subscriber at once when it is already flagged, and with the object as the
  // dependency each answer caused the render that subscribed again, without
  // end, on exactly the page that has to show the recovery dialog.
  const { onDatabaseCorruption } = handlers;
  useEffect(() => {
    return onDatabaseCorruption((next) => {
      // The manager hands out a fresh copy each time; the same fault is not news.
      setState((current) =>
        current.isCorrupted === next.isCorrupted &&
        current.errorMessage === next.errorMessage &&
        current.source === next.source
          ? current
          : next,
      );
    });
  }, [onDatabaseCorruption]);

  return {
    isCorrupted: state.isCorrupted,
    errorMessage: state.errorMessage,
    source: state.source,
  };
}
