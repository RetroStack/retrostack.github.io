/**
 * Binary Editor Library Card Components
 *
 * Card components for displaying binary documents in the library.
 * Components:
 * - LibraryCard: Full card with metadata and action menu
 * - LibraryCardCompact: Smaller selectable card for dialogs
 * - LibraryCardEmpty: Placeholder for adding new documents
 *
 * Features:
 * - File size and checksum display
 * - Origin badge (uploaded, created, character-editor)
 * - Overflow menu with edit, export, duplicate, delete actions
 * - Pin to top functionality
 *
 * @module components/binary-editor/library/LibraryCard
 */
"use client";

import { useMemo } from "react";
import { OverflowMenu } from "@/components/ui/OverflowMenu";
import type { SerializedBinaryDocument } from "@/lib/binary-editor/types";
import { formatFileSize, formatRelativeTime } from "@/lib/binary-editor/utils/formatting";

export interface LibraryCardProps {
  /** Serialized binary document */
  document: SerializedBinaryDocument;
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
  /** Callback when "Open in Character Editor" is clicked (for character ROMs) */
  onOpenInCharacterEditor?: () => void;
}

/**
 * Check if a document is a character ROM
 */
function isCharacterRomDocument(doc: SerializedBinaryDocument): boolean {
  return doc.metadata.origin === "character-editor" && !!doc.metadata.linkedCharacterSetId;
}

/**
 * Get origin label for display
 */
function getOriginLabel(origin: string): string {
  switch (origin) {
    case "uploaded":
      return "Uploaded";
    case "created":
      return "Created";
    case "character-editor":
      return "Char ROM";
    case "shared":
      return "Shared";
    default:
      return origin;
  }
}

interface HexPreviewLine {
  address: string;
  hex: string;
  ascii: string;
}

/**
 * Get hex preview from Base64-encoded binary data
 * Shows address, hex bytes, and ASCII interpretation like a hex editor
 */
function getHexPreview(binaryData: string, bytesPerLine: number = 8): HexPreviewLine[] {
  try {
    // Decode Base64 to binary
    const decoded = atob(binaryData);
    const lines: HexPreviewLine[] = [];
    const totalBytes = Math.min(decoded.length, bytesPerLine * 3); // Show 3 lines max

    for (let i = 0; i < totalBytes; i += bytesPerLine) {
      const lineBytes = decoded.slice(i, Math.min(i + bytesPerLine, totalBytes));

      // Address column (4-digit hex)
      const address = i.toString(16).padStart(4, "0").toUpperCase();

      // Hex column
      const hex = Array.from(lineBytes)
        .map((char) => char.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase())
        .join(" ");

      // ASCII column - show printable chars, dot for non-printable
      const ascii = Array.from(lineBytes)
        .map((char) => {
          const code = char.charCodeAt(0);
          return code >= 32 && code <= 126 ? char : ".";
        })
        .join("");

      lines.push({ address, hex, ascii });
    }

    return lines;
  } catch {
    return [{ address: "0000", hex: "-- Invalid data --", ascii: "" }];
  }
}

/**
 * Get origin color class
 */
function getOriginColorClass(origin: string): string {
  switch (origin) {
    case "uploaded":
      return "bg-retro-cyan/20 text-retro-cyan";
    case "created":
      return "bg-retro-pink/20 text-retro-pink";
    case "character-editor":
      return "bg-retro-violet/20 text-retro-violet";
    case "shared":
      return "bg-retro-amber/20 text-retro-amber";
    default:
      return "bg-retro-grid/30 text-gray-400";
  }
}

/**
 * Card component for displaying a binary document in the library grid
 */
