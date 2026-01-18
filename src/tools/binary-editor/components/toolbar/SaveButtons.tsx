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
import { Button } from "@/core/components/Button";
import { SpinnerIcon, ChevronDownIcon } from "@/core/components/icons/UIIcons";
import { DownloadIcon, ExportIcon } from "@/core/components/icons/FileIcons";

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
            <SpinnerIcon className="w-4 h-4 mr-1.5 animate-spin" />
            Saving...
          </>
        ) : (
          <>
            <DownloadIcon className="w-4 h-4 mr-1.5" />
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
          <ChevronDownIcon className={`w-4 h-4 transition-transform ${showDropdown ? "rotate-180" : ""}`} />
        </button>

        {showDropdown && (
          <div className="absolute right-0 top-full mt-1 py-1 bg-retro-navy border border-retro-grid/50 rounded shadow-lg z-50 min-w-[150px]">
            <button
              onClick={handleSaveAs}
              className="w-full px-3 py-2 text-left text-sm text-gray-300 hover:bg-retro-grid/20 hover:text-white transition-colors flex items-center gap-2"
            >
              <DownloadIcon className="w-4 h-4" />
              Save As...
            </button>
            <div className="h-px bg-retro-grid/30 my-1" />
            <button
              onClick={handleExport}
              className="w-full px-3 py-2 text-left text-sm text-gray-300 hover:bg-retro-grid/20 hover:text-white transition-colors flex items-center gap-2"
            >
              <ExportIcon className="w-4 h-4" />
              Export...
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
