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

// Inline SVG icons to avoid dependencies
const EditIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
    />
  </svg>
);

const DeleteIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
    />
  </svg>
);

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
        <div className="flex-1 min-w-0">
          {isEditing ? (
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
          ) : renderInfo ? (
            renderInfo(snapshot)
          ) : (
            <h3 className="text-sm text-white font-medium truncate">{snapshot.name}</h3>
          )}
        </div>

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
                  <EditIcon />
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
                      <DeleteIcon />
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
