/**
 * The question an editor asks before Back leaves a document with unsaved
 * changes.
 *
 * Both editor headers use it. It lived in the large-screen header alone, so
 * below 1024px - where the small header is the only way out - Back left
 * without asking.
 */
"use client";

import { useCallback, useState } from "react";

export interface UnsavedBackGuardOptions {
  /** Whether the document has unsaved changes */
  isDirty?: boolean;
  /** Whether to ask at all. Defaults to true. */
  showUnsavedWarning?: boolean;
  /** The question's title. Defaults to "Unsaved Changes". */
  unsavedWarningTitle?: string;
  /** The question's text. Defaults to a warning that the changes will be lost. */
  unsavedWarningMessage?: string;
  /** Called when the user chooses to leave, before leaving */
  onUnsavedConfirm?: () => void;
  /** What Back does once nothing stands in its way */
  leave: () => void;
}

export interface UnsavedBackGuard {
  /** For the Back button: asks first when there is something to lose */
  handleBack: () => void;
  /** Spread into a ConfirmDialog */
  dialogProps: {
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
    variant: "danger";
    onConfirm: () => void;
    onCancel: () => void;
  };
}

export function useUnsavedBackGuard({
  isDirty = false,
  showUnsavedWarning = true,
  unsavedWarningTitle = "Unsaved Changes",
  unsavedWarningMessage = "You have unsaved changes. Are you sure you want to leave? Your changes will be lost.",
  onUnsavedConfirm,
  leave,
}: UnsavedBackGuardOptions): UnsavedBackGuard {
  const [asking, setAsking] = useState(false);

  const handleBack = useCallback(() => {
    if (isDirty && showUnsavedWarning) setAsking(true);
    else leave();
  }, [isDirty, showUnsavedWarning, leave]);

  const onConfirm = useCallback(() => {
    setAsking(false);
    onUnsavedConfirm?.();
    leave();
  }, [onUnsavedConfirm, leave]);

  const onCancel = useCallback(() => setAsking(false), []);

  return {
    handleBack,
    dialogProps: {
      isOpen: asking,
      title: unsavedWarningTitle,
      message: unsavedWarningMessage,
      confirmLabel: "Leave",
      cancelLabel: "Stay",
      variant: "danger",
      onConfirm,
      onCancel,
    },
  };
}
