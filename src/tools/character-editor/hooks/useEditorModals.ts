/**
 * Character Editor Modal Management Hook
 *
 * Type-safe wrapper around useModalManager for the character editor.
 * Provides a cleaner API for managing all modal states in the edit view.
 *
 * @module tools/character-editor/hooks/useEditorModals
 *
 * @example
 * const modals = useEditorModals();
 * modals.open("shortcuts-help");
 * modals.isOpen("shortcuts-help"); // true
 * modals.close("shortcuts-help");
 */
"use client";

import { useModalManager, type UseModalManagerResult } from "@/core/hooks/useModalManager";
import type { CharacterEditorModal } from "@/tools/character-editor/lib/modals";

/**
 * Hook for managing character editor modal states.
 *
 * Replaces 20+ individual useState calls with a single, type-safe manager.
 * Only one modal can be open at a time (opening a new one closes the current one).
 *
 * @example
 * ```tsx
 * const modals = useEditorModals();
 *
 * // Open a modal
 * modals.open("shortcuts-help");
 *
 * // Check if open
 * modals.isOpen("shortcuts-help"); // true
 *
 * // Use in JSX
 * <KeyboardShortcutsHelp
 *   isOpen={modals.isOpen("shortcuts-help")}
 *   onClose={() => modals.close("shortcuts-help")}
 * />
 * ```
 */
export function useEditorModals(): UseModalManagerResult<CharacterEditorModal> {
  return useModalManager<CharacterEditorModal>();
}
