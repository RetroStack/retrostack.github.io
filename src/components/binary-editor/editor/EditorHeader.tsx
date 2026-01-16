/**
 * Binary Editor Header Component
 *
 * Consolidated header bar for the binary ROM editor containing:
 * - Back button to return to library
 * - Document name with dirty indicator
 * - File size info
 * - Display mode selector (hex/decimal/binary/octal)
 * - Quick actions (save, share, help)
 *
 * @module components/binary-editor/editor/EditorHeader
 */
"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";
import type { DisplaySettings, DisplayMode } from "@/lib/binary-editor/types";

export interface EditorHeaderProps {
  /** Document name */
  documentName: string;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Document file size in bytes */
  fileSize: number;
  /** Whether the document is read-only (built-in) */
  isReadOnly?: boolean;
  /** Current display settings */
  displaySettings: DisplaySettings;
  /** Callback when display mode changes */
  onDisplayModeChange?: (mode: DisplayMode) => void;
  /** Additional CSS classes */
  className?: string;
}

const DISPLAY_MODES: { value: DisplayMode; label: string; shortLabel: string }[] = [
  { value: "hex", label: "Hexadecimal", shortLabel: "Hex" },
  { value: "decimal", label: "Decimal", shortLabel: "Dec" },
  { value: "binary", label: "Binary", shortLabel: "Bin" },
  { value: "octal", label: "Octal", shortLabel: "Oct" },
];

/**
 * Consolidated header bar for the binary ROM editor
 */
export function EditorHeader({
  documentName,
  isDirty,
  fileSize,
  isReadOnly = false,
  displaySettings,
  onDisplayModeChange,
  className = "",
}: EditorHeaderProps) {
  const router = useRouter();
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  // Handle back navigation with unsaved changes check
  const handleBack = useCallback(() => {
    if (isDirty) {
      setShowUnsavedDialog(true);
    } else {
      router.push("/tools/binary-rom-editor");
    }
  }, [isDirty, router]);

  const handleConfirmLeave = useCallback(() => {
    setShowUnsavedDialog(false);
    router.push("/tools/binary-rom-editor");
  }, [router]);

  return (
    <>
      <div
        data-testid="editor-header"
        className={`flex items-center gap-4 px-4 py-2 bg-retro-navy/50 border-b border-retro-grid/50 ${className}`}
      >
        {/* Back button */}
        <button
          onClick={handleBack}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-retro-cyan transition-colors whitespace-nowrap"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="hidden sm:inline">Back</span>
        </button>

        {/* Divider */}
        <div className="w-px h-4 bg-retro-grid/50" />

        {/* Document name with read-only/dirty indicator */}
        <div className="flex items-center gap-2 text-sm text-gray-300 min-w-0">
          <span className="truncate max-w-[150px] sm:max-w-[250px]" title={documentName}>
            {documentName}
          </span>
          {isReadOnly && (
            <span
              className="flex-shrink-0 text-xs px-2 py-0.5 rounded bg-retro-amber/20 text-retro-amber border border-retro-amber/30"
              title="This document is read-only"
            >
              Read-only
            </span>
          )}
          {isDirty && (
            <span className="flex items-center gap-1.5 flex-shrink-0" title="Unsaved changes">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-retro-pink opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-retro-pink" />
              </span>
              <span className="hidden sm:inline text-xs text-retro-pink font-medium">Unsaved</span>
            </span>
          )}
        </div>

        {/* Divider */}
        <div className="w-px h-4 bg-retro-grid/50 hidden sm:block" />

        {/* File size */}
        <div className="hidden sm:flex items-center gap-2 text-sm text-gray-400">
          <span className="whitespace-nowrap">
            <span className="text-retro-cyan">{formatFileSize(fileSize)}</span>
            <span className="text-gray-500 ml-1">({fileSize.toLocaleString()} bytes)</span>
          </span>
        </div>

        {/* Flexible spacer */}
        <div className="flex-1" />

        {/* Display mode selector */}
        {onDisplayModeChange && (
          <div className="flex items-center gap-1 bg-retro-dark/30 rounded p-0.5">
            {DISPLAY_MODES.map((mode) => (
              <button
                key={mode.value}
                onClick={() => onDisplayModeChange(mode.value)}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  displaySettings.mode === mode.value
                    ? "bg-retro-cyan/20 text-retro-cyan"
                    : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
                }`}
                title={mode.label}
              >
                <span className="hidden sm:inline">{mode.shortLabel}</span>
                <span className="sm:hidden">{mode.shortLabel.charAt(0)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Unsaved changes confirmation dialog */}
      <ConfirmDialog
        isOpen={showUnsavedDialog}
        title="Unsaved Changes"
        message="You have unsaved changes. Are you sure you want to leave? Your changes will be lost."
        confirmLabel="Leave"
        cancelLabel="Stay"
        onConfirm={handleConfirmLeave}
        onCancel={() => setShowUnsavedDialog(false)}
        variant="warning"
      />
    </>
  );
}
