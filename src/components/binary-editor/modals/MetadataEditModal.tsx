/**
 * Binary Editor - Metadata Edit Modal
 *
 * Modal for editing binary document metadata including:
 * - Name and description
 * - Manufacturer and system
 * - ROM chip selection
 * - Locale
 * - Source attribution
 * - Tags (using TagInput component)
 * - Pin status
 *
 * @module components/binary-editor/modals/MetadataEditModal
 */
"use client";

import { useState, useEffect } from "react";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/components/ui/Modal";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { BinaryMetadataFormFields } from "@/components/binary-editor/import/BinaryMetadataFormFields";
import type { BinaryDocumentMetadata } from "@/lib/binary-editor/types";

export interface MetadataEditModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** Current metadata */
  metadata: BinaryDocumentMetadata | null;
  /** Callback when metadata is saved */
  onSave: (metadata: BinaryDocumentMetadata) => void;
  /** Whether saving is in progress */
  isSaving?: boolean;
}

/**
 * Modal for editing binary document metadata
 */
export function MetadataEditModal({ isOpen, onClose, metadata, onSave, isSaving = false }: MetadataEditModalProps) {
  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [system, setSystem] = useState("");
  const [chip, setChip] = useState("");
  const [locale, setLocale] = useState("");
  const [source, setSource] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [isPinned, setIsPinned] = useState(false);

  // Reset form when modal opens with new metadata
  useEffect(() => {
    if (isOpen && metadata) {
      setName(metadata.name || "");
      setDescription(metadata.description || "");
      setManufacturer(metadata.manufacturer || "");
      setSystem(metadata.system || "");
      setChip(metadata.chip || "");
      setLocale(metadata.locale || "");
      setSource(metadata.source || "");
      setTags(metadata.tags || []);
      setIsPinned(metadata.isPinned || false);
    }
  }, [isOpen, metadata]);

  const handleSave = async () => {
    if (!metadata || !name.trim()) return;

    const updatedMetadata: BinaryDocumentMetadata = {
      ...metadata,
      name: name.trim(),
      description: description.trim() || undefined,
      manufacturer: manufacturer.trim() || undefined,
      system: system.trim() || undefined,
      chip: chip.trim() || undefined,
      locale: locale.trim() || undefined,
      source: source.trim() || "yourself",
      tags: tags.length > 0 ? tags : undefined,
      isPinned,
      updatedAt: Date.now(),
    };

    onSave(updatedMetadata);
  };

  if (!metadata) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" ariaLabel="Edit Metadata">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Edit Metadata</h2>
      </ModalHeader>

      <ModalContent>
        <BinaryMetadataFormFields
          name={name}
          onNameChange={setName}
          description={description}
          onDescriptionChange={setDescription}
          manufacturer={manufacturer}
          onManufacturerChange={setManufacturer}
          system={system}
          onSystemChange={setSystem}
          chip={chip}
          onChipChange={setChip}
          locale={locale}
          onLocaleChange={setLocale}
          source={source}
          onSourceChange={setSource}
          tags={tags}
          onTagsChange={setTags}
          fileSize={metadata.fileSize}
          autoFocusName
          compact
          idPrefix="metadata-edit"
        />

        {/* Pinned toggle */}
        <div className="flex items-center justify-between mt-4">
          <div>
            <label className="block text-sm text-gray-300">Pin to top</label>
            <p className="text-xs text-gray-500">Pinned items appear first in the library</p>
          </div>
          <ToggleSwitch checked={isPinned} onChange={setIsPinned} />
        </div>
      </ModalContent>

      <ModalActions
        onCancel={onClose}
        onConfirm={handleSave}
        confirmLabel={isSaving ? "Saving..." : "Save"}
        confirmDisabled={!name.trim() || isSaving}
      />
    </Modal>
  );
}
