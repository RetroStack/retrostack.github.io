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

import { useState, useId } from "react";
import { useMetadataFormState } from "@/core/hooks/useMetadataFormState";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/core/components/Modal";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { BinaryMetadataFormFields } from "@/tools/binary-editor/components/import/BinaryMetadataFormFields";
import { applyMetadataEdit } from "@/tools/binary-editor/lib/library/documentActions";
import type { BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";

export interface MetadataEditModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** Current metadata */
  metadata: BinaryDocumentMetadata | null;
  /** Callback when metadata is saved */
  onSave: (metadata: BinaryDocumentMetadata) => void | Promise<void>;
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
  onSave: (metadata: BinaryDocumentMetadata) => void | Promise<void>;
  onClose: () => void;
  isSaving: boolean;
}) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  // Initialize form state from metadata (key-based reset handles re-initialization)
  const form = useMetadataFormState({
    name: metadata.name || "",
    description: metadata.description || "",
    manufacturer: metadata.manufacturer || "",
    system: metadata.system || "",
    chip: metadata.chip || "",
    locale: metadata.locale || "",
    source: metadata.source || "",
    tags: metadata.tags || [],
  });
  const { name, description, manufacturer, system, chip, locale, source, tags } = form.values;
  const { setName, setDescription, setManufacturer, setSystem, setChip, setLocale, setSource, setTags } = form;
  const [isPinned, setIsPinned] = useState(metadata.isPinned || false);

  // The dialog's own, beside the page's `isSaving`: the save it asked for, and why it did not land.
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const handleSave = async () => {
    if (!name.trim() || saving) return;

    setSaving(true);
    setFailure(null);
    try {
      await onSave(applyMetadataEdit(metadata, { name, description, manufacturer, system, chip, locale, source, tags, isPinned }));
    } catch (error) {
      // Still open, with what was typed: the details were not stored.
      setFailure(`Could not save the document details${error instanceof Error && error.message ? `: ${error.message}` : "."}`);
    } finally {
      setSaving(false);
    }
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
            <label htmlFor={`${fieldId}-pin-to-top`} className="block text-sm text-gray-300">Pin to top</label>
            <p className="text-xs text-gray-400">Pinned items appear first in the library</p>
          </div>
          <ToggleSwitch id={`${fieldId}-pin-to-top`} checked={isPinned} onChange={setIsPinned} />
        </div>
      </ModalContent>

      {failure && (
        <p role="alert" className="px-6 pb-2 text-sm text-red-400">
          {failure}
        </p>
      )}

      <ModalActions
        onCancel={onClose}
        onConfirm={() => void handleSave()}
        confirmLabel={isSaving || saving ? "Saving..." : "Save"}
        confirmDisabled={!name.trim() || isSaving || saving}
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
      <MetadataEditForm key={metadata.id} metadata={metadata} onSave={onSave} onClose={onClose} isSaving={isSaving} />
    </Modal>
  );
}
