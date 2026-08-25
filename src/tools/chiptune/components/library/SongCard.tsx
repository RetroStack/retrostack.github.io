"use client";

import { useMemo } from "react";

import { LibraryCardBase } from "@/core/library/components/LibraryCardBase";
import { LibraryCardCompactBase } from "@/core/library/components/LibraryCardCompactBase";
import { LibraryCardEmptyBase } from "@/core/library/components/LibraryCardEmptyBase";
import type { LibraryCardMenuItem } from "@/core/library/lib/types";
import { MusicNoteIcon } from "@/core/components/icons/MusicIcons";
import { PlusIcon } from "@/core/components/icons/UIIcons";
import { UploadIcon } from "@/core/components/icons/FileIcons";
import { SongPreview } from "@/tools/chiptune/components/library/SongPreview";
import { formatChips, formatDuration, type SongListItem } from "@/tools/chiptune/lib/library/listItem";

export interface SongCardProps {
  item: SongListItem;
  isSelected?: boolean;
  selectionMode?: boolean;
  onSelect?: (selected: boolean) => void;
  onEdit?: () => void;
  onExport?: () => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onRename?: () => void;
  onEditMetadata?: () => void;
  onTogglePinned?: () => void;
}

/**
 * Card for a song in the library grid.
 *
 * Badge colours follow the character editor's semantics: pink on purple for the
 * item's defining measurement (here, the chips it needs), cyan for the numbers
 * that identify it, grey for the built-in marker. Tags are rendered by the base
 * card, so they are deliberately absent here.
 */
export function SongCard({
  item,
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
}: SongCardProps) {
  const menuItems: LibraryCardMenuItem[] = useMemo(() => {
    const items: LibraryCardMenuItem[] = [];

    if (onTogglePinned) {
      items.push({ id: "pin", label: item.isPinned ? "Unpin" : "Pin to top", onClick: onTogglePinned });
    }
    if (onEdit) {
      items.push({ id: "edit", label: "Open", onClick: onEdit });
    }
    if (onRename && !item.isBuiltIn) {
      items.push({ id: "rename", label: "Rename", onClick: onRename });
    }
    if (onEditMetadata && !item.isBuiltIn) {
      items.push({ id: "edit-metadata", label: "Edit Metadata", onClick: onEditMetadata });
    }
    if (onExport) {
      items.push({ id: "export", label: "Export", onClick: onExport });
    }
    if (onDuplicate) {
      items.push({ id: "duplicate", label: "Duplicate", onClick: onDuplicate });
    }
    if (onDelete && !item.isBuiltIn) {
      items.push({ id: "delete", label: "Delete", onClick: onDelete, variant: "danger" as const });
    }

    return items;
  }, [
    item.isPinned,
    item.isBuiltIn,
    onTogglePinned,
    onEdit,
    onRename,
    onEditMetadata,
    onExport,
    onDuplicate,
    onDelete,
  ]);

  return (
    <LibraryCardBase
      item={item}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onSelect={onSelect}
      menuItems={menuItems}
      menuLabel="Song actions"
      onEdit={onEdit}
      renderMetadataLine={(song) => (
        <>
          {song.trackCount} track{song.trackCount !== 1 ? "s" : ""} · {song.noteCount} note
          {song.noteCount !== 1 ? "s" : ""} · {song.bars} bar{song.bars !== 1 ? "s" : ""}
          {song.author ? ` · ${song.author}` : ""}
        </>
      )}
      renderPreview={(song) => <SongPreview song={song.song} />}
      renderFooterBadges={(song) => (
        <>
          <span className="px-1.5 py-0.5 bg-retro-purple/30 text-retro-pink rounded">{formatChips(song.chipsKey)}</span>
          <span className="font-mono text-gray-400">{song.bpm} BPM</span>
          <span className="font-mono text-gray-400">{formatDuration(song.durationSeconds)}</span>
          {song.isBuiltIn && <span className="px-1.5 py-0.5 bg-retro-navy text-gray-400 rounded">Built-in</span>}
        </>
      )}
    />
  );
}

export interface SongCardCompactProps {
  item: SongListItem;
  isSelected?: boolean;
  selectionMode?: boolean;
  onSelect?: (selected: boolean) => void;
  onClick?: () => void;
  onDelete?: () => void;
  onTogglePinned?: () => void;
}

export function SongCardCompact({
  item,
  isSelected = false,
  selectionMode = false,
  onSelect,
  onClick,
  onDelete,
  onTogglePinned,
}: SongCardCompactProps) {
  return (
    <LibraryCardCompactBase
      item={item}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onSelect={onSelect}
      onClick={onClick}
      onDelete={onDelete}
      onTogglePinned={onTogglePinned}
      // A built-in cannot be deleted; duplicating it is how you change one.
      disableDelete={item.isBuiltIn}
      renderIcon={() => (
        <div className="flex-shrink-0 bg-black/30 p-1.5 rounded">
          <MusicNoteIcon className="w-5 h-5 text-retro-cyan" />
        </div>
      )}
      renderMetadataLine={(song) => (
        <>
          <span className="font-mono">{formatChips(song.chipsKey)}</span> · {song.trackCount} track
          {song.trackCount !== 1 ? "s" : ""} · <span className="font-mono">{song.bpm} BPM</span> ·{" "}
          <span className="font-mono">{formatDuration(song.durationSeconds)}</span>
        </>
      )}
    />
  );
}

/** Empty state card, shown when the library holds no songs at all. */
export function SongCardEmpty({ onCreate, onImport }: { onCreate?: () => void; onImport?: () => void }) {
  return (
    <LibraryCardEmptyBase
      icon={<MusicNoteIcon className="w-6 h-6 text-retro-cyan" />}
      title="Write your first song"
      subtitle="Start from a template, or open one of the built-in examples"
      primaryAction={
        onCreate ? { label: "New Song", icon: <PlusIcon className="w-3 h-3" />, onClick: onCreate } : undefined
      }
      secondaryAction={
        onImport ? { label: "Import", icon: <UploadIcon className="w-3 h-3" />, onClick: onImport } : undefined
      }
    />
  );
}
