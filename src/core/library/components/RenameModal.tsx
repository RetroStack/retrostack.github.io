/**
 * Rename Modal
 *
 * Shared rename modal component for library items.
 * Provides consistent UX for renaming across tools.
 *
 * A core Modal, for its role, its focus trap and Escape, with the markup it
 * always had inside.
 *
 * @module core/library/components/RenameModal
 */
"use client";

import { useCallback, useId, useRef } from "react";
import { Modal } from "@/core/components/Modal";
import { isImeComposing } from "@/core/lib/utils/composition";

export interface RenameModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Current name value in the input */
  currentName: string;
  /** Label for the item type (e.g., "Character Set", "Document") */
  itemLabel?: string;
  /** Whether a rename operation is in progress */
  isLoading?: boolean;
  /** Called when the name input changes */
  onNameChange: (name: string) => void;
  /** Called when rename is confirmed */
  onRename: () => void;
  /** Called when modal is closed/cancelled */
  onClose: () => void;
}

/**
 * Rename modal for library items
 *
 * Features:
 * - Auto-focuses input on open
 * - Enter to confirm, Escape to cancel
 * - Loading state with disabled controls
 * - Validates that name is not empty
 *
 * @example
 * ```tsx
 * <RenameModal
 *   isOpen={!!pageState.renameId}
 *   currentName={pageState.renameName}
 *   itemLabel="Character Set"
 *   isLoading={pageState.isRenaming}
 *   onNameChange={pageState.setRenameName}
 *   onRename={async () => {
 *     pageState.setIsRenaming(true);
 *     await rename(pageState.renameId, pageState.renameName);
 *     pageState.completeRename();
 *   }}
 *   onClose={pageState.cancelRename}
 * />
 * ```
 */
export function RenameModal({
  isOpen,
  currentName,
  itemLabel = "Item",
  isLoading = false,
  onNameChange,
  onRename,
  onClose,
}: RenameModalProps) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // Enter renames. Escape is the Modal's, from the field as from anywhere else in the dialog.
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (isImeComposing(e)) return;
      if (e.key === "Enter" && currentName.trim()) {
        onRename();
      }
    },
    [currentName, onRename],
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" className="p-6" ariaLabelledBy={titleId} initialFocusRef={inputRef}>
      <h2 id={titleId} className="text-lg font-semibold text-gray-200 mb-4">
        Rename {itemLabel}
      </h2>

      <input
        ref={inputRef}
        type="text"
        aria-label="New name"
        value={currentName}
        onChange={(e) => onNameChange(e.target.value)}
        onKeyDown={handleKeyDown}
        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-gray-200 text-sm focus:outline-none focus:border-retro-cyan transition-colors"
        placeholder="Enter new name..."
        autoFocus
        disabled={isLoading}
      />

      <div className="flex justify-end gap-3 mt-4">
        <button
          onClick={onClose}
          className="px-4 py-2 text-sm text-gray-400 hover:text-gray-200 transition-colors"
          disabled={isLoading}
        >
          Cancel
        </button>
        <button
          onClick={onRename}
          className="px-4 py-2 text-sm bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors disabled:opacity-50"
          disabled={isLoading || !currentName.trim()}
        >
          {isLoading ? "Renaming..." : "Rename"}
        </button>
      </div>
    </Modal>
  );
}
