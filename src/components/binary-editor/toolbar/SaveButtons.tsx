/**
 * Binary Editor - Save Buttons
 *
 * Toolbar buttons for save operations.
 * Features:
 * - Save button (saves to current document)
 * - Save As dropdown (save as, export)
 * - Dirty indicator
 *
 * @module components/binary-editor/toolbar/SaveButtons
 */
"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Button } from "@/components/ui/Button";

export interface SaveButtonsProps {
  /** Whether document has unsaved changes */
  isDirty?: boolean;
  /** Whether save is in progress */
  isSaving?: boolean;
  /** Whether this is a new document (never saved) */
  isNew?: boolean;
  /** Callback when save is clicked */
  onSave?: () => void;
  /** Callback when save as is clicked */
  onSaveAs?: () => void;
  /** Callback when export is clicked */
  onExport?: () => void;
}

/**
 * Save and export buttons for the toolbar
 */
export function SaveButtons({
  isDirty = false,
  isSaving = false,
  isNew = false,
  onSave,
  onSaveAs,
  onExport,
}: SaveButtonsProps) {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };

    if (showDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [showDropdown]);

  // Handle save click
  const handleSave = useCallback(() => {
    if (isNew && onSaveAs) {
      // New document - open Save As
      onSaveAs();
    } else if (onSave) {
      onSave();
    }
  }, [isNew, onSave, onSaveAs]);

  // Handle save as click
  const handleSaveAs = useCallback(() => {
    setShowDropdown(false);
    onSaveAs?.();
  }, [onSaveAs]);

  // Handle export click
  const handleExport = useCallback(() => {
    setShowDropdown(false);
    onExport?.();
  }, [onExport]);

  return (
    <div className="flex items-center gap-1">
      {/* Dirty indicator */}
      {isDirty && (
        <div className="flex items-center gap-1.5 mr-2" title="Unsaved changes">
          <div className="w-2 h-2 rounded-full bg-retro-pink animate-pulse" />
          <span className="text-xs text-retro-pink">Unsaved</span>
        </div>
      )}

      {/* Save button */}
      <Button
        variant="cyan"
        onClick={handleSave}
        disabled={isSaving || (!isDirty && !isNew)}
        title={isNew ? "Save As (new document)" : isDirty ? "Save changes" : "No changes to save"}
      >
        {isSaving ? (
          <>
            <svg
              className="w-4 h-4 mr-1.5 animate-spin"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Saving...
          </>
        ) : (
          <>
            <svg
              className="w-4 h-4 mr-1.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
              />
            </svg>
            Save
          </>
        )}
      </Button>

      {/* Dropdown for Save As / Export */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className="p-2 rounded border border-retro-cyan/50 text-retro-cyan hover:bg-retro-cyan/10 transition-colors"
          title="More save options"
        >
          <svg
            className={`w-4 h-4 transition-transform ${showDropdown ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showDropdown && (
          <div className="absolute right-0 top-full mt-1 py-1 bg-retro-navy border border-retro-grid/50 rounded shadow-lg z-50 min-w-[150px]">
            <button
              onClick={handleSaveAs}
              className="w-full px-3 py-2 text-left text-sm text-gray-300 hover:bg-retro-grid/20 hover:text-white transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
                />
              </svg>
              Save As...
            </button>
            <div className="h-px bg-retro-grid/30 my-1" />
            <button
              onClick={handleExport}
              className="w-full px-3 py-2 text-left text-sm text-gray-300 hover:bg-retro-grid/20 hover:text-white transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              Export...
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
