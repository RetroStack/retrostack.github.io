/**
 * Library Card Components
 *
 * Card components for displaying character sets in the library.
 * Components:
 * - LibraryCard: Full card with preview, metadata, and action menu
 * - LibraryCardCompact: Smaller selectable card for dialogs
 * - LibraryCardEmpty: Placeholder for adding new character sets
 *
 * Features:
 * - Character preview thumbnail
 * - Metadata display (name, manufacturer, system, chip)
 * - Overflow menu with edit, export, duplicate, delete actions
 * - Pin to top functionality
 * - Built-in badge for system presets
 *
 * @module components/character-editor/library/LibraryCard
 */
"use client";

import { useMemo, useState } from "react";
import { CharacterPreview } from "../character/CharacterPreview";
import { OverflowMenu } from "@/components/ui/OverflowMenu";
import { NotesPreviewModal } from "./NotesPreviewModal";
import { SerializedCharacterSet } from "@/lib/character-editor/types";
import { deserializeCharacterSet } from "@/lib/character-editor/import/binary";
import { formatSize } from "@/lib/character-editor/utils";
import { formatRelativeTime } from "@/lib/binary-editor/utils/formatting";
import { CheckmarkIcon, PinIcon, PinOutlineIcon, NotesIcon } from "@/components/ui/icons/StatusIcons";
import { DeleteIcon } from "@/components/ui/icons/ActionIcons";
import { UploadIcon } from "@/components/ui/icons/FileIcons";
import { PlusIcon } from "@/components/ui/icons/UIIcons";

export interface LibraryCardProps {
  /** Serialized character set data */
  characterSet: SerializedCharacterSet;
  /** Whether the card is selected (for multi-select) */
  isSelected?: boolean;
  /** Whether selection mode is active */
  selectionMode?: boolean;
  /** Callback when selection changes */
  onSelect?: (selected: boolean) => void;
  /** Callback when edit is clicked */
  onEdit?: () => void;
  /** Callback when export is clicked */
  onExport?: () => void;
  /** Callback when delete is clicked */
  onDelete?: () => void;
  /** Callback when duplicate is clicked */
  onDuplicate?: () => void;
  /** Callback when rename is clicked */
  onRename?: () => void;
  /** Callback when edit metadata is clicked */
  onEditMetadata?: () => void;
  /** Callback when pin is toggled */
  onTogglePinned?: () => void;
}

/**
 * Card component for displaying a character set in the library grid
 */
