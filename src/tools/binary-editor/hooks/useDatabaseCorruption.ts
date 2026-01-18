/**
 * Binary Editor - Database Corruption State Hook
 *
 * Thin wrapper around the shared useDatabaseCorruption hook with
 * binary editor-specific storage handlers.
 *
 * @module hooks/binary-editor/useDatabaseCorruption
 */
"use client";

import {
  useDatabaseCorruption as useDatabaseCorruptionBase,
  type UseDatabaseCorruptionResult,
} from "@/core/hooks/useDatabaseCorruption";
import { onDatabaseCorruption, getDatabaseCorruptionState } from "@/tools/binary-editor/lib/storage/storage";

export type { UseDatabaseCorruptionResult };

/**
 * Hook for tracking database corruption state.
 *
 * Subscribes to corruption events from the binary editor storage layer
 * and provides the current corruption state to the UI.
 *
 * @returns Current database corruption state
 */
export function useDatabaseCorruption(): UseDatabaseCorruptionResult {
  return useDatabaseCorruptionBase({
    onDatabaseCorruption,
    getDatabaseCorruptionState,
  });
}
