"use client";

import { useState, useEffect, useId } from "react";
import { CharacterSetMetadata } from "@/tools/character-editor/lib/types";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/core/components/Modal";
import { MetadataFormFields } from "@/tools/character-editor/components/import/MetadataFormFields";
import { metadataFromEdit } from "@/tools/character-editor/lib/library/setActions";
import { useMetadataFormState } from "@/core/hooks/useMetadataFormState";

/** The details the form edits, out of a set's metadata. */
const detailsOf = (metadata: CharacterSetMetadata) => ({
  name: metadata.name,
  description: metadata.description,
  manufacturer: metadata.manufacturer,
  system: metadata.system,
  chip: metadata.chip,
  locale: metadata.locale,
  source: metadata.source,
  tags: metadata.tags ?? [],
});

export interface MetadataEditModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Current metadata */
  metadata: CharacterSetMetadata;
  /** Saves the metadata. An answer of false means it was not saved, and the modal stays open. */
  onSave: (metadata: Partial<CharacterSetMetadata>) => void | boolean | Promise<void | boolean>;
  /** For a built-in set, whose details are fixed: offer the pin alone, and say why. */
  pinOnly?: boolean;
}

/**
 * Modal for editing character set metadata
 */
export function MetadataEditModal({ isOpen, onClose, metadata, onSave, pinOnly = false }: MetadataEditModalProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const form = useMetadataFormState(detailsOf(metadata));
  const { name, description, manufacturer, system, chip, locale, source, tags } = form.values;
  const { setName, setDescription, setManufacturer, setSystem, setChip, setLocale, setSource, setTags, reset } = form;
  const [isPinned, setIsPinned] = useState(metadata.isPinned ?? false);
  const [saving, setSaving] = useState(false);

  // Reset form when modal opens with new metadata
  useEffect(() => {
    if (isOpen) {
      reset(detailsOf(metadata));
      setIsPinned(metadata.isPinned ?? false);
    }
  }, [isOpen, metadata, reset]);

  const handleSave = async () => {
    if (!name.trim()) return;

    setSaving(true);
    try {
      const saved = await onSave(metadataFromEdit({ name, description, source, manufacturer, system, chip, locale, tags, isPinned }));
      // A save that failed has said so; closing over it left the toast with nothing to belong to.
      if (saved !== false) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal ariaLabel="Edit Metadata" isOpen={isOpen} onClose={onClose} size="md">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Edit Metadata</h2>
      </ModalHeader>

      <ModalContent>
        {pinOnly ? (
          <p className="text-sm text-gray-300">This set is built in, so its details cannot be changed. Save a copy to change them. It can still be pinned.</p>
        ) : (
          <MetadataFormFields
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
            autoFocusName
            compact
            idPrefix="metadata-edit"
          />
        )}

        {/* Pinned toggle - unique to this modal */}
        <div className="flex items-center justify-between mt-4">
          <div>
            <label htmlFor={`${fieldId}-pin-to-top`} className="block text-sm text-gray-300">Pin to top</label>
            <p className="text-xs text-gray-400">Pinned items appear first in the library</p>
          </div>
          <ToggleSwitch id={`${fieldId}-pin-to-top`} checked={isPinned} onChange={setIsPinned} />
        </div>
      </ModalContent>

      <ModalActions
        onCancel={onClose}
        onConfirm={handleSave}
        confirmLabel={saving ? "Saving..." : "Save"}
        confirmDisabled={!name.trim() || saving}
      />
    </Modal>
  );
}
