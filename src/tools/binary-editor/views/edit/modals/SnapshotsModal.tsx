/**
 * Binary Editor - Snapshots Modal
 *
 * Modal for managing named snapshots of a binary document.
 * Features:
 * - View list of snapshots with metadata
 * - Create new snapshots
 * - Restore data from snapshots
 * - Rename and delete snapshots, one or all of them
 * - Capacity indicator
 *
 * @module tools/binary-editor/views/edit/modals/SnapshotsModal
 */
"use client";

import { useState, useCallback } from "react";
import { Modal, ModalHeader, ModalContent, ModalFooter } from "@/core/components/Modal";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { Button } from "@/core/components/Button";
import type { BinarySnapshot } from "@/tools/binary-editor/lib/storage/snapshots";
import { CheckmarkStrokeIcon, SpinnerIcon } from "@/core/components/icons/StatusIcons";
import { DeleteIcon, CameraIcon, CloseIcon, EditIcon } from "@/core/components/icons/ActionIcons";
import { formatFileSize, formatRelativeTime } from "@/core/lib/utils/formatting";
import { isImeComposing } from "@/core/lib/utils/composition";

export interface SnapshotsModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** List of snapshots */
  snapshots: BinarySnapshot[];
  /** Whether snapshots are loading */
  loading?: boolean;
  /** Why the snapshots could not be read: shown in place of the list, and none is created meanwhile */
  loadError?: string | null;
  /** Read the snapshots again */
  onRetry?: () => void;
  /** Number of snapshots */
  count: number;
  /** Maximum snapshots allowed */
  maxSnapshots: number;
  /** Whether at capacity */
  isAtCapacity: boolean;
  /** Callback to create a snapshot; resolves to whether it was created */
  onCreateSnapshot: (name: string, description?: string) => Promise<boolean>;
  /** Callback to restore a snapshot; resolves to whether it was restored */
  onRestoreSnapshot: (snapshotId: string) => Promise<boolean>;
  /** Callback to delete a snapshot; resolves to whether it was deleted */
  onDeleteSnapshot: (snapshotId: string) => Promise<boolean>;
  /** Callback to delete every snapshot of the document; resolves to whether they were deleted */
  onDeleteAllSnapshots: () => Promise<boolean>;
  /** Callback to rename a snapshot; resolves to whether it was renamed */
  onRenameSnapshot: (snapshotId: string, newName: string) => Promise<boolean>;
}

/**
 * Snapshot list item component
 */
function SnapshotItem({
  snapshot,
  onRestore,
  onRename,
  onDelete,
}: {
  snapshot: BinarySnapshot;
  onRestore: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(snapshot.name);

  const handleStartEdit = useCallback(() => {
    setEditName(snapshot.name);
    setIsEditing(true);
  }, [snapshot.name]);

  const handleSaveEdit = useCallback(() => {
    if (editName.trim() && editName !== snapshot.name) {
      onRename(snapshot.id, editName.trim());
    }
    setIsEditing(false);
  }, [editName, snapshot.id, snapshot.name, onRename]);

  const handleCancelEdit = useCallback(() => {
    setEditName(snapshot.name);
    setIsEditing(false);
  }, [snapshot.name]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (isImeComposing(e)) return;
      if (e.key === "Enter") {
        handleSaveEdit();
      } else if (e.key === "Escape") {
        // The name's own Escape: it must not go on to close the dialog around it.
        e.stopPropagation();
        handleCancelEdit();
      }
    },
    [handleSaveEdit, handleCancelEdit],
  );

  return (
    <div className="flex items-center gap-3 p-3 rounded border border-retro-grid/30 bg-retro-dark/50 hover:border-retro-grid/50 transition-colors">
      {/* Snapshot icon */}
      <div className="w-10 h-10 rounded bg-retro-violet/20 flex items-center justify-center flex-shrink-0">
        <CameraIcon className="w-5 h-5 text-retro-violet" />
      </div>

      {/* Snapshot info */}
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
              className="flex-1 bg-retro-dark border border-retro-cyan/50 rounded px-2 py-1 text-sm text-white focus:outline-none focus:border-retro-cyan"
            />
            <button onClick={handleSaveEdit} className="p-1 text-green-400 hover:text-green-300" title="Save">
              <CheckmarkStrokeIcon className="w-4 h-4" />
            </button>
            <button onClick={handleCancelEdit} className="p-1 text-gray-400 hover:text-gray-300" title="Cancel">
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <h4 className="text-sm font-medium text-white truncate">{snapshot.name}</h4>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-400">
              <span>{formatFileSize(snapshot.fileSize)}</span>
              <span className="text-gray-600">|</span>
              <span>{formatRelativeTime(snapshot.createdAt)}</span>
            </div>
            {snapshot.description && <p className="text-xs text-gray-400 mt-1 truncate">{snapshot.description}</p>}
          </>
        )}
      </div>

      {/* Actions */}
      {!isEditing && (
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => onRestore(snapshot.id)}
            className="px-2 py-1 text-xs text-retro-cyan hover:bg-retro-cyan/10 rounded transition-colors"
            title="Restore this snapshot"
          >
            Restore
          </button>
          <button
            onClick={handleStartEdit}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-retro-grid/20 rounded transition-colors"
            title="Rename"
          >
            <EditIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete(snapshot.id)}
            className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
            title="Delete"
          >
            <DeleteIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * New snapshot form component
 */
