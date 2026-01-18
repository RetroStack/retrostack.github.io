/**
 * Character Editor - Database Corruption State Hook
 *
 * Thin wrapper around the shared useDatabaseCorruption hook with
 * character editor-specific storage handlers.
 *
 * @module hooks/character-editor/useDatabaseCorruption
 */
"use client";

import {
  useDatabaseCorruption as useDatabaseCorruptionBase,
  type UseDatabaseCorruptionResult,
} from "@/core/hooks/useDatabaseCorruption";
import { onDatabaseCorruption, getDatabaseCorruptionState } from "@/tools/character-editor/lib/storage/storage";

export type { UseDatabaseCorruptionResult };

/**
 * Hook for tracking database corruption state.
 *
 * Subscribes to corruption events from the character editor storage layer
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
