/**
 * Confirmation Dialog Component
 *
 * Modal dialog for confirming destructive or important actions, built on
 * the core Modal, which gives it its backdrop, focus trap and Escape.
 * Provides cancel/confirm buttons with keyboard support (Escape to cancel).
 *
 * Variants:
 * - danger: Red - destructive actions (delete, discard)
 * - warning: Orange - potentially risky actions
 * - info: Cyan - informational confirmations
 *
 * The focus starts on Cancel for a danger and on the confirm button for the
 * others; `initialFocus` says otherwise.
 *
 * Works reliably across all platforms including iOS/iPad.
 *
 * @module components/ui/ConfirmDialog
 */
"use client";

import { useEffect, useId, useRef } from "react";
import { Modal, type ModalLayer } from "./Modal";

export interface ConfirmDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Dialog title */
  title: string;
  /** Dialog message/description */
  message: string;
  /** Optional additional details shown below the message */
  details?: React.ReactNode;
  /** Text for confirm button */
  confirmLabel?: string;
  /** Text for cancel button */
  cancelLabel?: string;
  /**
   * A third choice, between cancel and confirm: "Don't Save" beside "Save".
   * Shown when both the label and the handler are given.
   */
  secondaryLabel?: string;
  /** Called when the user takes the third choice */
  onSecondary?: () => void;
  /**
   * Omit the cancel button. For dialogs that offer no alternative to
   * confirming (Escape and the backdrop still call onCancel, which such a
   * dialog keeps as a no-op).
   */
  hideCancel?: boolean;
  /** Variant affects confirm button styling */
  variant?: "danger" | "warning" | "info";
  /**
   * Which button has the focus as the dialog opens. Defaults to Cancel for a
   * "danger", so that Enter on a dialog that has only just appeared destroys
   * nothing, and to the confirm button otherwise.
   */
  initialFocus?: "confirm" | "cancel";
  /** Called when user confirms */
  onConfirm: () => void;
  /**
   * The confirmed action is running: the confirm button cannot be pressed
   * again, and reads `busyLabel` where one is given. Cancel stays available.
   */
  isLoading?: boolean;
  /** What the confirm button reads while `isLoading`: "Deleting..." */
  busyLabel?: string;
  /** Called when user cancels or closes */
  onCancel: () => void;
  /**
   * Called for Escape and a click on the backdrop, in place of onCancel. For a
   * dialog whose cancel button does something that must be chosen on purpose -
   * "Discard" - so that leaving the dialog cannot mean the same thing.
   */
  onDismiss?: () => void;
  /**
   * Which overlays the dialog covers, as Modal's `layer`. Defaults to "page".
   * "above-overlays" is for a question asked from inside another overlay -
   * the IDE's own modals sit at z-[1000] - which would otherwise open under it.
   */
  layer?: ModalLayer;
}

const variantStyles = {
  // The status colours, which each theme sets. The raw shades had no light values: red-400 as text measured 2.6:1 there.
  danger: "bg-status-error/15 border-status-error text-status-error hover:bg-status-error/25",
  warning: "bg-status-warn/15 border-status-warn text-status-warn hover:bg-status-warn/25",
  info: "bg-retro-cyan/20 border-retro-cyan text-retro-cyan hover:bg-retro-cyan/30",
};

/**
 * Reusable confirmation dialog component.
 * Works reliably on all platforms including iOS/iPad.
 */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  details,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  secondaryLabel,
  onSecondary,
  hideCancel = false,
  variant = "info",
  initialFocus = variant === "danger" ? "cancel" : "confirm",
  onConfirm,
  isLoading = false,
  busyLabel,
  onCancel,
  onDismiss = onCancel,
  layer = "page",
}: ConfirmDialogProps) {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  // A dialog with no Cancel has only its confirm button to start on.
  const focusRef = initialFocus === "cancel" && !hideCancel ? cancelButtonRef : confirmButtonRef;
  // Per dialog: two on one page used to share one pair of ids, and the second was named by the first's title.
  const titleId = useId();
  const messageId = useId();

  // Focus the starting button as the dialog opens, without waiting for the frame the focus trap waits for
  useEffect(() => {
    if (isOpen) focusRef.current?.focus();
  }, [isOpen, focusRef]);

  const threeChoices = Boolean(secondaryLabel && onSecondary);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onDismiss}
      size="md"
      className="p-6"
      role="alertdialog"
      // Asked from inside other dialogs, some of which listen on the document for Escape themselves
      ownsEscape
      ariaLabelledBy={titleId}
      ariaDescribedBy={messageId}
      initialFocusRef={focusRef}
      layer={layer}
    >
      <h2 id={titleId} className="text-lg font-medium text-white mb-2">
        {title}
      </h2>
      <p id={messageId} className="text-sm text-gray-400 mb-4">
        {message}
      </p>
      {details && <div className="text-xs text-gray-400 mb-6">{details}</div>}
      {/* Three labels do not fit one row at every width, so that row may wrap; each label stays on one line */}
      <div className={`flex gap-3 ${threeChoices ? "flex-wrap whitespace-nowrap" : ""} ${!details ? "mt-2" : ""}`}>
        {!hideCancel && (
          <button
            ref={cancelButtonRef}
            onClick={onCancel}
            className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
          >
            {cancelLabel}
          </button>
        )}
        {threeChoices && (
          <button
            onClick={onSecondary}
            className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
          >
            {secondaryLabel}
          </button>
        )}
        <button
          ref={confirmButtonRef}
          onClick={onConfirm}
          disabled={isLoading}
          className={`flex-1 px-4 py-2 text-sm border rounded transition-colors disabled:opacity-50 ${variantStyles[variant]}`}
        >
          {isLoading && busyLabel ? busyLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
