/**
 * Delete Confirmation Modal
 *
 * Wrapper around ConfirmDialog for consistent delete confirmation UX
 * across library pages.
 *
 * @module core/library/components/DeleteConfirmModal
 */

import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { formatCount } from "@/core/lib/utils/formatting";

export interface DeleteConfirmModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Name of the item being deleted (displayed in message) */
  itemName: string;
  /** Label for the item type (e.g., "character set", "document") */
  itemLabel?: string;
  /** Called when user confirms deletion */
  onConfirm: () => void;
  /** Called when user cancels or closes */
  onCancel: () => void;
}

/**
 * Delete confirmation modal for single items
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
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={`Delete ${itemLabel.charAt(0).toUpperCase() + itemLabel.slice(1)}`}
      message={`Are you sure you want to delete "${itemName}"? This action cannot be undone.`}
      confirmLabel="Delete"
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
  /** Number of items being deleted */
  count: number;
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
 *   count={deleteMultipleIds.length}
 *   itemLabel="character set"
 *   onConfirm={handleDeleteMultiple}
 *   onCancel={() => setDeleteMultipleIds([])}
 * />
 * ```
 */
export function DeleteMultipleConfirmModal({
  isOpen,
  count,
  itemLabel = "item",
  onConfirm,
  onCancel,
}: DeleteMultipleConfirmModalProps) {
  const itemLabelFormatted = count === 1 ? itemLabel : `${itemLabel}s`;

  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={`Delete ${itemLabelFormatted.charAt(0).toUpperCase() + itemLabelFormatted.slice(1)}`}
      message={`Are you sure you want to delete ${formatCount(count, itemLabel)}? This action cannot be undone.`}
      confirmLabel={`Delete ${count}`}
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      onCancel={onCancel}
      variant="danger"
    />
  );
}
