/**
 * Snapshot List Item
 *
 * Reusable component for displaying a single snapshot in a list.
 * Supports inline editing of snapshot names.
 *
 * @module core/components/SnapshotsModal/SnapshotListItem
 */
"use client";

import { useState, useCallback, type ReactNode } from "react";
import type { SnapshotBase } from "@/core/lib/storage/snapshotInterfaces";
import { isImeComposing } from "@/core/lib/utils/composition";
import { DeleteIcon } from "@/core/components/icons/ActionIcons";
import { MetadataIcon } from "@/core/components/icons/EditorIcons";

export interface SnapshotListItemProps<T extends SnapshotBase> {
  /** The snapshot to display */
  snapshot: T;
  /** Whether this snapshot is selected */
  isSelected?: boolean;
  /** Callback when clicked */
  onClick?: () => void;
  /** Callback when rename is completed */
  onRename?: (newName: string) => Promise<boolean | void> | void;
  /** Callback when delete is requested */
  onDelete?: () => void;
  /** Custom content to render in the item (instead of default info) */
  renderInfo?: (snapshot: T) => ReactNode;
  /** Custom actions to render (in addition to default actions) */
  renderActions?: (snapshot: T) => ReactNode;
  /** Whether to show default actions (edit, delete) */
  showDefaultActions?: boolean;
  /** Whether delete needs confirmation */
  confirmDelete?: boolean;
}

/**
 * A single snapshot item in the list
 */
export function SnapshotListItem<T extends SnapshotBase>({
  snapshot,
  isSelected = false,
  onClick,
  onRename,
  onDelete,
  renderInfo,
  renderActions,
  showDefaultActions = true,
  confirmDelete = true,
}: SnapshotListItemProps<T>) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(snapshot.name);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleStartRename = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setEditName(snapshot.name);
      setIsEditing(true);
    },
    [snapshot.name],
  );

  const handleFinishRename = useCallback(async () => {
    if (editName.trim() && editName !== snapshot.name && onRename) {
      await onRename(editName.trim());
    }
    setIsEditing(false);
  }, [editName, snapshot.name, onRename]);

  const handleCancelRename = useCallback(() => {
    setEditName(snapshot.name);
    setIsEditing(false);
  }, [snapshot.name]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (isImeComposing(e)) return;
      if (e.key === "Enter") {
        handleFinishRename();
      } else if (e.key === "Escape") {
        handleCancelRename();
      }
    },
    [handleFinishRename, handleCancelRename],
  );

  const handleDeleteClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (confirmDelete) {
        setShowDeleteConfirm(true);
      } else {
        onDelete?.();
      }
    },
    [confirmDelete, onDelete],
  );

  const handleConfirmDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onDelete?.();
      setShowDeleteConfirm(false);
    },
    [onDelete],
  );

  const handleCancelDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteConfirm(false);
  }, []);

  const info = renderInfo ? renderInfo(snapshot) : <h3 className="text-sm text-white font-medium truncate">{snapshot.name}</h3>;

  return (
    <div
      className={`p-3 rounded border transition-colors ${onClick ? "cursor-pointer" : ""} ${
        isSelected
          ? "bg-retro-cyan/10 border-retro-cyan"
          : "bg-retro-dark/30 border-retro-grid/30 hover:border-retro-grid/50"
      }`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-2">
        {isEditing ? (
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-2 py-1 bg-retro-dark border border-retro-cyan rounded text-sm text-white focus:outline-none"
              autoFocus
              onClick={(e) => e.stopPropagation()}
              onKeyDown={handleKeyDown}
              onBlur={handleFinishRename}
            />
          </div>
        ) : onClick ? (
          // The row's own button: what Tab reaches, and what Enter or Space
          // chooses. The row is not a button itself, because it holds its
          // Rename and Delete. A click beside it is the row's as before, so
          // this one stops here and is not counted twice.
          <button
            type="button"
            aria-pressed={isSelected}
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
            className="flex-1 min-w-0 text-left rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-retro-cyan focus-visible:outline-offset-2"
          >
            {info}
          </button>
        ) : (
          <div className="flex-1 min-w-0">{info}</div>
        )}

        <div className="flex items-center gap-1">
          {renderActions?.(snapshot)}

          {showDefaultActions && !isEditing && (
            <>
              {onRename && (
                <button
                  onClick={handleStartRename}
                  className="p-1 text-gray-400 hover:text-white transition-colors"
                  title="Rename"
                >
                  <MetadataIcon className="w-4 h-4" />
                </button>
              )}

              {onDelete && (
                <>
                  {showDeleteConfirm ? (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={handleConfirmDelete}
                        className="px-2 py-0.5 text-xs bg-red-500/20 border border-red-500 rounded text-red-400 hover:bg-red-500/30"
                      >
                        Delete
                      </button>
                      <button
                        onClick={handleCancelDelete}
                        className="px-2 py-0.5 text-xs border border-retro-grid/50 rounded text-gray-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleDeleteClick}
                      className="p-1 text-gray-400 hover:text-red-400 transition-colors"
                      title="Delete"
                    >
                      <DeleteIcon className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
