/**
 * Shared Database Corruption Detection
 *
 * Provides utilities for detecting and managing IndexedDB corruption state.
 * Used by all tools that rely on IndexedDB storage.
 *
 * @module lib/storage/corruption
 */

/**
 * Database corruption state
 */
export interface CorruptionState {
  /** Whether the database is corrupted */
  isCorrupted: boolean;
  /** Error message describing the corruption */
  errorMessage?: string;
}

/**
 * Callback type for corruption state changes
 */
export type CorruptionCallback = (state: CorruptionState) => void;

/**
 * Corruption manager interface
 */
export interface ICorruptionManager {
  /** Get current corruption state */
  getState(): CorruptionState;
  /** Check if database is corrupted */
  isCorrupted(): boolean;
  /** Mark database as corrupted */
  setCorrupted(errorMessage: string): void;
  /** Clear corruption state */
  clear(): void;
  /** Subscribe to corruption state changes */
  subscribe(callback: CorruptionCallback): () => void;
}

/**
 * Check if an error indicates database corruption
 *
 * Looks for common IndexedDB error patterns that indicate corruption.
 *
 * @param error - The error to check
 * @returns True if the error indicates corruption
 */
export function isCorruptionError(error: unknown): boolean {
  if (error instanceof DOMException) {
    // Common IndexedDB corruption error names
    const corruptionErrorNames = [
      "InvalidStateError",
      "UnknownError",
      "DataError",
      "ConstraintError",
      "AbortError",
    ];

    if (corruptionErrorNames.includes(error.name)) {
      return true;
    }

    // Check error message for corruption indicators
    const message = error.message?.toLowerCase() ?? "";
    if (
      message.includes("corrupt") ||
      message.includes("invalid") ||
      message.includes("internal error") ||
      message.includes("backing store")
    ) {
      return true;
    }
  }

  // Check string errors
  if (typeof error === "string") {
    const lowerError = error.toLowerCase();
    if (lowerError.includes("corrupt") || lowerError.includes("invalid")) {
      return true;
    }
  }

  // Check Error objects
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    if (
      message.includes("corrupt") ||
      message.includes("invalid state") ||
      message.includes("internal error")
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Create a corruption manager for a database
 *
 * Each database (or tool) should have its own corruption manager instance
 * to track corruption state independently.
 *
 * @returns Corruption manager instance
 *
 * @example
 * ```typescript
 * const corruption = createCorruptionManager();
 *
 * // Subscribe to changes
 * const unsubscribe = corruption.subscribe((state) => {
 *   if (state.isCorrupted) {
 *     showCorruptionDialog(state.errorMessage);
 *   }
 * });
 *
 * // Mark as corrupted when error detected
 * if (isCorruptionError(error)) {
 *   corruption.setCorrupted("Database cannot be opened");
 * }
 *
 * // Clean up
 * unsubscribe();
 * ```
 */
export function createCorruptionManager(): ICorruptionManager {
  let state: CorruptionState = { isCorrupted: false };
  const listeners = new Set<CorruptionCallback>();

  const notifyListeners = () => {
    listeners.forEach((callback) => callback({ ...state }));
  };

  return {
    getState(): CorruptionState {
      return { ...state };
    },

    isCorrupted(): boolean {
      return state.isCorrupted;
    },

    setCorrupted(errorMessage: string): void {
      state = { isCorrupted: true, errorMessage };
      notifyListeners();
    },

    clear(): void {
      state = { isCorrupted: false };
      notifyListeners();
    },

    subscribe(callback: CorruptionCallback): () => void {
      listeners.add(callback);

      // Immediately notify if already corrupted
      if (state.isCorrupted) {
        callback({ ...state });
      }

      return () => {
        listeners.delete(callback);
      };
    },
  };
}

// =============================================================================
// Global Shared Database Corruption Manager
// =============================================================================

/**
 * Global corruption manager for the shared database
 *
 * Use this for the main `retrostack-web` IndexedDB database.
 */
export const sharedDatabaseCorruption = createCorruptionManager();

// =============================================================================
// Legacy Compatibility Exports
// =============================================================================

/**
 * Database corruption state type (legacy alias)
 * @deprecated Use CorruptionState instead
 */
export type DatabaseCorruptionState = CorruptionState;

/**
 * Database corruption callback type (legacy alias)
 * @deprecated Use CorruptionCallback instead
 */
export type DatabaseCorruptionCallback = CorruptionCallback;