function NewSnapshotForm({
  onSubmit,
  onCancel,
  disabled,
}: {
  onSubmit: (name: string, description?: string) => void;
  onCancel: () => void;
  disabled?: boolean;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (name.trim()) {
        onSubmit(name.trim(), description.trim() || undefined);
        setName("");
        setDescription("");
      }
    },
    [name, description, onSubmit],
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Snapshot name"
          disabled={disabled}
          className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan disabled:opacity-50"
        />
      </div>
      <div>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          disabled={disabled}
          className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan disabled:opacity-50"
        />
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" variant="cyan" disabled={disabled || !name.trim()} className="flex-1">
          Create Snapshot
        </Button>
      </div>
    </form>
  );
}

/**
 * Snapshots management modal
 */
export function SnapshotsModal({
  isOpen,
  onClose,
  snapshots,
  loading = false,
  loadError = null,
  onRetry,
  count,
  maxSnapshots,
  isAtCapacity,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onDeleteAllSnapshots,
  onRenameSnapshot,
}: SnapshotsModalProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [confirmingDeleteAll, setConfirmingDeleteAll] = useState(false);

  // Get snapshot name for delete/restore confirmations
  const deleteSnapshot = snapshots.find((s) => s.id === deleteId);

  // Handle create
  const handleCreate = useCallback(
    async (name: string, description?: string) => {
      setIsCreating(true);
      try {
        // The form stays open when the snapshot could not be saved.
        if (await onCreateSnapshot(name, description)) {
          setShowNewForm(false);
        }
      } finally {
        setIsCreating(false);
      }
    },
    [onCreateSnapshot],
  );

  // Restoring is one edit that undo takes back, so there is nothing to ask first.
  const handleRestore = useCallback(
    async (id: string) => {
      if (await onRestoreSnapshot(id)) onClose();
    },
    [onRestoreSnapshot, onClose],
  );

  // Handle delete
  const handleDelete = useCallback(async () => {
    if (!deleteId) return;
    await onDeleteSnapshot(deleteId);
    setDeleteId(null);
  }, [deleteId, onDeleteSnapshot]);

  // Handle delete all
  const handleDeleteAll = useCallback(async () => {
    await onDeleteAllSnapshots();
    setConfirmingDeleteAll(false);
  }, [onDeleteAllSnapshots]);

  // Handle rename
  const handleRename = useCallback(
    async (id: string, newName: string) => {
      await onRenameSnapshot(id, newName);
    },
    [onRenameSnapshot],
  );

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} size="lg" maxHeight="80vh" ariaLabel="Manage Snapshots">
        <ModalHeader onClose={onClose} showCloseButton>
          <div className="flex items-center gap-3">
            <CameraIcon className="w-6 h-6 text-retro-violet" />
            <div>
              <h2 className="text-lg font-semibold text-white">Snapshots</h2>
              <p className="text-xs text-gray-400">
                {count} of {maxSnapshots} snapshots used
              </p>
            </div>
          </div>
        </ModalHeader>

        <ModalContent scrollable>
          {/* New snapshot section */}
          {!showNewForm ? (
            <div className="mb-4">
              <Button variant="violet" onClick={() => setShowNewForm(true)} disabled={isAtCapacity || !!loadError} className="w-full">
                {isAtCapacity ? "Maximum Snapshots Reached" : "Create New Snapshot"}
              </Button>
              {isAtCapacity && (
                <p className="text-xs text-gray-400 mt-2 text-center">
                  Delete an existing snapshot to create a new one.
                </p>
              )}
            </div>
          ) : (
            <div className="mb-4 p-4 rounded border border-retro-violet/30 bg-retro-violet/5">
              <h3 className="text-sm font-medium text-retro-violet-text mb-3">New Snapshot</h3>
              <NewSnapshotForm onSubmit={handleCreate} onCancel={() => setShowNewForm(false)} disabled={isCreating} />
            </div>
          )}

          {/* Snapshots list */}
          {loadError ? (
            // Not an empty list: the snapshots are there, and could not be read.
            <div role="alert" className="p-4 bg-red-500/10 border border-red-500/30 rounded text-center">
              <p className="text-sm text-red-400 mb-3">{loadError}</p>
              {onRetry && (
                <Button variant="ghost" size="sm" onClick={onRetry}>
                  Try Again
                </Button>
              )}
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-8">
              <SpinnerIcon className="animate-spin h-6 w-6 text-retro-violet" />
            </div>
          ) : snapshots.length === 0 ? (
            <div className="text-center py-8">
              <CameraIcon className="w-12 h-12 mx-auto text-gray-600 mb-3" />
              <p className="text-gray-400">No snapshots yet</p>
              <p className="text-sm text-gray-400 mt-1">Create a snapshot to save a version of your work.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {snapshots.map((snapshot) => (
                <SnapshotItem
                  key={snapshot.id}
                  snapshot={snapshot}
                  onRestore={(id) => void handleRestore(id)}
                  onRename={handleRename}
                  onDelete={setDeleteId}
                />
              ))}
            </div>
          )}
        </ModalContent>

        <ModalFooter>
          <div className="flex items-center justify-between gap-3">
            {/* Making room, or clearing out, without deleting them one by one. */}
            {!loading && snapshots.length > 0 ? (
              <button
                onClick={() => setConfirmingDeleteAll(true)}
                className="px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10 rounded transition-colors"
              >
                Delete All
              </button>
            ) : (
              <span />
            )}
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </ModalFooter>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Snapshot"
        message={`Are you sure you want to delete "${deleteSnapshot?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
        variant="danger"
      />

      {/* Delete all confirmation */}
      <ConfirmDialog
        isOpen={confirmingDeleteAll}
        title="Delete All Snapshots"
        message={`Are you sure you want to delete all ${snapshots.length} snapshots? This action cannot be undone.`}
        confirmLabel="Delete All"
        cancelLabel="Cancel"
        onConfirm={handleDeleteAll}
        onCancel={() => setConfirmingDeleteAll(false)}
        variant="danger"
      />

    </>
  );
}
