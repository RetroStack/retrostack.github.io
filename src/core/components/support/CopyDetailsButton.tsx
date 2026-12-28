/**
 * Copy Details
 *
 * Puts what a bug report needs on the clipboard: the build, the page, the
 * browser, how the storage stands, and the failure where there is one. A page
 * that fails in production shows no stack, and nothing on it said which build
 * it was, so a report was written from memory.
 *
 * It says what happened to the copy, in words and not on the button alone.
 *
 * @module core/components/support/CopyDetailsButton
 */
"use client";

import { Button } from "@/core/components/Button";
import { gatherDiagnostics } from "@/core/components/support/gatherDiagnostics";
import { useCopyFeedback } from "@/core/hooks/useCopyFeedback";
import { formatDiagnostics } from "@/core/lib/support/diagnostics";

export interface CopyDetailsButtonProps {
  /** What failed, where this stands on a failure's screen */
  error?: unknown;
  className?: string;
}

export function CopyDetailsButton({ error, className = "" }: CopyDetailsButtonProps) {
  const { state, message, copy } = useCopyFeedback();

  return (
    <div className={className}>
      <Button variant="ghost" size="sm" onClick={async () => void copy(formatDiagnostics(await gatherDiagnostics(error)))}>
        {state === "copied" ? "Copied" : state === "failed" ? "Copy Failed" : "Copy Details"}
      </Button>
      <p role="status" className="mt-1 text-xs text-text-muted">
        {state === "copied" ? "The details are on the clipboard. Paste them into your report." : state === "failed" ? `Nothing was copied. ${message ?? ""}` : ""}
      </p>
    </div>
  );
}
