"use client";

import { useState, useCallback, useEffect, useMemo, useRef, useId } from "react";
import { Button } from "@/core/components/Button";
import { Modal, ModalHeader, ModalContent, ModalFooter } from "@/core/components/Modal";
import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import type { RestoredSnapshot } from "@/tools/character-editor/lib/snapshotRestore";
import { findChangedCharacterIndices } from "@/tools/character-editor/lib/utils";
import { formatRelativeTime, formatCount } from "@/core/lib/utils/formatting";
import { Snapshot } from "@/tools/character-editor/lib/storage/snapshots";
import { CharacterPreviewGrid } from "@/tools/character-editor/components/character/CharacterPreviewGrid";
import { CharacterDiffGridItem } from "@/tools/character-editor/components/character/CharacterDiffGridItem";
import { SelectionModeBar } from "@/core/components/SelectionModeBar";
import { useDragSelect } from "@/core/hooks/useDragSelect";
import { isImeComposing } from "@/core/lib/utils/composition";
import { defaultSnapshotName } from "@/core/lib/storage/snapshotUtils";
import { DeleteIcon } from "@/core/components/icons/ActionIcons";
import { MetadataIcon } from "@/core/components/icons/EditorIcons";
import { ArchiveIcon, ErrorIcon } from "@/core/components/icons/StatusIcons";

type Step = "list" | "select-chars";

export interface SnapshotsModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshots: Snapshot[];
  loading: boolean;
  /** Why the snapshots could not be read: shown in place of the list, and nothing is saved meanwhile */
  loadError: string | null;
  /** Why the last save, restore, rename or delete failed: shown above the list, which stands */
  actionError: string | null;
  /** Read the snapshots again */
  onRetry: () => void;
  isAtCapacity: boolean;
  maxSnapshots: number;
  currentCharacters: Character[];
  currentConfig: CharacterSetConfig;
  foregroundColor: string;
  backgroundColor: string;
  onSave: (name: string) => Promise<boolean>;
  /** Read a snapshot for the preview: its characters and the dimensions it was taken at. */
  onRestore: (snapshotId: string) => Promise<RestoredSnapshot | null>;
  onDelete: (snapshotId: string) => Promise<boolean>;
  onRename: (snapshotId: string, newName: string) => Promise<boolean>;
  onRestoreApply: (restored: RestoredSnapshot, selectedIndices: Set<number>, snapshotName?: string) => void;
}

/** A snapshot's age, how many characters it holds and their size: under its name in the list. */
function SnapshotFacts({ snapshot }: { snapshot: Snapshot }) {
  return (
    <div className="flex items-center gap-2 mt-1">
      <span className="text-xs text-gray-400">{formatRelativeTime(snapshot.createdAt)}</span>
      <span className="text-xs text-gray-600">|</span>
      <span className="text-xs text-gray-400">{formatCount(snapshot.characterCount, "char")}</span>
      <span className="text-xs text-gray-600">|</span>
      <span className="text-xs text-gray-400">
        {snapshot.config.width}x{snapshot.config.height}
      </span>
    </div>
  );
}

/**
 * Modal for managing snapshots
 */
