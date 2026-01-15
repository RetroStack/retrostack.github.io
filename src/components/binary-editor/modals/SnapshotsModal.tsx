/**
 * Binary Editor - Snapshots Modal
 *
 * Modal for managing named snapshots of a binary document.
 * Features:
 * - View list of snapshots with metadata
 * - Create new snapshots
 * - Restore data from snapshots
 * - Rename and delete snapshots
 * - Capacity indicator
 *
 * @module components/binary-editor/modals/SnapshotsModal
 */
"use client";

import { useState, useCallback } from "react";
import {
  Modal,
  ModalHeader,
  ModalContent,
  ModalFooter,
} from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import type { BinarySnapshot } from "@/lib/binary-editor/storage/snapshots";

/**
 * Format file size for display
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Format relative time
 */
function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return "Just now";
}

export interface SnapshotsModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** List of snapshots */
  snapshots: BinarySnapshot[];
  /** Whether snapshots are loading */
  loading?: boolean;
  /** Number of snapshots */
  count: number;
  /** Maximum snapshots allowed */
  maxSnapshots: number;
  /** Whether at capacity */
  atCapacity: boolean;
  /** Callback to create a snapshot */
  onCreateSnapshot: (name: string, description?: string) => Promise<void>;
  /** Callback to restore a snapshot */
  onRestoreSnapshot: (snapshotId: string) => Promise<void>;
  /** Callback to delete a snapshot */
  onDeleteSnapshot: (snapshotId: string) => Promise<void>;
  /** Callback to rename a snapshot */
  onRenameSnapshot: (snapshotId: string, newName: string) => Promise<void>;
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
      if (e.key === "Enter") {
        handleSaveEdit();
      } else if (e.key === "Escape") {
        handleCancelEdit();
      }
    },
    [handleSaveEdit, handleCancelEdit]
  );

  return (
    <div className="flex items-center gap-3 p-3 rounded border border-retro-grid/30 bg-retro-dark/50 hover:border-retro-grid/50 transition-colors">
      {/* Snapshot icon */}
      <div className="w-10 h-10 rounded bg-retro-violet/20 flex items-center justify-center flex-shrink-0">
        <svg
          className="w-5 h-5 text-retro-violet"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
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
            <button
              onClick={handleSaveEdit}
              className="p-1 text-green-400 hover:text-green-300"
              title="Save"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </button>
            <button
              onClick={handleCancelEdit}
              className="p-1 text-gray-400 hover:text-gray-300"
              title="Cancel"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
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
            {snapshot.description && (
              <p className="text-xs text-gray-500 mt-1 truncate">{snapshot.description}</p>
            )}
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
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
          </button>
          <button
            onClick={() => onDelete(snapshot.id)}
            className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
            title="Delete"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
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
    [name, description, onSubmit]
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
          className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan disabled:opacity-50"
        />
      </div>
      <div>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          disabled={disabled}
          className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan disabled:opacity-50"
        />
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button
          type="submit"
          variant="cyan"
          disabled={disabled || !name.trim()}
          className="flex-1"
        >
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
  count,
  maxSnapshots,
  atCapacity,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onRenameSnapshot,
}: SnapshotsModalProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [restoreId, setRestoreId] = useState<string | null>(null);

  // Get snapshot name for delete/restore confirmations
  const deleteSnapshot = snapshots.find((s) => s.id === deleteId);
  const restoreSnapshot = snapshots.find((s) => s.id === restoreId);

  // Handle create
  const handleCreate = useCallback(
    async (name: string, description?: string) => {
      setIsCreating(true);
      try {
        await onCreateSnapshot(name, description);
        setShowNewForm(false);
      } finally {
        setIsCreating(false);
      }
    },
    [onCreateSnapshot]
  );

  // Handle restore
  const handleRestore = useCallback(async () => {
    if (!restoreId) return;
    await onRestoreSnapshot(restoreId);
    setRestoreId(null);
    onClose();
  }, [restoreId, onRestoreSnapshot, onClose]);

  // Handle delete
  const handleDelete = useCallback(async () => {
    if (!deleteId) return;
    await onDeleteSnapshot(deleteId);
    setDeleteId(null);
  }, [deleteId, onDeleteSnapshot]);

  // Handle rename
  const handleRename = useCallback(
    async (id: string, newName: string) => {
      await onRenameSnapshot(id, newName);
    },
    [onRenameSnapshot]
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        size="lg"
        maxHeight="80vh"
        ariaLabel="Manage Snapshots"
      >
        <ModalHeader onClose={onClose} showCloseButton>
          <div className="flex items-center gap-3">
            <svg
              className="w-6 h-6 text-retro-violet"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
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
              <Button
                variant="violet"
                onClick={() => setShowNewForm(true)}
                disabled={atCapacity}
                className="w-full"
              >
                {atCapacity ? "Maximum Snapshots Reached" : "Create New Snapshot"}
              </Button>
              {atCapacity && (
                <p className="text-xs text-gray-500 mt-2 text-center">
                  Delete an existing snapshot to create a new one.
                </p>
              )}
            </div>
          ) : (
            <div className="mb-4 p-4 rounded border border-retro-violet/30 bg-retro-violet/5">
              <h3 className="text-sm font-medium text-retro-violet mb-3">New Snapshot</h3>
              <NewSnapshotForm
                onSubmit={handleCreate}
                onCancel={() => setShowNewForm(false)}
                disabled={isCreating}
              />
            </div>
          )}

          {/* Snapshots list */}
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <svg
                className="animate-spin h-6 w-6 text-retro-violet"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
          ) : snapshots.length === 0 ? (
            <div className="text-center py-8">
              <svg
                className="w-12 h-12 mx-auto text-gray-600 mb-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                />
              </svg>
              <p className="text-gray-400">No snapshots yet</p>
              <p className="text-sm text-gray-500 mt-1">
                Create a snapshot to save a version of your work.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {snapshots.map((snapshot) => (
                <SnapshotItem
                  key={snapshot.id}
                  snapshot={snapshot}
                  onRestore={setRestoreId}
                  onRename={handleRename}
                  onDelete={setDeleteId}
                />
              ))}
            </div>
          )}
        </ModalContent>

        <ModalFooter>
          <div className="flex justify-end">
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

      {/* Restore confirmation */}
      <ConfirmDialog
        isOpen={!!restoreId}
        title="Restore Snapshot"
        message={`This will replace your current work with the snapshot "${restoreSnapshot?.name}". Any unsaved changes will be lost.`}
        confirmLabel="Restore"
        cancelLabel="Cancel"
        onConfirm={handleRestore}
        onCancel={() => setRestoreId(null)}
        variant="warning"
      />
    </>
  );
}
