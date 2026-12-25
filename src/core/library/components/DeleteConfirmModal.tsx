/**
 * Delete Confirmation Modal
 *
 * Wrapper around ConfirmDialog for consistent delete confirmation UX
 * across library pages.
 *
 * @module core/library/components/DeleteConfirmModal
 */

import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { plainQuote } from "@/core/agent/lib/confirmText";
import { deleteItemsQuestion } from "@/core/library/lib/messages";

export interface DeleteConfirmModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Name of the item being deleted: the title and the message give it */
  itemName: string;
  /** Label for the item type (e.g., "character set", "document") */
  itemLabel?: string;
  /** Called when user confirms deletion */
  onConfirm: () => void;
  /** Called when user cancels or closes */
  onCancel: () => void;
}

/**
 * Delete confirmation modal for single items. It asks what an agent's
 * deletion asks, in the same words (`deleteItemsQuestion`).
 *
 * @example
 * ```tsx
 * <DeleteConfirmModal
 *   isOpen={!!deleteId}
 *   itemName={setToDelete?.metadata.name ?? ""}
 *   itemLabel="character set"
 *   onConfirm={handleDelete}
 *   onCancel={() => setDeleteId(null)}
 * />
 * ```
 */
export function DeleteConfirmModal({
  isOpen,
  itemName,
  itemLabel = "item",
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  const question = deleteItemsQuestion([itemName], `${itemLabel}s`, plainQuote);
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={question.title}
      message={question.message}
      confirmLabel={question.confirmLabel}
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      onCancel={onCancel}
      variant="danger"
    />
  );
}

export interface DeleteMultipleConfirmModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Names of the items being deleted: counted in the title, given in the message */
  itemNames: readonly string[];
  /** Label for the item type (e.g., "character set", "document") */
  itemLabel?: string;
  /** Called when user confirms deletion */
  onConfirm: () => void;
  /** Called when user cancels or closes */
  onCancel: () => void;
}

/**
 * Delete confirmation modal for multiple items
 *
 * @example
 * ```tsx
 * <DeleteMultipleConfirmModal
 *   isOpen={deleteMultipleIds.length > 0}
 *   itemNames={namesOf(deleteMultipleIds)}
 *   itemLabel="character set"
 *   onConfirm={handleDeleteMultiple}
 *   onCancel={() => setDeleteMultipleIds([])}
 * />
 * ```
 */
export function DeleteMultipleConfirmModal({
  isOpen,
  itemNames,
  itemLabel = "item",
  onConfirm,
  onCancel,
}: DeleteMultipleConfirmModalProps) {
  const question = deleteItemsQuestion(itemNames, `${itemLabel}s`, plainQuote);

  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={question.title}
      message={question.message}
      confirmLabel={question.confirmLabel}
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      onCancel={onCancel}
      variant="danger"
    />
  );
}
