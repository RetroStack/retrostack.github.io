/**
 * The prompt an editor shows when a previous session left unsaved changes.
 *
 * The autosave slot it asks about is the only copy of that work, so the two
 * answers are explicit buttons and nothing else. Escape and a click on the
 * backdrop do nothing: either would have to mean "discard", and autosave keeps
 * writing while the document is dirty, so merely hiding the prompt would let
 * the next tick overwrite the copy just the same.
 *
 * @module core/components/dialogs/RecoverChangesDialog
 */
"use client";

import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { formatTimestamp } from "@/core/lib/utils/formatting";

export interface RecoverChangesDialogProps {
  isOpen: boolean;
  /** What was found, in the editor's own words. */
  message: string;
  /** When the copy was written: the time of the last edit it holds. */
  lastEdited?: number | null;
  onRecover: () => void;
  /** Deletes the copy. Called by the Discard button only. */
  onDiscard: () => void;
}

const stayOpen = () => {};

export function RecoverChangesDialog({ isOpen, message, lastEdited, onRecover, onDiscard }: RecoverChangesDialogProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title="Recover Unsaved Changes?"
      message={`${message} Discard deletes them for good.`}
      details={lastEdited != null ? `Last edited: ${formatTimestamp(lastEdited)}` : undefined}
      confirmLabel="Recover"
      cancelLabel="Discard"
      variant="info"
      onConfirm={onRecover}
      onCancel={onDiscard}
      onDismiss={stayOpen}
    />
  );
}
