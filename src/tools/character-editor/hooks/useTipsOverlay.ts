/**
 * Character Editor Tips Overlay Hook
 *
 * Thin wrapper around the shared useTipsOverlay hook with
 * character editor-specific storage key.
 *
 * @module hooks/character-editor/useTipsOverlay
 */
"use client";

import { useTipsOverlay as useTipsOverlayBase, type UseTipsOverlayResult } from "@/core/hooks/useTipsOverlay";
import { CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY } from "@/tools/character-editor/lib/storage/keys";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

export type { UseTipsOverlayResult };

export interface UseTipsOverlayOptions {
  /** Whether the feature is enabled */
  enabled?: boolean;
  /** Optional storage implementation for dependency injection (defaults to localStorage) */
  storage?: IKeyValueStorage;
}

/**
 * Hook for managing the Character Editor Tips & Tricks overlay
 *
 * @param options - Configuration including optional storage
 */
export function useTipsOverlay(options: UseTipsOverlayOptions = {}): UseTipsOverlayResult {
  return useTipsOverlayBase({
    storageKey: CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
    enabled: options.enabled,
    storage: options.storage,
  });
}
