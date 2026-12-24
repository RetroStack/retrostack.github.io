/**
 * Snapshots Modal
 *
 * Generic modal component for managing snapshots.
 * Provides the common structure and behavior, with customization
 * through render props and configuration.
 *
 * @module core/components/SnapshotsModal/SnapshotsModal
 */
"use client";

import { useState, useCallback, useEffect, type ReactNode } from "react";
import { Modal, ModalHeader, ModalContent, ModalFooter } from "@/core/components/Modal";
import type { SnapshotBase } from "@/core/lib/storage/snapshotInterfaces";
import type { SnapshotsModalBaseProps } from "./types";
import { NewSnapshotForm } from "./NewSnapshotForm";
import { SnapshotListItem } from "./SnapshotListItem";

// Inline icons
const ArchiveIcon = () => (
  <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
    />
  </svg>
);

const ErrorIcon = () => (
  <svg className="w-8 h-8 mx-auto mb-2 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
    />
  </svg>
);

const SpinnerIcon = () => (
  <div className="w-6 h-6 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
);

export interface SnapshotsModalProps<T extends SnapshotBase> extends SnapshotsModalBaseProps<T> {
  /** Generate initial name for new snapshots */
  generateInitialName?: () => string;
  /** Whether to show description field in create form */
  showDescriptionField?: boolean;
  /** Callback when a snapshot is selected */
  onSelectSnapshot?: (snapshotId: string | null) => void;
  /** Currently selected snapshot ID */
  selectedSnapshotId?: string | null;
  /** Whether to show a preview panel */
  showPreviewPanel?: boolean;
  /** Width of preview panel */
  previewPanelWidth?: string;
  /** Custom content for main list area */
  children?: ReactNode;
}

/**
 * Default name generator
 */
function defaultGenerateName(): string {
  const timestamp = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return `Snapshot - ${timestamp}`;
}

/**
 * Generic snapshots management modal
 */
export function SnapshotsModal<T extends SnapshotBase>({
  isOpen,
  onClose,
  snapshots,
  loading = false,
  error = null,
  isAtCapacity = false,
  maxSnapshots = 10,
  title = "Snapshots",
  subtitle,
  size = "xl",
  onSave,
  onDelete,
  onRename,
  renderSnapshotInfo,
  renderPreview,
  renderFooter,
  generateInitialName = defaultGenerateName,
  showDescriptionField = false,
  onSelectSnapshot,
  selectedSnapshotId = null,
  showPreviewPanel = false,
  previewPanelWidth = "w-72",
  children,
}: SnapshotsModalProps<T>) {
  const [initialName, setInitialName] = useState("");

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Modal state reset on open/close is intentional
      setInitialName(generateInitialName());
      onSelectSnapshot?.(null);
    }
  }, [isOpen, generateInitialName, onSelectSnapshot]);

  // Handle save
  const handleSave = useCallback(
    async (name: string, description?: string) => {
      const success = await onSave(name, description);
      if (success) {
        setInitialName(generateInitialName());
      }
      return success;
    },
    [onSave, generateInitialName],
  );

  // Handle select
  const handleSelect = useCallback(
    (snapshotId: string) => {
      if (selectedSnapshotId === snapshotId) {
        onSelectSnapshot?.(null);
      } else {
        onSelectSnapshot?.(snapshotId);
      }
    },
    [selectedSnapshotId, onSelectSnapshot],
  );

  // Handle delete
  const handleDelete = useCallback(
    async (snapshotId: string) => {
      await onDelete(snapshotId);
      if (selectedSnapshotId === snapshotId) {
        onSelectSnapshot?.(null);
      }
    },
    [onDelete, selectedSnapshotId, onSelectSnapshot],
  );

  // Handle rename
  const handleRename = useCallback(
    async (snapshotId: string, newName: string) => {
      return onRename(snapshotId, newName);
    },
    [onRename],
  );

  const selectedSnapshot = snapshots.find((s) => s.id === selectedSnapshotId) ?? null;
  const defaultSubtitle = `Save and restore states (${snapshots.length}/${maxSnapshots})`;

  return (
    <Modal ariaLabel="Snapshots" isOpen={isOpen} onClose={onClose} size={size} maxHeight="90vh">
      <ModalHeader onClose={onClose} showCloseButton>
        <div>
          <h2 className="text-lg font-medium text-white">{title}</h2>
          <p className="text-xs text-gray-400 mt-0.5">{subtitle ?? defaultSubtitle}</p>
        </div>
      </ModalHeader>

      <ModalContent className="p-0 flex-1 overflow-hidden flex flex-col">
        {children ?? (
          <div className={`flex-1 overflow-hidden flex ${showPreviewPanel ? "flex-col md:flex-row" : "flex-col"}`}>
            {/* Snapshots list */}
            <div
              className={`flex-1 overflow-y-auto p-4 ${showPreviewPanel ? "border-r border-retro-grid/30" : ""}`}
            >
              {/* New snapshot form */}
              <div className="mb-4">
                <NewSnapshotForm
                  disabled={loading || !!error}
                  isAtCapacity={isAtCapacity}
                  maxSnapshots={maxSnapshots}
                  onSubmit={handleSave}
                  showDescription={showDescriptionField}
                  initialName={initialName}
                />
              </div>

              {/* Error state */}
              {error ? (
                <div className="p-4 bg-red-500/10 border border-red-500/30 rounded text-center">
                  <ErrorIcon />
                  <p className="text-sm text-red-400 mb-1">Failed to load snapshots</p>
                  <p className="text-xs text-gray-400">{error}</p>
                </div>
              ) : loading ? (
                <div className="flex items-center justify-center py-8">
                  <SpinnerIcon />
                </div>
              ) : snapshots.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <ArchiveIcon />
                  <p className="text-sm">No snapshots yet</p>
                  <p className="text-xs mt-1">Create one to save your progress</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {snapshots.map((snapshot) => (
                    <SnapshotListItem
                      key={snapshot.id}
                      snapshot={snapshot}
                      isSelected={selectedSnapshotId === snapshot.id}
                      onClick={onSelectSnapshot ? () => handleSelect(snapshot.id) : undefined}
                      onRename={(newName) => handleRename(snapshot.id, newName)}
                      onDelete={() => handleDelete(snapshot.id)}
                      renderInfo={renderSnapshotInfo}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Preview panel */}
            {showPreviewPanel && (
              <div className={`${previewPanelWidth} p-4 bg-retro-dark/30 flex flex-col`}>
                <h3 className="text-sm font-medium text-gray-400 mb-3">Preview</h3>
                {renderPreview ? (
                  renderPreview(selectedSnapshot)
                ) : (
                  <div className="flex-1 flex items-center justify-center text-gray-400">
                    <div className="text-center">
                      <p className="text-sm">Select a snapshot to preview</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </ModalContent>

      {renderFooter && (
        <ModalFooter className="bg-retro-dark/30">
          {renderFooter()}
        </ModalFooter>
      )}
    </Modal>
  );
}
