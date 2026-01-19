/**
 * Editor Document Header Component
 *
 * A composable header bar for editor interfaces.
 * Features:
 * - Back navigation with unsaved changes warning
 * - Document name with dirty indicator
 * - Read-only badge for built-in/immutable documents
 * - Flexible slots for editor-specific content (info, viewport controls)
 *
 * Layout: [Back] | [DocumentName] [ReadOnly] [Dirty] | [InfoSlot] | <spacer> | [ViewportControlsSlot]
 *
 * @module core/editor/sections/EditorDocumentHeader
 */
"use client";

import { useCallback, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/core/components/icons/ArrowIcons";
import { DirtyIndicator } from "@/core/editor/components/DirtyIndicator";
import { ReadOnlyBadge } from "@/core/editor/components/ReadOnlyBadge";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";

export interface EditorDocumentHeaderProps {
  /** Document/item name to display */
  documentName: string;
  /** Whether the document has unsaved changes */
  isDirty: boolean;
  /** Whether the document is read-only */
  isReadOnly?: boolean;
  /** Read-only badge label override */
  readOnlyLabel?: string;
  /** Read-only tooltip override */
  readOnlyTooltip?: string;

  /** Navigation path when back is clicked */
  backPath?: string;
  /** Back button label (shown on lg+ screens) */
  backLabel?: string;
  /** Callback when back is clicked (alternative to backPath) */
  onBack?: () => void;

  /** Slot for editor-specific info (e.g., "Char 64/256") */
  infoSlot?: ReactNode;
  /** Slot for viewport controls (e.g., zoom, color presets) */
  viewportControlsSlot?: ReactNode;

  /** Whether to show unsaved changes warning when navigating away */
  showUnsavedWarning?: boolean;
  /** Custom unsaved warning title */
  unsavedWarningTitle?: string;
  /** Custom unsaved warning message */
  unsavedWarningMessage?: string;
  /** Callback when unsaved warning is confirmed (navigating away) */
  onUnsavedConfirm?: () => void;

  /** Additional CSS classes */
  className?: string;
}

/**
 * Composable header bar for editor pages
 * Provides consistent layout with flexible content slots
 */
export function EditorDocumentHeader({
  documentName,
  isDirty,
  isReadOnly = false,
  readOnlyLabel,
  readOnlyTooltip,
  backPath,
  backLabel = "Back",
  onBack,
  infoSlot,
  viewportControlsSlot,
  showUnsavedWarning = true,
  unsavedWarningTitle = "Unsaved Changes",
  unsavedWarningMessage = "You have unsaved changes. Are you sure you want to leave? Your changes will be lost.",
  onUnsavedConfirm,
  className = "",
}: EditorDocumentHeaderProps) {
  const router = useRouter();
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  const handleBackClick = useCallback(() => {
    // If dirty and warning enabled, show confirmation
    if (isDirty && showUnsavedWarning) {
      setShowUnsavedDialog(true);
      return;
    }

    // Otherwise navigate directly
    if (onBack) {
      onBack();
    } else if (backPath) {
      router.push(backPath);
    }
  }, [isDirty, showUnsavedWarning, onBack, backPath, router]);

  const handleConfirmLeave = useCallback(() => {
    setShowUnsavedDialog(false);
    onUnsavedConfirm?.();
    if (onBack) {
      onBack();
    } else if (backPath) {
      router.push(backPath);
    }
  }, [onBack, backPath, router, onUnsavedConfirm]);

  const handleCancelLeave = useCallback(() => {
    setShowUnsavedDialog(false);
  }, []);

  return (
    <>
      <div
        data-testid="editor-document-header"
        className={`flex items-center gap-4 px-4 py-2 bg-retro-navy/50 border-b border-retro-grid/50 ${className}`}
      >
        {/* Back button */}
        {(backPath || onBack) && (
          <button
            onClick={handleBackClick}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-retro-cyan transition-colors whitespace-nowrap"
            aria-label={`${backLabel}: Return to previous page`}
          >
            <ArrowLeftIcon className="w-3 h-3" />
            <span className="hidden lg:inline">{backLabel}</span>
          </button>
        )}

        {/* Document name with badges */}
        <div className="flex items-center gap-2 text-sm text-gray-300 min-w-0">
          <span
            className="hidden lg:inline truncate max-w-[200px]"
            title={documentName}
          >
            {documentName}
          </span>
          {isReadOnly && (
            <ReadOnlyBadge label={readOnlyLabel} tooltip={readOnlyTooltip} />
          )}
          <DirtyIndicator isDirty={isDirty} />
        </div>

        {/* Info slot divider and content */}
        {infoSlot && (
          <>
            <div className="w-px h-4 bg-retro-grid/50 hidden lg:block" />
            <div className="hidden lg:block">{infoSlot}</div>
          </>
        )}

        {/* Flexible spacer */}
        <div className="flex-1" />

        {/* Viewport controls slot */}
        {viewportControlsSlot && (
          <div className="flex items-center gap-2">{viewportControlsSlot}</div>
        )}
      </div>

      {/* Unsaved changes confirmation dialog */}
      <ConfirmDialog
        isOpen={showUnsavedDialog}
        onCancel={handleCancelLeave}
        onConfirm={handleConfirmLeave}
        title={unsavedWarningTitle}
        message={unsavedWarningMessage}
        confirmLabel="Leave"
        cancelLabel="Stay"
        variant="danger"
      />
    </>
  );
}
