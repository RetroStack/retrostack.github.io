/**
 * Tell the user, once, that auto-save has stopped working.
 *
 * Auto-save runs unattended and retries on a timer. A failure only ever
 * reached the console, so an editor with a full store went on looking as if
 * work were being kept. One toast per run of failures: when it starts
 * failing, and again only if it fails after having worked in between.
 */
"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/core/components/toast/useToast";

export function useAutoSaveFailureNotice(failed: boolean, message: string): void {
  const toast = useToast();
  const told = useRef(false);
  // Read when the failure starts, not followed: a reason reworded while it is
  // still failing is not a new failure.
  const latest = useRef({ toast, message });
  useEffect(() => {
    latest.current = { toast, message };
  });

  useEffect(() => {
    if (!failed) {
      told.current = false;
      return;
    }
    if (told.current) return;
    told.current = true;
    latest.current.toast.error(latest.current.message);
  }, [failed]);
}

/**
 * For the editors whose auto-save is a recovery copy in the browser's storage
 * (the document itself is saved by hand): what the toast says, and the
 * status bar's short form of it.
 */
export const RECOVERY_COPY_NOT_SAVED = {
  label: "Recovery copy not saved",
  detail: "The recovery copy of your changes could not be written - the browser's storage may be full. Save now to keep them.",
} as const;
