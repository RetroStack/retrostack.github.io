"use client";

import { createPortal } from "react-dom";
import { Modal, ModalHeader, ModalContent } from "@/core/components/Modal";
import { CharacterSetNote } from "@/tools/character-editor/lib/types";
import { formatRelativeTime } from "@/core/lib/utils/formatting";
import { NotesIcon } from "@/core/components/icons/StatusIcons";

export interface NotesPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  notes: CharacterSetNote[];
  characterSetName: string;
}

/**
 * Read-only modal for previewing notes attached to a character set
 * Uses a portal to render at document body level to avoid z-index issues
 */
export function NotesPreviewModal({ isOpen, onClose, notes, characterSetName }: NotesPreviewModalProps) {
  // Don't render on server or if not open
  if (typeof document === "undefined" || !isOpen) return null;

  const modalContent = (
    <Modal ariaLabel="Notes" isOpen={isOpen} onClose={onClose} size="md" maxHeight="70vh">
      <ModalHeader onClose={onClose} showCloseButton>
        <div>
          <h2 className="text-lg font-medium text-white">Notes</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {notes.length} note{notes.length !== 1 ? "s" : ""} for {characterSetName}
          </p>
        </div>
      </ModalHeader>

      <ModalContent className="p-4">
        {notes.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <NotesIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No notes</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notes.map((note) => (
              <div key={note.id} className="p-3 rounded border bg-retro-dark/30 border-retro-grid/30">
                <p className="text-sm text-gray-200 whitespace-pre-wrap">{note.text}</p>
                <div className="mt-2 pt-2 border-t border-retro-grid/20 text-xs text-gray-400">
                  <span>Created {formatRelativeTime(note.createdAt)}</span>
                  {note.updatedAt !== note.createdAt && (
                    <span className="ml-2">(edited {formatRelativeTime(note.updatedAt)})</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </ModalContent>
    </Modal>
  );

  return createPortal(modalContent, document.body);
}