export function LibraryCard({
  document,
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
  onOpenInCharacterEditor,
}: LibraryCardProps) {
  const { metadata } = document;
  const isCharacterRom = isCharacterRomDocument(document);

  // Handle card click - only toggle selection in selection mode
  const handleCardClick = () => {
    if (selectionMode && onSelect) {
      onSelect(!isSelected);
    }
    // Note: Card click does NOT open editor - only the Edit button does
  };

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

    if (onTogglePinned && !isCharacterRom) {
      // Don't allow pinning character ROMs (they sync from Character Editor)
      items.push({
        id: "pin",
        label: metadata.isPinned ? "Unpin" : "Pin to top",
        onClick: onTogglePinned,
      });
    }

    if (onEdit) {
      items.push({
        id: "edit",
        label: isCharacterRom ? "Edit as Binary" : "Edit",
        onClick: onEdit,
      });
    }

    // Add "Open in Character Editor" for character ROMs
    if (isCharacterRom && onOpenInCharacterEditor) {
      items.push({
        id: "open-character-editor",
        label: "Open in Character Editor",
        onClick: onOpenInCharacterEditor,
      });
    }

    if (onRename && !isCharacterRom && !metadata.isBuiltIn) {
      // Can't rename character ROMs or built-in documents
      items.push({
        id: "rename",
        label: "Rename",
        onClick: onRename,
      });
    }

    if (onEditMetadata && !isCharacterRom && !metadata.isBuiltIn) {
      // Can't edit metadata for character ROMs or built-in documents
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
      // Allow duplicating character ROMs - creates a new binary document
      items.push({
        id: "duplicate",
        label: isCharacterRom ? "Duplicate as Binary" : "Duplicate",
        onClick: onDuplicate,
      });
    }

    if (onDelete && !isCharacterRom) {
      // Can't delete character ROMs from here (delete in Character Editor)
      items.push({
        id: "delete",
        label: "Delete",
        onClick: onDelete,
        variant: "danger" as const,
      });
    }

    return items;
  }, [onEdit, onRename, onEditMetadata, onExport, onDuplicate, onDelete, onTogglePinned, onOpenInCharacterEditor, metadata.isPinned, isCharacterRom]);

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
            {isSelected && (
              <svg className="w-3 h-3 text-retro-dark" fill="currentColor" viewBox="0 0 24 24">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Header with title and menu */}
      <div className={`flex items-start justify-between gap-2 ${selectionMode ? "ml-6" : ""}`}>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-retro-cyan truncate flex items-center gap-1.5">
            {metadata.isPinned && (
              <svg
                className="w-3.5 h-3.5 text-retro-yellow flex-shrink-0"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
              </svg>
            )}
            {metadata.name}
          </h3>
          {metadata.fileName && metadata.fileName !== metadata.name && (
            <p className="text-[10px] text-gray-500 mt-0.5 truncate">{metadata.fileName}</p>
          )}
          {metadata.description && (
            <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{metadata.description}</p>
          )}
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
          {menuItems.length > 0 && (
            <OverflowMenu items={menuItems} align="right" label="Document actions" />
          )}
        </div>
      </div>

      {/* Preview area - hex editor style preview with fade */}
      <div className={`relative overflow-hidden rounded mt-auto ${
        isCharacterRom ? "bg-retro-violet/10" : "bg-black/30"
      }`}>
        <div className="px-2 py-2 font-mono text-[9px] leading-relaxed flex flex-col items-center">
          {getHexPreview(document.binaryData, 8).map((line, i) => (
            <div key={i} className="flex gap-2 whitespace-nowrap">
              {/* Address column */}
              <span className="text-retro-cyan/60">{line.address}</span>
              {/* Hex bytes */}
              <span className="text-gray-500">{line.hex}</span>
              {/* ASCII interpretation */}
              <span className="text-retro-amber/50">{line.ascii}</span>
            </div>
          ))}
        </div>
        {/* Gradient fade at bottom */}
        <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-retro-dark/90 to-transparent pointer-events-none" />
        {/* Character ROM indicator in corner */}
        {isCharacterRom && (
          <div className="absolute top-1 right-1">
            <svg
              className="w-4 h-4 text-retro-violet/60"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <rect x="4" y="4" width="6" height="6" strokeWidth={1.5} rx="1" />
              <rect x="14" y="4" width="6" height="6" strokeWidth={1.5} rx="1" />
              <rect x="4" y="14" width="6" height="6" strokeWidth={1.5} rx="1" />
              <rect x="14" y="14" width="6" height="6" strokeWidth={1.5} rx="1" />
            </svg>
          </div>
        )}
      </div>

      {/* Footer with size, origin, dates, and actions */}
      <div className="flex flex-col gap-2 pt-2 border-t border-retro-grid/30 text-[10px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Size badge */}
            <span className="px-1.5 py-0.5 bg-retro-purple/30 text-retro-pink rounded">
              {formatFileSize(metadata.fileSize)}
            </span>

            {/* Origin badge - only show for meaningful origins (not "created") */}
            {metadata.origin !== "created" && (
              isCharacterRom && onOpenInCharacterEditor ? (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenInCharacterEditor();
                  }}
                  className={`px-1.5 py-0.5 rounded ${getOriginColorClass(metadata.origin)} hover:opacity-80 transition-opacity cursor-pointer`}
                  title="Open in Character Editor"
                >
                  {getOriginLabel(metadata.origin)}
                </button>
              ) : (
                <span className={`px-1.5 py-0.5 rounded ${getOriginColorClass(metadata.origin)}`}>
                  {getOriginLabel(metadata.origin)}
                </span>
              )
            )}

            {/* Built-in badge */}
            {metadata.isBuiltIn && (
              <span className="px-1.5 py-0.5 bg-retro-amber/20 text-retro-amber rounded">
                Built-in
              </span>
            )}

            {/* Character Editor link icon - clickable */}
            {metadata.linkedCharacterSetId && onOpenInCharacterEditor && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenInCharacterEditor();
                }}
                className="text-retro-violet hover:text-retro-pink transition-colors"
                title="Open in Character Editor"
              >
                {/* Grid with external arrow icon */}
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="6" height="6" strokeWidth={1.5} rx="1" />
                  <rect x="12" y="3" width="6" height="6" strokeWidth={1.5} rx="1" />
                  <rect x="3" y="12" width="6" height="6" strokeWidth={1.5} rx="1" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 12h6m0 0v6m0-6l-4 4" />
                </svg>
              </button>
            )}
          </div>

          {/* Quick action button */}
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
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
    </div>
  );
}

