"use client";

import { useState, useEffect } from "react";
import { CharacterSetMetadata } from "@/tools/character-editor/lib/types";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/core/components/Modal";
import { MetadataFormFields } from "@/tools/character-editor/components/import/MetadataFormFields";
import { metadataFromEdit } from "@/tools/character-editor/lib/library/setActions";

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
  const [name, setName] = useState(metadata.name);
  const [description, setDescription] = useState(metadata.description);
  const [source, setSource] = useState(metadata.source);
  const [manufacturer, setManufacturer] = useState(metadata.manufacturer);
  const [system, setSystem] = useState(metadata.system);
  const [chip, setChip] = useState(metadata.chip);
  const [locale, setLocale] = useState(metadata.locale);
  const [tags, setTags] = useState<string[]>(metadata.tags ?? []);
  const [isPinned, setIsPinned] = useState(metadata.isPinned ?? false);
  const [saving, setSaving] = useState(false);

  // Reset form when modal opens with new metadata
  useEffect(() => {
    if (isOpen) {
      setName(metadata.name);
      setDescription(metadata.description);
      setSource(metadata.source);
      setManufacturer(metadata.manufacturer);
      setSystem(metadata.system);
      setChip(metadata.chip);
      setLocale(metadata.locale);
      setTags(metadata.tags ?? []);
      setIsPinned(metadata.isPinned ?? false);
    }
  }, [isOpen, metadata]);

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
            <label className="block text-sm text-gray-300">Pin to top</label>
            <p className="text-xs text-gray-400">Pinned items appear first in the library</p>
          </div>
          <ToggleSwitch checked={isPinned} onChange={setIsPinned} />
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
