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
import { Button } from "@/core/components/Button";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { CopyDetailsButton } from "@/core/components/support/CopyDetailsButton";
import { errorMessage as reasonOf } from "@/core/lib/errors";
import { formatCount } from "@/core/lib/utils/formatting";
import { EVERYTHING_ARCHIVE_NAME } from "@/core/vfs/lib/archive";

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
  /**
   * Saves everything in Files as one archive and resolves with how many files
   * that was. Given for a reset that deletes the files; the dialog then offers
   * it, since "download what you need first" is a lot to do one file at a time.
   */
  onDownloadFiles?: () => Promise<number>;
  /** Injected so tests can observe it; production reloads the page. */
  onReload?: () => void;
}

const stayOpen = () => {};

export function DatabaseCorruptionDialog({
  isOpen,
  errorMessage,
  onReset,
  resetEffects,
  onDownloadFiles,
  onReload = () => window.location.reload(),
}: DatabaseCorruptionDialogProps) {
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [download, setDownload] = useState<{ state: "idle" | "busy" } | { state: "done"; files: number } | { state: "failed"; reason: string }>({ state: "idle" });

  const handleDownload = async () => {
    if (!onDownloadFiles || download.state === "busy") return;
    setDownload({ state: "busy" });
    try {
      setDownload({ state: "done", files: await onDownloadFiles() });
    } catch (error) {
      log.error("everything in Files could not be downloaded from the corruption dialog:", error);
      setDownload({ state: "failed", reason: reasonOf(error, "the file store did not open.") });
    }
  };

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
          {onDownloadFiles && (
            <div className="space-y-2">
              <Button variant="cyan" size="sm" onClick={handleDownload} disabled={download.state === "busy"}>
                {download.state === "busy" ? "Downloading..." : "Download Everything in Files"}
              </Button>
              {download.state === "done" && (
                <p role="status" className="text-status-ok">
                  Downloaded {formatCount(download.files, "file")} as &quot;{EVERYTHING_ARCHIVE_NAME}&quot;.
                </p>
              )}
              {download.state === "failed" && (
                <p role="alert" className="text-status-error">
                  The files could not be read, so nothing was downloaded: {download.reason}
                </p>
              )}
            </div>
          )}
          <p className="text-xs text-gray-400">
            If the database is too damaged to repair in place, all RetroStack data stored in this browser is removed instead.
          </p>
          {resetError && (
            <p role="alert" className="text-status-error">
              The reset did not finish: {resetError}
            </p>
          )}
          {/* For a report: the build, the browser and how the storage stands, with what it said. */}
          <CopyDetailsButton error={resetError ?? errorMessage} />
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
