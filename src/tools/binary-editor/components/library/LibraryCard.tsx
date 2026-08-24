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
import { LibraryCardBase } from "@/core/components/library/LibraryCardBase";
import { LibraryCardCompactBase } from "@/core/components/library/LibraryCardCompactBase";
import { LibraryCardEmptyBase } from "@/core/components/library/LibraryCardEmptyBase";
import type { LibraryCardMenuItem, LibraryItemBase } from "@/core/components/library/types";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { formatFileSize } from "@/tools/binary-editor/lib/utils/formatting";
import { FileWithLinesIcon, UploadIcon, FolderOpenIcon } from "@/core/components/icons/FileIcons";
import { PlusIcon, CharacterRomGridIcon, CharacterRomLinkIcon, LinkIcon } from "@/core/components/icons/UIIcons";

/**
 * Adapter type that extends LibraryItemBase with binary document specific fields
 */
interface BinaryDocumentItem extends LibraryItemBase {
  metadata: SerializedBinaryDocument["metadata"];
  binaryData: string;
}

/**
 * Convert SerializedBinaryDocument to LibraryItemBase compatible format
 */
function toLibraryItem(document: SerializedBinaryDocument): BinaryDocumentItem {
  return {
    id: document.metadata.id,
    name: document.metadata.name,
    isPinned: document.metadata.isPinned,
    isBuiltIn: document.metadata.isBuiltIn,
    createdAt: document.metadata.createdAt,
    updatedAt: document.metadata.updatedAt,
    description: document.metadata.description,
    tags: document.metadata.tags,
    metadata: document.metadata,
    binaryData: document.binaryData,
  };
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

  // Build menu items
  const menuItems: LibraryCardMenuItem[] = useMemo(() => {
    const items: LibraryCardMenuItem[] = [];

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
  }, [
    onEdit,
    onRename,
    onEditMetadata,
    onExport,
    onDuplicate,
    onDelete,
    onTogglePinned,
    onOpenInCharacterEditor,
    metadata.isPinned,
    metadata.isBuiltIn,
    isCharacterRom,
  ]);

  // Convert to library item format
  const item = useMemo(() => toLibraryItem(document), [document]);

  return (
    <LibraryCardBase
      item={item}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onSelect={onSelect}
      menuItems={menuItems}
      menuLabel="Document actions"
      onEdit={onEdit}
      previewClassName={isCharacterRom ? "bg-retro-violet/10" : "bg-black/30"}
      renderMetadataLine={(item) => {
        const itemMeta = (item as BinaryDocumentItem).metadata;
        if (itemMeta.fileName && itemMeta.fileName !== item.name) {
          return <span className="truncate">{itemMeta.fileName}</span>;
        }
        return null;
      }}
      renderPreview={(item) => {
        const itemData = (item as BinaryDocumentItem).binaryData;
        return (
          <div className="relative overflow-hidden w-full">
            <div className="px-2 py-2 font-mono text-[9px] leading-relaxed flex flex-col items-center">
              {getHexPreview(itemData, 8).map((line, i) => (
                <div key={i} className="flex gap-2 whitespace-nowrap">
                  {/* Address column */}
                  <span className="text-retro-cyan/60">{line.address}</span>
                  {/* Hex bytes */}
                  <span className="text-gray-400">{line.hex}</span>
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
                <CharacterRomGridIcon className="w-4 h-4 text-retro-violet/60" />
              </div>
            )}
          </div>
        );
      }}
      renderFooterBadges={(item) => {
        const itemMeta = (item as BinaryDocumentItem).metadata;
        return (
          <>
            {/* Size badge */}
            <span className="px-1.5 py-0.5 bg-retro-purple/30 text-retro-pink rounded">
              {formatFileSize(itemMeta.fileSize)}
            </span>

            {/* Origin badge - only show for meaningful origins (not "created") */}
            {itemMeta.origin !== "created" &&
              (isCharacterRom && onOpenInCharacterEditor ? (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenInCharacterEditor();
                  }}
                  className={`px-1.5 py-0.5 rounded ${getOriginColorClass(itemMeta.origin)} hover:opacity-80 transition-opacity cursor-pointer`}
                  title="Open in Character Editor"
                >
                  {getOriginLabel(itemMeta.origin)}
                </button>
              ) : (
                <span className={`px-1.5 py-0.5 rounded ${getOriginColorClass(itemMeta.origin)}`}>
                  {getOriginLabel(itemMeta.origin)}
                </span>
              ))}

            {/* Built-in badge */}
            {itemMeta.isBuiltIn && (
              <span className="px-1.5 py-0.5 bg-retro-amber/20 text-retro-amber rounded">Built-in</span>
            )}

            {/* Character Editor link icon - clickable */}
            {itemMeta.linkedCharacterSetId && onOpenInCharacterEditor && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenInCharacterEditor();
                }}
                className="text-retro-violet hover:text-retro-pink transition-colors"
                title="Open in Character Editor"
              >
                <CharacterRomLinkIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        );
      }}
    />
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
  // Convert to library item format
  const item = useMemo(() => toLibraryItem(document), [document]);

  return (
    <LibraryCardCompactBase
      item={item}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onSelect={onSelect}
      onClick={onClick}
      onDelete={onDelete}
      onTogglePinned={onTogglePinned}
      renderIcon={() => (
        <div className="flex-shrink-0 bg-black/30 p-1.5 rounded">
          <FileWithLinesIcon className="w-5 h-5 text-retro-grid/50" />
        </div>
      )}
      renderTitleExtra={(item) => {
        const itemMeta = (item as BinaryDocumentItem).metadata;
        if (itemMeta.linkedCharacterSetId) {
          return <LinkIcon className="w-3 h-3 text-retro-violet flex-shrink-0" />;
        }
        return null;
      }}
      renderMetadataLine={(item) => {
        const itemMeta = (item as BinaryDocumentItem).metadata;
        return (
          <span className="flex items-center gap-2">
            <span>{formatFileSize(itemMeta.fileSize)}</span>
            {itemMeta.origin !== "created" && (
              <>
                <span>·</span>
                <span className={getOriginColorClass(itemMeta.origin).replace("bg-", "text-").split(" ")[1]}>
                  {getOriginLabel(itemMeta.origin)}
                </span>
              </>
            )}
            {itemMeta.tags && itemMeta.tags.length > 0 && (
              <>
                <span>·</span>
                <span className="text-retro-amber/60">{itemMeta.tags.length} tags</span>
              </>
            )}
          </span>
        );
      }}
    />
  );
}

/**
 * Empty state card for adding new documents
 */
export function LibraryCardEmpty({ onOpen, onCreate }: { onOpen?: () => void; onCreate?: () => void }) {
  return (
    <LibraryCardEmptyBase
      icon={<UploadIcon className="w-6 h-6 text-retro-cyan" />}
      title="Add a binary file"
      subtitle="Open a ROM file or create a new document"
      primaryAction={
        onCreate
          ? {
              label: "New",
              icon: <PlusIcon className="w-3 h-3" />,
              onClick: onCreate,
            }
          : undefined
      }
      secondaryAction={
        onOpen
          ? {
              label: "Open",
              icon: <FolderOpenIcon className="w-3 h-3" />,
              onClick: onOpen,
            }
          : undefined
      }
    />
  );
}
