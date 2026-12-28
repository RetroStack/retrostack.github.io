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

import { formatCount } from "@/core/lib/utils/formatting";
import { safeDeserializeCharacters } from "@/tools/character-editor/lib/safeDeserialize";
import { useMemo, useState } from "react";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { NotesPreviewModal } from "./NotesPreviewModal";
import { LOCKED_ITEM_HINT } from "@/core/library/lib/lockedItems";
import { LibraryCardBase } from "@/core/library/components/LibraryCardBase";
import { LibraryCardCompactBase } from "@/core/library/components/LibraryCardCompactBase";
import { LibraryCardEmptyBase } from "@/core/library/components/LibraryCardEmptyBase";
import type { LibraryCardMenuItem, LibraryItemBase } from "@/core/library/lib/types";
import { SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { formatSize } from "@/tools/character-editor/lib/utils";
import { NotesIcon } from "@/core/components/icons/StatusIcons";
import { UploadIcon } from "@/core/components/icons/FileIcons";
import { PlusIcon } from "@/core/components/icons/ActionIcons";
import { buildLibraryCardMenu } from "@/core/library/lib/cardMenu";

/**
 * Adapter type that extends LibraryItemBase with character set specific fields
 */
interface CharacterSetItem extends LibraryItemBase {
  metadata: SerializedCharacterSet["metadata"];
  config: SerializedCharacterSet["config"];
  binaryData: string;
}

/**
 * Convert SerializedCharacterSet to LibraryItemBase compatible format
 */
function toLibraryItem(characterSet: SerializedCharacterSet): CharacterSetItem {
  return {
    id: characterSet.metadata.id,
    name: characterSet.metadata.name,
    isPinned: characterSet.metadata.isPinned,
    isBuiltIn: characterSet.metadata.isBuiltIn,
    createdAt: characterSet.metadata.createdAt,
    updatedAt: characterSet.metadata.updatedAt,
    description: characterSet.metadata.description,
    tags: characterSet.metadata.tags,
    metadata: characterSet.metadata,
    config: characterSet.config,
    binaryData: characterSet.binaryData,
  };
}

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

  // Deserialize for preview
  const characters = useMemo(() => safeDeserializeCharacters(characterSet), [characterSet]);

  const characterCount = characters.length;

  // Notes preview modal state
  const [showNotesPreview, setShowNotesPreview] = useState(false);

  // Build menu items
  const menuItems: LibraryCardMenuItem[] = useMemo(
    () =>
      buildLibraryCardMenu({
        isPinned: metadata.isPinned,
        canEditDetails: !metadata.isBuiltIn,
        canDelete: !metadata.isBuiltIn,
        handlers: { onTogglePinned, onEdit, onRename, onEditMetadata, onExport, onDuplicate, onDelete },
        // A set locked in Files keeps Rename and Delete, disabled, with where to unlock it
        renameAndDelete: metadata.isLocked ? { disabled: true, title: LOCKED_ITEM_HINT } : undefined,
      }),
    [
    onEdit,
    onRename,
    onEditMetadata,
    onExport,
    onDuplicate,
    onDelete,
    onTogglePinned,
    metadata.isBuiltIn,
    metadata.isLocked,
    metadata.isPinned,
  ],
  );

  // Convert to library item format
  const item = useMemo(() => toLibraryItem(characterSet), [characterSet]);

  return (
    <>
      <LibraryCardBase
        item={item}
        isSelected={isSelected}
        selectionMode={selectionMode}
        onSelect={onSelect}
        menuItems={menuItems}
        menuLabel="Character set actions"
        onEdit={onEdit}
        renderHeaderExtra={(item) => {
          const itemMeta = (item as CharacterSetItem).metadata;
          if (itemMeta.notes && itemMeta.notes.length > 0) {
            return (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowNotesPreview(true);
                }}
                className="flex items-center gap-0.5 text-retro-amber flex-shrink-0 hover:text-retro-amber/80 transition-colors"
                title={`${formatCount(itemMeta.notes.length, "note")} - Click to view`}
              >
                <NotesIcon className="w-3.5 h-3.5" />
              </button>
            );
          }
          return null;
        }}
        renderMetadataLine={(item) => {
          const itemMeta = (item as CharacterSetItem).metadata;
          if (itemMeta.manufacturer || itemMeta.system || itemMeta.chip || itemMeta.locale) {
            return (
              <>
                {itemMeta.manufacturer}
                {itemMeta.manufacturer && itemMeta.system ? " " : ""}
                {itemMeta.system}
                {itemMeta.chip && (itemMeta.manufacturer || itemMeta.system) ? " · " : ""}
                {itemMeta.chip}
                {itemMeta.locale && (itemMeta.manufacturer || itemMeta.system || itemMeta.chip) ? " · " : ""}
                {itemMeta.locale}
              </>
            );
          }
          return null;
        }}
        renderPreview={() => (
          <CharacterPreview
            characters={characters}
            config={config}
            maxCharacters={512}
            maxWidth={256}
            maxHeight={4096}
          />
        )}
        renderFooterBadges={() => (
          <>
            {/* Size badge */}
            <span className="px-1.5 py-0.5 bg-retro-purple/30 text-retro-pink rounded">{formatSize(config)}</span>

            {/* Character count */}
            <span className="text-gray-400">
              {formatCount(characterCount, "char")}
            </span>

            {/* Built-in badge */}
            {metadata.isBuiltIn && <span className="px-1.5 py-0.5 bg-retro-navy text-gray-400 rounded">Built-in</span>}
          </>
        )}
      />

      {/* Notes preview modal */}
      <NotesPreviewModal
        isOpen={showNotesPreview}
        onClose={() => setShowNotesPreview(false)}
        notes={metadata.notes ?? []}
        characterSetName={metadata.name}
      />
    </>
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
  /** What the row's menu offers, each where its handler is given. A row given none, as in a dialog that picks a set, has no menu. */
  onRename?: () => void;
  onEditMetadata?: () => void;
  onExport?: () => void;
  onDuplicate?: () => void;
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
  onRename,
  onEditMetadata,
  onExport,
  onDuplicate,
}: LibraryCardCompactProps) {
  const { metadata, config } = characterSet;

  const characters = useMemo(() => safeDeserializeCharacters(characterSet), [characterSet]);

  // What the set's card in the grid offers and the row's own buttons do not: they open, pin and delete.
  const menuItems: LibraryCardMenuItem[] = useMemo(
    () =>
      buildLibraryCardMenu({
        isPinned: metadata.isPinned,
        canEditDetails: !metadata.isBuiltIn,
        handlers: { onRename, onEditMetadata, onExport, onDuplicate },
        renameAndDelete: metadata.isLocked ? { disabled: true, title: LOCKED_ITEM_HINT } : undefined,
      }),
    [onRename, onEditMetadata, onExport, onDuplicate, metadata.isBuiltIn, metadata.isLocked, metadata.isPinned],
  );

  // Convert to library item format
  const item = useMemo(() => toLibraryItem(characterSet), [characterSet]);

  return (
    <LibraryCardCompactBase
      item={item}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onSelect={onSelect}
      onClick={onClick}
      onDelete={onDelete}
      onTogglePinned={onTogglePinned}
      disableDelete={metadata.isBuiltIn || metadata.isLocked}
      menuItems={menuItems}
      menuLabel={`${metadata.name} actions`}
      renderIcon={() => (
        <div className="flex-shrink-0 bg-black/30 p-1 rounded">
          <CharacterPreview characters={characters} config={config} maxCharacters={8} maxWidth={48} maxHeight={24} />
        </div>
      )}
      renderMetadataLine={() => (
        <>
          {formatSize(config)} - {formatCount(characters.length, "char")}
          {metadata.manufacturer && ` · ${metadata.manufacturer}`}
          {metadata.system && ` ${metadata.system}`}
        </>
      )}
    />
  );
}

/**
 * Empty state card for adding new character sets
 */
export function LibraryCardEmpty({ onImport, onCreate }: { onImport?: () => void; onCreate?: () => void }) {
  return (
    <LibraryCardEmptyBase
      icon={<UploadIcon className="w-6 h-6 text-retro-cyan" />}
      title="Add a character set"
      subtitle="Import a ROM file or create from scratch"
      primaryAction={
        onCreate
          ? {
              label: "Add",
              icon: <PlusIcon className="w-3 h-3" />,
              onClick: onCreate,
            }
          : undefined
      }
      secondaryAction={
        onImport
          ? {
              label: "Import",
              icon: <UploadIcon className="w-3 h-3" />,
              onClick: onImport,
            }
          : undefined
      }
    />
  );
}
