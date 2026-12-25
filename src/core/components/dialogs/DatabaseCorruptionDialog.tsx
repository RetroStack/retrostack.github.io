/**
 * Database Corruption Dialog
 *
 * Shown when a storage operation fails in a way that suggests the local
 * database is damaged. It offers two exits: reloading, which deletes nothing
 * and is enough when the cause was a second tab or an interrupted update, and
 * the tool's reset, which deletes what the tool's configuration says it does.
 *
 * This is a shared component used by ToolPageWrapper for all tool pages.
 *
 * @module core/components/dialogs/DatabaseCorruptionDialog
 */
"use client";

import { createLogger } from "@/core/lib/log";
import { useState } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";

const log = createLogger("storage");

export interface DatabaseCorruptionDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Error message describing the corruption (optional) */
  errorMessage?: string;
  /** Function to call when reset is requested */
  onReset: () => Promise<void>;
  /** What the reset deletes, one line each, from the tool's configuration. */
  resetEffects: readonly string[];
  /** Injected so tests can observe it; production reloads the page. */
  onReload?: () => void;
}

const stayOpen = () => {};

export function DatabaseCorruptionDialog({
  isOpen,
  errorMessage,
  onReset,
  resetEffects,
  onReload = () => window.location.reload(),
}: DatabaseCorruptionDialogProps) {
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const handleReset = async () => {
    setIsResetting(true);
    setResetError(null);
    try {
      await onReset();
      // onReset should reload the page, so we won't reach here
    } catch (error) {
      log.error("the reset from the corruption dialog did not finish:", error);
      setResetError(
        error instanceof Error && error.message
          ? error.message
          : "Close other RetroStack tabs and try again.",
      );
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <ConfirmDialog
      isOpen={isOpen}
      title="Database Error Detected"
      message="The local database could not be read. A second open tab or an interrupted update can cause this, and so can a damaged database."
      details={
        <div className="space-y-3">
          {errorMessage && (
            <p className="text-status-error font-mono text-xs break-all">
              Error: {errorMessage}
            </p>
          )}
          <p>Reload the page first. It deletes nothing, and it is often enough.</p>
          <p>If this comes back, resetting the database will:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            {resetEffects.map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
            <li>Reload the page to reinitialize the database</li>
          </ul>
          <p className="text-retro-amber">
            What a reset deletes cannot be brought back. If it still opens, download what you need from{" "}
            <Link href="/tools/files/" className="underline">
              Files
            </Link>{" "}
            first.
          </p>
          <p className="text-xs text-gray-400">
            If the database is too damaged to repair in place, all RetroStack data stored in this browser is removed instead.
          </p>
          {resetError && (
            <p role="alert" className="text-status-error">
              The reset did not finish: {resetError}
            </p>
          )}
        </div>
      }
      confirmLabel={isResetting ? "Resetting..." : resetError ? "Try Again" : "Reset Database"}
      cancelLabel="Reload Page"
      variant="danger"
      onConfirm={handleReset}
      onCancel={onReload}
      onDismiss={stayOpen}
    />
  );
}