export interface LibraryCardCompactProps {
  /** Serialized binary document */
  document: SerializedBinaryDocument;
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
  document,
  isSelected = false,
  selectionMode = false,
  onSelect,
  onClick,
  onDelete,
  onTogglePinned,
}: LibraryCardCompactProps) {
  const { metadata } = document;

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
        {/* Selection checkbox or pin indicator */}
        {selectionMode ? (
          <div
            className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
              isSelected
                ? "bg-retro-cyan border-retro-cyan"
                : "border-retro-grid/50 bg-retro-dark/50"
            }`}
          >
            {isSelected && (
              <svg className="w-3 h-3 text-retro-dark" fill="currentColor" viewBox="0 0 24 24">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
              </svg>
            )}
          </div>
        ) : metadata.isPinned ? (
          <svg
            className="w-4 h-4 text-retro-amber flex-shrink-0"
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
          </svg>
        ) : (
          <div className="flex-shrink-0 bg-black/30 p-1.5 rounded">
            <svg className="w-5 h-5 text-retro-grid/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-gray-200 truncate flex items-center gap-2">
            {metadata.name}
            {metadata.linkedCharacterSetId && (
              <svg className="w-3 h-3 text-retro-violet flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            )}
          </div>
          <div className="text-[10px] text-gray-500 flex items-center gap-2">
            <span>{formatFileSize(metadata.fileSize)}</span>
            {metadata.origin !== "created" && (
              <>
                <span>·</span>
                <span className={getOriginColorClass(metadata.origin).replace("bg-", "text-").split(" ")[1]}>
                  {getOriginLabel(metadata.origin)}
                </span>
              </>
            )}
            {metadata.tags && metadata.tags.length > 0 && (
              <>
                <span>·</span>
                <span className="text-retro-amber/60">{metadata.tags.length} tags</span>
              </>
            )}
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
                <svg className="w-4 h-4" fill={metadata.isPinned ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                </svg>
              </button>
            )}
            {onDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1.5 text-gray-500 hover:text-red-400 rounded transition-colors"
                title="Delete"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        )}

        {/* Selection indicator in selection mode */}
        {selectionMode && isSelected && (
          <svg className="w-4 h-4 text-retro-cyan flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
          </svg>
        )}
      </div>
    </div>
  );
}

/**
 * Empty state card for adding new documents
 */
export function LibraryCardEmpty({
  onOpen,
  onCreate,
}: {
  onOpen?: () => void;
  onCreate?: () => void;
}) {
  return (
    <div className="card-retro p-6 flex flex-col items-center justify-center gap-4 border-dashed">
      <div className="w-12 h-12 rounded-full bg-retro-cyan/20 flex items-center justify-center">
        <svg className="w-6 h-6 text-retro-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
          />
        </svg>
      </div>

      <div className="text-center">
        <p className="text-sm text-gray-300">Add a binary file</p>
        <p className="text-xs text-gray-500 mt-1">Open a ROM file or create a new document</p>
      </div>

      <div className="flex gap-2">
        {onCreate && (
          <button
            onClick={onCreate}
            className="px-3 py-1.5 text-xs bg-retro-pink/20 text-retro-pink rounded hover:bg-retro-pink/30 transition-colors flex items-center gap-1"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New
          </button>
        )}
        {onOpen && (
          <button
            onClick={onOpen}
            className="px-3 py-1.5 text-xs bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors flex items-center gap-1"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"
              />
            </svg>
            Open
          </button>
        )}
      </div>
    </div>
  );
}
