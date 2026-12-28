/**
 * Binary Editor - Save As Modal
 *
 * Modal for saving a binary document with a new name.
 * Features:
 * - Name input with validation
 * - Duplicate name warning
 * - Optional description
 *
 * @module tools/binary-editor/views/edit/modals/SaveAsModal
 */
"use client";

import { useState, useCallback, useEffect, useId } from "react";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/core/components/Modal";
import { saveFailureMessage } from "@/tools/binary-editor/lib/library/documentActions";
import { createLogger } from "@/core/lib/log";

const log = createLogger("binary-editor");

export interface SaveAsModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** Current document name (used as default) */
  currentName?: string;
  /** Callback to check if name exists */
  onCheckNameExists: (name: string) => Promise<boolean>;
  /** Callback when save is confirmed */
  onSave: (name: string, description?: string) => Promise<void>;
}

/**
 * Save As modal for creating a copy with a new name
 */
export function SaveAsModal({ isOpen, onClose, currentName = "", onCheckNameExists, onSave }: SaveAsModalProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nameExists, setNameExists] = useState(false);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setName(currentName ? `${currentName} (copy)` : "");
      setDescription("");
      setNameExists(false);
      setError(null);
    }
  }, [isOpen, currentName]);

  // Check if name exists when name changes
  useEffect(() => {
    if (!name.trim()) {
      setNameExists(false);
      return;
    }

    const checkName = async () => {
      setChecking(true);
      try {
        const exists = await onCheckNameExists(name.trim());
        setNameExists(exists);
      } catch (error) {
        // Nothing is known about this name, so nothing is said about it: the
        // warning left from the name checked before would be about that one.
        log.warn("could not check whether a document is already named this; saving is still possible:", error);
        setNameExists(false);
      } finally {
        setChecking(false);
      }
    };

    const timeoutId = setTimeout(checkName, 300);
    return () => clearTimeout(timeoutId);
  }, [name, onCheckNameExists]);

  // Handle save
  const handleSave = useCallback(async () => {
    if (!name.trim()) return;

    setSaving(true);
    setError(null);

    try {
      await onSave(name.trim(), description.trim() || undefined);
      onClose();
    } catch (e) {
      setError(saveFailureMessage(e));
    } finally {
      setSaving(false);
    }
  }, [name, description, onSave, onClose]);

  const canSave = name.trim().length > 0 && !saving;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm" ariaLabel="Save As">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-semibold text-white">Save As</h2>
      </ModalHeader>

      <ModalContent>
        {/* Name input */}
        <div className="mb-4">
          <label htmlFor={`${fieldId}-name`} className="block text-sm text-gray-400 mb-1">Name</label>
          <input
            id={`${fieldId}-name`}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter document name"
            autoFocus
            className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
          />
          {checking && <p className="text-xs text-gray-400 mt-1">Checking name...</p>}
          {nameExists && !checking && (
            <p className="text-xs text-retro-amber mt-1">
              A document with this name already exists. Saving makes a second document with the same name.
            </p>
          )}
        </div>

        {/* Description input */}
        <div className="mb-4">
          <label htmlFor={`${fieldId}-description-optional`} className="block text-sm text-gray-400 mb-1">Description (optional)</label>
          <textarea
            id={`${fieldId}-description-optional`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a description"
            rows={2}
            className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan resize-none"
          />
        </div>

        {/* Error message */}
        {error && <p className="text-sm text-red-400 mb-4">{error}</p>}
      </ModalContent>

      <ModalActions
        onCancel={onClose}
        onConfirm={handleSave}
        cancelLabel="Cancel"
        confirmLabel={saving ? "Saving..." : "Save"}
        confirmDisabled={!canSave}
        confirmVariant="cyan"
        isLoading={saving}
      />
    </Modal>
  );
}
