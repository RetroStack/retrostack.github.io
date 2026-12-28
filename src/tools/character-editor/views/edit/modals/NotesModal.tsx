"use client";

import { useState, useCallback, useEffect, useId } from "react";
import { Button } from "@/core/components/Button";
import { Modal, ModalHeader, ModalContent } from "@/core/components/Modal";
import { CharacterSetNote } from "@/tools/character-editor/lib/types";
import { formatRelativeTime, formatCount } from "@/core/lib/utils/formatting";
import { DeleteIcon } from "@/core/components/icons/ActionIcons";
import { MetadataIcon } from "@/core/components/icons/EditorIcons";
import { ErrorIcon } from "@/core/components/icons/StatusIcons";
import { useToast } from "@/core/components/toast/useToast";
import { formatShortcutHint, useIsMac } from "@/core/hooks/useKeyboardShortcuts";
import { NOTE_DELETED } from "@/tools/character-editor/lib/messages";

export interface NotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  notes: CharacterSetNote[];
  loading: boolean;
  /** Why the notes could not be read: shown in place of the list, and nothing is added meanwhile */
  loadError: string | null;
  /** Why the last add, update or delete failed: shown above the list, which stands */
  actionError: string | null;
  /** Read the notes again */
  onRetry: () => void;
  characterSetName: string;
  onAdd: (text: string) => Promise<boolean>;
  onUpdate: (noteId: string, text: string) => Promise<boolean>;
  onDelete: (noteId: string) => Promise<boolean>;
}

/**
 * Modal for managing notes attached to a character set
 */
export function NotesModal({
  isOpen,
  onClose,
  notes,
  loading,
  loadError,
  actionError,
  onRetry,
  characterSetName,
  onAdd,
  onUpdate,
  onDelete,
}: NotesModalProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const [newNoteText, setNewNoteText] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const toast = useToast();
  const isMac = useIsMac();

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Modal state reset on open/close is intentional
      setNewNoteText("");
      setEditingId(null);
      setConfirmDeleteId(null);
    }
  }, [isOpen]);

  // Handle add new note
  const handleAdd = useCallback(async () => {
    if (!newNoteText.trim()) return;

    setSaving(true);
    const success = await onAdd(newNoteText.trim());
    setSaving(false);

    if (success) {
      setNewNoteText("");
    }
  }, [newNoteText, onAdd]);

  // Handle start editing
  const handleStartEdit = useCallback((note: CharacterSetNote) => {
    setEditingId(note.id);
    setEditingText(note.text);
    setConfirmDeleteId(null);
  }, []);

  // Handle finish editing
  const handleFinishEdit = useCallback(async () => {
    if (editingId && editingText.trim()) {
      await onUpdate(editingId, editingText.trim());
    }
    setEditingId(null);
    setEditingText("");
  }, [editingId, editingText, onUpdate]);

  // Handle cancel editing
  const handleCancelEdit = useCallback(() => {
    setEditingId(null);
    setEditingText("");
  }, []);

  // Handle delete
  const handleDelete = useCallback(
    async (noteId: string) => {
      const deleted = await onDelete(noteId);
      setConfirmDeleteId(null);
      // The question was asked in the note's row, and this is its answer. A failure has its own line.
      if (deleted) toast.success(NOTE_DELETED);
    },
    [onDelete, toast],
  );

  return (
    <Modal ariaLabel="Notes" isOpen={isOpen} onClose={onClose} size="lg" maxHeight="80vh">
      <ModalHeader onClose={onClose} showCloseButton>
        <div>
          <h2 className="text-lg font-medium text-white">Notes</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {formatCount(notes.length, "note")} for {characterSetName}
          </p>
        </div>
      </ModalHeader>

      <ModalContent className="p-4">
        {/* Add new note form */}
        <div className="mb-4 p-3 bg-retro-dark/50 rounded border border-retro-grid/30">
          <label htmlFor={`${fieldId}-add-new-note`} className="block text-xs text-gray-400 mb-1">Add New Note</label>
          <textarea
            id={`${fieldId}-add-new-note`}
            value={newNoteText}
            onChange={(e) => setNewNoteText(e.target.value)}
            placeholder="Type your note here..."
            className="w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan resize-none"
            rows={3}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && newNoteText.trim()) {
                handleAdd();
              }
            }}
          />
          <div className="flex justify-between items-center mt-2">
            <span className="text-xs text-gray-400">{formatShortcutHint("Ctrl+Enter", isMac)} to save</span>
            <Button onClick={handleAdd} disabled={!newNoteText.trim() || saving || !!loadError} variant="cyan" size="sm">
              {saving ? "Adding..." : "Add Note"}
            </Button>
          </div>
        </div>

        {/* An action that failed: said above the list, which is as it was */}
        {actionError && !loadError && (
          <p role="alert" className="mb-3 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-sm text-red-400">
            {actionError}
          </p>
        )}

        {/* Notes list */}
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
        ) : notes.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
              />
            </svg>
            <p className="text-sm">No notes yet</p>
            <p className="text-xs mt-1">Add a note to keep track of your work</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notes.map((note) => (
              <div key={note.id} className="p-3 rounded border bg-retro-dark/30 border-retro-grid/30">
                {editingId === note.id ? (
                  // Edit mode
                  <div>
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full px-2 py-1.5 bg-retro-dark border border-retro-cyan rounded text-sm text-white focus:outline-none resize-none"
                      rows={3}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          handleFinishEdit();
                        } else if (e.key === "Escape") {
                          // The note's own Escape: it must not go on to close the dialog around it.
                          e.stopPropagation();
                          handleCancelEdit();
                        }
                      }}
                    />
                    <div className="flex justify-end gap-2 mt-2">
                      <Button onClick={handleCancelEdit} variant="ghost" size="sm">
                        Cancel
                      </Button>
                      <Button onClick={handleFinishEdit} disabled={!editingText.trim()} variant="cyan" size="sm">
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  // View mode
                  <>
                    <p className="text-sm text-gray-200 whitespace-pre-wrap">{note.text}</p>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-retro-grid/20">
                      <div className="text-xs text-gray-400">
                        <span>Created {formatRelativeTime(note.createdAt)}</span>
                        {note.updatedAt !== note.createdAt && (
                          <span className="ml-2">(edited {formatRelativeTime(note.updatedAt)})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleStartEdit(note)}
                          className="p-1 text-gray-400 hover:text-white transition-colors"
                          title="Edit"
                        >
                          <MetadataIcon className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === note.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleDelete(note.id)}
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
                            onClick={() => setConfirmDeleteId(note.id)}
                            className="p-1 text-gray-400 hover:text-red-400 transition-colors"
                            title="Delete"
                          >
                            <DeleteIcon className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </ModalContent>
    </Modal>
  );
}