export function LibraryCard({
  characterSet,
  isSelected = false,
  selectionMode = false,
  onSelect,
  onEdit,
  onExport,
  onDelete,
  onDuplicate,
  onRename,
  onEditMetadata,
  onTogglePinned,
}: LibraryCardProps) {
  const { metadata, config } = characterSet;

  // Handle card click - only toggle selection in selection mode
  const handleCardClick = () => {
    if (selectionMode && onSelect) {
      onSelect(!isSelected);
    }
  };

  // Deserialize for preview
  const characters = useMemo(() => {
    try {
      const deserialized = deserializeCharacterSet(characterSet);
      return deserialized.characters;
    } catch {
      return [];
    }
  }, [characterSet]);

  const characterCount = characters.length;

  // Notes preview modal state
  const [showNotesPreview, setShowNotesPreview] = useState(false);

  // Format date with time for tooltip
  const formatDateWithTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  // Build menu items
  const menuItems = useMemo(() => {
    const items = [];

    if (onTogglePinned) {
      items.push({
        id: "pin",
        label: metadata.isPinned ? "Unpin" : "Pin to top",
        onClick: onTogglePinned,
      });
    }

    if (onEdit) {
      items.push({
        id: "edit",
        label: "Edit",
        onClick: onEdit,
      });
    }

    if (onRename && !metadata.isBuiltIn) {
      items.push({
        id: "rename",
        label: "Rename",
        onClick: onRename,
      });
    }

    if (onEditMetadata && !metadata.isBuiltIn) {
      items.push({
        id: "edit-metadata",
        label: "Edit Metadata",
        onClick: onEditMetadata,
      });
    }

    if (onExport) {
      items.push({
        id: "export",
        label: "Export",
        onClick: onExport,
      });
    }

    if (onDuplicate) {
      items.push({
        id: "duplicate",
        label: "Duplicate",
        onClick: onDuplicate,
      });
    }

    if (onDelete && !metadata.isBuiltIn) {
      items.push({
        id: "delete",
        label: "Delete",
        onClick: onDelete,
        variant: "danger" as const,
      });
    }

    return items;
  }, [
    onEdit,
    onRename,
    onEditMetadata,
    onExport,
    onDuplicate,
    onDelete,
    onTogglePinned,
    metadata.isBuiltIn,
    metadata.isPinned,
  ]);

  return (
    <div
      onClick={selectionMode ? handleCardClick : undefined}
      className={`card-retro p-4 flex flex-col gap-3 hover-glow-cyan transition-all h-full relative has-[[aria-expanded=true]]:z-50 ${
        metadata.isPinned ? "ring-1 ring-retro-yellow/50" : ""
      } ${isSelected ? "ring-2 ring-retro-cyan bg-retro-cyan/10" : ""} ${
        selectionMode ? "cursor-pointer" : ""
      }`}
    >
      {/* Selection checkbox */}
      {selectionMode && (
        <div className="absolute top-2 left-2 z-10">
          <div
            className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
              isSelected
                ? "bg-retro-cyan border-retro-cyan"
                : "border-retro-grid/50 bg-retro-dark/50"
            }`}
          >
            {isSelected && <CheckmarkIcon className="w-3 h-3 text-retro-dark" />}
          </div>
        </div>
      )}

      {/* Header with title and menu */}
      <div className={`flex items-start justify-between gap-2 ${selectionMode ? "ml-6" : ""}`}>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-retro-cyan truncate flex items-center gap-1.5">
            {metadata.isPinned && <PinIcon className="w-3.5 h-3.5 text-retro-yellow flex-shrink-0" />}
            {metadata.notes && metadata.notes.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowNotesPreview(true);
                }}
                className="flex items-center gap-0.5 text-retro-amber flex-shrink-0 hover:text-retro-amber/80 transition-colors"
                title={`${metadata.notes.length} note${metadata.notes.length !== 1 ? "s" : ""} - Click to view`}
              >
                <NotesIcon className="w-3.5 h-3.5" />
              </button>
            )}
            {metadata.name}
          </h3>
          {(metadata.manufacturer || metadata.system || metadata.chip || metadata.locale) && (
            <p className="text-[10px] text-gray-500 mt-0.5">
              {metadata.manufacturer}
              {metadata.manufacturer && metadata.system ? " " : ""}
              {metadata.system}
              {metadata.chip && (metadata.manufacturer || metadata.system) ? " · " : ""}
              {metadata.chip}
              {metadata.locale && (metadata.manufacturer || metadata.system || metadata.chip) ? " · " : ""}
              {metadata.locale}
            </p>
          )}
          {metadata.description && <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{metadata.description}</p>}
          {metadata.tags && metadata.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {metadata.tags.map((tag, index) => (
                <span
                  key={`tag-${index}`}
                  className="px-1.5 py-0.5 bg-retro-amber/15 text-retro-amber/80 rounded text-[10px]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex-shrink-0">
          {menuItems.length > 0 && <OverflowMenu items={menuItems} align="right" label="Character set actions" />}
        </div>
      </div>

      {/* Character preview - pushed to bottom along with footer */}
      <div className="flex justify-center py-2 bg-black/30 rounded mt-auto">
        <CharacterPreview characters={characters} config={config} maxCharacters={512} maxWidth={256} maxHeight={4096} />
      </div>

      {/* Footer with size, count, dates, and actions */}
      <div className="flex flex-col gap-2 pt-2 border-t border-retro-grid/30 text-[10px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Size badge */}
            <span className="px-1.5 py-0.5 bg-retro-purple/30 text-retro-pink rounded">{formatSize(config)}</span>

            {/* Character count */}
            <span className="text-gray-500">
              {characterCount} char{characterCount !== 1 ? "s" : ""}
            </span>

            {/* Built-in badge */}
            {metadata.isBuiltIn && <span className="px-1.5 py-0.5 bg-retro-navy text-gray-400 rounded">Built-in</span>}
          </div>

          {/* Quick action button */}
          {onEdit && (
            <button
              onClick={onEdit}
              className="px-2 py-1 text-xs bg-retro-amber/20 text-retro-amber rounded transition-all shadow-[0_0_8px_rgba(255,184,0,0.25)] hover:bg-retro-amber hover:text-retro-dark hover:shadow-[0_0_8px_var(--retro-amber),0_0_15px_var(--retro-amber),0_0_30px_var(--retro-amber)]"
            >
              Edit
            </button>
          )}
        </div>

        {/* Dates */}
        <div className="flex items-center justify-between text-gray-500">
          <span title={`Created: ${formatDateWithTime(metadata.createdAt)}`}>
            <span className="text-[8px] text-gray-600">Created:</span>{" "}
            {formatRelativeTime(metadata.createdAt)}
          </span>
          <span title={`Modified: ${formatDateWithTime(metadata.updatedAt)}`}>
            <span className="text-[8px] text-gray-600">Modified:</span>{" "}
            {formatRelativeTime(metadata.updatedAt)}
          </span>
        </div>
      </div>

      {/* Notes preview modal */}
      <NotesPreviewModal
        isOpen={showNotesPreview}
        onClose={() => setShowNotesPreview(false)}
        notes={metadata.notes ?? []}
        characterSetName={metadata.name}
      />
    </div>
  );
}

export interface LibraryCardCompactProps {
  /** Serialized character set data */
  characterSet: SerializedCharacterSet;
  /** Whether the card is selected */
  isSelected?: boolean;
  /** Whether selection mode is active */
  selectionMode?: boolean;
  /** Callback when selection changes */
  onSelect?: (selected: boolean) => void;
  /** Callback when card is clicked (when not in selection mode) */
  onClick?: () => void;
  /** Callback when delete is clicked */
  onDelete?: () => void;
  /** Callback when pin is toggled */
  onTogglePinned?: () => void;
}

/**
 * Compact card for list view and selection dialogs
 */
export function LibraryCardCompact({
  characterSet,
  isSelected = false,
  selectionMode = false,
  onSelect,
  onClick,
  onDelete,
  onTogglePinned,
}: LibraryCardCompactProps) {
  const { metadata, config } = characterSet;

  const characters = useMemo(() => {
    try {
      const deserialized = deserializeCharacterSet(characterSet);
      return deserialized.characters;
    } catch {
      return [];
    }
  }, [characterSet]);

  const handleClick = () => {
    if (selectionMode && onSelect) {
      onSelect(!isSelected);
    } else if (onClick) {
      onClick();
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`
        group w-full p-3 rounded border text-left transition-all cursor-pointer
        ${
          isSelected
            ? "border-retro-cyan bg-retro-cyan/10"
            : "border-retro-grid/30 bg-retro-navy/30 hover:border-retro-grid/50"
        }
      `}
    >
      <div className="flex items-center gap-3">
        {/* Selection checkbox or preview */}
        {selectionMode ? (
          <div
            className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
              isSelected
                ? "bg-retro-cyan border-retro-cyan"
                : "border-retro-grid/50 bg-retro-dark/50"
            }`}
          >
            {isSelected && <CheckmarkIcon className="w-3 h-3 text-retro-dark" />}
          </div>
        ) : metadata.isPinned ? (
          <PinIcon className="w-4 h-4 text-retro-amber flex-shrink-0" />
        ) : (
          <div className="flex-shrink-0 bg-black/30 p-1 rounded">
            <CharacterPreview characters={characters} config={config} maxCharacters={8} maxWidth={48} maxHeight={24} />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-gray-200 truncate">{metadata.name}</div>
          <div className="text-[10px] text-gray-500">
            {formatSize(config)} - {characters.length} chars
            {metadata.manufacturer && ` · ${metadata.manufacturer}`}
            {metadata.system && ` ${metadata.system}`}
          </div>
        </div>

        {/* Action buttons - only show when not in selection mode */}
        {!selectionMode && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {onTogglePinned && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinned();
                }}
                className={`p-1.5 rounded transition-colors ${
                  metadata.isPinned
                    ? "text-retro-amber hover:text-retro-amber/70"
                    : "text-gray-500 hover:text-retro-amber"
                }`}
                title={metadata.isPinned ? "Unpin" : "Pin to top"}
              >
                <PinOutlineIcon className="w-4 h-4" filled={metadata.isPinned} />
              </button>
            )}
            {onDelete && !metadata.isBuiltIn && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1.5 text-gray-500 hover:text-red-400 rounded transition-colors"
                title="Delete"
              >
                <DeleteIcon className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        )}

        {/* Selection indicator in selection mode */}
        {selectionMode && isSelected && (
          <CheckmarkIcon className="w-4 h-4 text-retro-cyan flex-shrink-0" />
        )}
      </div>
    </div>
  );
}

/**
 * Empty state card for adding new character sets
 */
export function LibraryCardEmpty({ onImport, onCreate }: { onImport?: () => void; onCreate?: () => void }) {
  return (
    <div className="card-retro p-6 flex flex-col items-center justify-center gap-4 border-dashed">
      <div className="w-12 h-12 rounded-full bg-retro-cyan/20 flex items-center justify-center">
        <UploadIcon className="w-6 h-6 text-retro-cyan" />
      </div>

      <div className="text-center">
        <p className="text-sm text-gray-300">Add a character set</p>
        <p className="text-xs text-gray-500 mt-1">Import a ROM file or create from scratch</p>
      </div>

      <div className="flex gap-2">
        {onCreate && (
          <button
            onClick={onCreate}
            className="px-3 py-1.5 text-xs bg-retro-pink/20 text-retro-pink rounded hover:bg-retro-pink/30 transition-colors flex items-center gap-1"
          >
            <PlusIcon className="w-3 h-3" />
            Add
          </button>
        )}
        {onImport && (
          <button
            onClick={onImport}
            className="px-3 py-1.5 text-xs bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors flex items-center gap-1"
          >
            <UploadIcon className="w-3 h-3" />
            Import
          </button>
        )}
      </div>
    </div>
  );
}