export function SnapshotsModal({
  isOpen,
  onClose,
  snapshots,
  loading,
  loadError,
  actionError,
  onRetry,
  isAtCapacity,
  maxSnapshots,
  currentCharacters,
  currentConfig,
  foregroundColor,
  backgroundColor,
  onSave,
  onRestore,
  onDelete,
  onRename,
  onRestoreApply,
}: SnapshotsModalProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const [newSnapshotName, setNewSnapshotName] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedSnapshot, setSelectedSnapshot] = useState<string | null>(null);
  // The snapshot being previewed. It has dimensions of its own: the set may
  // have been resized since it was taken.
  const [preview, setPreview] = useState<RestoredSnapshot | null>(null);
  const previewCharacters = preview?.characters ?? null;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Selection step state
  const [step, setStep] = useState<Step>("list");
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [lastClickedIndex, setLastClickedIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Modal state reset on open/close is intentional
      setNewSnapshotName(defaultSnapshotName());
      setSelectedSnapshot(null);
      setPreview(null);
      setEditingId(null);
      setConfirmDeleteId(null);
      // Reset selection step state
      setStep("list");
      setSelectedIndices(new Set());
      setIsSelectionMode(false);
      setLastClickedIndex(null);
    }
  }, [isOpen]);

  // Calculate changed character indices for diff highlighting
  const changedIndices = useMemo(() => {
    if (!previewCharacters) return new Set<number>();
    return findChangedCharacterIndices(previewCharacters, currentCharacters);
  }, [previewCharacters, currentCharacters]);

  // Handle save new snapshot
  const handleSave = useCallback(async () => {
    if (!newSnapshotName.trim()) return;

    setSaving(true);
    const success = await onSave(newSnapshotName.trim());
    setSaving(false);

    if (success) {
      setNewSnapshotName(defaultSnapshotName());
    }
  }, [newSnapshotName, onSave]);

  // Handle select snapshot for preview
  const handleSelect = useCallback(
    async (snapshotId: string) => {
      if (selectedSnapshot === snapshotId) {
        setSelectedSnapshot(null);
        setPreview(null);
        return;
      }

      setSelectedSnapshot(snapshotId);
      // Null when it could not be read. The preview is cleared then too: left
      // on the snapshot chosen before, Restore would apply that one's
      // characters under this one's name.
      setPreview(await onRestore(snapshotId));
    },
    [selectedSnapshot, onRestore],
  );

  // Handle transition to selection step
  const handleStartRestore = useCallback(() => {
    if (previewCharacters) {
      // Select all characters by default
      setSelectedIndices(new Set(previewCharacters.map((_, i) => i)));
      setIsSelectionMode(true);
      setStep("select-chars");
    }
  }, [previewCharacters]);

  // Handle back to list
  const handleBackToList = useCallback(() => {
    setStep("list");
    setSelectedIndices(new Set());
    setIsSelectionMode(false);
    setLastClickedIndex(null);
  }, []);

  // Handle final restore with selected characters
  const handleConfirmRestore = useCallback(() => {
    if (preview && selectedSnapshot && selectedIndices.size > 0) {
      const snapshot = snapshots.find((s) => s.id === selectedSnapshot);
      onRestoreApply(preview, selectedIndices, snapshot?.name);
      onClose();
    }
  }, [preview, selectedSnapshot, selectedIndices, snapshots, onRestoreApply, onClose]);

  // Handle character selection click
  const handleCharacterClick = useCallback(
    (index: number, shiftKey: boolean, ctrlKey: boolean) => {
      setSelectedIndices((prev) => {
        const newSet = new Set(prev);

        if (shiftKey && lastClickedIndex !== null) {
          // Range selection
          const start = Math.min(lastClickedIndex, index);
          const end = Math.max(lastClickedIndex, index);
          for (let i = start; i <= end; i++) {
            newSet.add(i);
          }
        } else if (ctrlKey || isSelectionMode) {
          // Toggle selection
          if (newSet.has(index)) {
            newSet.delete(index);
          } else {
            newSet.add(index);
          }
        } else {
          // Single selection (not typical in this use case, but support it)
          if (newSet.has(index)) {
            newSet.delete(index);
          } else {
            newSet.add(index);
          }
        }

        return newSet;
      });
      setLastClickedIndex(index);
    },
    [lastClickedIndex, isSelectionMode],
  );

  // Handle long press to enter selection mode
  const handleLongPress = useCallback((index: number) => {
    setIsSelectionMode(true);
    setSelectedIndices((prev) => {
      const newSet = new Set(prev);
      newSet.add(index);
      return newSet;
    });
  }, []);

  // Handle select all
  const handleSelectAll = useCallback(() => {
    if (previewCharacters) {
      setSelectedIndices(new Set(previewCharacters.map((_, i) => i)));
    }
  }, [previewCharacters]);

  // Handle clear selection
  const handleClearSelection = useCallback(() => {
    setSelectedIndices(new Set());
  }, []);

  // Handle exit selection mode
  const handleExitSelectionMode = useCallback(() => {
    setIsSelectionMode(false);
  }, []);

  // Get index from point for drag select
  const getIndexFromPoint = useCallback((clientX: number, clientY: number): number | null => {
    const element = document.elementFromPoint(clientX, clientY);
    if (!element) return null;

    // Find the closest element with data-grid-index
    const gridItem = element.closest("[data-grid-index]");
    if (!gridItem) return null;

    const indexStr = gridItem.getAttribute("data-grid-index");
    if (!indexStr) return null;

    return parseInt(indexStr, 10);
  }, []);

  // Toggle selection for drag select
  const handleDragToggle = useCallback((index: number) => {
    setSelectedIndices((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  }, []);

  // Drag select hook
  const dragSelect = useDragSelect({
    enabled: isSelectionMode,
    onItemTouched: handleDragToggle,
    getIndexFromPoint,
  });

  // Handle delete
  const handleDelete = useCallback(
    async (snapshotId: string) => {
      const deleted = await onDelete(snapshotId);
      if (deleted && selectedSnapshot === snapshotId) {
        setSelectedSnapshot(null);
        setPreview(null);
      }
      setConfirmDeleteId(null);
    },
    [onDelete, selectedSnapshot],
  );

  // Handle rename
  const handleStartRename = useCallback((snapshot: Snapshot) => {
    setEditingId(snapshot.id);
    setEditingName(snapshot.name);
  }, []);

  const handleFinishRename = useCallback(async () => {
    if (editingId && editingName.trim()) {
      await onRename(editingId, editingName.trim());
    }
    setEditingId(null);
    setEditingName("");
  }, [editingId, editingName, onRename]);

  return (
    <Modal ariaLabel="Snapshots" isOpen={isOpen} onClose={onClose} size="4xl" maxHeight="90vh">
      <ModalHeader onClose={step === "list" ? onClose : handleBackToList} showCloseButton>
        <div>
          <h2 className="text-lg font-medium text-white">{step === "list" ? "Snapshots" : "Select Characters"}</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {step === "list"
              ? `Save and restore character set states (${snapshots.length}/${maxSnapshots})`
              : `Choose which characters to restore from "${snapshots.find((s) => s.id === selectedSnapshot)?.name || "snapshot"}"`}
          </p>
        </div>
      </ModalHeader>

      <ModalContent className="p-0 flex-1 overflow-hidden flex flex-col">
        {step === "list" ? (
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
            {/* Snapshots list */}
            <div className="flex-1 overflow-y-auto p-4 border-r border-retro-grid/30">
              {/* New snapshot form */}
              <div className="mb-4 p-3 bg-retro-dark/50 rounded border border-retro-grid/30">
                <label htmlFor={`${fieldId}-create-new-snapshot`} className="block text-xs text-gray-400 mb-1">Create New Snapshot</label>
                <div className="flex gap-2">
                  <input
                    id={`${fieldId}-create-new-snapshot`}
                    type="text"
                    value={newSnapshotName}
                    onChange={(e) => setNewSnapshotName(e.target.value)}
                    placeholder="Snapshot name"
                    className="flex-1 px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newSnapshotName.trim() && !isAtCapacity && !isImeComposing(e)) {
                        handleSave();
                      }
                    }}
                  />
                  <Button
                    onClick={handleSave}
                    disabled={!newSnapshotName.trim() || saving || isAtCapacity || !!loadError}
                    variant="cyan"
                    size="sm"
                  >
                    {saving ? "Saving..." : "Save"}
                  </Button>
                </div>
                {isAtCapacity && (
                  <p className="text-xs text-orange-400 mt-1">
                    Maximum snapshots reached. Delete one to save a new one.
                  </p>
                )}
              </div>

              {/* An action that failed: said above the list, which is as it was */}
              {actionError && !loadError && (
                <p role="alert" className="mb-3 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-sm text-red-400">
                  {actionError}
                </p>
              )}

              {/* Snapshots list */}
              {loadError ? (
                <div role="alert" className="p-4 bg-red-500/10 border border-red-500/30 rounded text-center">
                  <ErrorIcon className="w-8 h-8 mx-auto mb-2 text-red-400" />
                  <p className="text-sm text-red-400 mb-3">{loadError}</p>
                  <Button onClick={onRetry} variant="ghost" size="sm">
                    Try Again
                  </Button>
                </div>
              ) : loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
                </div>
              ) : snapshots.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <ArchiveIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No snapshots yet</p>
                  <p className="text-xs mt-1">Create one to save your progress</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {snapshots.map((snapshot) => (
                    <div
                      key={snapshot.id}
                      className={`p-3 rounded border transition-colors cursor-pointer ${
                        selectedSnapshot === snapshot.id
                          ? "bg-retro-cyan/10 border-retro-cyan"
                          : "bg-retro-dark/30 border-retro-grid/30 hover:border-retro-grid/50"
                      }`}
                      onClick={() => handleSelect(snapshot.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {editingId === snapshot.id ? (
                          <div className="flex-1 min-w-0">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              className="w-full px-2 py-1 bg-retro-dark border border-retro-cyan rounded text-sm text-white focus:outline-none"
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => {
                                if (isImeComposing(e)) return;
                                if (e.key === "Enter") {
                                  handleFinishRename();
                                } else if (e.key === "Escape") {
                                  // The name's own Escape: it must not go on to close the dialog around it.
                                  e.stopPropagation();
                                  setEditingId(null);
                                }
                              }}
                              onBlur={handleFinishRename}
                            />
                            <SnapshotFacts snapshot={snapshot} />
                          </div>
                        ) : (
                          // The row's own button: what Tab reaches, and what Enter or Space
                          // chooses. Restore is offered for the snapshot chosen, so without
                          // it the keyboard could rename and delete one and never restore it.
                          // The row holds its Rename and Delete, so it is no button itself;
                          // a click beside this one is the row's as before.
                          <button
                            type="button"
                            aria-pressed={selectedSnapshot === snapshot.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelect(snapshot.id);
                            }}
                            className="flex-1 min-w-0 text-left rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-retro-cyan focus-visible:outline-offset-2"
                          >
                            <h3 className="text-sm text-white font-medium truncate">{snapshot.name}</h3>
                            <SnapshotFacts snapshot={snapshot} />
                          </button>
                        )}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartRename(snapshot);
                            }}
                            className="p-1 text-gray-400 hover:text-white transition-colors"
                            title="Rename"
                          >
                            <MetadataIcon className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === snapshot.id ? (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => handleDelete(snapshot.id)}
                                className="px-2 py-0.5 text-xs bg-red-500/20 border border-red-500 rounded text-red-400 hover:bg-red-500/30"
                              >
                                Delete
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 text-xs border border-retro-grid/50 rounded text-gray-400 hover:text-white"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(snapshot.id);
                              }}
                              className="p-1 text-gray-400 hover:text-red-400 transition-colors"
                              title="Delete"
                            >
                              <DeleteIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Preview panel */}
            <div className="w-full md:w-72 p-4 bg-retro-dark/30 flex flex-col">
              <h3 className="text-sm font-medium text-gray-400 mb-3">Preview</h3>
              {selectedSnapshot && preview && previewCharacters ? (
                <>
                  <div className="flex-1 overflow-auto bg-retro-dark rounded border border-retro-grid/30 p-2 mb-3">
                    <CharacterPreviewGrid
                      characters={previewCharacters.slice(0, 64)}
                      config={preview.config}
                      foregroundColor={foregroundColor}
                      backgroundColor={backgroundColor}
                      smallScale={2}
                      maxCharacters={64}
                    />
                    {previewCharacters.length > 64 && (
                      <p className="text-xs text-gray-400 mt-2 text-center">
                        +{previewCharacters.length - 64} more characters
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleStartRestore} variant="cyan" size="sm" className="flex-1">
                      Restore This Snapshot
                    </Button>
                  </div>
                  <p className="text-xs text-gray-400 mt-2 text-center">Click to select characters to restore</p>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-400">
                  <div className="text-center">
                    <svg
                      className="w-12 h-12 mx-auto mb-2 opacity-50"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                    <p className="text-sm">Select a snapshot to preview</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Selection step */
          <div className="flex-1 flex flex-col overflow-hidden relative">
            {/* Header */}
            <div className="p-4 border-b border-retro-grid/30 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-white">Select Characters to Restore</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {selectedIndices.size} of {previewCharacters?.length || 0} selected
                  {changedIndices.size > 0 && (
                    <span className="ml-2 text-amber-500">({changedIndices.size} changed)</span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSelectAll}
                  className="px-2 py-1 text-xs text-gray-400 hover:text-retro-cyan transition-colors"
                >
                  Select All
                </button>
                <button
                  onClick={handleClearSelection}
                  className="px-2 py-1 text-xs text-gray-400 hover:text-retro-pink transition-colors"
                >
                  Select None
                </button>
              </div>
            </div>

            {/* Character grid */}
            <div
              ref={gridRef}
              className="flex-1 overflow-auto p-4"
              onTouchStart={dragSelect.onTouchStart}
              onTouchMove={dragSelect.onTouchMove}
              onTouchEnd={dragSelect.onTouchEnd}
              onTouchCancel={dragSelect.onTouchCancel}
              onMouseDown={dragSelect.onMouseDown}
              onMouseMove={dragSelect.onMouseMove}
              onMouseUp={dragSelect.onMouseUp}
              onClickCapture={dragSelect.onClickCapture}
            >
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(auto-fill, minmax(${(preview?.config ?? currentConfig).width * 3 + 8}px, max-content))`,
                }}
              >
                {previewCharacters?.map((char, index) => (
                  <CharacterDiffGridItem
                    key={index}
                    character={char}
                    comparisonCharacter={currentCharacters[index]}
                    index={index}
                    isSelected={selectedIndices.has(index)}
                    isSelectionMode={isSelectionMode}
                    onClick={handleCharacterClick}
                    onLongPress={handleLongPress}
                    scale={3}
                    foregroundColor={foregroundColor}
                    backgroundColor={backgroundColor}
                  />
                ))}
              </div>
            </div>

            {/* Footer with actions */}
            <div className="p-4 border-t border-retro-grid/30 flex items-center justify-between bg-retro-dark/50">
              <Button onClick={handleBackToList} variant="ghost" size="sm">
                Back
              </Button>
              <Button onClick={handleConfirmRestore} variant="cyan" size="sm" disabled={selectedIndices.size === 0}>
                Restore {formatCount(selectedIndices.size, "Character")}
              </Button>
            </div>

            {/* Selection mode bar */}
            <SelectionModeBar
              isVisible={isSelectionMode}
              selectionCount={selectedIndices.size}
              totalItems={previewCharacters?.length || 0}
              onSelectAll={handleSelectAll}
              onClearSelection={handleClearSelection}
              onExitMode={handleExitSelectionMode}
              fixed={false}
            />
          </div>
        )}
      </ModalContent>

      {step === "list" && (
        <ModalFooter className="bg-retro-dark/30">
          <div className="flex items-center gap-4">
            <div>
              <h4 className="text-xs text-gray-400 mb-1">Current State</h4>
              <CharacterPreviewGrid
                characters={currentCharacters.slice(0, 16)}
                config={currentConfig}
                foregroundColor={foregroundColor}
                backgroundColor={backgroundColor}
                smallScale={2}
                maxCharacters={16}
              />
            </div>
            <div className="text-xs text-gray-400">
              <p>{formatCount(currentCharacters.length, "character")}</p>
              <p>
                {currentConfig.width}x{currentConfig.height} px
              </p>
            </div>
          </div>
        </ModalFooter>
      )}
    </Modal>
  );
}
