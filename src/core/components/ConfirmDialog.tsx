/**
 * Confirmation Dialog Component
 *
 * Modal dialog for confirming destructive or important actions.
 * Provides cancel/confirm buttons with keyboard support (Escape to cancel).
 *
 * Variants:
 * - danger: Red - destructive actions (delete, discard)
 * - warning: Orange - potentially risky actions
 * - info: Cyan - informational confirmations
 *
 * Works reliably across all platforms including iOS/iPad.
 *
 * @module components/ui/ConfirmDialog
 */
"use client";

import { useEffect, useRef } from "react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import { MODAL_LAYER_CLASSES, type ModalLayer } from "./Modal";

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
  /** Called when user confirms */
  onConfirm: () => void;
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
  onConfirm,
  onCancel,
  onDismiss = onCancel,
  layer = "page",
}: ConfirmDialogProps) {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  // Focus trap: keeps Tab navigation within the dialog
  const focusTrapRef = useFocusTrap<HTMLDivElement>({
    isActive: isOpen,
    restoreFocus: true,
    autoFocus: false, // We handle focus manually to confirm button
  });

  // Focus the confirm button when dialog opens
  useEffect(() => {
    if (isOpen && confirmButtonRef.current) {
      confirmButtonRef.current.focus();
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onDismiss();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  const threeChoices = Boolean(secondaryLabel && onSecondary);

  return (
    <div className={`fixed inset-0 ${MODAL_LAYER_CLASSES[layer]} flex items-center justify-center p-4`}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onDismiss} aria-hidden="true" />

      {/* Dialog with focus trap */}
      <div
        ref={focusTrapRef}
        className="relative w-full max-w-md bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl p-6"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
      >
        <h2 id="confirm-dialog-title" className="text-lg font-medium text-white mb-2">
          {title}
        </h2>
        <p id="confirm-dialog-message" className="text-sm text-gray-400 mb-4">
          {message}
        </p>
        {details && <div className="text-xs text-gray-400 mb-6">{details}</div>}
        {/* Three labels do not fit one row at every width, so that row may wrap; each label stays on one line */}
        <div className={`flex gap-3 ${threeChoices ? "flex-wrap whitespace-nowrap" : ""} ${!details ? "mt-2" : ""}`}>
          {!hideCancel && (
            <button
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
            className={`flex-1 px-4 py-2 text-sm border rounded transition-colors ${variantStyles[variant]}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
