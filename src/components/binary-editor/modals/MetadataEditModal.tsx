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

import { useState, useCallback } from "react";
import {
  Modal,
  ModalHeader,
  ModalContent,
  ModalFooter,
} from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { TagInput } from "@/components/ui/TagInput";
import { ManufacturerSystemSelect } from "@/components/character-editor/selectors/ManufacturerSystemSelect";
import { GeneralRomChipSelect } from "@/components/binary-editor/selectors/GeneralRomChipSelect";
import type { BinaryDocumentMetadata } from "@/lib/binary-editor/types";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";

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

interface MetadataFormProps {
  metadata: BinaryDocumentMetadata;
  onSave: (metadata: BinaryDocumentMetadata) => void;
  onClose: () => void;
  isSaving: boolean;
}

/**
 * Internal form component that manages its own state
 * Receives initial values from metadata props
 */
function MetadataForm({ metadata, onSave, onClose, isSaving }: MetadataFormProps) {
  // Initialize form state from metadata
  const [name, setName] = useState(metadata.name || "");
  const [description, setDescription] = useState(metadata.description || "");
  const [manufacturer, setManufacturer] = useState(metadata.manufacturer || "");
  const [system, setSystem] = useState(metadata.system || "");
  const [chip, setChip] = useState(metadata.chip || "");
  const [locale, setLocale] = useState(metadata.locale || "");
  const [source, setSource] = useState(metadata.source || "");
  const [tags, setTags] = useState<string[]>(metadata.tags || []);
  const [isPinned, setIsPinned] = useState(metadata.isPinned || false);

  // Handle save
  const handleSave = useCallback(() => {
    const updatedMetadata: BinaryDocumentMetadata = {
      ...metadata,
      name: name.trim() || metadata.name,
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
  }, [metadata, name, description, manufacturer, system, chip, locale, source, tags, isPinned, onSave]);

  return (
    <>
      <ModalHeader onClose={onClose} showCloseButton>
        <div className="flex items-center gap-3">
          <svg
            className="w-6 h-6 text-retro-cyan"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
          <div>
            <h2 className="text-lg font-semibold text-white">Edit Document</h2>
            <p className="text-xs text-gray-400">
              {formatFileSize(metadata.fileSize)} - {metadata.origin}
            </p>
          </div>
        </div>
      </ModalHeader>

      <ModalContent>
        <div className="space-y-6">
          {/* Name field */}
          <div>
            <label className="block text-sm text-gray-300 mb-1">
              Name <span className="text-retro-pink">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Document name"
              autoFocus
              className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
            />
          </div>

          {/* Description field */}
          <div>
            <label className="block text-sm text-gray-300 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              rows={2}
              className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan resize-none"
            />
          </div>

          {/* Manufacturer and System */}
          <div>
            <label className="block text-sm text-gray-300 mb-1">
              Manufacturer & System
            </label>
            <ManufacturerSystemSelect
              manufacturer={manufacturer}
              system={system}
              onManufacturerChange={setManufacturer}
              onSystemChange={setSystem}
            />
          </div>

          {/* ROM Chip */}
          <div>
            <label className="block text-sm text-gray-300 mb-1">ROM Chip</label>
            <GeneralRomChipSelect
              chip={chip}
              onChipChange={setChip}
              fileSize={metadata.fileSize}
            />
          </div>

          {/* Locale */}
          <div>
            <label className="block text-sm text-gray-300 mb-1">Locale</label>
            <input
              type="text"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              placeholder="e.g., US, UK, German, Japanese"
              className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
            />
          </div>

          {/* Source field */}
          <div>
            <label className="block text-sm text-gray-300 mb-1">Source</label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Where did this ROM come from?"
              className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
            />
          </div>

          {/* Tags field - using TagInput */}
          <div>
            <label className="block text-sm text-gray-300 mb-1">Tags</label>
            <TagInput
              tags={tags}
              onTagsChange={setTags}
              placeholder="Add tags (comma to add)"
              idPrefix="metadata-tags"
            />
            <p className="mt-1 text-xs text-gray-500">Press comma or Enter to add a tag</p>
          </div>

          {/* Pin toggle */}
          <div className="flex items-center justify-between py-2 border-t border-retro-grid/30">
            <div>
              <span className="text-sm text-white">Pin to top</span>
              <p className="text-xs text-gray-500">Pinned items appear first in the library</p>
            </div>
            <ToggleSwitch checked={isPinned} onChange={setIsPinned} />
          </div>

          {/* File info (read-only) */}
          <div className="pt-2 border-t border-retro-grid/30">
            <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-2">File Information</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-gray-500">File name:</span>
                <span className="text-gray-300 ml-2">{metadata.fileName}</span>
              </div>
              <div>
                <span className="text-gray-500">Size:</span>
                <span className="text-gray-300 ml-2">{formatFileSize(metadata.fileSize)}</span>
              </div>
              <div>
                <span className="text-gray-500">Created:</span>
                <span className="text-gray-300 ml-2">
                  {new Date(metadata.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Modified:</span>
                <span className="text-gray-300 ml-2">
                  {new Date(metadata.updatedAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </ModalContent>

      <ModalFooter>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button variant="cyan" onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </ModalFooter>
    </>
  );
}

/**
 * Modal for editing binary document metadata
 */
export function MetadataEditModal({
  isOpen,
  onClose,
  metadata,
  onSave,
  isSaving = false,
}: MetadataEditModalProps) {
  if (!metadata) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" ariaLabel="Edit Metadata">
      {/* Key on metadata.id ensures form state resets when switching documents */}
      <MetadataForm
        key={metadata.id}
        metadata={metadata}
        onSave={onSave}
        onClose={onClose}
        isSaving={isSaving}
      />
    </Modal>
  );
}
