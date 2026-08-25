"use client";

import { LibraryGridBase } from "@/core/library/components/LibraryGridBase";
import type { ViewMode } from "@/core/lib/filters/types";
import { SongCard, SongCardCompact, SongCardEmpty } from "@/tools/chiptune/components/library/SongCard";
import type { SongListItem } from "@/tools/chiptune/lib/library/listItem";

export interface SongGridProps {
  songs: SongListItem[];
  viewMode?: ViewMode;
  loading?: boolean;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onSelect?: (id: string, selected: boolean) => void;
  onEdit?: (id: string) => void;
  onExport?: (id: string) => void;
  onDelete?: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onRename?: (id: string) => void;
  onEditMetadata?: (id: string) => void;
  onTogglePinned?: (id: string) => void;
  onCreate?: () => void;
  onImport?: () => void;
  className?: string;
}

/**
 * The song library grid.
 *
 * Loading, empty and error presentation all come from `LibraryGridBase`, so this
 * tool cannot drift from the skeleton and empty-state shapes the other libraries
 * use — it only supplies the cards.
 */
export function SongGrid({
  songs,
  viewMode = "grid",
  loading = false,
  selectionMode = false,
  selectedIds = new Set(),
  onSelect,
  onEdit,
  onExport,
  onDelete,
  onDuplicate,
  onRename,
  onEditMetadata,
  onTogglePinned,
  onCreate,
  onImport,
  className = "",
}: SongGridProps) {
  return (
    <LibraryGridBase<SongListItem>
      items={songs}
      viewMode={viewMode}
      loading={loading}
      className={className}
      getItemId={(song) => song.id}
      renderCard={(song) => (
        <SongCard
          item={song}
          isSelected={selectedIds.has(song.id)}
          selectionMode={selectionMode}
          onSelect={onSelect ? (selected) => onSelect(song.id, selected) : undefined}
          onEdit={onEdit ? () => onEdit(song.id) : undefined}
          onExport={onExport ? () => onExport(song.id) : undefined}
          onDelete={onDelete ? () => onDelete(song.id) : undefined}
          onDuplicate={onDuplicate ? () => onDuplicate(song.id) : undefined}
          onRename={onRename ? () => onRename(song.id) : undefined}
          onEditMetadata={onEditMetadata ? () => onEditMetadata(song.id) : undefined}
          onTogglePinned={onTogglePinned ? () => onTogglePinned(song.id) : undefined}
        />
      )}
      renderCompactCard={(song) => (
        <SongCardCompact
          item={song}
          isSelected={selectedIds.has(song.id)}
          selectionMode={selectionMode}
          onSelect={onSelect ? (selected) => onSelect(song.id, selected) : undefined}
          onClick={onEdit ? () => onEdit(song.id) : undefined}
          onDelete={onDelete ? () => onDelete(song.id) : undefined}
          onTogglePinned={onTogglePinned ? () => onTogglePinned(song.id) : undefined}
        />
      )}
      renderEmptyState={() => <SongCardEmpty onCreate={onCreate} onImport={onImport} />}
    />
  );
}
