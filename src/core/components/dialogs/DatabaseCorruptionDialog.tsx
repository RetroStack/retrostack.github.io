/**
 * Database Corruption Dialog
 *
 * Displayed when IndexedDB corruption is detected during database operations.
 * Provides a way for users to reset the database and recover from corruption.
 *
 * This is a shared component used by ToolPageWrapper for all tool pages.
 *
 * @module core/components/dialogs/DatabaseCorruptionDialog
 */
"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";

export interface DatabaseCorruptionDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Error message describing the corruption (optional) */
  errorMessage?: string;
  /** Function to call when reset is requested */
  onReset: () => Promise<void>;
  /** What the tool stores, plural, for the warning message (e.g. "character sets") */
  itemNoun: string;
}

/**
 * Dialog shown when database corruption is detected.
 * Allows users to reset the database to recover from corruption.
 */
export function DatabaseCorruptionDialog({
  isOpen,
  errorMessage,
  onReset,
  itemNoun,
}: DatabaseCorruptionDialogProps) {
  const [isResetting, setIsResetting] = useState(false);

  const handleReset = async () => {
    setIsResetting(true);
    try {
      await onReset();
      // onReset should reload the page, so we won't reach here
    } catch (error) {
      console.error("Failed to reset database:", error);
      setIsResetting(false);
    }
  };

  // There is no alternative to resetting: the cancel button is hidden, and
  // Escape / the backdrop keep the dialog up rather than pretending to retry.
  const handleCancel = () => {};

  return (
    <ConfirmDialog
      isOpen={isOpen}
      title="Database Error Detected"
      message="The local database appears to be corrupted and cannot be read. This can happen due to browser issues or incomplete updates."
      details={
        <div className="space-y-3">
          {errorMessage && (
            <p className="text-red-400/80 font-mono text-xs break-all">
              Error: {errorMessage}
            </p>
          )}
          <p>To recover, the database needs to be reset. This will:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Delete all locally stored {itemNoun}</li>
            <li>Reload the page to reinitialize the database</li>
            <li>Restore built-in items automatically</li>
          </ul>
          <p className="text-retro-amber">
            Any custom {itemNoun} you created will be lost. Consider exporting important work before this happens.
          </p>
          <p className="text-xs text-gray-400">
            If the database is too damaged to repair in place, all RetroStack data stored in this browser is removed instead.
          </p>
        </div>
      }
      confirmLabel={isResetting ? "Resetting..." : "Reset Database"}
      hideCancel
      variant="danger"
      onConfirm={handleReset}
      onCancel={handleCancel}
    />
  );
}
