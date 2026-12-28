/**
 * Small Screen Editor Header Component
 *
 * A compact header variant optimized for small screens (< 1024px).
 * Displays essential document info in a space-efficient format.
 *
 * Features:
 * - Back navigation button
 * - Document name with truncation
 * - Dirty indicator for unsaved changes
 * - Read-only badge
 * - Touch-friendly tap targets
 *
 * Note: Actions are handled by the responsive toolbar, not this header.
 *
 * @module core/editor/sections/SmallScreenEditorHeader
 */
"use client";

import { useCallback, type ReactNode } from "react";

import { useRouter } from "next/navigation";
import { DirtyIndicator } from "@/core/editor/components/DirtyIndicator";
import { ReadOnlyBadge } from "@/core/editor/components/ReadOnlyBadge";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { useUnsavedBackGuard } from "@/core/editor/hooks/useUnsavedBackGuard";
import { ChevronLeftIcon } from "@/core/components/icons/NavigationIcons";

export interface SmallScreenEditorHeaderProps {
  /** Document name (truncated on small screens) */
  documentName: string;
  /** Whether document has unsaved changes */
  isDirty?: boolean;
  /** Whether document is read-only */
  isReadOnly?: boolean;
  /** Read-only badge label */
  readOnlyLabel?: string;
  /** Back navigation path */
  backPath?: string;
  /** Custom back handler (overrides backPath) */
  onBack?: () => void;
  /** Whether to ask before Back leaves unsaved changes. Defaults to true. */
  showUnsavedWarning?: boolean;
  /** The question's title */
  unsavedWarningTitle?: string;
  /** The question's text */
  unsavedWarningMessage?: string;
  /** Called when the user chooses to leave, before leaving */
  onUnsavedConfirm?: () => void;
  /**
   * Controls rendered at the trailing edge of the header.
   *
   * Small screens need these as much as large ones - the binary editor's
   * hex/dec/bin/oct selector is the only way to change how bytes are displayed,
   * and dropping it on a phone removes the capability rather than deferring it.
   */
  controlsSlot?: ReactNode;
  /** What to say of the thing being edited, on a row of its own under the name. */
  infoSlot?: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Compact header for small screen editor interfaces
 *
 * @example
 * ```tsx
 * <SmallScreenEditorHeader
 *   documentName="My Character Set"
 *   isDirty={editor.isDirty}
 *   onBack={handleBack}
 * />
 * ```
 */
export function SmallScreenEditorHeader({
  documentName,
  isDirty = false,
  isReadOnly = false,
  readOnlyLabel,
  backPath,
  onBack,
  showUnsavedWarning,
  unsavedWarningTitle,
  unsavedWarningMessage,
  onUnsavedConfirm,
  controlsSlot,
  infoSlot,
  className = "",
}: SmallScreenEditorHeaderProps) {
  const router = useRouter();

  const leave = useCallback(() => {
    if (onBack) {
      onBack();
    } else if (backPath) {
      router.push(backPath);
    } else {
      router.back();
    }
  }, [onBack, backPath, router]);

  // This header is the only way out of an editor on a small screen, so it
  // asks what the large one asks before leaving unsaved changes behind.
  const { handleBack: handleBackClick, dialogProps } = useUnsavedBackGuard({
    isDirty,
    showUnsavedWarning,
    unsavedWarningTitle,
    unsavedWarningMessage,
    onUnsavedConfirm,
    leave,
  });

  return (
    <>
    <header
      data-testid="small-screen-editor-header"
      className={`
        flex flex-wrap items-center gap-2
        px-2 py-2
        bg-retro-navy/95 backdrop-blur-sm
        border-b border-retro-grid/50
        ${className}
      `}
    >
      {/* Back button */}
      <button
        onClick={handleBackClick}
        className="
          w-10 h-10 flex items-center justify-center
          rounded-md text-gray-400 hover:text-white
          hover:bg-white/10 active:bg-white/20
          transition-colors touch-target touch-manipulation
        "
        aria-label="Go back"
      >
        <ChevronLeftIcon className="w-5 h-5" />
      </button>

      {/* Document name and status */}
      <div className="flex-1 min-w-0 flex items-center gap-2">
        <h1
          className="text-sm font-medium text-white truncate"
          title={documentName}
        >
          {documentName}
        </h1>

        {/* Dirty indicator */}
        {isDirty && !isReadOnly && (
          <DirtyIndicator isDirty={true} showLabel={false} />
        )}

        {/* Read-only badge */}
        {isReadOnly && (
          <ReadOnlyBadge
            label={readOnlyLabel}
            className="flex-shrink-0"
          />
        )}
      </div>

      {/* Wraps to its own full-width row when it will not fit beside the title.
          Previously this refused to shrink *and* could not wrap, so a wide
          controls slot overflowed the header: its contents drew over the
          document name and anything past the viewport was unreachable. */}
      {controlsSlot && <div className="flex min-w-0 flex-1 basis-auto items-center justify-end">{controlsSlot}</div>}

      {/* The full width, under the name: beside it there is no room on a phone. */}
      {infoSlot && <div className="flex basis-full min-w-0 items-center justify-center">{infoSlot}</div>}
    </header>
    <ConfirmDialog {...dialogProps} />
    </>
  );
}
