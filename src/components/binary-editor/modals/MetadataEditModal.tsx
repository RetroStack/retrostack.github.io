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

import { useState } from "react";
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

/** Internal form component that initializes state from props */
function MetadataEditForm({
  metadata,
  onSave,
  onClose,
  isSaving,
}: {
  metadata: BinaryDocumentMetadata;
  onSave: (metadata: BinaryDocumentMetadata) => void;
  onClose: () => void;
  isSaving: boolean;
}) {
  // Initialize form state from metadata (key-based reset handles re-initialization)
  const [name, setName] = useState(metadata.name || "");
  const [description, setDescription] = useState(metadata.description || "");
  const [manufacturer, setManufacturer] = useState(metadata.manufacturer || "");
  const [system, setSystem] = useState(metadata.system || "");
  const [chip, setChip] = useState(metadata.chip || "");
  const [locale, setLocale] = useState(metadata.locale || "");
  const [source, setSource] = useState(metadata.source || "");
  const [tags, setTags] = useState<string[]>(metadata.tags || []);
  const [isPinned, setIsPinned] = useState(metadata.isPinned || false);

  const handleSave = () => {
    if (!name.trim()) return;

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

  return (
    <>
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
    </>
  );
}

/**
 * Modal for editing binary document metadata
 *
 * Uses key-based reset pattern to reinitialize form state when metadata changes,
 * avoiding the React Compiler warning about setState in useEffect.
 */
export function MetadataEditModal({ isOpen, onClose, metadata, onSave, isSaving = false }: MetadataEditModalProps) {
  if (!metadata) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" ariaLabel="Edit Metadata">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Edit Metadata</h2>
      </ModalHeader>

      {/* Key resets form state when metadata.id or modal opens */}
      <MetadataEditForm
        key={metadata.id}
        metadata={metadata}
        onSave={onSave}
        onClose={onClose}
        isSaving={isSaving}
      />
    </Modal>
  );
}
